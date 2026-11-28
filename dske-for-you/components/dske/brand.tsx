import { useId } from "react";
import { Text, View } from "react-native";
import Svg, { Circle, Defs, G, LinearGradient, Path, Rect, Stop } from "react-native-svg";

import { useColors } from "@/hooks/use-colors";
import { R4 } from "./brand-geometry";

/** The R4 monogram. `plain` drops the navy tile (for use on navy surfaces). */
export function BrandMark({ size = 40, plain = false }: { size?: number; plain?: boolean }) {
  const c = useColors();
  const id = useId().replace(/:/g, "");
  const f = R4.frame;
  return (
    <Svg width={size} height={size} viewBox={R4.viewBox} accessibilityLabel="Dske for you" role="img">
      <Defs>
        <LinearGradient id={`bg${id}`} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={c.brand} />
          <Stop offset="1" stopColor={c.brandDeep} />
        </LinearGradient>
        <LinearGradient id={`cu${id}`} gradientUnits="userSpaceOnUse" x1="16" y1="16" x2="52" y2="48">
          <Stop offset="0" stopColor={c.copperLight} />
          <Stop offset="1" stopColor={c.primary} />
        </LinearGradient>
      </Defs>
      {plain ? null : <Rect x={2} y={2} width={60} height={60} rx={16} fill={`url(#bg${id})`} />}
      <Rect x={f.x} y={f.y} width={f.size} height={f.size} rx={f.radius} fill="none" stroke={c.primary} strokeOpacity={0.45} strokeWidth={1.6} />
      <G fill="none" stroke={`url(#cu${id})`} strokeWidth={R4.strokeWidth} strokeLinecap="round" strokeLinejoin="round">
        {R4.paths.map((d) => <Path key={d} d={d} />)}
      </G>
      <Circle cx={R4.dot.cx} cy={R4.dot.cy} r={R4.dot.r} fill={c.copperLight} />
    </Svg>
  );
}

export function Wordmark({ onBrand = false, caption }: { onBrand?: boolean; caption?: string }) {
  const c = useColors();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
      <BrandMark size={38} />
      <View>
        <Text style={{ fontSize: 16, fontWeight: "800", letterSpacing: 0.2, color: onBrand ? c.onBrand : c.foreground }}>
          Dske <Text style={{ color: onBrand ? c.copperLight : c.primaryText, fontWeight: "700" }}>for you</Text>
        </Text>
        {caption ? <Text style={{ fontSize: 11, fontWeight: "600", color: onBrand ? c.onBrandMuted : c.muted }}>{caption}</Text> : null}
      </View>
    </View>
  );
}
