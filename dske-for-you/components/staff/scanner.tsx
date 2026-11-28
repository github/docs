import { CameraView, useCameraPermissions } from "expo-camera";
import { useRef, useState } from "react";
import { Text, View } from "react-native";

import { Button, Card, Field, Row, SectionTitle, useT } from "@/components/dske";
import { useColors } from "@/hooks/use-colors";

/** QR scanner with a paste/type fallback. Calls onCode once per distinct code (debounced). */
export function Scanner({ title, hint, placeholder, onCode, busy }: { title: string; hint: string; placeholder: string; onCode: (code: string) => void; busy?: boolean }) {
  const c = useColors();
  const { t, align } = useT();
  const [permission, requestPermission] = useCameraPermissions();
  const [camera, setCamera] = useState(false);
  const [manual, setManual] = useState("");
  const last = useRef<{ code: string; at: number } | null>(null);

  const accept = (code: string) => {
    const value = code.trim();
    if (!value) return;
    const now = Date.now();
    if (last.current && last.current.code === value && now - last.current.at < 4000) return;
    last.current = { code: value, at: now };
    setCamera(false);
    onCode(value);
  };

  return (
    <Card>
      <SectionTitle title={title} icon="scan-outline" />
      <Text style={{ fontSize: 14, color: c.muted, textAlign: align }}>{hint}</Text>
      {camera ? (
        <View style={{ height: 280, borderRadius: 22, overflow: "hidden", backgroundColor: c.brand, alignItems: "center", justifyContent: "center" }}>
          {permission?.granted ? (
            <CameraView style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }} facing="back" barcodeScannerSettings={{ barcodeTypes: ["qr"] }} onBarcodeScanned={({ data }) => accept(data)} />
          ) : (
            <View style={{ padding: 20, gap: 12, alignItems: "center" }}>
              <Text style={{ color: c.onBrand, fontSize: 14, textAlign: "center" }}>{t("cameraPermission")}</Text>
              <Button label={t("allowCamera")} icon="camera-outline" size="md" onPress={() => void requestPermission()} />
            </View>
          )}
          <View pointerEvents="none" style={{ width: 200, height: 200, borderRadius: 28, borderWidth: 3, borderColor: c.primary }} />
        </View>
      ) : null}
      <Button label={camera ? t("closeCamera") : t("openCamera")} icon={camera ? "close-outline" : "camera-outline"} variant="secondary" size="md" onPress={() => setCamera((v) => !v)} />
      <Row style={{ alignItems: "flex-end" }}>
        <View style={{ flex: 1 }}>
          <Field label={t("pasteCode")} value={manual} onChangeText={setManual} placeholder={placeholder} ltr />
        </View>
        <Button label={t("lookUp")} size="md" loading={busy} disabled={!manual.trim()} onPress={() => { last.current = null; accept(manual); }} style={{ marginBottom: 1 }} />
      </Row>
    </Card>
  );
}
