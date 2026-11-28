import { useEffect, useState } from "react";
import { Text, View } from "react-native";

import { Badge, Button, ConfirmSheet, HeroCard, Row, useT } from "@/components/dske";
import { useColors } from "@/hooks/use-colors";
import { PRICING_RULES, type CustomerType } from "@/lib/workspace/data";
import { findRule, liveEstimate } from "@/lib/workspace/pricing";
import { formatClock } from "@/lib/workspace/utils";

export type ActiveSession = { spaceCode: string; openedAt: Date | string; customerType: CustomerType; alreadyChargedToday: number; hasDayPass: boolean; autoCloseAt: Date | string };

/** Live timer + cost for the running session. The amount is a mirror; the server prices the close. */
export function SessionHero({ session, spaceName, onEnd, ending }: { session: ActiveSession; spaceName: string; onEnd: () => void; ending: boolean }) {
  const c = useColors();
  const { t, money, align, lang } = useT();
  const [now, setNow] = useState(() => new Date());
  const [confirm, setConfirm] = useState(false);
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const opened = new Date(session.openedAt);
  const estimate = liveEstimate(PRICING_RULES, session.spaceCode, session.customerType, opened, now, session.alreadyChargedToday, 0, session.hasDayPass);
  const cap = findRule(PRICING_RULES, session.spaceCode, session.customerType).dayCap;
  const used = cap ? Math.min(1, (session.alreadyChargedToday + estimate.amount) / cap) : 0;
  const closeAt = new Date(session.autoCloseAt).toLocaleTimeString(lang === "ar" ? "ar-EG-u-nu-latn" : "en-US", { hour: "numeric", minute: "2-digit", timeZone: "Africa/Cairo" });

  return (
    <HeroCard>
      <Row style={{ justifyContent: "space-between" }}>
        <Badge label={t("sessionRunning")} tone="success" icon="radio-button-on" />
        <Text style={{ color: c.onBrandMuted, fontSize: 13, fontWeight: "700" }}>{spaceName}</Text>
      </Row>
      <View style={{ gap: 2 }}>
        <Text style={{ color: c.onBrandMuted, fontSize: 13, fontWeight: "700", textAlign: align }}>{t("elapsed")}</Text>
        <Text accessibilityLiveRegion="polite" style={{ color: c.onBrand, fontSize: 52, lineHeight: 60, fontWeight: "900", letterSpacing: 1, fontVariant: ["tabular-nums"], textAlign: align }}>{formatClock(now.getTime() - opened.getTime())}</Text>
      </View>
      <Row style={{ justifyContent: "space-between", alignItems: "flex-end" }}>
        <View style={{ gap: 2 }}>
          <Text style={{ color: c.onBrandMuted, fontSize: 13, fontWeight: "700" }}>{t("costNow")}</Text>
          <Text style={{ color: c.copperLight, fontSize: 30, fontWeight: "900" }}>{money(estimate.amount)}</Text>
        </View>
        <Text style={{ color: c.onBrandMuted, fontSize: 13, fontWeight: "700" }}>{t("minutesShort", { n: estimate.billedMinutes })}</Text>
      </Row>
      {session.hasDayPass ? (
        <Badge label={t("dayPassActive")} tone="info" icon="sunny" />
      ) : cap ? (
        <View style={{ gap: 6 }}>
          <View style={{ height: 8, borderRadius: 4, backgroundColor: c.brandLine, overflow: "hidden" }}>
            <View style={{ width: `${Math.round(used * 100)}%`, height: 8, borderRadius: 4, backgroundColor: c.primary }} />
          </View>
          <Text style={{ color: c.onBrandMuted, fontSize: 12, fontWeight: "600", textAlign: align }}>{t("capProgress", { amount: money(cap) })}</Text>
        </View>
      ) : null}
      <Text style={{ color: c.onBrandMuted, fontSize: 12, textAlign: align }}>{t("autoClose", { time: closeAt })}</Text>
      <Button label={t("endSession")} icon="stop-circle-outline" variant="onBrand" onPress={() => setConfirm(true)} loading={ending} />
      <ConfirmSheet
        visible={confirm}
        title={t("endConfirmTitle")}
        body={t("endConfirmBody")}
        confirmLabel={t("endSession")}
        cancelLabel={t("cancel")}
        loading={ending}
        onCancel={() => setConfirm(false)}
        onConfirm={() => { setConfirm(false); onEnd(); }}
      />
    </HeroCard>
  );
}
