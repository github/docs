// Cron (every 1–2 min, header x-cron-secret): kick devices that are online without an active session.
// Env: CRON_SECRET, MIKROTIK_URL (e.g. https://192.168.88.1), MIKROTIK_USER, MIKROTIK_PASS
import { createClient } from 'jsr:@supabase/supabase-js@2';
import { sweep, mikrotikDisconnector } from '../_shared/sweep.ts';
import { safeEqual } from '../_shared/paymob.ts';

Deno.serve(async (req) => {
  const secret = Deno.env.get('CRON_SECRET') ?? '';
  if (!secret || !safeEqual(req.headers.get('x-cron-secret') ?? '', secret)) return new Response('unauthorized', { status: 401 });
  const url = Deno.env.get('MIKROTIK_URL'), user = Deno.env.get('MIKROTIK_USER'), pass = Deno.env.get('MIKROTIK_PASS');
  if (!url || !user || !pass) return Response.json({ error: 'router_not_configured' }, { status: 500 });
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const out = await sweep({
    async stale() { const { data, error } = await admin.rpc('radius_stale_online'); if (error) throw new Error(error.message); return data ?? []; },
    disconnect: mikrotikDisconnector(url, user, pass),
    async markStopped(mac) { const { error } = await admin.rpc('radius_force_stop', { p_mac: mac }); if (error) throw new Error(error.message); },
    log: (m) => console.error(m),
  });
  return Response.json(out);
});
