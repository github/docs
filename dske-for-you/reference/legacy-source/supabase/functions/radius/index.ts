// FreeRADIUS rlm_rest endpoint:  POST /functions/v1/radius/authorize  and  /radius/accounting  and  /radius/captive (gateway)
// Deploy with --no-verify-jwt; authenticity = header x-radius-secret (RADIUS_SECRET). Never exposed to browsers.
import { createClient } from 'jsr:@supabase/supabase-js@2';
import { handleRadius } from '../_shared/radius.ts';

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('method_not_allowed', { status: 405 });
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const body = await req.json().catch(() => ({}));
  try {
    const out = await handleRadius({
      async authorize(mac) { const { data, error } = await admin.rpc('radius_authorize', { p_mac: mac }); if (error) throw new Error(error.message); return data; },
      async accounting(mac, status) { const { data, error } = await admin.rpc('radius_accounting', { p_mac: mac, p_status: status }); if (error) throw new Error(error.message); return data as string; },
      async stale() { const { data, error } = await admin.rpc('radius_stale_online'); if (error) throw new Error(error.message); return data ?? []; },
      async forceStop(mac) { const { data, error } = await admin.rpc('radius_force_stop', { p_mac: mac }); if (error) throw new Error(error.message); return data as number; },
      async captive(mac) { const { data, error } = await admin.rpc('captive_status', { p_mac: mac }); if (error) throw new Error(error.message); return data; },
    }, Deno.env.get('RADIUS_SECRET') ?? '', { path: new URL(req.url).pathname, secretHeader: req.headers.get('x-radius-secret'), body });
    return Response.json(out.body, { status: out.status });
  } catch (e) {
    console.error('radius_failed', (e as Error).message);
    return Response.json({ error: 'internal' }, { status: 500 });      // rlm_rest => "fail": the router keeps its last decision
  }
});
