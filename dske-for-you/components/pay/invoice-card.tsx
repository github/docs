import { useEffect, useState } from "react";
import { Text, View } from "react-native";

import { Badge, HeroCard, Row, useT, type Tone } from "@/components/dske";
import { useColors } from "@/hooks/use-colors";

export type InvoiceLine = { kind: string; labelAr: string; labelEn: string; amount: number };
export type Invoice = { checkoutId: string; method: "cash" | "wallet"; status: string; total: number; lines: InvoiceLine[]; expiresAt: Date | string | null; walletReceiver: string | null; senderPhone: string | null; transferRef: string | null };

export const STATUS_TONE: Record<string, Tone> = { awaiting_cash: "warning", awaiting_transfer: "warning", transfer_submitted: "info", paid: "success", expired: "neutral", cancelled: "neutral" };

/** Seconds left until `at`, ticking every second. */
export function useCountdown(at: Date | string | null | undefined) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  return at ? Math.max(0, Math.floor((new Date(at).getTime() - now) / 1000)) : 0;
}

export function InvoiceCard({ invoice }: { invoice: Invoice }) {
  const c = useColors();
  const { t, money, lang, align } = useT();
  return (
    <HeroCard>
      <Row style={{ justifyContent: "space-between" }}>
        <Text style={{ color: c.onBrandMuted, fontSize: 13, fontWeight: "800" }}>{t("invoice")} · {invoice.method === "cash" ? t("methodCash") : t("methodWallet")}</Text>
        <Badge label={t(`st_${invoice.status}` as "st_paid")} tone={STATUS_TONE[invoice.status] ?? "neutral"} />
      </Row>
      <View style={{ gap: 2 }}>
        <Text style={{ color: c.onBrandMuted, fontSize: 13, fontWeight: "700", textAlign: align }}>{t("total")}</Text>
        <Text style={{ color: c.onBrand, fontSize: 44, lineHeight: 52, fontWeight: "900", textAlign: align }}>{money(invoice.total)}</Text>
      </View>
      <View style={{ gap: 8, borderTopWidth: 1, borderColor: c.brandLine, paddingTop: 12 }}>
        {invoice.lines.map((line, i) => (
          <Row key={`${line.kind}-${i}`} style={{ justifyContent: "space-between" }}>
            <Text style={{ flex: 1, color: c.onBrandMuted, fontSize: 14, textAlign: align }}>{lang === "ar" ? line.labelAr : line.labelEn}</Text>
            <Text style={{ color: c.onBrand, fontSize: 14, fontWeight: "800" }}>{money(line.amount)}</Text>
          </Row>
        ))}
      </View>
    </HeroCard>
  );
}
