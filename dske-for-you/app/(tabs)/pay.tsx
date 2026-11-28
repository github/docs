import { useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { Platform, Text, View } from "react-native";

import { Badge, Button, Card, Chip, ConfirmSheet, EmptyState, Field, Header, Loading, Notice, QrCode, Row, Screen, Segmented, SectionTitle, useFlash, useT } from "@/components/dske";
import { InvoiceCard, STATUS_TONE, useCountdown, type Invoice } from "@/components/pay/invoice-card";
import { useColors } from "@/hooks/use-colors";
import { trpc } from "@/lib/trpc";
import { DAY_PASS_SPACES, PRICING_RULES, type DayPassSpace } from "@/lib/workspace/data";
import { dayPassPrice } from "@/lib/workspace/pricing";
import { useAccount, useCatalog, useDashboard } from "@/lib/workspace/use-account";

const OPEN = ["awaiting_cash", "awaiting_transfer", "transfer_submitted"];

export default function PayScreen() {
  const c = useColors();
  const { t, money, err, lang, align } = useT();
  const params = useLocalSearchParams<{ dayPass?: string }>();
  const account = useAccount();
  const catalog = useCatalog();
  const dash = useDashboard(!!account.user, 5_000);
  const utils = trpc.useUtils();
  const { flash, show } = useFlash(6000);
  const [method, setMethod] = useState<"cash" | "wallet">("cash");
  const [pass, setPass] = useState<DayPassSpace | null>(DAY_PASS_SPACES.includes(params.dayPass as DayPassSpace) ? (params.dayPass as DayPassSpace) : null);
  const [qr, setQr] = useState<{ checkoutId: string; payload: string; expiresAt: Date } | null>(null);
  const [phone, setPhone] = useState("");
  const [reference, setReference] = useState("");
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [copied, setCopied] = useState(false);
  const refresh = () => utils.workspace.me.invalidate();

  // A new ?dayPass= from Home preselects that pass (derived during render, no effect).
  const [seenParam, setSeenParam] = useState(params.dayPass);
  if (params.dayPass !== seenParam) {
    setSeenParam(params.dayPass);
    if (DAY_PASS_SPACES.includes(params.dayPass as DayPassSpace)) setPass(params.dayPass as DayPassSpace);
  }

  const me = dash.data;
  const active = (me?.checkouts.find((ch) => OPEN.includes(ch.status)) ?? null) as Invoice | null;
  const lastStatus = useRef<string | null>(null);
  useEffect(() => {
    const latest = me?.checkouts[0];
    if (latest && lastStatus.current && OPEN.includes(lastStatus.current) && latest.status === "paid") show(t("paidSuccess"));
    lastStatus.current = latest?.status ?? null;
  }, [me?.checkouts, show, t]);

  const create = trpc.workspace.createCheckout.useMutation({
    onSuccess: (r) => { if (r.qrPayload) setQr({ checkoutId: r.checkoutId, payload: r.qrPayload, expiresAt: new Date(r.expiresAt) }); setPass(null); void refresh(); },
    onError: (e) => show(err(e), "error"),
  });
  const rotate = trpc.workspace.rotateCashQr.useMutation({
    onSuccess: (r, v) => setQr({ checkoutId: v.checkoutId, payload: r.qrPayload, expiresAt: new Date(r.expiresAt) }),
    onError: (e) => { show(err(e), "error"); void refresh(); },
  });
  const cancel = trpc.workspace.cancelCheckout.useMutation({ onSuccess: () => { setQr(null); setConfirmCancel(false); void refresh(); }, onError: (e) => show(err(e), "error") });
  const submit = trpc.workspace.submitTransfer.useMutation({
    onSuccess: () => { show(t("transferSent")); setPhone(""); setReference(""); void refresh(); },
    onError: (e) => show(err(e), "error"),
  });

  const qrForActive = active && qr?.checkoutId === active.checkoutId ? qr : null;
  const secondsLeft = useCountdown(qrForActive?.expiresAt ?? active?.expiresAt);
  const passPrice = pass && me ? dayPassPrice(PRICING_RULES, pass, me.priceType) ?? 0 : 0;
  const preview = (me?.dues.total ?? 0) + passPrice;
  const spaces = catalog.data?.spaces ?? [];
  const spaceName = (code: string) => { const s = spaces.find((x) => x.code === code); return s ? (lang === "ar" ? s.nameAr : s.nameEn) : code; };
  const mmss = `${Math.floor(secondsLeft / 60)}:${String(secondsLeft % 60).padStart(2, "0")}`;
  const canCopy = Platform.OS === "web" && typeof navigator !== "undefined" && !!navigator.clipboard;
  const history = useMemo(() => (me?.checkouts ?? []).filter((ch) => !OPEN.includes(ch.status)).slice(0, 5), [me?.checkouts]);

  if (!account.user) {
    return (
      <Screen>
        <Header title={t("tabPay")} subtitle={t("paySubtitle")} />
        <Notice text={t("signInBody")} tone="info" action={t("signIn")} onAction={() => void account.signIn()} />
      </Screen>
    );
  }

  return (
    <Screen onRefresh={() => void dash.refetch()} refreshing={dash.isRefetching}>
      <Header title={t("tabPay")} subtitle={t("paySubtitle")} />
      {flash ? <Notice text={flash.text} tone={flash.tone} /> : null}
      {dash.error ? <Notice text={err(dash.error)} tone="error" action={t("retry")} onAction={() => void dash.refetch()} /> : null}
      {!me ? <Loading text={t("loading")} /> : active ? (
        <>
          <InvoiceCard invoice={active} />
          {active.status === "awaiting_cash" ? (
            <Card style={{ alignItems: "center", gap: 14 }}>
              <SectionTitle title={t("cashQrTitle")} icon="qr-code-outline" />
              <Text style={{ fontSize: 14, color: c.muted, textAlign: "center" }}>{t("cashQrHint")}</Text>
              {qrForActive && secondsLeft > 0 ? (
                <>
                  <QrCode value={qrForActive.payload} label={t("cashQrTitle")} />
                  <Badge label={t("validFor", { time: mmss })} tone={secondsLeft < 60 ? "warning" : "info"} icon="time-outline" />
                </>
              ) : null}
              <Button label={qrForActive && secondsLeft > 0 ? t("newCode") : t("showPayCode")} icon="refresh" variant={qrForActive && secondsLeft > 0 ? "secondary" : "primary"} loading={rotate.isPending} onPress={() => rotate.mutate({ checkoutId: active.checkoutId })} style={{ alignSelf: "stretch" }} />
            </Card>
          ) : null}
          {active.status === "awaiting_transfer" && active.walletReceiver ? (
            <Card>
              <SectionTitle title={t("walletTo")} icon="phone-portrait-outline" />
              <View style={{ alignItems: "center", gap: 8, paddingVertical: 6 }}>
                <Text selectable style={{ fontSize: 32, fontWeight: "900", color: c.primaryText, letterSpacing: 2, fontVariant: ["tabular-nums"] }}>{active.walletReceiver}</Text>
                <Text style={{ fontSize: 18, fontWeight: "900", color: c.foreground }}>{money(active.total)}</Text>
                {canCopy ? <Button label={copied ? t("copied") : t("copy")} icon="copy-outline" size="sm" variant="ghost" onPress={() => { void navigator.clipboard.writeText(active.walletReceiver!); setCopied(true); }} /> : null}
              </View>
              <Text style={{ fontSize: 13, lineHeight: 20, color: c.muted, textAlign: align }}>{t("walletSteps")}</Text>
              <Field label={t("senderPhone")} value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="01XXXXXXXXX" ltr />
              <Field label={t("reference")} value={reference} onChangeText={setReference} autoCapitalize="characters" placeholder="TX123456" ltr />
              <Button label={t("submitTransfer")} icon="checkmark-done" loading={submit.isPending} disabled={!phone.trim() || !reference.trim()} onPress={() => submit.mutate({ checkoutId: active.checkoutId, senderPhone: phone, reference })} />
            </Card>
          ) : null}
          {active.status === "transfer_submitted" ? (
            <Notice text={`${t("st_transfer_submitted")} — ${t("fromNumber", { phone: active.senderPhone ?? "" })} · ${t("refLabel", { ref: active.transferRef ?? "" })}`} tone="info" />
          ) : (
            <Button label={t("cancelInvoice")} variant="secondary" icon="close-circle-outline" onPress={() => setConfirmCancel(true)} />
          )}
          <ConfirmSheet visible={confirmCancel} title={t("cancelInvoice")} confirmLabel={t("cancelInvoice")} cancelLabel={t("back")} danger loading={cancel.isPending}
            onCancel={() => setConfirmCancel(false)} onConfirm={() => cancel.mutate({ checkoutId: active.checkoutId })} />
        </>
      ) : (
        <>
          <Card tone={me.dues.total > 0 ? "accent" : "surface"}>
            <Text style={{ fontSize: 13, fontWeight: "800", color: c.primaryText, textAlign: align }}>{t("amountDue")}</Text>
            <Text style={{ fontSize: 34, fontWeight: "900", color: c.foreground, textAlign: align }}>{money(me.dues.total)}</Text>
            {me.dues.total === 0 ? <Text style={{ fontSize: 14, color: c.muted, textAlign: align }}>{t("noDues")}</Text> : null}
          </Card>
          <SectionTitle title={t("addDayPass")} icon="sunny-outline" />
          <Row style={{ flexWrap: "wrap" }}>
            {DAY_PASS_SPACES.map((code) => {
              const price = dayPassPrice(PRICING_RULES, code, me.priceType);
              const owned = me.dayPasses.some((p) => p.spaceCode === code);
              return <Chip key={code} label={`${spaceName(code)} · ${price != null ? money(price) : "—"}`} selected={pass === code} disabled={owned} icon={owned ? "checkmark-circle" : "sunny-outline"} onPress={() => setPass(pass === code ? null : code)} />;
            })}
          </Row>
          <SectionTitle title={t("method")} icon="card-outline" />
          <Segmented value={method} onChange={setMethod} options={[{ value: "cash", label: t("methodCash"), icon: "cash-outline" }, { value: "wallet", label: t("methodWallet"), icon: "phone-portrait-outline" }]} />
          <Row style={{ justifyContent: "space-between", paddingHorizontal: 4 }}>
            <Text style={{ fontSize: 15, fontWeight: "700", color: c.muted }}>{t("total")}</Text>
            <Text style={{ fontSize: 24, fontWeight: "900", color: c.foreground }}>{money(preview)}</Text>
          </Row>
          <Button label={t("prepareInvoice")} icon="receipt-outline" disabled={preview <= 0} loading={create.isPending}
            onPress={() => create.mutate({ method, includeDues: true, ...(pass ? { dayPass: pass } : {}) })} />
        </>
      )}

      {history.length ? (
        <View style={{ gap: 10 }}>
          <SectionTitle title={t("recentInvoices")} icon="time-outline" />
          {history.map((h) => (
            <Card key={h.checkoutId} style={{ paddingVertical: 12 }}>
              <Row style={{ justifyContent: "space-between" }}>
                <Badge label={t(`st_${h.status}` as "st_paid")} tone={STATUS_TONE[h.status] ?? "neutral"} />
                <Text style={{ fontSize: 16, fontWeight: "900", color: c.foreground }}>{money(h.total)}</Text>
              </Row>
              <Text style={{ fontSize: 12.5, color: c.muted, textAlign: align }}>{new Date(h.createdAt).toLocaleString(lang === "ar" ? "ar-EG-u-nu-latn" : "en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Cairo" })} · {h.method === "cash" ? t("methodCash") : t("methodWallet")}</Text>
            </Card>
          ))}
        </View>
      ) : me && !active && me.dues.total === 0 ? <EmptyState icon="wallet-outline" text={t("noDues")} /> : null}
    </Screen>
  );
}
