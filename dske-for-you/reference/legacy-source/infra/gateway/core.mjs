// On-site gateway core (pure, no I/O of its own): implements the RFC 8908 Captive Portal API for the venue's Wi-Fi.
// The phone asks  GET /captive-api  (URL advertised via DHCP option 114 / RFC 8910). We identify the client by its LAN address,
// map it to a MAC through the router's DHCP leases, ask the cloud whether that device has an active session, and answer in the
// standard JSON so Android 11+/iOS 14+ show the app instead of a broken "sign in" page and know when internet is available.
const IPV4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;

export const isLanAddress = (ip) => {
  const m = IPV4.exec(String(ip ?? '').replace(/^::ffff:/, ''));
  if (!m) return false;
  const [a, b] = [Number(m[1]), Number(m[2])];
  return m.slice(1).every((x) => Number(x) <= 255) && (a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168));
};

/** deps: { macForIp(ip) -> mac|null, status(mac) -> {captive, seconds_remaining?} }   cfg: { portalUrl, venueUrl? } */
export async function captiveResponse(deps, cfg, rawIp) {
  const ip = String(rawIp ?? '').replace(/^::ffff:/, '');
  const base = { captive: true, 'user-portal-url': cfg.portalUrl, 'can-extend-session': true, ...(cfg.venueUrl ? { 'venue-info-url': cfg.venueUrl } : {}) };
  if (!isLanAddress(ip)) return { status: 403, body: { error: 'lan_only' } };               // never answer the internet
  let mac = null, st = null;
  try { mac = await deps.macForIp(ip); if (mac) st = await deps.status(mac); } catch { /* fail closed: tell the phone to open the portal */ }
  if (!mac) return { status: 200, body: base };
  const portal = `${cfg.portalUrl}${cfg.portalUrl.includes('?') ? '&' : '?'}mac=${encodeURIComponent(mac)}`;
  if (st && st.captive === false) {
    const body = { captive: false, 'user-portal-url': portal, 'can-extend-session': true, ...(cfg.venueUrl ? { 'venue-info-url': cfg.venueUrl } : {}) };
    if (Number.isFinite(st.seconds_remaining) && st.seconds_remaining > 0) body['seconds-remaining'] = Math.floor(st.seconds_remaining);
    return { status: 200, body };
  }
  return { status: 200, body: { ...base, 'user-portal-url': portal } };
}

export const HEADERS = { 'content-type': 'application/captive+json', 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff' };

/** MikroTik REST: /rest/ip/dhcp-server/lease?address=IP -> [{ 'mac-address': 'AA:..' }] */
export async function macFromMikrotik(fetchFn, { url, user, pass }, ip) {
  const r = await fetchFn(`${url}/rest/ip/dhcp-server/lease?address=${encodeURIComponent(ip)}`, { headers: { authorization: 'Basic ' + Buffer.from(`${user}:${pass}`).toString('base64') } });
  if (!r.ok) throw new Error(`mikrotik_${r.status}`);
  const rows = await r.json();
  const mac = Array.isArray(rows) ? rows.find((x) => x.address === ip)?.['mac-address'] : null;
  return mac ? String(mac).toLowerCase() : null;
}

export async function statusFromCloud(fetchFn, { functionUrl, secret }, mac) {
  const r = await fetchFn(`${functionUrl}/radius/captive`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-radius-secret': secret }, body: JSON.stringify({ mac }) });
  if (!r.ok) throw new Error(`cloud_${r.status}`);
  return r.json();
}
