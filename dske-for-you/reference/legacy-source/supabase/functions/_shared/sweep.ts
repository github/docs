// Disconnects devices that are still online after their session ended. I/O injected => unit-tested.
export interface StaleRow { mac: string; customer_id: string | null; }
export interface SweepDeps {
  stale(): Promise<StaleRow[]>;
  disconnect(mac: string): Promise<boolean>;      // true = device is no longer connected (kicked, or was already gone)
  markStopped(mac: string): Promise<void>;
  log?(m: string): void;
}
export async function sweep(deps: SweepDeps) {
  const out = { found: 0, disconnected: 0, failed: 0 };
  const rows = await deps.stale();
  out.found = rows.length;
  for (const r of rows) {
    try {
      if (await deps.disconnect(r.mac)) { await deps.markStopped(r.mac); out.disconnected++; } else out.failed++;
    } catch (e) { out.failed++; deps.log?.(`sweep ${r.mac}: ${(e as Error).message}`); }
  }
  return out;
}

/** MikroTik RouterOS v7 REST API: /rest/ip/hotspot/active. Use a dedicated API user limited to the hotspot menu. */
export function mikrotikDisconnector(baseUrl: string, user: string, pass: string, f: typeof fetch = fetch) {
  const auth = 'Basic ' + btoa(`${user}:${pass}`);
  const root = baseUrl.replace(/\/+$/, '');
  return async (mac: string): Promise<boolean> => {
    const r = await f(`${root}/rest/ip/hotspot/active?mac-address=${encodeURIComponent(mac.toUpperCase())}`, { headers: { authorization: auth } });
    if (!r.ok) throw new Error(`mikrotik_list_${r.status}`);
    const rows = (await r.json()) as { '.id': string }[];
    for (const row of rows) {
      const d = await f(`${root}/rest/ip/hotspot/active/${encodeURIComponent(row['.id'])}`, { method: 'DELETE', headers: { authorization: auth } });
      if (!d.ok && d.status !== 404) throw new Error(`mikrotik_delete_${d.status}`);
    }
    return true;                                    // nothing listed => already disconnected
  };
}
