import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hmacString, sha512Hmac, verifyHmac, processCallback, buildIntentionBody, HMAC_FIELDS } from '../supabase/functions/_shared/paymob';
import { formatAlert } from '../supabase/functions/_shared/alerts';

const SECRET = 'test-secret';
const obj = (over: any = {}) => ({
  amount_cents: 6000, created_at: '2026-11-20T10:00:00.000000', currency: 'EGP', error_occured: false,
  has_parent_transaction: false, id: 555, integration_id: 99, is_3d_secure: false, is_auth: false, is_capture: false,
  is_refunded: false, is_standalone_payment: true, is_voided: false, order: { id: 4242 }, owner: 7, pending: false,
  source_data: { pan: '01012345678', sub_type: 'wallet', type: 'wallet' }, success: true, ...over,
});

test('HMAC string follows Paymob field order, booleans lowercase', () => {
  const s = hmacString(obj());
  assert.equal(s, '60002026-11-20T10:00:00.000000EGPfalsefalse55599falsefalsefalsefalsetruefalse42427false01012345678walletwallettrue');
  assert.equal(HMAC_FIELDS.length, 20);
});

test('verifyHmac accepts the right digest, rejects tampering / wrong secret / empty', async () => {
  const o = obj();
  const good = await sha512Hmac(hmacString(o), SECRET);
  assert.equal(good.length, 128);
  assert.ok(await verifyHmac(o, SECRET, good));
  assert.ok(await verifyHmac(o, SECRET, good.toUpperCase()));
  assert.ok(!(await verifyHmac(obj({ amount_cents: 1 }), SECRET, good)));
  assert.ok(!(await verifyHmac(o, 'other', good)));
  assert.ok(!(await verifyHmac(o, SECRET, null)));
  assert.ok(!(await verifyHmac(o, '', good)));
});

test('processCallback: confirms paid transactions with EGP amount; ignores pending/refund/other types; rejects bad HMAC', async () => {
  const calls: any[] = [];
  const confirm = async (ref: string, amt: number, ok: boolean) => { calls.push([ref, amt, ok]); return 'paid'; };
  const sign = (o: any) => sha512Hmac(hmacString(o), SECRET);

  const o = obj();
  assert.deepEqual(await processCallback({ type: 'TRANSACTION', obj: o }, await sign(o), SECRET, confirm), { status: 200, result: 'paid' });
  assert.deepEqual(calls, [['4242', 60, true]]);

  assert.equal((await processCallback({ type: 'TRANSACTION', obj: o }, 'f'.repeat(128), SECRET, confirm)).status, 401);
  assert.equal(calls.length, 1);

  for (const [over, res] of [[{ pending: true }, 'ignored_pending'], [{ is_refunded: true }, 'ignored_refund_or_void'],
                             [{ is_voided: true }, 'ignored_refund_or_void'], [{ is_auth: true }, 'ignored_auth_only']] as const) {
    const x = obj(over);
    assert.equal((await processCallback({ type: 'TRANSACTION', obj: x }, await sign(x), SECRET, confirm)).result, res);
  }
  assert.equal((await processCallback({ type: 'TOKEN', obj: {} }, null, SECRET, confirm)).result, 'ignored_type');
  assert.equal(calls.length, 1);

  const failed = obj({ success: false });
  await processCallback({ type: 'TRANSACTION', obj: failed }, await sign(failed), SECRET, confirm);
  assert.deepEqual(calls[1], ['4242', 60, false]);
});

test('intention body: amount in cents, payment id as special_reference, wallet phone included', () => {
  const b = buildIntentionBody({ amountEgp: 18.75, integrationIds: [1, 2], paymentId: 'pay-1', phone: '01012345678',
    name: 'Student Salma', email: 'a@b.co', itemName: 'x', notificationUrl: 'https://n', redirectionUrl: 'https://r' });
  assert.equal(b.amount, 1875);
  assert.equal(b.items[0]?.amount, 1875);
  assert.equal(b.special_reference, 'pay-1');
  assert.equal(b.billing_data.phone_number, '01012345678');
  assert.equal(b.billing_data.first_name, 'Student');
});

test('alert formatter renders Arabic title + details', () => {
  const t = formatAlert({ id: 9, at: '2026-11-20', kind: 'cash_mismatch', severity: 'critical', detail: { difference: -50 } });
  assert.ok(t.includes('🚨') && t.includes('فرق في جرد الكاش') && t.includes('difference: -50') && t.includes('#9'));
});

test('wallets only: a successful CARD (or any non-wallet) transaction is never credited, raises a critical alert once, and a wallet one still pays', async () => {
  const sign = (o: any) => sha512Hmac(hmacString(o), SECRET);
  const calls: string[] = [], rejected: any[] = [];
  const confirm = async (ref: string) => { calls.push(ref); return 'paid'; };
  const opts = { onRejected: async (i: any) => { rejected.push(i); } };
  for (const type of ['card', 'CARD', 'valu', '', 'bank_installment']) {
    const o = obj({ source_data: { pan: '4111', sub_type: 'Visa', type }, order: { id: 777 } });
    assert.deepEqual(await processCallback({ type: 'TRANSACTION', obj: o }, await sign(o), SECRET, confirm, opts), { status: 200, result: 'rejected_non_wallet' });
  }
  assert.deepEqual(calls, []); assert.equal(rejected.length, 5); assert.deepEqual(rejected[0], { ref: '777', sourceType: 'card', amountEgp: rejected[0].amountEgp });
  const w = obj({ order: { id: 778 } });
  assert.equal((await processCallback({ type: 'TRANSACTION', obj: w }, await sign(w), SECRET, confirm, opts)).result, 'paid'); assert.deepEqual(calls, ['778']);
  const failedCard = obj({ success: false, source_data: { type: 'card' }, order: { id: 779 } });          // a failed card attempt is just a failure, not an alert
  await processCallback({ type: 'TRANSACTION', obj: failedCard }, await sign(failedCard), SECRET, confirm, opts); assert.equal(rejected.length, 5);
  const bad = obj({ source_data: { type: 'card' } });                                                      // forged callback: HMAC checked BEFORE anything else
  assert.equal((await processCallback({ type: 'TRANSACTION', obj: bad }, 'a'.repeat(128), SECRET, confirm, opts)).status, 401);
  const explicit = obj({ source_data: { type: 'card' }, order: { id: 780 } });
  assert.equal((await processCallback({ type: 'TRANSACTION', obj: explicit }, await sign(explicit), SECRET, confirm, { allowedSourceTypes: ['wallet', 'card'] })).result, 'paid');   // opt-in only
});
