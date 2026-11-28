import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";

import { Badge, Button, Card, Field, Header, HeroCard, Notice, Row, Screen, Segmented, SectionTitle, useFlash, useT } from "@/components/dske";
import { useColors } from "@/hooks/use-colors";
import { useThemeContext } from "@/lib/theme-provider";
import { trpc } from "@/lib/trpc";
import { useWorkspace } from "@/lib/workspace/store";
import { useAccount, useDashboard } from "@/lib/workspace/use-account";

const ROLE_KEY = { user: "roleUser", reception: "roleReception", admin: "roleAdmin", owner: "roleOwner" } as const;

export default function ProfileScreen() {
  const c = useColors();
  const { t, err, align, forward } = useT();
  const { language, toggleLanguage } = useWorkspace();
  const { colorScheme, setColorScheme } = useThemeContext();
  const account = useAccount();
  const dash = useDashboard(!!account.user, 30_000);
  const utils = trpc.useUtils();
  const { flash, show } = useFlash();
  const profile = dash.data?.profile;
  // Drafts stay null until edited, so the fields show the saved values without syncing state in an effect.
  const [phoneDraft, setPhone] = useState<string | null>(null);
  const [whatsappDraft, setWhatsapp] = useState<string | null>(null);
  const phone = phoneDraft ?? profile?.phone ?? "";
  const whatsapp = whatsappDraft ?? profile?.whatsapp ?? "";

  const save = trpc.workspace.updateProfile.useMutation({ onSuccess: () => { show(t("saved")); setPhone(null); setWhatsapp(null); void utils.workspace.me.invalidate(); }, onError: (e) => show(err(e), "error") });
  const student = trpc.workspace.requestStudent.useMutation({ onSuccess: () => void utils.workspace.me.invalidate(), onError: (e) => show(err(e), "error") });

  const preferences = (
    <Card>
      <SectionTitle title={t("language")} icon="language-outline" />
      <Segmented value={language} onChange={(v) => v !== language && toggleLanguage()} options={[{ value: "ar", label: "العربية" }, { value: "en", label: "English" }]} />
      <SectionTitle title={t("appearance")} icon="contrast-outline" />
      <Segmented value={colorScheme} onChange={setColorScheme} options={[{ value: "light", label: t("themeLight"), icon: "sunny-outline" }, { value: "dark", label: t("themeDark"), icon: "moon-outline" }]} />
    </Card>
  );

  if (!account.user) {
    return (
      <Screen>
        <Header title={t("tabAccount")} />
        <HeroCard>
          <Text style={{ color: c.onBrand, fontSize: 24, fontWeight: "900", textAlign: align }}>{t("signInTitle")}</Text>
          <Text style={{ color: c.onBrandMuted, fontSize: 15, lineHeight: 22, textAlign: align }}>{t("signInBody")}</Text>
          <Button label={t("signIn")} icon="log-in-outline" onPress={() => void account.signIn()} />
        </HeroCard>
        {account.signInError ? <Notice text={t("loginUnavailable")} tone="warning" /> : null}
        {preferences}
      </Screen>
    );
  }

  const user = account.user;
  const initial = (user.name ?? user.email ?? "?").trim().charAt(0).toUpperCase();
  const status = profile?.studentStatus ?? "none";
  return (
    <Screen onRefresh={() => void dash.refetch()} refreshing={dash.isRefetching}>
      <Header title={t("tabAccount")} />
      {flash ? <Notice text={flash.text} tone={flash.tone} /> : null}
      <HeroCard>
        <Row gap={14}>
          <View style={{ width: 62, height: 62, borderRadius: 22, backgroundColor: c.primary, alignItems: "center", justifyContent: "center" }}>
            <Text style={{ fontSize: 28, fontWeight: "900", color: c.onPrimary }}>{initial}</Text>
          </View>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={{ color: c.onBrand, fontSize: 21, fontWeight: "900", textAlign: align }}>{user.name ?? "—"}</Text>
            {user.email ? <Text style={{ color: c.onBrandMuted, fontSize: 13.5, textAlign: align }}>{user.email}</Text> : null}
          </View>
        </Row>
        <Row style={{ flexWrap: "wrap" }}>
          <Badge label={t(ROLE_KEY[account.role ?? "user"])} tone="info" icon="shield-checkmark-outline" />
          {dash.data ? <Badge label={dash.data.priceType === "student" ? t("studentPrice") : t("standardPrice")} tone={dash.data.priceType === "student" ? "success" : "neutral"} /> : null}
        </Row>
      </HeroCard>

      {account.isStaff ? (
        <Pressable onPress={() => router.push("/staff")} accessibilityRole="button" accessibilityLabel={t("staffConsole")}>
          <Card tone="accent">
            <Row>
              <View style={{ width: 44, height: 44, borderRadius: 15, backgroundColor: c.surface, alignItems: "center", justifyContent: "center" }}><Ionicons name="speedometer-outline" size={22} color={c.primaryText} /></View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ fontSize: 16, fontWeight: "900", color: c.foreground, textAlign: align }}>{t("staffConsole")}</Text>
                <Text style={{ fontSize: 13, color: c.muted, textAlign: align }}>{t("staffConsoleBody")}</Text>
              </View>
              <Ionicons name={forward} size={20} color={c.muted} />
            </Row>
          </Card>
        </Pressable>
      ) : null}

      <Card>
        <SectionTitle title={t("contact")} icon="call-outline" />
        <Field label={t("phone")} value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="01XXXXXXXXX" ltr />
        <Field label={t("whatsapp")} value={whatsapp} onChangeText={setWhatsapp} keyboardType="phone-pad" placeholder="01XXXXXXXXX" ltr />
        <Button label={t("save")} icon="checkmark" size="md" loading={save.isPending} onPress={() => save.mutate({ phone: phone || null, whatsapp: whatsapp || null })} />
      </Card>

      <Card>
        <SectionTitle title={t("studentTitle")} icon="school-outline" />
        {status === "verified" ? <Badge label={t("studentVerified")} tone="success" icon="checkmark-circle" /> : status === "pending" ? (
          <><Badge label={t("studentPending")} tone="warning" icon="time-outline" /><Text style={{ fontSize: 13.5, color: c.muted, textAlign: align }}>{t("studentNote")}</Text></>
        ) : (
          <><Text style={{ fontSize: 14, lineHeight: 21, color: c.muted, textAlign: align }}>{t("studentNone")}</Text><Button label={t("requestStudent")} variant="secondary" size="md" icon="school-outline" loading={student.isPending} onPress={() => student.mutate()} /></>
        )}
      </Card>

      {preferences}
      <Button label={t("signOut")} variant="danger" icon="log-out-outline" onPress={() => void account.signOut()} />
    </Screen>
  );
}
