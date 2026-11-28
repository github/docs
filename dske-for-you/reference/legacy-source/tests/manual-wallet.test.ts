import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import type { PGlite } from '@electric-sql/pglite';
import { freshDb, seedPeople, setClock, as, q, expectFail, IDS } from './harness';

let db: PGlite; let cust: string, cust2: string;
before(async () => {
  db = await freshDb(); await seedPeople(db); await db.exec(`update business_hours set opens = '00:00', closes = '23:59:59'`);
  await setClock(db, '2026-12-14T10:00:00+02:00');
  cust = (await q<any>(db, `select id from customers where auth_user_id = '${IDS.stud}'`))[0].id;
  cust2 = (await q<any>(db, `select id from customers where auth_user_id = '${IDS.nonstud}'`))[0].id;
});
const rpc = (uid: string, sql: string, a: unknown[] = []) => as(db, uid, () => q<any>(db, sql, a));

test('receiving numbers: admin/owner set them, customers only see ACTIVE ones through the function, tables are closed', async () => {
  await expectFail(rpc(IDS.shift1, `select set_payment_receiver('orange_cash','01000000000','x')`), 'forbidden');
  await rpc(IDS.admin, `select set_payment_receiver('orange_cash','01012345678','أورنج')`);
  await rpc(IDS.admin, `select set_payment_receiver('etisalat_cash','01112345678','اتصالات')`);
  await rpc(IDS.owner, `select set_payment_receiver('etisalat_cash','01112345678','اتصالات',false)`);
  const seen = await rpc(IDS.stud, `select * from payment_receivers_for_me()`);
  assert.deepEqual(seen.map((r: any) => r.wallet), ['orange_cash']);
  await expectFail(rpc(IDS.stud, `select * from payment_receivers`), 'permission denied');
  await expectFail(rpc(IDS.stud, `select * from wallet_claims`), 'permission denied');
});

test('happy path: intent -> claim -> staff approves with the exact amount -> hours credited, owner alert, one-time reference', async () => {
  const pay = (await rpc(IDS.stud, `select create_payment_intent(p_customer => $1, p_kind => 'hours', p_space => 'floor1', p_hours => 2) r`, [cust]))[0].r;
  await expectFail(rpc(IDS.stud, `select submit_wallet_claim($1,'vodafone_cash','01099999999','REF123456')`, [pay.payment_id]), 'wallet_not_accepted');
  const claim = (await rpc(IDS.stud, `select submit_wallet_claim($1,'orange_cash','01099999999','REF123456') c`, [pay.payment_id]))[0].c;
  await expectFail(rpc(IDS.stud, `select submit_wallet_claim($1,'orange_cash','01099999999','OTHER9999')`, [pay.payment_id]), 'claim_already_exists');
  assert.equal((await rpc(IDS.stud, `select 1 from payments where id = $1 and status = 'pending'`, [pay.payment_id])).length, 1);   // nothing credited yet
  const list = await rpc(IDS.admin, `select * from wallet_claims_pending()`);
  assert.equal(list.length, 1); assert.equal(Number(list[0].amount), Number(pay.amount));
  await expectFail(rpc(IDS.stud, `select * from wallet_claims_pending()`), 'forbidden');
  await expectFail(rpc(IDS.stud, `select review_wallet_claim($1,true,$2)`, [claim, pay.amount]), 'forbidden');
  await expectFail(rpc(IDS.shift1, `select review_wallet_claim($1,true,$2)`, [claim, pay.amount]), 'no_open_shift');
  await rpc(IDS.shift1, `select start_shift(0)`);
  await expectFail(rpc(IDS.shift1, `select review_wallet_claim($1,true,$2)`, [claim, Number(pay.amount) - 1]), 'amount_must_match');
  assert.equal((await rpc(IDS.shift1, `select review_wallet_claim($1,true,$2) r`, [claim, pay.amount]))[0].r, 'approved');
  assert.equal((await q<any>(db, `select sum(minutes_left)::int m from hour_packs where customer_id = '${cust}'`))[0].m, 120);
  await expectFail(rpc(IDS.shift1, `select review_wallet_claim($1,true,$2)`, [claim, pay.amount]), 'claim_already_decided');
  assert.equal((await q<any>(db, `select count(*)::int n from alerts where kind = 'wallet_claim_approved'`))[0].n, 1);
  // the same transfer reference cannot pay a second bill
  const pay2 = (await rpc(IDS.nonstud, `select create_payment_intent(p_customer => $1, p_kind => 'hours', p_space => 'floor1', p_hours => 1) r`, [cust2]))[0].r;
  await expectFail(rpc(IDS.nonstud, `select submit_wallet_claim($1,'orange_cash','01011112222','ref123456')`, [pay2.payment_id]), 'claim_already_exists');
});

test('rejection leaves the payment pending; a customer cannot claim somebody else\'s payment; bad formats are refused', async () => {
  const pay = (await rpc(IDS.nonstud, `select create_payment_intent(p_customer => $1, p_kind => 'day_pass', p_space => 'floor1') r`, [cust2]))[0].r;
  await expectFail(rpc(IDS.stud, `select submit_wallet_claim($1,'orange_cash','01011112222','ABCDEF12')`, [pay.payment_id]), 'payment_not_found');
  await expectFail(rpc(IDS.nonstud, `select submit_wallet_claim($1,'orange_cash','12','ABCDEF12')`, [pay.payment_id]), 'check');
  await expectFail(rpc(IDS.nonstud, `select submit_wallet_claim($1,'orange_cash','01011112222','a b')`, [pay.payment_id]), 'check');
  const claim = (await rpc(IDS.nonstud, `select submit_wallet_claim($1,'orange_cash','01011112222','ABCDEF12') c`, [pay.payment_id]))[0].c;
  assert.equal((await rpc(IDS.admin, `select review_wallet_claim($1,false,null,'لم يصل تحويل') r`, [claim]))[0].r, 'rejected');
  assert.equal((await q<any>(db, `select status from payments where id = '${pay.payment_id}'`))[0].status, 'pending');
  assert.equal((await q<any>(db, `select count(*)::int n from day_passes where customer_id = '${cust2}'`))[0].n, 0);
  // a rejected reference may be tried again (typo) on a new claim
  await rpc(IDS.nonstud, `select submit_wallet_claim($1,'orange_cash','01011112222','ABCDEF12')`, [pay.payment_id]);
});
