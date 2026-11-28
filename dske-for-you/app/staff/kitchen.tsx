import { useAudioPlayer } from "expo-audio";
import { useEffect, useRef } from "react";
import { Platform, ScrollView, Text, Vibration, View } from "react-native";

import { Badge, Button, Card, EmptyState, Header, IconButton, Notice, Row, Screen, useFlash, useT } from "@/components/dske";
import { useColors } from "@/hooks/use-colors";
import { trpc } from "@/lib/trpc";
import { useWorkspace } from "@/lib/workspace/store";
import { useCatalog } from "@/lib/workspace/use-account";

const LATE_MINUTES = 15;
const COLUMNS = [
  { status: "new", title: "colNew", next: "preparing", action: "startPrep" },
  { status: "preparing", title: "colPreparing", next: "ready", action: "markReady" },
  { status: "ready", title: "colReady", next: "delivered", action: "markDelivered" },
] as const;

/** Three-column kitchen board, oldest first. New orders chime + vibrate (mutable per device) and show a banner. */
export default function KitchenScreen() {
  const c = useColors();
  const { t, err, lang, align } = useT();
  const { kitchenMuted, setKitchenMuted } = useWorkspace();
  const { flash, show } = useFlash(5000);
  const board = trpc.workspace.staff.kitchen.useQuery(undefined, { refetchInterval: 10_000 });
  const utils = trpc.useUtils();
  const advance = trpc.workspace.staff.advanceOrder.useMutation({ onSuccess: () => void utils.workspace.staff.kitchen.invalidate(), onError: (e) => show(err(e), "error") });
  const player = useAudioPlayer(require("@/assets/sounds/chime.wav"));
  const seen = useRef<Set<number> | null>(null);
  const spaces = useCatalog().data?.spaces ?? [];
  const spaceName = (code: string) => { const s = spaces.find((x) => x.code === code); return s ? (lang === "ar" ? s.nameAr : s.nameEn) : code; };

  useEffect(() => {
    if (!board.data) return;
    const ids = new Set(board.data.filter((o) => o.status === "new").map((o) => o.id));
    const fresh = seen.current ? [...ids].filter((id) => !seen.current!.has(id)) : [];
    seen.current = new Set([...(seen.current ?? []), ...ids]);
    if (!fresh.length) return;
    show(`${t("newOrder")} (${fresh.length})`, "info");
    if (kitchenMuted) return;
    if (Platform.OS !== "web") Vibration.vibrate([0, 180, 90, 180]);
    void player.seekTo(0).then(() => player.play()).catch(() => undefined); // browsers block audio until the first tap
  }, [board.data, kitchenMuted, player, show, t]);

  const orders = board.data ?? [];
  return (
    <Screen onRefresh={() => void board.refetch()} refreshing={board.isRefetching}>
      <Header title={t("tabKitchen")} caption={t("opsTitle")}
        action={<IconButton label={kitchenMuted ? t("unmute") : t("mute")} icon={kitchenMuted ? "volume-mute-outline" : "volume-high-outline"} active={kitchenMuted} onPress={() => setKitchenMuted(!kitchenMuted)} />} />
      {flash ? <Notice text={flash.text} tone={flash.tone} /> : null}
      {board.error ? <Notice text={err(board.error)} tone="error" /> : null}
      {!orders.length && !board.isLoading ? <EmptyState icon="cafe-outline" text={t("kitchenEmpty")} /> : null}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12 }} snapToInterval={292} decelerationRate="fast">
        {COLUMNS.map((col) => {
          const list = orders.filter((o) => o.status === col.status);
          return (
            <View key={col.status} style={{ width: 280, gap: 10 }}>
              <Row style={{ justifyContent: "space-between", paddingHorizontal: 4 }}>
                <Text style={{ fontSize: 17, fontWeight: "900", color: c.foreground }}>{t(col.title)}</Text>
                <Badge label={String(list.length)} tone={col.status === "new" && list.length ? "warning" : "neutral"} />
              </Row>
              {list.map((o) => {
                const late = o.minutesWaiting >= LATE_MINUTES;
                return (
                  <Card key={o.id} style={{ borderColor: late ? c.error : c.border, borderWidth: late ? 2 : 1 }}>
                    <Row style={{ justifyContent: "space-between" }}>
                      <Text style={{ fontSize: 16, fontWeight: "900", color: c.foreground, flexShrink: 1, textAlign: align }}>{o.customerName}</Text>
                      <Badge label={late ? `${t("late")} · ${t("minutesShort", { n: o.minutesWaiting })}` : t("minutesShort", { n: o.minutesWaiting })} tone={late ? "error" : "neutral"} icon="time-outline" />
                    </Row>
                    {o.spaceCode ? <Text style={{ fontSize: 12.5, color: c.muted, textAlign: align }}>{spaceName(o.spaceCode)}</Text> : null}
                    <View style={{ gap: 4 }}>
                      {o.lines.map((l) => (
                        <Text key={l.code} style={{ fontSize: 15, fontWeight: "700", color: c.foreground, textAlign: align }}>
                          <Text style={{ color: c.primaryText, fontWeight: "900" }}>{l.quantity}× </Text>{lang === "ar" ? l.nameAr : l.nameEn}
                        </Text>
                      ))}
                    </View>
                    <Button label={t(col.action)} size="md" loading={advance.isPending && advance.variables?.orderId === o.id} onPress={() => advance.mutate({ orderId: o.id, to: col.next })} />
                    {col.status === "new" ? <Button label={t("cancelOrder")} size="sm" variant="ghost" onPress={() => advance.mutate({ orderId: o.id, to: "cancelled" })} /> : null}
                  </Card>
                );
              })}
            </View>
          );
        })}
      </ScrollView>
    </Screen>
  );
}
