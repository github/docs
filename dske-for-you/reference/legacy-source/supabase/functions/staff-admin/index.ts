// POST { name, email, password, role } with the caller's JWT. Deploy WITH JWT verification. Env: SITE_URL.
import { createClient } from 'jsr:@supabase/supabase-js@2';
import { createStaff } from '../_shared/staff-admin.ts';

const cors = {
  'access-control-allow-origin': Deno.env.get('SITE_URL') ?? '*',
  'access-control-allow-headers': 'content-type, apikey, authorization',
  'access-control-allow-methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'content-type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
  if (req.method !== 'POST') return json({ ok: false, code: 'method_not_allowed' }, 405);
  const url = Deno.env.get('SUPABASE_URL')!;
  const token = (req.headers.get('authorization') ?? '').replace(/^Bearer /i, '');
  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { data: u } = await admin.auth.getUser(token);
  if (!u?.user) return json({ ok: false, code: 'forbidden' }, 403);
  const asCaller = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { authorization: `Bearer ${token}` } } });
  const { data: me } = await asCaller.rpc('whoami');                                   // role is decided by the database, never by the request
  const body = await req.json().catch(() => ({}));

  const res = await createStaff({
    async throttle(key, max, s) { const { data, error } = await admin.rpc('throttle_hit', { p_key: key, p_max: max, p_window: `${s} seconds` }); if (error) throw new Error(error.message); return data === true; },
    async isOwnerEmail(email) { const { data, error } = await admin.rpc('is_owner_email_public', { p_email: email }); if (error) throw new Error(error.message); return data === true; },
    async createAuthUser(email, password) {
      const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
      if (error) throw new Error(/already|exists|registered/i.test(error.message) ? 'email_exists' : error.message);
      return data.user!.id;
    },
    async insertStaff(uid, name, role) { const { error } = await admin.from('staff').insert({ auth_user_id: uid, name, role }); if (error) throw new Error(error.message); },
    async deleteAuthUser(uid) { const { error } = await admin.auth.admin.deleteUser(uid); if (error) throw new Error(error.message); },
    log: (m) => console.error(m),
  }, { role: me?.role ?? null, uid: u.user.id }, body);
  return json(res.body, res.status);
});
