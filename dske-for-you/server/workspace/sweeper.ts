import { forwardAlerts, summarizeClosedDays } from "./automation";
import { expireCheckouts } from "./checkout";
import { clock, requireDb } from "./core";
import { sweepSessions } from "./sessions";

/** Every minute: closes overdue sessions, expires stale QR checkouts, writes day summaries, forwards owner alerts (opt-in). Reads also self-heal, so a missed tick is harmless. */
export function startWorkspaceSweeper(intervalMs = 60_000) {
  if (!process.env.DATABASE_URL) return () => undefined;
  let running = false;
  const tick = async () => {
    if (running) return;
    running = true;
    try {
      const now = clock.now();
      const closed = await sweepSessions(await requireDb(), now);
      const expired = await expireCheckouts(now);
      if (closed || expired) console.log(`[sweeper] closed ${closed} session(s), expired ${expired} checkout(s)`);
      const summaries = await summarizeClosedDays(now);
      const forwarded = await forwardAlerts();
      if (summaries || forwarded) console.log(`[sweeper] ${summaries} day summary(ies), ${forwarded} alert(s) forwarded`);
    } catch (error) {
      console.error("[sweeper] tick failed:", error instanceof Error ? error.message : "unknown error");
    } finally {
      running = false;
    }
  };
  const timer = setInterval(() => void tick(), intervalMs);
  void tick();
  return () => clearInterval(timer);
}
