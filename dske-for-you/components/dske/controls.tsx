import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useId, type ReactNode } from "react";
import { ActivityIndicator, Platform, Pressable, Text, TextInput, View, type KeyboardTypeOptions, type StyleProp, type ViewStyle } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";

import { useColors } from "@/hooks/use-colors";
import { alpha } from "./surfaces";
import { useT } from "./use-t";

type IconName = keyof typeof Ionicons.glyphMap;
type Variant = "primary" | "secondary" | "ghost" | "danger" | "onBrand";

const tap = () => {
  if (Platform.OS !== "web") void Haptics.selectionAsync().catch(() => undefined);
};

/** Large, one-hand friendly button. Shows a spinner and blocks presses while `loading`. */
export function Button({ label, onPress, icon, variant = "primary", disabled, loading, size = "lg", style, accessibilityHint }: {
  label: string; onPress?: () => void; icon?: IconName; variant?: Variant; disabled?: boolean; loading?: boolean; size?: "lg" | "md" | "sm"; style?: StyleProp<ViewStyle>; accessibilityHint?: string;
}) {
  const c = useColors();
  const id = useId().replace(/:/g, "");
  const blocked = disabled || loading;
  const height = size === "lg" ? 56 : size === "md" ? 48 : 40;
  const fg = variant === "primary" ? c.onPrimary : variant === "danger" ? c.error : variant === "onBrand" ? c.onBrand : variant === "ghost" ? c.primaryText : c.foreground;
  const bg = variant === "secondary" ? c.surface : variant === "danger" ? c.errorSoft : variant === "onBrand" ? alpha(c.onBrand, 0.1) : "transparent";
  const border = variant === "secondary" ? c.border : variant === "onBrand" ? alpha(c.onBrand, 0.22) : "transparent";
  return (
    <Pressable
      onPress={() => { if (!blocked && onPress) { tap(); onPress(); } }}
      disabled={blocked}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!blocked, busy: !!loading }}
      style={({ pressed }) => [{ minHeight: height, borderRadius: height / 2.6, overflow: "hidden", backgroundColor: bg, borderWidth: border === "transparent" ? 0 : 1, borderColor: border, opacity: blocked ? 0.5 : pressed ? 0.86 : 1, transform: [{ scale: pressed && !blocked ? 0.985 : 1 }] }, style]}
    >
      {variant === "primary" ? (
        <Svg style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }} width="100%" height="100%" preserveAspectRatio="none">
          <Defs>
            <LinearGradient id={`b${id}`} x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor={c.copperLight} />
              <Stop offset="1" stopColor={c.primary} />
            </LinearGradient>
          </Defs>
          <Rect x={0} y={0} width="100%" height="100%" fill={`url(#b${id})`} />
        </Svg>
      ) : null}
      <View style={{ flex: 1, minHeight: height, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingHorizontal: size === "sm" ? 14 : 20 }}>
        {loading ? <ActivityIndicator color={fg} /> : icon ? <Ionicons name={icon} size={size === "sm" ? 16 : 20} color={fg} /> : null}
        <Text numberOfLines={1} style={{ color: fg, fontSize: size === "sm" ? 14 : 16, fontWeight: "800" }}>{label}</Text>
      </View>
    </Pressable>
  );
}

/** 40×40 round icon button for headers; the label is announced to screen readers. */
export function IconButton({ icon, label, onPress, active }: { icon: IconName; label: string; onPress: () => void; active?: boolean }) {
  const c = useColors();
  return (
    <Pressable onPress={() => { tap(); onPress(); }} accessibilityRole="button" accessibilityLabel={label} hitSlop={6}
      style={({ pressed }) => ({ width: 40, height: 40, borderRadius: 20, borderWidth: 1, borderColor: active ? c.primary : c.border, backgroundColor: active ? c.primarySoft : c.surface, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.7 : 1 })}>
      <Ionicons name={icon} size={19} color={active ? c.primaryText : c.foreground} />
    </Pressable>
  );
}

