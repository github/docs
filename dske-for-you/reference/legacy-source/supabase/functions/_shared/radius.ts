// FreeRADIUS (rlm_rest) <-> database bridge. Pure functions; I/O injected so they are unit-tested.
// rlm_rest semantics: HTTP 200 + JSON attribute list => ok, 401 => reject, 4xx/5xx => fail.
import { safeEqual } from './paymob.ts';

export const normMac = (s: unknown): string | null => {
  const h = String(s ?? '').replace(/[^0-9a-fA-F]/g, '').toLowerCase();
  return /^[0-9a-f]{12}$/.test(h) ? h.match(/../g)!.join(':') : null;
};

export interface RadiusDeps {
  authorize(mac: string): Promise<{ accept: boolean; reason?: string; timeout_seconds?: number }>;
  accounting(mac: string, status: string): Promise<string>;
  stale?(): Promise<{ mac: string; customer_id: string | null }[]>;
  forceStop?(mac: string): Promise<number>;
  captive?(mac: string): Promise<{ captive: boolean; seconds_remaining?: number | null; reason?: string }>;
}
export interface RadiusReq { path: string; secretHeader: string | null; body: any; }

export async function handleRadius(deps: RadiusDeps, secret: string, req: RadiusReq): Promise<{ status: number; body: unknown }> {
  if (!secret || !req.secretHeader || !safeEqual(req.secretHeader, secret)) return { status: 401, body: { error: 'unauthorized' } };
  if (req.path.endsWith('/stale')) {                           // gateway: devices online without an active session
    if (!deps.stale) return { status: 404, body: { error: 'not_found' } };
    return { status: 200, body: { rows: await deps.stale() } };
  }
  // FreeRADIUS sends the device MAC as User-Name / Calling-Station-Id in several spellings
  const raw = req.body?.mac ?? req.body?.['User-Name']?.value?.[0] ?? req.body?.['Calling-Station-Id']?.value?.[0];
  const mac = normMac(raw);
  if (!mac) return { status: 400, body: { error: 'invalid_mac' } };

  if (req.path.endsWith('/authorize')) {
    const r = await deps.authorize(mac);
    if (!r.accept) return { status: 401, body: { 'reply:Reply-Message': { value: [r.reason ?? 'rejected'] } } };
    return { status: 200, body: {
      'control:Auth-Type': { value: ['Accept'], op: ':=' },
      'reply:Session-Timeout': { value: [r.timeout_seconds ?? 900], op: ':=' },
    } };
  }
  if (req.path.endsWith('/stopped')) {                         // gateway: router confirmed the device is disconnected
    if (!deps.forceStop) return { status: 404, body: { error: 'not_found' } };
    return { status: 200, body: { closed: await deps.forceStop(mac) } };
  }
  if (req.path.endsWith('/captive')) {                         // called by the on-site gateway (RFC 8908), not by FreeRADIUS
    if (!deps.captive) return { status: 404, body: { error: 'not_found' } };
    return { status: 200, body: await deps.captive(mac) };
  }
  if (req.path.endsWith('/accounting')) {
    const status = String(req.body?.status ?? req.body?.['Acct-Status-Type']?.value?.[0] ?? '');
    if (!/^(start|stop|interim(-update)?)$/i.test(status)) return { status: 400, body: { error: 'invalid_status' } };
    return { status: 200, body: { result: await deps.accounting(mac, status.toLowerCase()) } };
  }
  return { status: 404, body: { error: 'not_found' } };
}
