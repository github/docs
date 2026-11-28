import { Ionicons } from "@expo/vector-icons";
import { ActivityIndicator, Pressable, Text, View } from "react-native";

import { alpha, Badge, HeroCard, Row, useT } from "@/components/dske";
import { useColors } from "@/hooks/use-colors";
import { PRICING_RULES, type CustomerType } from "@/lib/workspace/data";
import { findRule } from "@/lib/workspace/pricing";

export type SpaceInfo = { code: string; nameAr: string; nameEn: string; kind: string; capacity: number | null; occupied: number };

/** «ابدأ سيشن» — the first action on Home. One big row per space with its live price and seats. */
export function StartPicker({ spaces, priceType, onStart, busyCode, open, statusText }: { spaces: SpaceInfo[]; priceType: CustomerType; onStart: (code: string) => void; busyCode: string | null; open: boolean; statusText: string }) {
  const c = useColors();
  const { t, money, lang, align, forward } = useT();
  const bookable = spaces.filter((s) => s.kind !== "classroom");
  return (
    <HeroCard>
      <Row style={{ justifyContent: "space-between" }}>
        <Badge label={open ? t("open") : t("closed")} tone={open ? "success" : "warning"} />
        <Text style={{ color: c.onBrandMuted, fontSize: 12.5, fontWeight: "700" }}>{statusText}</Text>
      </Row>
      <View style={{ gap: 4 }}>
        <Text accessibilityRole="header" style={{ color: c.onBrand, fontSize: 30, fontWeight: "900", textAlign: align }}>{open ? t("startTitle") : t("closedBanner")}</Text>
        <Text style={{ color: c.onBrandMuted, fontSize: 14.5, lineHeight: 21, textAlign: align }}>{open ? t("startBody") : t("hoursLine")}</Text>
      </View>
      {open ? (
        <View style={{ gap: 8 }}>
          {bookable.map((space) => {
            const rule = findRule(PRICING_RULES, space.code, priceType);
            const left = space.capacity == null ? null : Math.max(0, space.capacity - space.occupied);
            const full = left === 0;
            const busy = busyCode === space.code;
            return (
              <Pressable
                key={space.code}
                onPress={() => onStart(space.code)}
                disabled={full || busyCode !== null}
                accessibilityRole="button"
                accessibilityLabel={`${t("startTitle")} — ${lang === "ar" ? space.nameAr : space.nameEn}`}
                accessibilityState={{ disabled: full || busyCode !== null, busy }}
                style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: 18, backgroundColor: alpha(c.onBrand, pressed ? 0.14 : 0.07), borderWidth: 1, borderColor: alpha(c.onBrand, 0.12), opacity: full ? 0.5 : 1 })}
              >
                <View style={{ width: 42, height: 42, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: alpha(c.primary, 0.22) }}>
                  <Ionicons name={space.kind === "room" ? "people-outline" : "laptop-outline"} size={21} color={c.copperLight} />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={{ color: c.onBrand, fontSize: 15.5, fontWeight: "800", textAlign: align }}>{lang === "ar" ? space.nameAr : space.nameEn}</Text>
                  <Text style={{ color: c.onBrandMuted, fontSize: 12.5, fontWeight: "600", textAlign: align }}>
                    {[rule.dayCap ? t("dayCap", { amount: money(rule.dayCap) }) : null, full ? t("spaceFull") : left != null ? t("seatsLeft", { n: left }) : null].filter(Boolean).join(" · ")}
                  </Text>
                </View>
                <Text style={{ color: c.copperLight, fontSize: 15, fontWeight: "900" }}>{rule.hourlyRate ? `${money(rule.hourlyRate)}${t("perHour")}` : ""}</Text>
                {busy ? <ActivityIndicator color={c.copperLight} /> : <Ionicons name={forward} size={18} color={c.onBrandMuted} />}
              </Pressable>
            );
          })}
        </View>
      ) : null}
    </HeroCard>
  );
}
