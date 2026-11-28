// Online checkout orchestration (pure; all I/O injected so it is unit-tested without Paymob/Supabase).
// Order of operations matters:
//   1. the DATABASE prices the payment (create_payment_intent) — the client never sends an amount;
//   2. we ask Paymob for an intention for exactly that amount;
//   3. we link Paymob's order id to our payment row so the webhook can find it.
import { buildIntentionBody, checkoutUrl } from './paymob.ts';

const PAY_KINDS = ['session', 'order', 'hours', 'day_pass', 'offer'] as const;
export type PayKind = (typeof PAY_KINDS)[number];

export interface CheckoutRequest {
  kind: PayKind; session?: string; order?: string; space?: string; hours?: number; offer?: string;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function validateCheckoutRequest(b: any): CheckoutRequest {
  if (!b || typeof b !== 'object') throw new Error('bad_request');
  if (!PAY_KINDS.includes(b.kind)) throw new Error('bad_kind');
  const r: CheckoutRequest = { kind: b.kind };
  for (const k of ['session', 'order', 'offer'] as const) {
    if (b[k] != null) { if (typeof b[k] !== 'string' || !UUID.test(b[k])) throw new Error(`bad_${k}`); r[k] = b[k]; }
  }
  if (b.space != null) { if (typeof b.space !== 'string' || !/^[a-z0-9_]{2,32}$/.test(b.space)) throw new Error('bad_space'); r.space = b.space; }
  if (b.hours != null) {
    const h = Number(b.hours);
    if (!Number.isFinite(h) || h <= 0 || h > 200) throw new Error('bad_hours');
    r.hours = h;
  }
  const need: Record<PayKind, (keyof CheckoutRequest)[]> = {
    session: ['session'], order: ['order'], hours: ['space', 'hours'], day_pass: ['space'], offer: ['offer'],
  };
  for (const k of need[r.kind]) if (r[k] == null) throw new Error(`missing_${k}`);
  return r;
}

export interface CheckoutDeps {
  customer: { id: string; name: string; phone: string; email: string };
  /** user-scoped RPC create_payment_intent (RLS/permissions of the caller apply) */
  createPaymentIntent(req: CheckoutRequest, customerId: string): Promise<{ payment_id: string; amount: number }>;
  /** Paymob Intention API call */
  createIntention(body: ReturnType<typeof buildIntentionBody>): Promise<{ client_secret: string; intention_order_id: string | number }>;
  /** service-role RPC attach_provider_ref */
  attachProviderRef(paymentId: string, providerRef: string): Promise<void>;
  cfg: { integrationIds: number[]; publicKey: string; notificationUrl: string; redirectionUrl: string };
}

const ITEM_NAMES: Record<PayKind, string> = {
  session: 'Workspace session', order: 'Drinks & food order', hours: 'Prepaid hours', day_pass: 'Full-day pass', offer: 'Package offer',
};

export async function createCheckout(deps: CheckoutDeps, req: CheckoutRequest) {
  const intent = await deps.createPaymentIntent(req, deps.customer.id);
  const amount = Number(intent.amount);
  if (!(amount > 0)) throw new Error('nothing_to_pay');

  let gw;
  try {
    gw = await deps.createIntention(buildIntentionBody({
      amountEgp: amount, integrationIds: deps.cfg.integrationIds, paymentId: intent.payment_id,
      phone: deps.customer.phone, name: deps.customer.name, email: deps.customer.email,
      itemName: ITEM_NAMES[req.kind], notificationUrl: deps.cfg.notificationUrl, redirectionUrl: deps.cfg.redirectionUrl,
    }));
  } catch (e) {
    throw new Error(`gateway_error:${(e as Error).message}`);
  }
  if (!gw?.client_secret || gw.intention_order_id == null) throw new Error('gateway_error:bad_response');

  await deps.attachProviderRef(intent.payment_id, String(gw.intention_order_id));
  return { payment_id: intent.payment_id, amount, checkout_url: checkoutUrl(deps.cfg.publicKey, gw.client_secret) };
}