export function Chip({ label, selected, onPress, icon, disabled }: { label: string; selected?: boolean; onPress?: () => void; icon?: IconName; disabled?: boolean }) {
  const c = useColors();
  return (
    <Pressable
      onPress={() => { tap(); onPress?.(); }}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected, disabled: !!disabled }}
      style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 6, minHeight: 40, paddingHorizontal: 16, borderRadius: 20, borderWidth: 1, borderColor: selected ? c.foreground : c.border, backgroundColor: selected ? c.foreground : c.surface, opacity: disabled ? 0.45 : pressed ? 0.8 : 1 })}
    >
      {icon ? <Ionicons name={icon} size={15} color={selected ? c.background : c.foreground} /> : null}
      <Text style={{ fontSize: 14, fontWeight: "700", color: selected ? c.background : c.foreground }}>{label}</Text>
    </Pressable>
  );
}

export function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string; icon?: IconName }[]; onChange: (value: T) => void }) {
  const c = useColors();
  return (
    <View accessibilityRole="tablist" style={{ flexDirection: "row", backgroundColor: c.surfaceAlt, borderRadius: 18, padding: 4, gap: 4 }}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable key={o.value} onPress={() => { tap(); onChange(o.value); }} accessibilityRole="tab" accessibilityState={{ selected: active }} style={{ flex: 1, minHeight: 46, borderRadius: 14, flexDirection: "row", gap: 6, alignItems: "center", justifyContent: "center", backgroundColor: active ? c.surface : "transparent", ...(active ? { shadowColor: "#101820", shadowOpacity: 0.08, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 2 } : null) }}>
            {o.icon ? <Ionicons name={o.icon} size={17} color={active ? c.primaryText : c.muted} /> : null}
            <Text style={{ fontSize: 14, fontWeight: "800", color: active ? c.foreground : c.muted }}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Stepper({ value, onChange, max = 50, labelMore, labelLess }: { value: number; onChange: (n: number) => void; max?: number; labelMore: string; labelLess: string }) {
  const c = useColors();
  const btn = (delta: number, label: string, icon: IconName, filled: boolean) => (
    <Pressable onPress={() => { tap(); onChange(Math.max(0, Math.min(max, value + delta))); }} accessibilityRole="button" accessibilityLabel={label} hitSlop={6}
      style={({ pressed }) => ({ width: 38, height: 38, borderRadius: 13, alignItems: "center", justifyContent: "center", backgroundColor: filled ? c.foreground : c.surface, borderWidth: filled ? 0 : 1, borderColor: c.border, opacity: pressed ? 0.7 : 1 })}>
      <Ionicons name={icon} size={18} color={filled ? c.background : c.foreground} />
    </Pressable>
  );
  if (value === 0) return btn(1, labelMore, "add", true);
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
      {btn(-1, labelLess, value === 1 ? "trash-outline" : "remove", false)}
      <Text style={{ minWidth: 18, textAlign: "center", fontSize: 16, fontWeight: "800", color: c.foreground }}>{value}</Text>
      {btn(1, labelMore, "add", true)}
    </View>
  );
}

export function Field({ label, value, onChangeText, placeholder, keyboardType, error, hint, autoCapitalize = "none", onFocus, onBlur, trailing, ltr }: {
  label: string; value: string; onChangeText: (v: string) => void; placeholder?: string; keyboardType?: KeyboardTypeOptions; error?: string | null; hint?: string;
  autoCapitalize?: "none" | "characters"; onFocus?: () => void; onBlur?: () => void; trailing?: ReactNode; ltr?: boolean;
}) {
  const c = useColors();
  const { align } = useT();
  return (
    <View style={{ gap: 6 }}>
      <Text style={{ fontSize: 13, fontWeight: "800", color: c.foreground, textAlign: align }}>{label}</Text>
      <View style={{ flexDirection: "row", alignItems: "center", minHeight: 52, borderRadius: 16, borderWidth: 1.5, borderColor: error ? c.error : c.border, backgroundColor: c.surface, paddingHorizontal: 14, gap: 8 }}>
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={c.muted}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
          autoCorrect={false}
          onFocus={onFocus}
          onBlur={onBlur}
          accessibilityLabel={label}
          style={{ flex: 1, minWidth: 0, fontSize: 17, fontWeight: "700", color: c.foreground, paddingVertical: 12, textAlign: ltr ? "left" : align, writingDirection: ltr ? "ltr" : undefined }}
        />
        {trailing}
      </View>
      {error ? <Text style={{ fontSize: 13, fontWeight: "600", color: c.error, textAlign: align }}>{error}</Text> : hint ? <Text style={{ fontSize: 12, color: c.muted, textAlign: align }}>{hint}</Text> : null}
    </View>
  );
}
