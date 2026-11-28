import { Ionicons } from "@expo/vector-icons";
import { Pressable, Text } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTone, type Tone } from "./feedback";
import { shadow } from "./surfaces";
import { useT } from "./use-t";

/** Floating banner for live updates (order ready, payment confirmed). Tap to dismiss. */
export function LiveBanner({ text, tone, onDismiss }: { text: string; tone: Tone; onDismiss: () => void }) {
  const s = useTone(tone);
  const { align, dir } = useT();
  const insets = useSafeAreaInsets();
  return (
    <Pressable onPress={onDismiss} accessibilityRole="alert" accessibilityLiveRegion="polite" accessibilityHint="dismiss"
      style={[{ position: "absolute", top: insets.top + 10, left: 14, right: 14, maxWidth: 612, alignSelf: "center", zIndex: 900, flexDirection: "row", alignItems: "center", gap: 10, padding: 16, borderRadius: 20, backgroundColor: s.bg, borderWidth: 1.5, borderColor: s.fg, direction: dir }, shadow(3)]}>
      <Ionicons name={s.icon} size={22} color={s.fg} />
      <Text style={{ flex: 1, fontSize: 15, lineHeight: 22, fontWeight: "800", color: s.fg, textAlign: align }}>{text}</Text>
      <Ionicons name="close" size={18} color={s.fg} />
    </Pressable>
  );
}
