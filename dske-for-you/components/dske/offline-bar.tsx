import { Ionicons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { getApiBaseUrl } from "@/constants/oauth";
import { useColors } from "@/hooks/use-colors";
import { useT } from "./use-t";

/** True while the API is unreachable (browser offline, health check failing or timing out). */
export function useApiOffline(intervalMs = 15_000) {
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    let alive = true;
    const check = async () => {
      if (typeof navigator !== "undefined" && navigator.onLine === false) {
        if (alive) setOffline(true);
        return;
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      try {
        const response = await fetch(`${getApiBaseUrl()}/api/health`, { signal: controller.signal });
        if (alive) setOffline(!response.ok);
      } catch {
        if (alive) setOffline(true);
      } finally {
        clearTimeout(timer);
      }
    };
    void check();
    const id = setInterval(() => void check(), intervalMs);
    const recheck = () => void check();
    const canListen = typeof window !== "undefined" && typeof window.addEventListener === "function";
    if (canListen) {
      window.addEventListener("online", recheck);
      window.addEventListener("offline", recheck);
    }
    return () => {
      alive = false;
      clearInterval(id);
      if (canListen) {
        window.removeEventListener("online", recheck);
        window.removeEventListener("offline", recheck);
      }
    };
  }, [intervalMs]);
  return offline;
}

/** Red bar over every screen while the API cannot be reached; actions still fail closed with their own messages. */
export function OfflineBar() {
  const c = useColors();
  const { t, dir } = useT();
  const insets = useSafeAreaInsets();
  const offline = useApiOffline();
  if (!offline) return null;
  return (
    <View accessibilityRole="alert" accessibilityLiveRegion="assertive" pointerEvents="none"
      style={{ position: "absolute", top: 0, left: 0, right: 0, zIndex: 1000, paddingTop: insets.top + 8, paddingBottom: 10, paddingHorizontal: 16, backgroundColor: c.errorSoft, borderBottomWidth: 2, borderColor: c.error, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, direction: dir }}>
      <Ionicons name="cloud-offline" size={18} color={c.error} />
      <Text style={{ color: c.error, fontSize: 14, fontWeight: "800", textAlign: "center", flexShrink: 1 }}>{t("offline")}</Text>
    </View>
  );
}
