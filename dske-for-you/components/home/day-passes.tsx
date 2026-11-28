import { Ionicons } from "@expo/vector-icons";
import { Pressable, Text, View } from "react-native";

import { Badge, Card, SectionTitle, shadow, useT } from "@/components/dske";
import { useColors } from "@/hooks/use-colors";
import { DAY_PASS_SPACES, PRICING_RULES, type CustomerType } from "@/lib/workspace/data";
import { dayPassPrice } from "@/lib/workspace/pricing";
import type { SpaceInfo } from "./start-picker";

export function DayPasses({ spaces, priceType, owned, onBuy }: { spaces: SpaceInfo[]; priceType: CustomerType; owned: string[]; onBuy: (code: "floor1" | "floor2") => void }) {
  const c = useColors();
  const { t, money, lang, align } = useT();
  return (
    <View style={{ gap: 10 }}>
      <SectionTitle title={t("dayPasses")} icon="sunny-outline" />
      <Text style={{ fontSize: 14, color: c.muted, textAlign: align, marginTop: -4 }}>{t("dayPassBody")}</Text>
      <View style={{ flexDirection: "row", gap: 10 }}>
        {DAY_PASS_SPACES.map((code) => {
          const space = spaces.find((s) => s.code === code);
          const price = dayPassPrice(PRICING_RULES, code, priceType);
          const has = owned.includes(code);
          return (
            <Pressable
              key={code}
              onPress={() => !has && onBuy(code)}
              disabled={has}
              accessibilityRole="button"
              accessibilityLabel={`${t("buyPass")} — ${space ? (lang === "ar" ? space.nameAr : space.nameEn) : code}`}
              style={({ pressed }) => [{ flex: 1, borderRadius: 22, padding: 16, gap: 10, backgroundColor: c.surface, borderWidth: 1, borderColor: has ? c.success : c.border, opacity: pressed ? 0.85 : 1 }, shadow(0)]}
            >
              <View style={{ width: 40, height: 40, borderRadius: 13, backgroundColor: c.primarySoft, alignItems: "center", justifyContent: "center" }}>
                <Ionicons name={code === "floor1" ? "sunny" : "briefcase"} size={20} color={c.primaryText} />
              </View>
              <Text numberOfLines={2} style={{ fontSize: 14, fontWeight: "800", color: c.foreground, textAlign: align, minHeight: 38 }}>{space ? (lang === "ar" ? space.nameAr : space.nameEn) : code}</Text>
              <Text style={{ fontSize: 24, fontWeight: "900", color: c.foreground, textAlign: align }}>{price != null ? money(price) : "—"}</Text>
              {has ? <Badge label={t("passOwned")} tone="success" icon="checkmark-circle" /> : (
                <Text style={{ fontSize: 13, fontWeight: "800", color: c.primaryText, textAlign: align }}>{t("buyPass")}</Text>
              )}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export function PriceList({ spaces }: { spaces: SpaceInfo[] }) {
  const c = useColors();
  const { t, money, lang, align } = useT();
  return (
    <Card>
      <SectionTitle title={t("pricesTitle")} icon="pricetags-outline" />
      {spaces.filter((s) => s.kind !== "classroom").map((s) => {
        const std = PRICING_RULES.find((r) => r.spaceCode === s.code && (r.customerType === "non_student" || r.customerType === null));
        const stu = PRICING_RULES.find((r) => r.spaceCode === s.code && r.customerType === "student");
        return (
          <View key={s.code} style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 8, borderTopWidth: 1, borderColor: c.border, gap: 10 }}>
            <Text style={{ flex: 1, fontSize: 14, fontWeight: "700", color: c.foreground, textAlign: align }}>{lang === "ar" ? s.nameAr : s.nameEn}</Text>
            <View style={{ alignItems: "flex-end" }}>
              <Text style={{ fontSize: 14, fontWeight: "900", color: c.foreground }}>{std?.hourlyRate ? `${money(std.hourlyRate)}${t("perHour")}` : "—"}</Text>
              {stu?.hourlyRate ? <Text style={{ fontSize: 12, color: c.muted }}>{`${t("student")}: ${money(stu.hourlyRate)}${t("perHour")}`}</Text> : null}
            </View>
          </View>
        );
      })}
      <Text style={{ fontSize: 13, color: c.muted, textAlign: align }}>{t("hoursLine")}</Text>
    </Card>
  );
}
