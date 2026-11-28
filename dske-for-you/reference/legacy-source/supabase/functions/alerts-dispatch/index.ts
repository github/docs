// Cron-triggered (pg_cron + pg_net, or Supabase scheduled function) every minute.
// Auth: header x-cron-secret must equal CRON_SECRET. Deploy with --no-verify-jwt.
// Env: CRON_SECRET, RESEND_API_KEY, OWNER_EMAIL, ALERT_FROM   (no chat bots: email + the in-app owner panel)
import { createClient } from 'jsr:@supabase/supabase-js@2';
import { dispatchAlerts, type Channel } from '../_shared/dispatch.ts';
import { sendEmail } from '../_shared/alerts.ts';
import { safeEqual } from '../_shared/paymob.ts';

Deno.serve(async (req) => {
  const secret = Deno.env.get('CRON_SECRET') ?? '';
  const got = req.headers.get('x-cron-secret') ?? '';
  if (!secret || !safeEqual(got, secret)) return new Response('unauthorized', { status: 401 });

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const channels: Channel[] = [];
  const rk = Deno.env.get('RESEND_API_KEY'), to = Deno.env.get('OWNER_EMAIL');
  if (rk && to) {
    const from = Deno.env.get('ALERT_FROM') ?? 'alerts@example.com';
    channels.push({ name: 'email', send: (t, a) => sendEmail(rk, from, to, `[${a.severity}] ${a.kind}`, t) });
  }
  if (!channels.length) return Response.json({ error: 'no_channels_configured' }, { status: 500 });

  const out = await dispatchAlerts({
    async claim(limit) {
      const { data, error } = await admin.rpc('claim_alerts', { p_limit: limit });
      if (error) throw new Error(error.message);
      return data ?? [];
    },
    async release(ids) {
      const { error } = await admin.rpc('release_alerts', { p_ids: ids });
      if (error) throw new Error(error.message);
    },
    channels,
    log: (m) => console.error(m),
  });
  return Response.json(out);
});
