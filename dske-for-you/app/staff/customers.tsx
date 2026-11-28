import { useState } from "react";
import { Text, View } from "react-native";

import { Badge, Button, Card, Chip, EmptyState, Header, HeroCard, Notice, Row, Screen, SectionTitle, useFlash, useT } from "@/components/dske";
import { CustomerSearch, LiveFloor } from "@/components/staff/floor";
import { Scanner } from "@/components/staff/scanner";
import { useColors } from "@/hooks/use-colors";
import { trpc } from "@/lib/trpc";
import { cairoDate } from "@/lib/workspace/time";
import { useAccount, useCatalog } from "@/lib/workspace/use-account";

/** Reception finds a customer (QR, name or mobile), verifies student ID, starts/ends sessions, and sees the live floor. */
export default function CustomersScreen() {
  const c = useColors();
  const { t, money, err, lang, align } = useT();
  const { isAdmin } = useAccount();
  const { flash, show } = useFlash(6000);
  const [code, setCode] = useState<string | null>(null);
  const [space, setSpace] = useState("floor1");
  const [override, setOverride] = useState(false);
  const utils = trpc.useUtils();
  const allSpaces = useCatalog().data?.spaces ?? [];
  const spaces = allSpaces.filter((s) => s.kind !== "classroom");
  const profile = trpc.workspace.staff.customer.useQuery({ code: code ?? "" }, { enabled: !!code, retry: false });
  const today = trpc.workspace.staff.bookingsDay.useQuery({ date: cairoDate(new Date()) });
  const after = (text: string) => { show(text); void utils.workspace.staff.customer.invalidate(); void utils.workspace.staff.floor.invalidate(); void utils.workspace.catalog.invalidate(); };
  const onError = (e: unknown) => show(err(e), "error");
  const setStudent = trpc.workspace.staff.setStudent.useMutation({ onSuccess: () => after(t("saved")), onError });
  const openFor = trpc.workspace.staff.openSessionFor.useMutation({ onSuccess: () => after(t("sessionStarted")), onError });
  const closeFor = trpc.workspace.staff.closeSessionFor.useMutation({ onSuccess: (r) => after(t("sessionEnded", { amount: money(r.amount) })), onError });
  const cancelBooking = trpc.workspace.staff.cancelBooking.useMutation({ onSuccess: () => void today.refetch(), onError });
  const p = profile.data;
  const fmt = (d: Date | string) => new Date(d).toLocaleTimeString(lang === "ar" ? "ar-EG-u-nu-latn" : "en-GB", { hour: "numeric", minute: "2-digit", timeZone: "Africa/Cairo" });

  return (
    <Screen onRefresh={() => void Promise.all([profile.refetch(), today.refetch(), utils.workspace.staff.floor.invalidate()])} refreshing={profile.isRefetching}>
      <Header title={t("tabCustomers")} caption={t("opsTitle")} />
      {flash ? <Notice text={flash.text} tone={flash.tone} /> : null}
      <Scanner title={t("lookupCustomer")} hint={t("quickCodeHint")} placeholder="WS1.…" onCode={setCode} busy={profile.isFetching} />
      <CustomerSearch onPick={setCode} />
      {profile.error ? <Notice text={err(profile.error)} tone="error" /> : null}

      {p ? (
        <HeroCard>
          <Row style={{ justifyContent: "space-between" }}>
            <View style={{ gap: 3, flexShrink: 1 }}>
              <Text style={{ color: c.onBrand, fontSize: 22, fontWeight: "900", textAlign: align }}>{p.name}</Text>
              <Text selectable style={{ color: c.onBrandMuted, fontSize: 14, textAlign: align }}>{[p.phone, p.whatsapp && p.whatsapp !== p.phone ? `WA ${p.whatsapp}` : null].filter(Boolean).join(" · ") || "—"}</Text>
            </View>
            <Badge label={t("visits", { n: p.visits })} tone="info" />
          </Row>
          <Row style={{ flexWrap: "wrap" }}>
            <Badge label={p.priceType === "student" ? t("studentVerified") : p.studentStatus === "pending" ? t("studentPending") : t("standardPrice")} tone={p.priceType === "student" ? "success" : p.studentStatus === "pending" ? "warning" : "neutral"} icon="school-outline" />
            {p.dues.total > 0 ? <Badge label={t("dues", { amount: money(p.dues.total) })} tone="warning" icon="wallet-outline" /> : null}
            {p.session ? <Badge label={t("sessionRunning")} tone="success" icon="radio-button-on" /> : null}
          </Row>
          {p.studentStatus === "verified"
            ? <Button label={t("removeStudent")} variant="onBrand" size="md" icon="close-circle-outline" loading={setStudent.isPending} onPress={() => setStudent.mutate({ checkinId: p.checkinId, verified: false })} />
            : <Button label={t("verifyStudent")} variant="onBrand" size="md" icon="school-outline" loading={setStudent.isPending} onPress={() => setStudent.mutate({ checkinId: p.checkinId, verified: true })} />}
          {p.session ? (
            <Button label={t("endFor")} icon="stop-circle-outline" loading={closeFor.isPending} onPress={() => closeFor.mutate({ checkinId: p.checkinId })} />
          ) : (
            <View style={{ gap: 10 }}>
              <Row style={{ flexWrap: "wrap" }} gap={8}>
                {spaces.map((s) => <Chip key={s.code} label={lang === "ar" ? s.nameAr : s.nameEn} selected={space === s.code} onPress={() => setSpace(s.code)} />)}
              </Row>
              {isAdmin ? <Chip label={t("overrideHours")} selected={override} icon={override ? "lock-open-outline" : "lock-closed-outline"} onPress={() => setOverride((v) => !v)} /> : null}
              <Button label={t("startFor")} icon="play-circle-outline" loading={openFor.isPending} onPress={() => openFor.mutate({ checkinId: p.checkinId, spaceCode: space, overrideHours: isAdmin && override })} />
            </View>
          )}
        </HeroCard>
      ) : null}

      <LiveFloor onOpen={setCode} onEnd={(checkinId) => closeFor.mutate({ checkinId })} ending={closeFor.isPending ? closeFor.variables?.checkinId ?? null : null} />

      <SectionTitle title={t("todayClassroom")} icon="school-outline" />
      {today.data?.bookings.length ? today.data.bookings.map((b) => (
        <Card key={b.id} style={{ paddingVertical: 12 }}>
          <Row style={{ justifyContent: "space-between" }}>
            <View style={{ gap: 2, flexShrink: 1 }}>
              <Text style={{ fontSize: 15, fontWeight: "800", color: c.foreground, textAlign: align }}>{b.name}</Text>
              <Text style={{ fontSize: 12.5, fontWeight: "800", color: c.primaryText, textAlign: align }}>{allSpaces.find((x) => x.code === b.spaceCode)?.[lang === "ar" ? "nameAr" : "nameEn"] ?? b.spaceCode}</Text>
              <Text style={{ fontSize: 13.5, color: c.muted, textAlign: align }}>{fmt(b.startsAt)} – {fmt(b.endsAt)}{b.note ? ` · ${b.note}` : ""}</Text>
            </View>
            <Button label={t("cancelBooking")} size="sm" variant="secondary" onPress={() => cancelBooking.mutate({ id: b.id })} />
          </Row>
        </Card>
      )) : <EmptyState icon="calendar-clear-outline" text={t("noneToday")} />}
    </Screen>
  );
}
