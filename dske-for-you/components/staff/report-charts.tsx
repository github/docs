import { useState } from "react";
import { Text, View, type LayoutChangeEvent } from "react-native";
import Svg, { G, Line, Rect } from "react-native-svg";

import { Row, useT } from "@/components/dske";
import { useColors } from "@/hooks/use-colors";

const HEIGHT = 150;
const useWidth = () => {
  const [width, setWidth] = useState(0);
  return { width, onLayout: (e: LayoutChangeEvent) => setWidth(Math.round(e.nativeEvent.layout.width)) };
};

/** Stacked daily revenue (cash under wallet). Time runs left → right in both languages, like a calendar strip. */
export function RevenueBars({ series }: { series: { date: string; cash: number; wallet: number; revenue: number }[] }) {
  const c = useColors();
  const { t, money } = useT();
  const { width, onLayout } = useWidth();
  const top = Math.max(1, ...series.map((d) => d.revenue));
  const slot = series.length ? width / series.length : 0;
  const bar = Math.max(3, Math.min(28, slot * 0.62));
  const every = series.length > 10 ? 5 : 1;
  const best = series.reduce((m, d) => (d.revenue > m.revenue ? d : m), series[0] ?? { date: "", revenue: 0 });
  return (
    <View style={{ gap: 8 }}>
      <View onLayout={onLayout} style={{ direction: "ltr", height: HEIGHT }} accessibilityRole="image" accessibilityLabel={`${t("dailyRevenue")}: ${money(series.reduce((s, d) => s + d.revenue, 0))}`}>
        {width > 0 ? (
          <Svg width={width} height={HEIGHT}>
            {[0.25, 0.5, 0.75].map((f) => <Line key={f} x1={0} x2={width} y1={HEIGHT * f} y2={HEIGHT * f} stroke={c.border} strokeWidth={1} strokeDasharray="3 5" />)}
            {series.map((d, i) => {
              const x = i * slot + (slot - bar) / 2;
              const cashH = (d.cash / top) * (HEIGHT - 6);
              const walletH = (d.wallet / top) * (HEIGHT - 6);
              const otherH = Math.max(0, ((d.revenue - d.cash - d.wallet) / top) * (HEIGHT - 6));
              return (
                <G key={d.date}>
                  <Rect x={x} y={HEIGHT - cashH} width={bar} height={cashH} rx={Math.min(4, bar / 2)} fill={d.date === best.date ? c.primaryDeep : c.primary} />
                  <Rect x={x} y={HEIGHT - cashH - walletH} width={bar} height={walletH} rx={Math.min(4, bar / 2)} fill={c.brand} />
                  {otherH > 0 ? <Rect x={x} y={HEIGHT - cashH - walletH - otherH} width={bar} height={otherH} fill={c.muted} /> : null}
                </G>
              );
            })}
          </Svg>
        ) : null}
      </View>
      <AxisLabels slot={slot} labels={series.map((d, i) => (i % every === 0 || i === series.length - 1 ? d.date.slice(8) : ""))} />
      <Row gap={14}>
        <Legend color={c.primary} label={t("legendCash")} />
        <Legend color={c.brand} label={t("legendWallet")} />
      </Row>
    </View>
  );
}

/** Axis labels centred under each slot; absolutely placed so narrow 30-day slots never wrap two-digit days. */
function AxisLabels({ slot, labels }: { slot: number; labels: string[] }) {
  const c = useColors();
  return (
    <View style={{ direction: "ltr", height: 16 }}>
      {labels.map((label, i) => label ? (
        <Text key={i} numberOfLines={1} style={{ position: "absolute", left: i * slot + slot / 2 - 16, width: 32, textAlign: "center", fontSize: 10.5, fontWeight: "700", color: c.muted }}>{label}</Text>
      ) : null)}
    </View>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  const c = useColors();
  return (
    <Row gap={6}>
      <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: color }} />
      <Text style={{ fontSize: 12.5, fontWeight: "700", color: c.foreground }}>{label}</Text>
    </Row>
  );
}

/** Average people per hour across business hours (08:00–22:00); the busiest hour is highlighted. */
export function PeakHours({ hours }: { hours: number[] }) {
  const c = useColors();
  const { t, align } = useT();
  const { width, onLayout } = useWidth();
  const range = hours.slice(8, 23);
  const top = Math.max(0.01, ...range);
  const busiest = range.indexOf(Math.max(...range)) + 8;
  const slot = width / range.length;
  const label = (h: number) => `${String(h).padStart(2, "0")}:00`;
  return (
    <View style={{ gap: 8 }}>
      <Text style={{ fontSize: 13.5, color: c.muted, textAlign: align }}>{range.some((v) => v > 0) ? t("busiestHour", { hour: label(busiest) }) : t("noData")}</Text>
      <View onLayout={onLayout} style={{ direction: "ltr", height: 96 }} accessibilityRole="image" accessibilityLabel={t("peakHoursTitle")}>
        {width > 0 ? (
          <Svg width={width} height={96}>
            {range.map((v, i) => {
              const h = Math.max(2, (v / top) * 90);
              return <Rect key={i} x={i * slot + slot * 0.18} y={96 - h} width={slot * 0.64} height={h} rx={3} fill={i + 8 === busiest && v > 0 ? c.primaryDeep : c.primarySoft} />;
            })}
          </Svg>
        ) : null}
      </View>
      <AxisLabels slot={slot} labels={range.map((_, i) => (i % 3 === 0 ? String(i + 8) : ""))} />
    </View>
  );
}

/** A KPI tile on the brand hero: label, big value, optional one-line note. */
export function Kpi({ label, value, note, tone }: { label: string; value: string; note?: string; tone?: "up" | "down" }) {
  const c = useColors();
  const { align } = useT();
  return (
    <View style={{ flexGrow: 1, flexBasis: "45%", alignSelf: "stretch", padding: 12, borderRadius: 16, backgroundColor: c.brandLine, gap: 2 }}>
      <Text style={{ color: c.onBrandMuted, fontSize: 12, fontWeight: "700", textAlign: align }}>{label}</Text>
      <Text style={{ color: c.onBrand, fontSize: 20, fontWeight: "900", textAlign: align }}>{value}</Text>
      {note ? <Text style={{ color: tone === "up" ? c.copperLight : c.onBrandMuted, fontSize: 12, fontWeight: "700", textAlign: align }}>{note}</Text> : null}
    </View>
  );
}
