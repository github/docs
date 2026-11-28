import { router } from "expo-router";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";

import { Badge, Button, Card, EmptyState, Field, Header, IconButton, Notice, Row, Screen, SectionTitle, useFlash, useT } from "@/components/dske";
import { InvoiceCard, type Invoice } from "@/components/pay/invoice-card";
import { Scanner } from "@/components/staff/scanner";
import { useColors } from "@/hooks/use-colors";
import { trpc } from "@/lib/trpc";
import { sameAmount } from "@/shared/workspace/checkout";
import { useAlertSound, useArrivals } from "@/components/staff/use-arrivals";
import { useWorkspace } from "@/lib/workspace/store";

type QueueItem = Invoice & { customer: { name: string; phone: string | null }; ageMinutes: number };

export default function DeskScreen() {
  const c = useColors();
  const { t, money, err, align } = useT();
  const utils = trpc.useUtils();
  const { flash, show } = useFlash(6000);
  const [typing, setTyping] = useState(false);
  const [selected, setSelected] = useState<{ item: QueueItem; qrPayload: string | null } | null>(null);
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const queue = trpc.workspace.staff.queue.useQuery(undefined, { refetchInterval: typing ? false : 10_000 });
  const { kitchenMuted, setKitchenMuted } = useWorkspace();
  const sound = useAlertSound(kitchenMuted);
  useArrivals(queue.data, (q) => `${q.checkoutId}:${q.status}`, (fresh) => { show(`${t("newPayment")} (${fresh.length})`, "info"); sound(); });

  const done = (text: string) => { show(text); setSelected(null); setAmount(""); setReason(""); void utils.workspace.staff.queue.invalidate(); };
  const onError = (e: unknown) => show(err(e), "error");
  const inspect = utils.workspace.staff.inspectQr;
  const [inspecting, setInspecting] = useState(false);
  const settleQr = trpc.workspace.staff.settleCash.useMutation({ onSuccess: () => done(t("confirmed")), onError });
  const settleManual = trpc.workspace.staff.settleCashManual.useMutation({ onSuccess: () => done(t("confirmed")), onError });
  const approve = trpc.workspace.staff.approveTransfer.useMutation({ onSuccess: () => done(t("confirmed")), onError });
  const reject = trpc.workspace.staff.rejectTransfer.useMutation({ onSuccess: () => done(t("st_awaiting_transfer")), onError });

  const onScan = async (code: string) => {
    setInspecting(true);
    try {
      const item = await inspect.fetch({ qrPayload: code });
      setSelected({ item: item as QueueItem, qrPayload: code });
      setAmount("");
    } catch (e) {
      onError(e);
    } finally {
      setInspecting(false);
    }
  };

  const item = selected?.item;
  const typed = Number(amount.replace(",", "."));
  const matches = !!item && amount.trim() !== "" && sameAmount(typed, item.total);
  const busy = settleQr.isPending || settleManual.isPending || approve.isPending || reject.isPending;

  return (
    <Screen onRefresh={() => void queue.refetch()} refreshing={queue.isRefetching}>
      <Header title={t("tabDesk")} caption={t("opsTitle")} action={<Row gap={8}><IconButton label={kitchenMuted ? t("unmute") : t("mute")} icon={kitchenMuted ? "volume-mute-outline" : "volume-high-outline"} active={kitchenMuted} onPress={() => setKitchenMuted(!kitchenMuted)} /><IconButton label={t("backToApp")} icon="arrow-undo-outline" onPress={() => router.replace("/(tabs)/profile")} /></Row>} />
      {flash ? <Notice text={flash.text} tone={flash.tone} /> : null}
      <Scanner title={t("scan")} hint={t("scanHint")} placeholder="DSKE-CASH/1:…" onCode={(code) => void onScan(code)} busy={inspecting} />

      {item ? (
        <View style={{ gap: 12 }}>
          <InvoiceCard invoice={item} />
          <Card>
            <Row style={{ justifyContent: "space-between" }}>
              <View style={{ gap: 2, flexShrink: 1 }}>
                <Text style={{ fontSize: 17, fontWeight: "900", color: c.foreground, textAlign: align }}>{item.customer.name}</Text>
                {item.customer.phone ? <Text selectable style={{ fontSize: 14, color: c.muted, textAlign: align }}>{item.customer.phone}</Text> : null}
              </View>
              <Badge label={t("minutesAgo", { n: item.ageMinutes })} tone="neutral" icon="time-outline" />
            </Row>
            {item.status === "transfer_submitted" ? (
              <>
                <Notice text={t("checkWallet")} tone="warning" />
                <Text selectable style={{ fontSize: 15, fontWeight: "800", color: c.foreground, textAlign: align }}>{t("fromNumber", { phone: item.senderPhone ?? "" })} · {t("refLabel", { ref: item.transferRef ?? "" })}</Text>
              </>
            ) : null}
            {item.status === "awaiting_cash" || item.status === "transfer_submitted" ? (
              <>
                <Field label={t("received")} value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder={item.total.toFixed(2)} ltr
                  onFocus={() => setTyping(true)} onBlur={() => setTyping(false)}
                  error={amount.trim() && !matches ? t("mustMatch", { amount: money(item.total) }) : null} />
                {item.status === "awaiting_cash" ? (
                  <>
                    {!selected?.qrPayload ? <Notice text={t("manualFlag")} tone="warning" /> : null}
                    <Button label={selected?.qrPayload ? t("settleCash") : t("settleManual")} icon="checkmark-circle" disabled={!matches} loading={busy}
                      onPress={() => selected?.qrPayload ? settleQr.mutate({ qrPayload: selected.qrPayload, receivedAmount: typed }) : settleManual.mutate({ checkoutId: item.checkoutId, receivedAmount: typed })} />
                  </>
                ) : (
                  <>
                    <Button label={t("approve")} icon="checkmark-done-circle" disabled={!matches} loading={approve.isPending} onPress={() => approve.mutate({ checkoutId: item.checkoutId, receivedAmount: typed })} />
                    <Field label={t("rejectReason")} value={reason} onChangeText={setReason} onFocus={() => setTyping(true)} onBlur={() => setTyping(false)} />
                    <Button label={t("reject")} variant="danger" icon="close-circle" disabled={reason.trim().length < 3} loading={reject.isPending} onPress={() => reject.mutate({ checkoutId: item.checkoutId, reason })} />
                  </>
                )}
              </>
            ) : <Badge label={t(`st_${item.status}` as "st_paid")} tone="neutral" />}
            <Button label={t("close")} variant="ghost" size="sm" onPress={() => setSelected(null)} />
          </Card>
        </View>
      ) : null}

      <SectionTitle title={`${t("queue")} · ${queue.data?.length ?? 0}`} icon="list-outline" action={t("refresh")} onAction={() => void queue.refetch()} />
      {queue.error ? <Notice text={err(queue.error)} tone="error" /> : null}
      {queue.data?.length ? queue.data.map((q) => (
        <Pressable key={q.checkoutId} onPress={() => { setSelected({ item: q as QueueItem, qrPayload: null }); setAmount(""); }} accessibilityRole="button" accessibilityLabel={`${q.customer.name} ${money(q.total)}`}>
          <Card style={{ paddingVertical: 14, borderColor: selected?.item.checkoutId === q.checkoutId ? c.primary : c.border }}>
            <Row style={{ justifyContent: "space-between" }}>
              <View style={{ gap: 4, flexShrink: 1 }}>
                <Text style={{ fontSize: 16, fontWeight: "900", color: c.foreground, textAlign: align }}>{q.customer.name}</Text>
                <Row gap={6}>
                  <Badge label={q.method === "cash" ? t("viaCash") : t("viaWallet")} tone={q.method === "cash" ? "warning" : "info"} icon={q.method === "cash" ? "cash-outline" : "phone-portrait-outline"} />
                  <Text style={{ fontSize: 12.5, color: c.muted }}>{t("minutesAgo", { n: q.ageMinutes })}</Text>
                </Row>
              </View>
              <Text style={{ fontSize: 20, fontWeight: "900", color: c.foreground }}>{money(q.total)}</Text>
            </Row>
          </Card>
        </Pressable>
      )) : <EmptyState icon="checkmark-done-outline" text={t("queueEmpty")} />}
    </Screen>
  );
}
