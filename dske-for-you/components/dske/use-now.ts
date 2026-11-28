import { useEffect, useState } from "react";

/** Current time in ms, refreshed every `intervalMs` (render stays pure: no Date.now() during render). */
export function useNow(intervalMs = 30_000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(timer);
  }, [intervalMs]);
  return now;
}
