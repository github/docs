// POST { kind, session|order|space+hours|space|offer } with the customer's JWT -> { checkout_url }.
// Env: PAYMOB_SECRET_KEY, PAYMOB_PUBLIC_KEY, PAYMOB_INTEGRATION_IDS (comma separated), SITE_URL, SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY
import { createClient } from 'jsr:@supabase/supabase-js@2';
import { createCheckout, validateCheckoutRequest } from '../_shared/checkout.ts';

const cors = {
  'access-control-allow-origin': Deno.env.get('SITE_URL') ?? '*',
  'access-control-allow-headers': 'content-type, apikey, authorization',
  'access-control-allow-methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'content-type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);

  if (!Deno.env.get('PAYMOB_SECRET_KEY')) return json({ error: 'gateway_not_configured' }, 503);   // app falls back to manual wallet transfer
  const jwt = req.headers.get('authorization');
  if (!jwt) return json({ error: 'not_authenticated' }, 401);

  const url = Deno.env.get('SUPABASE_URL')!;
  const asUser = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { authorization: jwt } } });
  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

  let request;
  try { request = validateCheckoutRequest(await req.json().catch(() => null)); }
  catch (e) { return json({ error: (e as Error).message }, 400); }

  // RLS: a customer only ever sees their own row
  const { data: customer, error: cErr } = await asUser.from('customers').select('id,name,phone,email,email_confirmed').maybeSingle();
  if (cErr || !customer) return json({ error: 'customer_not_found' }, 403);
  if (!customer.email_confirmed) return json({ error: 'email_not_confirmed' }, 403);

  try {
    const out = await createCheckout({
      customer,
      async createPaymentIntent(r, customerId) {
        const { data, error } = await asUser.rpc('create_payment_intent', {
          p_customer: customerId, p_kind: r.kind, p_session: r.session ?? null, p_order: r.order ?? null,
          p_space: r.space ?? null, p_hours: r.hours ?? null, p_offer: r.offer ?? null,
        });
        if (error) throw new Error(error.message);
        return data;
      },
      async createIntention(body) {
        const res = await fetch('https://accept.paymob.com/v1/intention/', {
          method: 'POST',
          headers: { 'content-type': 'application/json', authorization: `Token ${Deno.env.get('PAYMOB_SECRET_KEY')}` },
          body: JSON.stringify(body),
        });
        if (!res.ok) throw new Error(`paymob_${res.status}`);
        const j = await res.json();
        return { client_secret: j.client_secret, intention_order_id: j.intention_order_id ?? j.id };
      },
      async attachProviderRef(paymentId, ref) {
        const { error } = await admin.rpc('attach_provider_ref', { p_payment: paymentId, p_ref: ref });
        if (error) throw new Error(error.message);
      },
      cfg: {
        integrationIds: (Deno.env.get('PAYMOB_INTEGRATION_IDS') ?? '').split(',').map(Number).filter(Boolean),
        publicKey: Deno.env.get('PAYMOB_PUBLIC_KEY')!,
        notificationUrl: `${url}/functions/v1/paymob-webhook`,
        redirectionUrl: Deno.env.get('SITE_URL') ?? '',
      },
    }, request);
    return json(out);
  } catch (e) {
    const m = (e as Error).message;
    const known = ['nothing_to_pay', 'forbidden', 'not_authenticated'].some((k) => m.includes(k));
    console.error('checkout_failed', m);
    return json({ error: known ? m : 'checkout_failed' }, known ? 400 : 502);
  }
});
