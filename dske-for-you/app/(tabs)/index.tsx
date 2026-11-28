import { router } from "expo-router";
import { useState } from "react";
import { Text, View } from "react-native";

import { Button, Card, Header, HeroCard, Loading, Notice, QrCode, Row, Screen, SectionTitle, useFlash, useT } from "@/components/dske";
import { DayPasses, PriceList } from "@/components/home/day-passes";
import { SessionHero } from "@/components/home/session-hero";
import { StartPicker } from "@/components/home/start-picker";
import { useColors } from "@/hooks/use-colors";
import { trpc } from "@/lib/trpc";
import { useAccount, useCatalog, useDashboard } from "@/lib/workspace/use-account";
import { DEFAULT_HOURS, statusLine } from "@/lib/workspace/utils";

export default function HomeScreen() {
  const c = useColors();
  const { t, money, err, lang, align } = useT();
  const account = useAccount();
  const catalog = useCatalog();
  const dash = useDashboard(!!account.user);
  const utils = trpc.useUtils();
  const { flash, show } = useFlash();
  const [showCode, setShowCode] = useState(false);
  const [busyCode, setBusyCode] = useState<string | null>(null);
  const refresh = () => Promise.all([utils.workspace.me.invalidate(), utils.workspace.catalog.invalidate()]);

  const open = trpc.workspace.openSession.useMutation({
    onSuccess: () => { show(t("sessionStarted")); void refresh(); },
    onError: (e) => show(err(e), "error"),
    onSettled: () => setBusyCode(null),
  });
  const close = trpc.workspace.closeSession.useMutation({
    onSuccess: (r) => { show(t("sessionEnded", { amount: money(r.amount) })); void refresh(); },
    onError: (e) => show(err(e), "error"),
  });

  const spaces = catalog.data?.spaces ?? [];
  const status = statusLine(DEFAULT_HOURS, new Date(), lang);
  const me = dash.data;
  const spaceName = (code: string) => { const s = spaces.find((x) => x.code === code); return s ? (lang === "ar" ? s.nameAr : s.nameEn) : code; };

  if (!account.user) {
    return (
      <Screen onRefresh={() => void catalog.refetch()} refreshing={catalog.isRefetching}>
        <Header caption={t("tagline")} />
        <HeroCard>
          <Text accessibilityRole="header" style={{ color: c.onBrand, fontSize: 32, lineHeight: 40, fontWeight: "900", textAlign: align }}>{t("signInTitle")}</Text>
          <Text style={{ color: c.onBrandMuted, fontSize: 15, lineHeight: 23, textAlign: align }}>{t("signInBody")}</Text>
          <Row><Text style={{ color: c.copperLight, fontSize: 13, fontWeight: "800" }}>{status}</Text></Row>
          <Button label={t("signIn")} icon="log-in-outline" onPress={() => void account.signIn()} loading={account.loading} />
        </HeroCard>
        {account.signInError ? <Notice text={t("loginUnavailable")} tone="warning" /> : null}
        {catalog.error ? <Notice text={err(catalog.error)} tone="error" action={t("retry")} onAction={() => void catalog.refetch()} /> : null}
        {spaces.length ? <PriceList spaces={spaces} /> : catalog.isLoading ? <Loading text={t("loading")} /> : null}
      </Screen>
    );
  }

  const name = account.user.name?.split(" ")[0];
  return (
    <Screen onRefresh={() => void refresh()} refreshing={dash.isRefetching}>
      <Header title={name ? t("greeting", { name }) : t("greetingGuest")} subtitle={status} />
      {flash ? <Notice text={flash.text} tone={flash.tone} /> : null}
      {dash.error ? <Notice text={err(dash.error)} tone="error" action={t("retry")} onAction={() => void dash.refetch()} /> : null}
      {!me ? <Loading text={t("loading")} /> : me.session ? (
        <SessionHero session={me.session} spaceName={spaceName(me.session.spaceCode)} ending={close.isPending} onEnd={() => close.mutate()} />
      ) : (
        <StartPicker spaces={spaces} priceType={me.priceType} open={catalog.data?.openNow ?? false} statusText={status} busyCode={busyCode}
          onStart={(code) => { setBusyCode(code); open.mutate({ spaceCode: code }); }} />
      )}

      {me && me.dues.total > 0 ? (
        <Card tone="accent">
          <Row style={{ justifyContent: "space-between" }}>
            <View style={{ gap: 2, flexShrink: 1 }}>
              <Text style={{ fontSize: 13, fontWeight: "700", color: c.primaryText, textAlign: align }}>{t("amountDue")}</Text>
              <Text style={{ fontSize: 26, fontWeight: "900", color: c.foreground, textAlign: align }}>{money(me.dues.total)}</Text>
            </View>
            <Button label={t("payNow")} icon="wallet-outline" size="md" onPress={() => router.push("/(tabs)/pay")} />
          </Row>
        </Card>
      ) : null}

      {me ? (
        <Card>
          <SectionTitle title={t("quickCode")} icon="qr-code-outline" />
          <Text style={{ fontSize: 14, color: c.muted, textAlign: align }}>{t("quickCodeHint")}</Text>
          {showCode ? <QrCode value={me.checkinCode} label={t("quickCode")} /> : null}
          <Button label={showCode ? t("hideCode") : t("showCode")} variant="secondary" size="md" icon={showCode ? "eye-off-outline" : "qr-code-outline"} onPress={() => setShowCode((v) => !v)} />
        </Card>
      ) : null}

      {me ? <DayPasses spaces={spaces} priceType={me.priceType} owned={me.dayPasses.map((p) => p.spaceCode)} onBuy={(code) => router.push({ pathname: "/(tabs)/pay", params: { dayPass: code } })} /> : null}
      {me && me.priceType === "non_student" && me.profile.studentStatus !== "none" ? <Notice text={t("studentNote")} tone="info" /> : null}
    </Screen>
  );
}
