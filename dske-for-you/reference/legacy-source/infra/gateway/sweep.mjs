// Runs ON THE VENUE COMPUTER: the cloud cannot reach the router on the LAN, so the gateway pulls the "online without a session"
// list from the cloud, kicks each device through the router's REST API, then tells the cloud it is gone.
export async function sweepOnce({ stale, disconnect, markStopped, log }) {
  const out = { found: 0, disconnected: 0, failed: 0 };
  const rows = await stale();
  out.found = rows.length;
  for (const r of rows) {
    try { if (await disconnect(r.mac)) { await markStopped(r.mac); out.disconnected++; } else out.failed++; }
    catch (e) { out.failed++; log?.(`sweep ${r.mac}: ${e.message}`); }
  }
  return out;
}

export function mikrotikKick(fetchFn, { url, user, pass }) {
  const auth = 'Basic ' + Buffer.from(`${user}:${pass}`).toString('base64'), root = url.replace(/\/+$/, '');
  return async (mac) => {
    const r = await fetchFn(`${root}/rest/ip/hotspot/active?mac-address=${encodeURIComponent(mac.toUpperCase())}`, { headers: { authorization: auth } });
    if (!r.ok) throw new Error(`mikrotik_list_${r.status}`);
    for (const row of await r.json()) {
      const d = await fetchFn(`${root}/rest/ip/hotspot/active/${encodeURIComponent(row['.id'])}`, { method: 'DELETE', headers: { authorization: auth } });
      if (!d.ok && d.status !== 404) throw new Error(`mikrotik_delete_${d.status}`);
    }
    return true;
  };
}

export function cloudSweepDeps(fetchFn, { functionUrl, secret }) {
  const post = async (path, body = {}) => {
    const r = await fetchFn(`${functionUrl}/radius/${path}`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-radius-secret': secret }, body: JSON.stringify(body) });
    if (!r.ok) throw new Error(`cloud_${path}_${r.status}`);
    return r.json();
  };
  return { stale: async () => (await post('stale')).rows ?? [], markStopped: async (mac) => { await post('stopped', { mac }); } };
}
