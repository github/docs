import type { ErrorBoundaryProps } from "expo-router";
import { useEffect } from "react";
import { Text, View } from "react-native";

import { useColors } from "@/hooks/use-colors";
import { BrandMark } from "./brand";
import { Button } from "./controls";

/**
 * Root error boundary screen. It renders outside the app providers (no language preference available),
 * so it speaks both languages. The technical message is logged, never shown to customers.
 */
export function CrashScreen({ error, retry }: ErrorBoundaryProps) {
  const c = useColors();
  useEffect(() => {
    console.error("[app] unexpected error:", error.message);
  }, [error]);
  return (
    <View style={{ flex: 1, backgroundColor: c.background, alignItems: "center", justifyContent: "center", padding: 28, gap: 14 }}>
      <BrandMark size={72} />
      <Text accessibilityRole="header" style={{ fontSize: 22, fontWeight: "900", color: c.foreground, textAlign: "center" }}>حصلت مشكلة غير متوقعة</Text>
      <Text style={{ fontSize: 18, fontWeight: "800", color: c.foreground, textAlign: "center" }}>Something went wrong</Text>
      <Text style={{ fontSize: 14, lineHeight: 22, color: c.muted, textAlign: "center", maxWidth: 360 }}>
        {"مفيش أي دفع بيتم من غير تأكيد ظاهر على الشاشة.\nNo payment is ever made without a confirmation on screen."}
      </Text>
      <Button label="حاول تاني · Try again" icon="refresh" onPress={() => void retry()} style={{ alignSelf: "stretch", maxWidth: 360, width: "100%" }} />
    </View>
  );
}
