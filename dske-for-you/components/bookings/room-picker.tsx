import { Pressable, Text, View } from "react-native";

import { useT } from "@/components/dske";
import { useColors } from "@/hooks/use-colors";
import { BOOKABLE_ROOMS, type BookableRoom } from "@/lib/workspace/data";
import { useCatalog } from "@/lib/workspace/use-account";

/** Hourly rate of a classroom from the server catalog (display only; the server bills the real session). */
export function useRoomRate() {
  const rules = useCatalog().data?.pricingRules ?? [];
  return (room: string) => rules.find((r) => r.spaceCode === room)?.hourlyRate ?? null;
}

export function useRoomName() {
  const { t, lang } = useT();
  const spaces = useCatalog().data?.spaces ?? [];
  return (code: string, short = false) => {
    const s = spaces.find((x) => x.code === code);
    // Bookings made before the three classrooms existed point at the retired generic space.
    const name = s ? (lang === "ar" ? s.nameAr : s.nameEn) : code === "classroom" ? t("legacyClassroom") : code;
    return short ? name.split(" — ")[0] : name;
  };
}

/** Three classroom cards (small / medium / large) with their hourly price. */
export function RoomPicker({ value, onChange }: { value: BookableRoom; onChange: (room: BookableRoom) => void }) {
  const c = useColors();
  const { t, money } = useT();
  const rate = useRoomRate();
  const name = useRoomName();
  return (
    <View style={{ flexDirection: "row", gap: 8 }}>
      {BOOKABLE_ROOMS.map((room) => {
        const selected = room === value;
        const hourly = rate(room);
        return (
          <Pressable key={room} onPress={() => onChange(room)} accessibilityRole="button" accessibilityState={{ selected }}
            style={{ flex: 1, paddingVertical: 14, paddingHorizontal: 8, borderRadius: 18, alignItems: "center", gap: 4, backgroundColor: selected ? c.brand : c.surface, borderWidth: 1, borderColor: selected ? c.brand : c.border }}>
            <Text numberOfLines={2} style={{ fontSize: 14, fontWeight: "900", textAlign: "center", color: selected ? c.onBrand : c.foreground }}>{name(room, true)}</Text>
            {hourly != null ? <Text style={{ fontSize: 12.5, fontWeight: "800", color: selected ? c.copperLight : c.primaryText }}>{t("ratePerHour", { amount: money(hourly) })}</Text> : null}
          </Pressable>
        );
      })}
    </View>
  );
}
