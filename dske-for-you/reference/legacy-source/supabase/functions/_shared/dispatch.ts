// Owner-alert dispatcher core (pure). Claims alerts atomically (SQL claim_alerts), fans them out to every
// configured channel, and gives them back to the queue only if EVERY channel failed (retry on next run).
import { formatAlert, type AlertRow } from './alerts.ts';

export interface Channel { name: string; send(text: string, alert: AlertRow): Promise<void>; }

export interface DispatchDeps {
  claim(limit: number): Promise<AlertRow[]>;
  release(ids: number[]): Promise<void>;
  channels: Channel[];
  log?(msg: string): void;
}

export async function dispatchAlerts(deps: DispatchDeps, limit = 50) {
  const claimed = await deps.claim(limit);
  const out = { claimed: claimed.length, delivered: 0, released: 0 };
  if (!claimed.length) return out;
  const failedAll: number[] = [];

  for (const a of claimed) {
    const text = formatAlert(a);
    const results = await Promise.allSettled(deps.channels.map((c) => c.send(text, a)));
    const ok = results.some((r) => r.status === 'fulfilled');
    results.forEach((r, i) => {
      if (r.status === 'rejected') deps.log?.(`alert #${a.id} via ${deps.channels[i]?.name} failed: ${(r.reason as Error)?.message}`);
    });
    if (ok) out.delivered++; else failedAll.push(a.id);
  }
  if (failedAll.length) { await deps.release(failedAll); out.released = failedAll.length; }
  return out;
}
