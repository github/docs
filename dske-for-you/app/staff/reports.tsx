import { useState } from "react";
import { Text, View } from "react-native";

import { Card, EmptyState, Header, HeroCard, Loading, Notice, Row, Screen, SectionTitle, Segmented, useT } from "@/components/dske";
import { Kpi, PeakHours, RevenueBars } from "@/components/staff/report-charts";
import { StaffGate } from "@/components/staff/gate";
import { useColors } from "@/hooks/use-colors";
import { trpc } from "@/lib/trpc";
import { useCatalog } from "@/lib/workspace/use-account";

type Period = "7" | "30";

function Reports() {
  const c = useColors();
  const { t, money, err, lang, align } = useT();
  const [period, setPeriod] = useState<Period>("7");
  const report = trpc.workspace.admin.reports.useQuery({ days: period === "7" ? 7 : 30 }, { refetchInterval: 60_000 });
  const spaces = useCatalog().data?.spaces ?? [];
  const spaceName = (code: string) => { const s = spaces.find((x) => x.code === code); return s ? (lang === "ar" ? s.nameAr : s.nameEn) : code; };
  const r = report.data;
  const g = r?.totals.growth;

  return (
    <Screen onRefresh={() => void report.refetch()} refreshing={report.isRefetching}>
      <Header title={t("tabReports")} caption={t("reportsCaption")} />
      <Segmented<Period> value={period} onChange={setPeriod} options={[{ value: "7", label: t("last7"), icon: "calendar-outline" }, { value: "30", label: t("last30"), icon: "calendar-number-outline" }]} />
      {report.error ? <Notice text={err(report.error)} tone="error" action={t("retry")} onAction={() => void report.refetch()} /> : null}
      {!r ? <Loading text={t("loading")} /> : (
        <>
          <HeroCard>
            <Text style={{ color: c.onBrandMuted, fontSize: 13, fontWeight: "800", textAlign: align }}>{`${t("revenuePeriod")} · ${r.from} → ${r.to}`}</Text>
            <Text style={{ color: c.copperLight, fontSize: 44, lineHeight: 52, fontWeight: "900", textAlign: align }}>{money(r.totals.revenue)}</Text>
            <Text style={{ color: c.onBrand, fontSize: 13.5, fontWeight: "700", textAlign: align }}>
              {g == null ? t("noPrevious") : t("vsPrevious", { pct: `${g > 0 ? "+" : ""}${g}` })}
            </Text>
            <Row style={{ flexWrap: "wrap" }} gap={8}>
              <Kpi label={t("sessionsCount")} value={String(r.totals.sessions)} note={t("minutesShort", { n: r.totals.avgMinutes })} />
              <Kpi label={t("ordersCount")} value={String(r.totals.orders)} note={t("perDay", { n: Math.round((r.totals.orders / r.days) * 10) / 10 })} />
              <Kpi label={t("avgTicket")} value={money(r.totals.avgTicket)} note={t("billsCount", { n: r.totals.paidTickets })} />
              <Kpi label={t("customersCount")} value={String(r.totals.customers)} note={t("newVsReturning", { fresh: r.totals.newCustomers, back: r.totals.returningCustomers })} tone={r.totals.newCustomers > 0 ? "up" : undefined} />
            </Row>
          </HeroCard>

          <Card>
            <SectionTitle title={t("dailyRevenue")} icon="bar-chart-outline" />
            {r.totals.revenue > 0 ? <RevenueBars series={r.series} /> : <EmptyState icon="bar-chart-outline" text={t("noData")} />}
          </Card>

          <Card>
            <SectionTitle title={t("peakHoursTitle")} icon="time-outline" />
            <Text style={{ fontSize: 12.5, color: c.muted, textAlign: align }}>{t("peakHint")}</Text>
            <PeakHours hours={r.peakHours} />
          </Card>

          <Card>
            <SectionTitle title={t("topItems")} icon="cafe-outline" />
            {r.topItems.length ? r.topItems.map((item, i) => (
              <Row key={item.code} style={{ justifyContent: "space-between", paddingVertical: 6, borderTopWidth: i ? 1 : 0, borderColor: c.border }}>
                <Row gap={10} style={{ flexShrink: 1 }}>
                  <View style={{ width: 26, height: 26, borderRadius: 13, alignItems: "center", justifyContent: "center", backgroundColor: i === 0 ? c.primary : c.surfaceAlt }}>
                    <Text style={{ fontSize: 13, fontWeight: "900", color: i === 0 ? c.onPrimary : c.foreground }}>{i + 1}</Text>
                  </View>
                  <Text style={{ fontSize: 15, fontWeight: "800", color: c.foreground, flexShrink: 1, textAlign: align }}>{lang === "ar" ? item.nameAr : item.nameEn}</Text>
                </Row>
                <Text style={{ fontSize: 13.5, fontWeight: "700", color: c.muted }}>{`${t("soldTimes", { n: item.quantity })} · ${money(item.revenue)}`}</Text>
              </Row>
            )) : <EmptyState icon="cafe-outline" text={t("noData")} />}
          </Card>

          <Card>
            <SectionTitle title={t("bySpace")} icon="business-outline" />
            {r.bySpace.length ? r.bySpace.map((s, i) => {
              const share = r.bySpace[0].billed ? s.billed / r.bySpace[0].billed : 0;
              return (
                <View key={s.spaceCode} style={{ gap: 6, paddingVertical: 6, borderTopWidth: i ? 1 : 0, borderColor: c.border }}>
                  <Row style={{ justifyContent: "space-between" }}>
                    <Text style={{ fontSize: 15, fontWeight: "800", color: c.foreground, flexShrink: 1, textAlign: align }}>{spaceName(s.spaceCode)}</Text>
                    <Text style={{ fontSize: 14, fontWeight: "900", color: c.foreground }}>{money(s.billed)}</Text>
                  </Row>
                  <View style={{ height: 8, borderRadius: 4, backgroundColor: c.surfaceAlt }}><View style={{ width: `${Math.max(4, Math.round(share * 100))}%`, height: 8, borderRadius: 4, backgroundColor: c.primary }} /></View>
                  <Text style={{ fontSize: 12.5, color: c.muted, textAlign: align }}>{`${t("sessionsCount")}: ${s.sessions} · ${t("minutesShort", { n: s.minutes })}`}</Text>
                </View>
              );
            }) : <EmptyState icon="business-outline" text={t("noData")} />}
          </Card>
        </>
      )}
    </Screen>
  );
}

export default function ReportsScreen() {
  return <StaffGate admin><Reports /></StaffGate>;
}
