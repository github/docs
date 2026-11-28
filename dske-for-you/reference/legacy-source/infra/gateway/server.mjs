// node infra/gateway/server.mjs   — run on the venue computer (behind a TLS terminator / reverse proxy that holds the certificate).
// Env: PORT(8787) PORTAL_URL VENUE_URL MIKROTIK_URL MIKROTIK_USER MIKROTIK_PASS FUNCTION_URL RADIUS_SECRET
import { createServer } from 'node:http';
import { sweepOnce, mikrotikKick, cloudSweepDeps } from './sweep.mjs';
import { captiveResponse, HEADERS, macFromMikrotik, statusFromCloud } from './core.mjs';

export function makeServer(deps, cfg) {
  return createServer(async (req, res) => {
    const path = (req.url ?? '').split('?')[0];
    if (req.method !== 'GET' || path !== '/captive-api') { res.writeHead(404).end(); return; }
    const out = await captiveResponse(deps, cfg, req.socket.remoteAddress);          // socket address only: headers can be forged
    res.writeHead(out.status, HEADERS).end(JSON.stringify(out.body));
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const e = process.env, need = (k) => e[k] || (console.error(`missing ${k}`), process.exit(1));
  const mk = { url: need('MIKROTIK_URL'), user: need('MIKROTIK_USER'), pass: need('MIKROTIK_PASS') }, cloud = { functionUrl: need('FUNCTION_URL'), secret: need('RADIUS_SECRET') };
  const server = makeServer({ macForIp: (ip) => macFromMikrotik(fetch, mk, ip), status: (mac) => statusFromCloud(fetch, cloud, mac) }, { portalUrl: need('PORTAL_URL'), venueUrl: e.VENUE_URL });
  server.listen(Number(e.PORT ?? 8787), () => console.log('captive gateway up'));
  const sweepDeps = { ...cloudSweepDeps(fetch, cloud), disconnect: mikrotikKick(fetch, mk), log: (m) => console.error(m) };
  let running = false;
  setInterval(async () => { if (running) return; running = true; try { await sweepOnce(sweepDeps); } catch (err) { console.error('sweep_failed', err.message); } finally { running = false; } }, Number(e.SWEEP_SECONDS ?? 60) * 1000);
}
