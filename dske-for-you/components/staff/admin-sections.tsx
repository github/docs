import { useState } from "react";
import { Text, View } from "react-native";

import { Badge, Button, Card, Chip, EmptyState, Field, HeroCard, IconButton, Row, SectionTitle, useT, type Tone } from "@/components/dske";
import { useColors } from "@/hooks/use-colors";
import { trpc } from "@/lib/trpc";
import type { CopyKey } from "@/lib/workspace/i18n";

type Alert = { id: number; kind: string; severity: "info" | "warn" | "critical"; payload: Record<string, unknown>; createdAt: Date | string };
const SEVERITY: Record<Alert["severity"], Tone> = { info: "info", warn: "warning", critical: "error" };

export function AlertsSection({ alerts, onAck, acking }: { alerts: Alert[]; onAck: (id: number) => void; acking: number | null }) {
  const c = useColors();
  const { t, money, lang, align } = useT();
  return (
    <View style={{ gap: 10 }}>
      <SectionTitle title={`${t("alertsTitle")} · ${alerts.length}`} icon="notifications-outline" />
      {alerts.length ? alerts.map((a) => {
        const label = `alert_${a.kind}` as CopyKey;
        const total = typeof a.payload.total === "number" ? money(a.payload.total) : null;
        return (
          <Card key={a.id} style={{ paddingVertical: 12, gap: 8, borderColor: a.severity === "critical" ? c.error : c.border }}>
            <Row style={{ justifyContent: "space-between" }}>
              <View style={{ gap: 6, flexShrink: 1 }}>
                <Badge label={t(label)} tone={SEVERITY[a.severity]} icon={a.severity === "info" ? "information-circle" : "warning"} />
                <Text style={{ fontSize: 13.5, color: c.foreground, textAlign: align }}>
                  {[new Date(a.createdAt).toLocaleTimeString(lang === "ar" ? "ar-EG-u-nu-latn" : "en-GB", { hour: "numeric", minute: "2-digit", timeZone: "Africa/Cairo" }), total, a.payload.reason ? String(a.payload.reason) : null, a.payload.via === "manual" ? t("manualFlag") : null].filter(Boolean).join(" · ")}
                </Text>
              </View>
              <IconButton icon="checkmark-done" label={t("markReviewed")} onPress={() => onAck(a.id)} active={acking === a.id} />
            </Row>
          </Card>
        );
      }) : <EmptyState icon="shield-checkmark-outline" text={t("alertsEmpty")} />}
    </View>
  );
}

type Day = { revenue: number; byMethod: { method: string; total: number; count: number }[]; orders: number };
export function RevenueHero({ day, pendingPayments, openOrders }: { day: Day; pendingPayments: number; openOrders: number }) {
  const c = useColors();
  const { t, money, align } = useT();
  const stat = (label: string, value: string) => (
    <View style={{ flex: 1, padding: 12, borderRadius: 16, backgroundColor: c.brandLine, gap: 2 }}>
      <Text style={{ color: c.onBrandMuted, fontSize: 12, fontWeight: "700" }}>{label}</Text>
      <Text style={{ color: c.onBrand, fontSize: 20, fontWeight: "900" }}>{value}</Text>
    </View>
  );
  return (
    <HeroCard>
      <Text style={{ color: c.onBrandMuted, fontSize: 13, fontWeight: "800", textAlign: align }}>{t("revenueToday")}</Text>
      <Text style={{ color: c.copperLight, fontSize: 44, lineHeight: 52, fontWeight: "900", textAlign: align }}>{money(day.revenue)}</Text>
      <Row style={{ flexWrap: "wrap" }}>
        {day.byMethod.map((m) => <Badge key={m.method} label={`${m.method === "cash" ? t("viaCash") : t("viaWallet")} · ${money(m.total)} (${m.count})`} tone="info" />)}
      </Row>
      <Row>{stat(t("pendingPayments"), String(pendingPayments))}{stat(t("openOrders"), String(openOrders))}</Row>
    </HeroCard>
  );
}

