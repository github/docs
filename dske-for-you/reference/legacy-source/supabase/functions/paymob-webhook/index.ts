// Paymob "transaction processed" callback -> idempotent confirm_online_payment().
// Deploy with --no-verify-jwt (Paymob cannot send a Supabase JWT); authenticity is the SHA-512 HMAC.
import { createClient } from 'jsr:@supabase/supabase-js@2';
import { processCallback } from '../_shared/paymob.ts';

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('method_not_allowed', { status: 405 });
  const body = await req.json().catch(() => null);
  const hmac = new URL(req.url).searchParams.get('hmac');
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  try {
    const { status, result } = await processCallback(body, hmac, Deno.env.get('PAYMOB_HMAC_SECRET') ?? '', async (ref, amount, success) => {
      const { data, error } = await admin.rpc('confirm_online_payment', { p_provider_ref: ref, p_amount: amount, p_success: success });
      if (error) throw new Error(error.message);
      return data as string;
    }, {
      allowedSourceTypes: (Deno.env.get('PAYMENT_SOURCE_TYPES') ?? 'wallet').split(',').map((x) => x.trim().toLowerCase()).filter(Boolean),
      async onRejected(i) {
        await admin.from('alerts').insert({ kind: 'payment_rejected_non_wallet', severity: 'critical', detail: i, dedupe_key: `nonwallet:${i.ref}` });
      },
    });
    return Response.json({ result }, { status });
  } catch (e) {
    console.error('webhook_failed', (e as Error).message);
    return Response.json({ result: 'error' }, { status: 500 }); // non-2xx => Paymob retries
  }
});
