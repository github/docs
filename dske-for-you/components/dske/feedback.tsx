import { Ionicons } from "@expo/vector-icons";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Modal, Pressable, Text, View } from "react-native";

import { useColors } from "@/hooks/use-colors";
import { Button } from "./controls";
import { alpha } from "./surfaces";
import { useT } from "./use-t";

export type Tone = "success" | "warning" | "error" | "info" | "neutral";
type IconName = keyof typeof Ionicons.glyphMap;

export function useTone(tone: Tone) {
  const c = useColors();
  return {
    success: { fg: c.success, bg: c.successSoft, icon: "checkmark-circle" as IconName },
    warning: { fg: c.warning, bg: c.warningSoft, icon: "time" as IconName },
    error: { fg: c.error, bg: c.errorSoft, icon: "alert-circle" as IconName },
    info: { fg: c.primaryText, bg: c.primarySoft, icon: "information-circle" as IconName },
    neutral: { fg: c.muted, bg: c.surfaceAlt, icon: "ellipse" as IconName },
  }[tone];
}

/** Status is always colour + text (never colour alone). */
export function Badge({ label, tone = "neutral", icon }: { label: string; tone?: Tone; icon?: IconName }) {
  const s = useTone(tone);
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 5, alignSelf: "flex-start", paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, backgroundColor: s.bg }}>
      {icon ? <Ionicons name={icon} size={13} color={s.fg} /> : <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: s.fg }} />}
      <Text style={{ fontSize: 12, fontWeight: "800", color: s.fg }}>{label}</Text>
    </View>
  );
}

export function Notice({ text, tone = "info", action, onAction }: { text: string; tone?: Tone; action?: string; onAction?: () => void }) {
  const s = useTone(tone);
  const { align } = useT();
  return (
    <View accessibilityRole="alert" style={{ flexDirection: "row", alignItems: "center", gap: 10, padding: 14, borderRadius: 18, backgroundColor: s.bg }}>
      <Ionicons name={s.icon} size={20} color={s.fg} />
      <Text style={{ flex: 1, fontSize: 14, lineHeight: 21, fontWeight: "700", color: s.fg, textAlign: align }}>{text}</Text>
      {action && onAction ? <Pressable onPress={onAction} accessibilityRole="button" hitSlop={8}><Text style={{ fontSize: 14, fontWeight: "900", color: s.fg, textDecorationLine: "underline" }}>{action}</Text></Pressable> : null}
    </View>
  );
}

/** Transient banner for results of an action. Disappears after `ms`. */
export function useFlash(ms = 4500) {
  const [flash, setFlash] = useState<{ text: string; tone: Tone } | null>(null);
  useEffect(() => {
    if (!flash) return;
    const timer = setTimeout(() => setFlash(null), ms);
    return () => clearTimeout(timer);
  }, [flash, ms]);
  const show = useCallback((text: string, tone: Tone = "success") => setFlash({ text, tone }), []);
  const clear = useCallback(() => setFlash(null), []);
  return { flash, show, clear };
}

export function EmptyState({ icon, text }: { icon: IconName; text: string }) {
  const c = useColors();
  return (
    <View style={{ alignItems: "center", gap: 10, paddingVertical: 22 }}>
      <View style={{ width: 54, height: 54, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: c.surfaceAlt }}>
        <Ionicons name={icon} size={26} color={c.muted} />
      </View>
      <Text style={{ fontSize: 14, color: c.muted, textAlign: "center" }}>{text}</Text>
    </View>
  );
}

/** In-app confirmation that works on native and web (Alert.alert does nothing on web). */
export function ConfirmSheet({ visible, title, body, confirmLabel, cancelLabel, onConfirm, onCancel, danger, loading, children }: {
  visible: boolean; title: string; body?: string; confirmLabel: string; cancelLabel: string; onConfirm: () => void; onCancel: () => void; danger?: boolean; loading?: boolean; children?: ReactNode;
}) {
  const c = useColors();
  const { align, dir } = useT();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <Pressable onPress={onCancel} accessibilityRole="button" accessibilityLabel={cancelLabel} style={{ flex: 1, backgroundColor: alpha(c.brandDeep, 0.55), justifyContent: "flex-end" }}>
        <Pressable onPress={() => undefined} style={{ backgroundColor: c.surface, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 22, paddingBottom: 34, gap: 14, direction: dir, maxWidth: 640, width: "100%", alignSelf: "center" }}>
          <View style={{ alignSelf: "center", width: 44, height: 5, borderRadius: 3, backgroundColor: c.border }} />
          <Text accessibilityRole="header" style={{ fontSize: 22, fontWeight: "900", color: c.foreground, textAlign: align }}>{title}</Text>
          {body ? <Text style={{ fontSize: 15, lineHeight: 23, color: c.muted, textAlign: align }}>{body}</Text> : null}
          {children}
          <Button label={confirmLabel} onPress={onConfirm} variant={danger ? "danger" : "primary"} loading={loading} />
          <Button label={cancelLabel} onPress={onCancel} variant="secondary" disabled={loading} />
        </Pressable>
      </Pressable>
    </Modal>
  );
}

export function Loading({ text }: { text: string }) {
  const c = useColors();
  return <View style={{ paddingVertical: 40, alignItems: "center" }}><Text style={{ color: c.muted, fontSize: 14 }}>{text}</Text></View>;
}
