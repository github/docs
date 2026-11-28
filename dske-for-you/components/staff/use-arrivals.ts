import { useAudioPlayer } from "expo-audio";
import { useCallback, useEffect, useRef } from "react";
import { Platform, Vibration } from "react-native";

/** Chime + vibration for staff alerts; silent when muted. Browsers only allow audio after the first tap. */
export function useAlertSound(muted: boolean) {
  const player = useAudioPlayer(require("@/assets/sounds/chime.wav"));
  return useCallback(() => {
    if (muted) return;
    if (Platform.OS !== "web") Vibration.vibrate([0, 180, 90, 180]);
    void player.seekTo(0).then(() => player.play()).catch(() => undefined);
  }, [muted, player]);
}

/**
 * Calls onNew with items whose key was not present in any earlier list. The first list is the baseline
 * (opening the screen never alerts for what is already waiting).
 */
export function useArrivals<T>(items: T[] | undefined, key: (item: T) => string, onNew: (fresh: T[]) => void) {
  const seen = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (!items) return;
    const keys = items.map(key);
    if (!seen.current) {
      seen.current = new Set(keys);
      return;
    }
    const fresh = items.filter((item) => !seen.current!.has(key(item)));
    for (const k of keys) seen.current.add(k);
    if (fresh.length) onNew(fresh);
    // key/onNew are recreated each render by callers; the item list is what drives arrivals.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items]);
}
