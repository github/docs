import { Ionicons } from "@expo/vector-icons";
import { useId, type ReactNode } from "react";
import { Pressable, RefreshControl, ScrollView, Text, View, type StyleProp, type ViewStyle } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Defs, G, Path, RadialGradient, Rect, Stop, LinearGradient } from "react-native-svg";

import { useColors } from "@/hooks/use-colors";
import { useWorkspace } from "@/lib/workspace/store";
import { R4 } from "./brand-geometry";
import { Wordmark } from "./brand";
import { useT } from "./use-t";

/** Token colour with alpha, e.g. alpha(c.onBrand, 0.1). */
export const alpha = (hex: string, a: number) => `${hex}${Math.round(a * 255).toString(16).padStart(2, "0")}`;

export const shadow = (elevation = 1): ViewStyle => ({
  shadowColor: "#101820",
  shadowOpacity: 0.06 + elevation * 0.03,
  shadowRadius: 10 + elevation * 6,
  shadowOffset: { width: 0, height: 4 + elevation * 3 },
  elevation: 2 + elevation * 2,
});

/** Screen shell: safe area, reading direction, background glow, optional pull-to-refresh and sticky footer. */
export function Screen({ children, footer, onRefresh, refreshing = false, scroll = true }: { children: ReactNode; footer?: ReactNode; onRefresh?: () => void; refreshing?: boolean; scroll?: boolean }) {
  const c = useColors();
  const { dir } = useT();
  const id = useId().replace(/:/g, "");
  return (
    <View style={{ flex: 1, backgroundColor: c.background, direction: dir }}>
      <Svg style={{ position: "absolute", top: 0, left: 0, right: 0 }} height={320} width="100%" pointerEvents="none">
        <Defs>
          <RadialGradient id={`glow${id}`} cx="85%" cy="0%" rx="70%" ry="100%">
            <Stop offset="0" stopColor={c.primary} stopOpacity={0.16} />
            <Stop offset="1" stopColor={c.primary} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect x={0} y={0} width="100%" height={320} fill={`url(#glow${id})`} />
      </Svg>
      <SafeAreaView edges={["top", "left", "right"]} style={{ flex: 1 }}>
        {scroll ? (
          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ padding: 18, paddingBottom: footer ? 150 : 40, gap: 16, maxWidth: 640, width: "100%", alignSelf: "center" }}
            refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={c.primary} /> : undefined}
          >
            {children}
          </ScrollView>
        ) : (
          <View style={{ flex: 1, padding: 18, gap: 16 }}>{children}</View>
        )}
        {footer ? <View style={{ position: "absolute", left: 14, right: 14, bottom: 14, maxWidth: 612, alignSelf: "center", width: "100%" }}>{footer}</View> : null}
      </SafeAreaView>
    </View>
  );
}

/** Brand row + language switch, then the screen title. */
export function Header({ title, subtitle, caption, action }: { title?: string; subtitle?: string; caption?: string; action?: ReactNode }) {
  const c = useColors();
  const { t, align } = useT();
  const { toggleLanguage } = useWorkspace();
  return (
    <View style={{ gap: 14 }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Wordmark caption={caption} />
        <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
          {action}
          <Pressable
            onPress={toggleLanguage}
            accessibilityRole="button"
            accessibilityLabel={t("switchLangLabel")}
            style={({ pressed }) => ({ height: 40, paddingHorizontal: 14, borderRadius: 20, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.7 : 1 })}
          >
            <Text style={{ fontSize: 13, fontWeight: "800", color: c.foreground }}>{t("switchLang")}</Text>
          </Pressable>
        </View>
      </View>
      {title ? (
        <View style={{ gap: 4 }}>
          <Text accessibilityRole="header" style={{ fontSize: 30, lineHeight: 38, fontWeight: "900", color: c.foreground, textAlign: align, letterSpacing: -0.3 }}>{title}</Text>
          {subtitle ? <Text style={{ fontSize: 15, lineHeight: 22, color: c.muted, textAlign: align }}>{subtitle}</Text> : null}
        </View>
      ) : null}
    </View>
  );
}

/** Navy gradient card with a copper glow and a faint monogram watermark. */
export function HeroCard({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const c = useColors();
  const id = useId().replace(/:/g, "");
  return (
    <View style={[{ borderRadius: 28, overflow: "hidden", backgroundColor: c.brand }, shadow(2), style]}>
      <Svg style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }} width="100%" height="100%" preserveAspectRatio="none" pointerEvents="none">
        <Defs>
          <LinearGradient id={`hb${id}`} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={c.brand} />
            <Stop offset="1" stopColor={c.brandDeep} />
          </LinearGradient>
          <RadialGradient id={`hg${id}`} cx="92%" cy="0%" rx="75%" ry="85%">
            <Stop offset="0" stopColor={c.primary} stopOpacity={0.42} />
            <Stop offset="1" stopColor={c.primary} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect x={0} y={0} width="100%" height="100%" fill={`url(#hb${id})`} />
        <Rect x={0} y={0} width="100%" height="100%" fill={`url(#hg${id})`} />
      </Svg>
      <Svg style={{ position: "absolute", bottom: -36, end: -28 }} width={190} height={190} viewBox={R4.viewBox} pointerEvents="none">
        <G fill="none" stroke={c.copperLight} strokeOpacity={0.07} strokeWidth={R4.strokeWidth} strokeLinecap="round" strokeLinejoin="round">
          {R4.paths.map((d) => <Path key={d} d={d} />)}
        </G>
      </Svg>
      <View style={{ padding: 20, gap: 14 }}>{children}</View>
    </View>
  );
}

export function Card({ children, style, tone = "surface" }: { children: ReactNode; style?: StyleProp<ViewStyle>; tone?: "surface" | "alt" | "accent" }) {
  const c = useColors();
  const bg = tone === "alt" ? c.surfaceAlt : tone === "accent" ? c.primarySoft : c.surface;
  return <View style={[{ backgroundColor: bg, borderRadius: 22, borderWidth: 1, borderColor: tone === "surface" ? c.border : "transparent", padding: 16, gap: 12 }, tone === "surface" ? shadow(0) : null, style]}>{children}</View>;
}

export function SectionTitle({ title, action, onAction, icon }: { title: string; action?: string; onAction?: () => void; icon?: keyof typeof Ionicons.glyphMap }) {
  const c = useColors();
  const { align } = useT();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 4 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexShrink: 1 }}>
        {icon ? <Ionicons name={icon} size={18} color={c.primaryText} /> : null}
        <Text accessibilityRole="header" style={{ fontSize: 18, fontWeight: "800", color: c.foreground, textAlign: align }}>{title}</Text>
      </View>
      {action && onAction ? (
        <Pressable onPress={onAction} accessibilityRole="button" hitSlop={10}>
          <Text style={{ fontSize: 14, fontWeight: "700", color: c.primaryText }}>{action}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function Row({ children, gap = 10, style }: { children: ReactNode; gap?: number; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ flexDirection: "row", alignItems: "center", gap }, style]}>{children}</View>;
}
