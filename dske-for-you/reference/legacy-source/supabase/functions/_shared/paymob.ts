// Pure helpers (no Deno globals) so they run under Deno (Edge Functions) AND Node (tests).
// Source: Paymob docs — "HMAC Transaction Callback": SHA-512 over the listed fields concatenated in this order;
// the received digest arrives in the `hmac` query parameter.

export const HMAC_FIELDS = [
  'amount_cents', 'created_at', 'currency', 'error_occured', 'has_parent_transaction', 'id', 'integration_id',
  'is_3d_secure', 'is_auth', 'is_capture', 'is_refunded', 'is_standalone_payment', 'is_voided', 'order.id',
  'owner', 'pending', 'source_data.pan', 'source_data.sub_type', 'source_data.type', 'success',
] as const;

// deno-lint-ignore no-explicit-any
const getPath = (o: any, path: string) => path.split('.').reduce((a, k) => (a == null ? undefined : a[k]), o);

// deno-lint-ignore no-explicit-any
export function hmacString(obj: any): string {
  return HMAC_FIELDS.map((p) => {
    const v = getPath(obj, p);
    return v === undefined || v === null ? '' : String(v); // booleans -> "true"/"false"
  }).join('');
}

const hex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');

export async function sha512Hmac(message: string, secret: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-512' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', key, enc.encode(message)));
}

/** Constant-time comparison. */
export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

// deno-lint-ignore no-explicit-any
export async function verifyHmac(obj: any, secret: string, received: string | null): Promise<boolean> {
  if (!received || !secret) return false;
  return safeEqual(await sha512Hmac(hmacString(obj), secret), received.toLowerCase());
}

export type ConfirmFn = (providerRef: string, amountEgp: number, success: boolean) => Promise<string>;

/** Wallets only (Orange Cash / Vodafone Cash / WE Pay / Etisalat Cash / InstaPay-wallet). Anything else is never credited. */
export const WALLET_ONLY = ['wallet'];
export interface CallbackOpts { allowedSourceTypes?: string[]; onRejected?: (info: { ref: string; sourceType: string; amountEgp: number }) => Promise<void> }

/** Transaction-processed callback -> our idempotent SQL function. Returns the HTTP status to send back. */
export async function processCallback(
  // deno-lint-ignore no-explicit-any
  body: any, receivedHmac: string | null, secret: string, confirm: ConfirmFn, opts: CallbackOpts = {},
): Promise<{ status: number; result: string }> {
  if (!body || body.type !== 'TRANSACTION' || !body.obj) return { status: 200, result: 'ignored_type' };
  const obj = body.obj;
  if (!(await verifyHmac(obj, secret, receivedHmac))) return { status: 401, result: 'bad_hmac' };

  if (obj.pending === true) return { status: 200, result: 'ignored_pending' };
  if (obj.is_refunded === true || obj.is_voided === true) return { status: 200, result: 'ignored_refund_or_void' };
  if (obj.is_auth === true && obj.is_capture !== true) return { status: 200, result: 'ignored_auth_only' };

  const ref = String(obj.order?.id ?? '');
  if (!ref) return { status: 400, result: 'no_order' };
  const sourceType = String(obj.source_data?.type ?? '').toLowerCase();
  if (obj.success === true && !(opts.allowedSourceTypes ?? WALLET_ONLY).includes(sourceType)) {
    // money moved through a channel we do not accept (e.g. a card): never credit it; tell the owner so it can be refunded
    await opts.onRejected?.({ ref, sourceType, amountEgp: Number(obj.amount_cents) / 100 });
    return { status: 200, result: 'rejected_non_wallet' };
  }
  const result = await confirm(ref, Number(obj.amount_cents) / 100, obj.success === true && obj.error_occured !== true);
  return { status: 200, result };
}

export function buildIntentionBody(p: {
  amountEgp: number; integrationIds: number[]; paymentId: string; phone: string; name: string; email: string;
  itemName: string; notificationUrl: string; redirectionUrl: string;
}) {
  const [first, ...rest] = p.name.trim().split(/\s+/);
  const cents = Math.round(p.amountEgp * 100);
  return {
    amount: cents,
    currency: 'EGP',
    payment_methods: p.integrationIds,
    items: [{ name: p.itemName, amount: cents, description: p.itemName, quantity: 1 }],
    billing_data: {
      first_name: first || 'Customer', last_name: rest.join(' ') || 'NA', phone_number: p.phone,
      email: p.email, country: 'EG', city: 'NA', street: 'NA', building: 'NA', floor: 'NA', apartment: 'NA',
    },
    special_reference: p.paymentId,
    notification_url: p.notificationUrl,
    redirection_url: p.redirectionUrl,
  };
}

// Pattern per Paymob Unified Checkout — confirm against the sandbox before going live.
export const checkoutUrl = (publicKey: string, clientSecret: string) =>
  `https://accept.paymob.com/unifiedcheckout/?publicKey=${encodeURIComponent(publicKey)}&clientSecret=${encodeURIComponent(clientSecret)}`;
