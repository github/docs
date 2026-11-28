import * as Haptics from "expo-haptics";
import { useEffect, useRef } from "react";
import { Platform } from "react-native";

import { useFlash, useT } from "@/components/dske";
import { alertForTransition } from "./alert-rules";
import { useAccount, useDashboard } from "./use-account";

type Snapshot = Map<string, string>;

/** Watches the customer's orders and invoices on every tab and announces the changes staff make. */
export function useCustomerAlerts() {
  const { t } = useT();
  const account = useAccount();
  const dash = useDashboard(!!account.user, 15_000);
  const { flash, show, clear } = useFlash(7000);
  const previous = useRef<Snapshot | null>(null);

  useEffect(() => {
    const data = dash.data;
    if (!data) return;
    const now: Snapshot = new Map([
      ...data.orders.map((o) => [`order:${o.id}`, o.status] as const),
      ...data.checkouts.map((c) => [`checkout:${c.checkoutId}`, c.status] as const),
    ]);
    const before = previous.current;
    previous.current = now;
    if (!before) return;
    for (const [key, status] of now) {
      const was = before.get(key);
      if (!was || was === status) continue;
      const alert = alertForTransition(key, was, status);
      if (!alert) continue;
      show(t(alert.copy), alert.tone);
      if (Platform.OS !== "web") void Haptics.notificationAsync(alert.tone === "error" ? Haptics.NotificationFeedbackType.Error : Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      break; // one banner at a time; the next poll shows any other change
    }
  }, [dash.data, show, t]);

  return { flash, clear };
}
