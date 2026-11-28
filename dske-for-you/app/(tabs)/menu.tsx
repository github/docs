import { Ionicons } from "@expo/vector-icons";
import { useMemo, useState } from "react";
import { ScrollView, Text, View } from "react-native";

import { Badge, Button, Card, Chip, EmptyState, Header, Loading, Notice, Row, Screen, SectionTitle, shadow, Stepper, useFlash, useT, type Tone } from "@/components/dske";
import { useColors } from "@/hooks/use-colors";
import { trpc } from "@/lib/trpc";
import { useAccount, useCatalog, useDashboard } from "@/lib/workspace/use-account";

type IconName = keyof typeof Ionicons.glyphMap;
const CATEGORY_ICON: Record<string, IconName> = { cold: "snow-outline", hot: "cafe-outline", tea: "leaf-outline", other: "sparkles-outline" };
const STATUS_TONE: Record<string, Tone> = { new: "info", preparing: "warning", ready: "success", delivered: "neutral", cancelled: "error" };

export default function MenuScreen() {
  const c = useColors();
  const { t, money, err, lang, align } = useT();
  const account = useAccount();
  const catalog = useCatalog();
  const dash = useDashboard(!!account.user, 10_000);
  const utils = trpc.useUtils();
  const { flash, show } = useFlash();
  const [category, setCategory] = useState("all");
  const [cart, setCart] = useState<Record<string, number>>({});

  const menu = useMemo(() => catalog.data?.menu ?? [], [catalog.data?.menu]);
  const categories = catalog.data?.categories ?? [];
  const visible = useMemo(() => (category === "all" ? menu : menu.filter((m) => m.categoryCode === category)), [category, menu]);
  const count = Object.values(cart).reduce((s, q) => s + q, 0);
  const estimate = Object.entries(cart).reduce((s, [code, q]) => s + (menu.find((m) => m.code === code)?.price ?? 0) * q, 0);
  const session = dash.data?.session ?? null;

  const order = trpc.workspace.createOrder.useMutation({
    onSuccess: () => { setCart({}); show(t("orderSent")); void utils.workspace.me.invalidate(); },
    onError: (e) => show(err(e), "error"),
  });

  const footer = count ? (
    <View style={[{ backgroundColor: c.brand, borderRadius: 26, padding: 14, gap: 12 }, shadow(3)]}>
      <Row style={{ justifyContent: "space-between" }}>
        <Row gap={8}>
          <Ionicons name="bag-handle" size={20} color={c.copperLight} />
          <Text style={{ color: c.onBrand, fontSize: 15, fontWeight: "800" }}>{t("itemsCount", { n: count })}</Text>
        </Row>
        <Text style={{ color: c.copperLight, fontSize: 20, fontWeight: "900" }}>{money(estimate)}</Text>
      </Row>
      <Button label={t("sendOrder")} icon="send" onPress={() => order.mutate({ items: Object.entries(cart).map(([code, quantity]) => ({ code, quantity })) })} loading={order.isPending} disabled={!session} />
      <Text style={{ color: c.onBrandMuted, fontSize: 11.5, textAlign: "center" }}>{session ? t("estimateNote") : t("needSession")}</Text>
    </View>
  ) : null;

  return (
    <Screen footer={footer} onRefresh={() => void Promise.all([catalog.refetch(), dash.refetch()])} refreshing={catalog.isRefetching}>
      <Header title={t("tabMenu")} subtitle={t("menuSubtitle")} />
      {flash ? <Notice text={flash.text} tone={flash.tone} /> : null}
      {!account.user ? <Notice text={t("signInTitle")} tone="info" action={t("signIn")} onAction={() => void account.signIn()} /> : !session ? <Notice text={t("needSession")} tone="warning" /> : null}
      {catalog.error ? <Notice text={err(catalog.error)} tone="error" action={t("retry")} onAction={() => void catalog.refetch()} /> : null}

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 2 }}>
        <Chip label={t("all")} selected={category === "all"} onPress={() => setCategory("all")} icon="grid-outline" />
        {categories.map((cat) => <Chip key={cat.id} label={lang === "ar" ? cat.nameAr : cat.nameEn} selected={category === cat.id} onPress={() => setCategory(cat.id)} icon={CATEGORY_ICON[cat.id]} />)}
      </ScrollView>

      {catalog.isLoading ? <Loading text={t("loading")} /> : !menu.length ? <EmptyState icon="cafe-outline" text={t("menuEmpty")} /> : (
        <Card style={{ padding: 6, gap: 0 }}>
          {visible.map((item, i) => {
            const name = lang === "ar" ? item.nameAr : item.nameEn;
            return (
              <View key={item.code} style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 12, borderTopWidth: i ? 1 : 0, borderColor: c.border }}>
                <View style={{ width: 46, height: 46, borderRadius: 15, backgroundColor: c.primarySoft, alignItems: "center", justifyContent: "center" }}>
                  <Ionicons name={CATEGORY_ICON[item.categoryCode] ?? "cafe-outline"} size={21} color={c.primaryText} />
                </View>
                <View style={{ flex: 1, gap: 3 }}>
                  <Text style={{ fontSize: 15.5, fontWeight: "800", color: c.foreground, textAlign: align }}>{name}</Text>
                  <Text style={{ fontSize: 14, fontWeight: "800", color: c.primaryText, textAlign: align }}>{money(item.price)}</Text>
                </View>
                <Stepper value={cart[item.code] ?? 0} onChange={(q) => setCart((cur) => { const next = { ...cur }; if (q) next[item.code] = q; else delete next[item.code]; return next; })}
                  labelMore={t("increase", { name })} labelLess={t("decrease", { name })} />
              </View>
            );
          })}
        </Card>
      )}

      {account.user ? (
        <View style={{ gap: 10 }}>
          <SectionTitle title={t("myOrders")} icon="receipt-outline" />
          {dash.data?.orders.length ? dash.data.orders.slice(0, 6).map((o) => (
            <Card key={o.id} style={{ gap: 8 }}>
              <Row style={{ justifyContent: "space-between" }}>
                <Badge label={t(`status_${o.status}` as "status_new")} tone={STATUS_TONE[o.status]} />
                <Text style={{ fontSize: 16, fontWeight: "900", color: c.foreground }}>{money(o.total)}</Text>
              </Row>
              <Text style={{ fontSize: 13.5, color: c.muted, textAlign: align }}>{o.lines.map((l) => `${l.quantity}× ${lang === "ar" ? l.nameAr : l.nameEn}`).join(" · ")}</Text>
            </Card>
          )) : <EmptyState icon="receipt-outline" text={t("noOrders")} />}
        </View>
      ) : null}
    </Screen>
  );
}
