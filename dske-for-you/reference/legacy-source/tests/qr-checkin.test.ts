import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import type { PGlite } from '@electric-sql/pglite';
import { freshDb, seedPeople, as, q, expectFail, IDS } from './harness';
import { makeCode, parseCode, checksum } from '../apps/shared/checkin';

let db: PGlite; let cid = '';
const rpc = (uid: string | null, sql: string, p: unknown[] = []) => as(db, uid, () => q<any>(db, sql, p));
before(async () => { db = await freshDb(); await seedPeople(db); cid = (await q<any>(db, `select id from customers where auth_user_id = '${IDS.stud}'`))[0].id; });

test('TS checksum == SQL checksum for 500 random ids; make/parse round-trip; tampering is rejected', async () => {
  const ids = (await q<any>(db, `select gen_random_uuid()::text id from generate_series(1, 500)`)).map((r) => r.id as string);
  const sql = await q<any>(db, `select id, app.checkin_checksum(id::uuid) ck from unnest($1::text[]) id`, [ids]);
  for (const r of sql) assert.equal(await checksum(r.id), r.ck);
  const code = await makeCode(ids[0]!); assert.equal(await parseCode(code), ids[0]);
  assert.equal(await parseCode(code.slice(0, -1) + (code.endsWith('0') ? '1' : '0')), null);
  for (const bad of ['', 'WS1.', 'hello', 'WS2.' + ids[0] + '.000000', code + ' x', `WS1.${ids[0]}`]) assert.equal(await parseCode(bad), null, bad);
});

test('customer gets a code; staff resolve it; customers and strangers cannot; forged or unknown codes are refused', async () => {
  const mine = (await rpc(IDS.stud, `select my_checkin_code() c`))[0].c; assert.match(mine, /^WS1\.[0-9a-f-]{36}\.[0-9a-f]{6}$/);
  await expectFail(rpc(IDS.shift1, `select my_checkin_code()`), 'forbidden');
  await expectFail(rpc(null, `select my_checkin_code()`), 'permission denied');
  const r = (await rpc(IDS.shift1, `select customer_by_code($1) r`, [mine]))[0].r;
  assert.deepEqual([r.id, r.name, r.customer_type, r.active_session, r.first_visit], [cid, 'Student Salma', 'student', false, true]);
  await expectFail(rpc(IDS.stud, `select customer_by_code($1)`, [mine]), 'forbidden');
  await expectFail(rpc(IDS.shift1, `select customer_by_code($1)`, [mine.slice(0, -1) + (mine.endsWith('a') ? 'b' : 'a')]), 'invalid_code');
  await expectFail(rpc(IDS.shift1, `select customer_by_code('garbage')`), 'invalid_code');
  const ghost = '00000000-0000-0000-0000-00000000ffff'; const ck = (await q<any>(db, `select app.checkin_checksum('${ghost}'::uuid) c`))[0].c;
  await expectFail(rpc(IDS.shift1, `select customer_by_code($1)`, [`WS1.${ghost}.${ck}`]), 'customer_not_found');
  await db.exec(`update customers set deleted_at = now() where id = '${cid}'`);
  await expectFail(rpc(IDS.shift1, `select customer_by_code($1)`, [mine]), 'customer_not_found');
  await db.exec(`update customers set deleted_at = null where id = '${cid}'`);
});
