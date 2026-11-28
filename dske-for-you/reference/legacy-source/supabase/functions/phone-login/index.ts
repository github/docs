// POST { phone } -> emails a one-time sign-in link to the customer's registered email.
// Deploy with --no-verify-jwt (caller is anonymous). Env: SITE_URL (PWA origin).
import { createClient } from 'jsr:@supabase/supabase-js@2';
import { phoneLogin } from '../_shared/phone-login.ts';

const cors = {
  'access-control-allow-origin': Deno.env.get('SITE_URL') ?? '*',
  'access-control-allow-headers': 'content-type, apikey, authorization',
  'access-control-allow-methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'content-type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
  if (req.method !== 'POST') return json({ ok: false, code: 'method_not_allowed' }, 405);
  const body = await req.json().catch(() => ({}));
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? null;
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

  const res = await phoneLogin({
    async throttle(key, max, windowSeconds) {
      const { data, error } = await admin.rpc('throttle_hit', { p_key: key, p_max: max, p_window: `${windowSeconds} seconds` });
      if (error) throw new Error(error.message);
      return data === true;
    },
    async findCustomerEmail(phone) {
      const { data, error } = await admin.from('customers').select('email').eq('phone', phone).is('deleted_at', null).maybeSingle();
      if (error) throw new Error(error.message);
      return data?.email ?? null;
    },
    async sendMagicLink(email) {
      const { error } = await admin.auth.signInWithOtp({
        email, options: { shouldCreateUser: false, emailRedirectTo: Deno.env.get('SITE_URL') },
      });
      if (error) throw new Error(error.message);
    },
    log: (m) => console.error(m),
  }, body?.phone, ip);

  return json(res.body, res.status);
});