type Space = { code: string; nameAr: string; nameEn: string; capacity: number | null; occupied: number };
export function OccupancySection({ spaces, onSave, saving }: { spaces: Space[]; onSave: (code: string, capacity: number | null) => void; saving: boolean }) {
  const c = useColors();
  const { t, lang, align } = useT();
  const [edit, setEdit] = useState<Record<string, string>>({});
  return (
    <Card>
      <SectionTitle title={t("occupancy")} icon="people-outline" />
      {spaces.map((s) => {
        const pct = s.capacity ? Math.min(1, s.occupied / s.capacity) : 0;
        const value = edit[s.code] ?? (s.capacity == null ? "" : String(s.capacity));
        return (
          <View key={s.code} style={{ gap: 8, paddingVertical: 8, borderTopWidth: 1, borderColor: c.border }}>
            <Row style={{ justifyContent: "space-between" }}>
              <Text style={{ fontSize: 15, fontWeight: "800", color: c.foreground, textAlign: align, flexShrink: 1 }}>{lang === "ar" ? s.nameAr : s.nameEn}</Text>
              <Text style={{ fontSize: 14, fontWeight: "900", color: c.foreground }}>{s.occupied}{s.capacity != null ? ` / ${s.capacity}` : ""}</Text>
            </Row>
            {s.capacity != null ? <View style={{ height: 8, borderRadius: 4, backgroundColor: c.surfaceAlt }}><View style={{ width: `${Math.round(pct * 100)}%`, height: 8, borderRadius: 4, backgroundColor: pct >= 1 ? c.error : c.primary }} /></View> : null}
            <Row style={{ alignItems: "flex-end" }}>
              <View style={{ flex: 1 }}><Field label={t("capacity")} value={value} onChangeText={(v) => setEdit((e) => ({ ...e, [s.code]: v.replace(/[^0-9]/g, "") }))} keyboardType="number-pad" placeholder={t("unlimited")} ltr /></View>
              <Button label={t("save")} size="md" variant="secondary" loading={saving} disabled={edit[s.code] === undefined} onPress={() => onSave(s.code, value ? Number(value) : null)} style={{ marginBottom: 1 }} />
            </Row>
          </View>
        );
      })}
    </Card>
  );
}

export function MenuPricesSection({ onError }: { onError: (e: unknown) => void }) {
  const c = useColors();
  const { t, lang, align } = useT();
  const menu = trpc.workspace.admin.menu.useQuery();
  const utils = trpc.useUtils();
  const [prices, setPrices] = useState<Record<string, string>>({});
  const save = trpc.workspace.admin.setMenuItem.useMutation({ onSuccess: () => { void utils.workspace.admin.menu.invalidate(); void utils.workspace.catalog.invalidate(); }, onError });
  return (
    <Card>
      <SectionTitle title={t("menuPrices")} icon="cafe-outline" />
      {(menu.data ?? []).map((m) => (
        <Row key={m.code} style={{ paddingVertical: 6, borderTopWidth: 1, borderColor: c.border, alignItems: "flex-end" }}>
          <View style={{ flex: 1, gap: 6 }}>
            <Text style={{ fontSize: 14, fontWeight: "800", color: m.active ? c.foreground : c.muted, textAlign: align }}>{lang === "ar" ? m.nameAr : m.nameEn}</Text>
            <Chip label={m.active ? t("open") : t("hidden")} selected={m.active} onPress={() => save.mutate({ code: m.code, active: !m.active })} />
          </View>
          <View style={{ width: 110 }}><Field label="EGP" value={prices[m.code] ?? String(m.price)} onChangeText={(v) => setPrices((p) => ({ ...p, [m.code]: v.replace(/[^0-9.]/g, "") }))} keyboardType="decimal-pad" ltr /></View>
          <Button label={t("save")} size="md" variant="secondary" disabled={prices[m.code] === undefined || Number(prices[m.code]) === m.price} onPress={() => save.mutate({ code: m.code, price: Number(prices[m.code]) })} style={{ marginBottom: 1 }} />
        </Row>
      ))}
    </Card>
  );
}

/** Day summaries run on their own; forwarding important alerts to the owner is opt-in and needs the server's notification service. */
export function AutomationSection({ onError, onSaved }: { onError: (e: unknown) => void; onSaved: () => void }) {
  const c = useColors();
  const { t, align } = useT();
  const utils = trpc.useUtils();
  const status = trpc.workspace.admin.automation.useQuery();
  const toggle = trpc.workspace.admin.setOwnerPush.useMutation({ onSuccess: () => { onSaved(); void utils.workspace.admin.invalidate(); }, onError });
  const push = status.data?.ownerPush;
  return (
    <Card>
      <SectionTitle title={t("automationTitle")} icon="flash-outline" />
      <Row gap={8} style={{ alignItems: "flex-start" }}>
        <Badge label={t("ownerPushOn")} tone="success" icon="checkmark-circle" />
        <Text style={{ flex: 1, fontSize: 13.5, color: c.foreground, textAlign: align }}>{t("autoSummary")}</Text>
      </Row>
      <View style={{ gap: 8, paddingTop: 10, borderTopWidth: 1, borderColor: c.border }}>
        <Row style={{ justifyContent: "space-between" }}>
          <Text style={{ flex: 1, fontSize: 15, fontWeight: "800", color: c.foreground, textAlign: align }}>{t("ownerPush")}</Text>
          {push ? <Badge label={push.enabled ? t("ownerPushOn") : t("ownerPushOff")} tone={push.enabled ? "success" : "neutral"} /> : null}
        </Row>
        <Text style={{ fontSize: 12.5, color: c.muted, textAlign: align }}>{push && !push.configured ? t("ownerPushNotConfigured") : t("ownerPushHint")}</Text>
        {push ? (
          <Button label={push.enabled ? t("turnOff") : t("turnOn")} size="md" variant={push.enabled ? "secondary" : "primary"} icon={push.enabled ? "notifications-off-outline" : "notifications-outline"}
            disabled={!push.enabled && !push.configured} loading={toggle.isPending} onPress={() => toggle.mutate({ on: !push.enabled })} />
        ) : null}
      </View>
    </Card>
  );
}
