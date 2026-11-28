import QRCode from "qrcode";
import { useMemo } from "react";
import { Text, View } from "react-native";
import Svg, { Path, Rect } from "react-native-svg";

import { useColors } from "@/hooks/use-colors";

/** QR rendered as one SVG path, framed by copper corner brackets. Always black on white for scanner reliability. */
export function QrCode({ value, size = 232, caption, label }: { value: string; size?: number; caption?: string; label: string }) {
  const c = useColors();
  const qr = useMemo(() => {
    const created = QRCode.create(value, { errorCorrectionLevel: "M" });
    const n = created.modules.size;
    const quiet = 2;
    let d = "";
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (created.modules.get(x, y)) d += `M${x + quiet} ${y + quiet}h1v1h-1z`;
    return { d, view: n + quiet * 2 };
  }, [value]);
  const frame = size + 36;
  const arm = 30;
  const corner = (x: number, y: number, sx: number, sy: number) => `M${x} ${y + sy * arm} V${y + sy * 8} Q${x} ${y} ${x + sx * 8} ${y} H${x + sx * arm}`;
  return (
    <View style={{ alignItems: "center", gap: 10 }}>
      <View style={{ width: frame, height: frame, alignItems: "center", justifyContent: "center" }}>
        <Svg style={{ position: "absolute" }} width={frame} height={frame}>
          <Path d={[corner(3, 3, 1, 1), corner(frame - 3, 3, -1, 1), corner(3, frame - 3, 1, -1), corner(frame - 3, frame - 3, -1, -1)].join(" ")} stroke={c.primary} strokeWidth={4} strokeLinecap="round" fill="none" />
        </Svg>
        <View style={{ padding: 10, borderRadius: 18, backgroundColor: c.qrLight }}>
          <Svg width={size} height={size} viewBox={`0 0 ${qr.view} ${qr.view}`} accessibilityLabel={label} role="img">
            <Rect x={0} y={0} width={qr.view} height={qr.view} fill={c.qrLight} />
            <Path d={qr.d} fill={c.brand} />
          </Svg>
        </View>
      </View>
      {caption ? <Text selectable style={{ fontSize: 12, color: c.muted, fontFamily: "monospace", textAlign: "center" }}>{caption}</Text> : null}
    </View>
  );
}
