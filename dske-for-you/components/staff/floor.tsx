import { useState } from "react";
import { Pressable, Text, View } from "react-native";

import { Badge, Button, Card, EmptyState, Field, Row, SectionTitle, useT } from "@/components/dske";
import { useColors } from "@/hooks/use-colors";
import { trpc } from "@/lib/trpc";
import { useCatalog } from "@/lib/workspace/use-account";

const timeOf = (d: Date | string, lang: string) => new Date(d).toLocaleTimeString(lang === "ar" ? "ar-EG-u-nu-latn" : "en-GB", { hour: "numeric", minute: "2-digit", timeZone: "Africa/Cairo" });

/** Everyone seated now, with the running amount. Tapping a row opens the profile; "End" closes the session. */
export function LiveFloor({ onOpen, onEnd, ending }: { onOpen: (code: string) => void; onEnd: (checkinId: string) => void; ending: string | null }) {
  const c = useColors();
  const { t, money, lang, align } = useT();
  const floor = trpc.workspace.staff.floor.useQuery(undefined, { refetchInterval: 30_000 });
  const spaces = useCatalog().data?.spaces ?? [];
  const name = (code: string) => { const s = spaces.find((x) => x.code === code); return s ? (lang === "ar" ? s.nameAr : s.nameEn) : code; };
  const rows = floor.data ?? [];
  const duration = (m: number) => (m >= 60 ? t("durationHM", { h: Math.floor(m / 60), m: m % 60 }) : t("minutesShort", { n: m }));
  return (
    <View style={{ gap: 10 }}>
      <SectionTitle title={t("floorTitle", { n: rows.length })} icon="radio-button-on" />
      {rows.length ? rows.map((r) => (
        <Card key={r.checkinId} style={{ paddingVertical: 12, gap: 8 }}>
          <Row style={{ justifyContent: "space-between" }}>
            <Pressable onPress={() => onOpen(r.code)} accessibilityRole="button" style={{ gap: 3, flexShrink: 1 }}>
              <Text style={{ fontSize: 15.5, fontWeight: "900", color: c.foreground, textAlign: align }}>{r.name}</Text>
              <Text style={{ fontSize: 13, color: c.muted, textAlign: align }}>{`${name(r.spaceCode)} · ${t("sinceTime", { time: timeOf(r.openedAt, lang) })}`}</Text>
            </Pressable>
            <Button label={t("endNow")} size="sm" variant="secondary" icon="stop-circle-outline" loading={ending === r.checkinId} onPress={() => onEnd(r.checkinId)} />
          </Row>
          <Row style={{ flexWrap: "wrap" }} gap={6}>
            <Badge label={duration(r.minutes)} tone="neutral" icon="time-outline" />
            {r.hasDayPass ? <Badge label={t("floorDayPass")} tone="success" icon="ticket-outline" /> : <Badge label={t("amountNow", { amount: money(r.amountNow) })} tone="warning" icon="hourglass-outline" />}
            {r.customerType === "student" ? <Badge label={t("studentVerified")} tone="info" icon="school-outline" /> : null}
          </Row>
        </Card>
      )) : <EmptyState icon="cafe-outline" text={t("floorEmpty")} />}
    </View>
  );
}

/** Find a customer without their QR: name or mobile in any common format. */
export function CustomerSearch({ onPick }: { onPick: (code: string) => void }) {
  const c = useColors();
  const { t, align } = useT();
  const [q, setQ] = useState("");
  const term = q.trim();
  const results = trpc.workspace.staff.search.useQuery({ q: term }, { enabled: term.length >= 2, placeholderData: (prev) => prev });
  const rows = term.length >= 2 ? results.data ?? [] : [];
  return (
    <Card>
      <Field label={t("searchCustomers")} value={q} onChangeText={setQ} placeholder="Mona · 010…" />
      {term.length >= 2 && !results.isFetching && !rows.length ? <Text style={{ fontSize: 13.5, color: c.muted, textAlign: align }}>{t("noMatches")}</Text> : null}
      {rows.map((r) => (
        <Pressable key={r.code} onPress={() => { onPick(r.code); setQ(""); }} accessibilityRole="button"
          style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10, paddingVertical: 10, borderTopWidth: 1, borderColor: c.border, opacity: pressed ? 0.7 : 1 })}>
          <View style={{ gap: 2, flexShrink: 1 }}>
            <Text style={{ fontSize: 15, fontWeight: "800", color: c.foreground, textAlign: align }}>{r.name}</Text>
            <Text selectable style={{ fontSize: 13, color: c.muted, textAlign: align }}>{r.phone ?? r.whatsapp ?? "—"}</Text>
          </View>
          <Row gap={6}>
            {r.inSpace ? <Badge label={t("inSpace")} tone="success" icon="radio-button-on" /> : null}
            <Badge label={t("openProfile")} tone="info" icon="chevron-forward" />
          </Row>
        </Pressable>
      ))}
    </Card>
  );
}
