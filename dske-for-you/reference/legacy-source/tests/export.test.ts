import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import type { PGlite } from '@electric-sql/pglite';
import { freshDb, seedPeople, setClock, as, q, expectFail, IDS } from './harness';
import { toCsv, csvCell } from '../apps/staff-app/src/csv';
import { exportArgs } from '../apps/staff-app/src/contract';

let db: PGlite;
before(async () => { db = await freshDb(); await seedPeople(db); await db.exec(`update business_hours set opens = '00:00', closes = '23:59:59'`); await setClock(db, '2026-12-14T10:00:00+02:00'); });

test('export_payments: admin/owner only, Cairo-date range, paid rows only, staff name shown, bad ranges refused', async () => {
  const cust = (await q<any>(db, `select id from customers where auth_user_id = '${IDS.stud}'`))[0].id;
  await as(db, IDS.shift1, () => q(db, `select start_shift(0)`));
  await as(db, IDS.shift1, () => q(db, `select record_cash_sale($1,'hours',null,null,'floor1',2)`, [cust]));
  await as(db, IDS.stud, () => q(db, `select create_payment_intent(p_customer => $1, p_kind => 'day_pass', p_space => 'floor1')`, [cust]));   // pending: must not appear
  await expectFail(as(db, IDS.shift1, () => q(db, `select * from export_payments('2026-12-14','2026-12-14')`)), 'forbidden');
  await expectFail(as(db, IDS.stud, () => q(db, `select * from export_payments('2026-12-14','2026-12-14')`)), 'forbidden');
  const a = exportArgs('2026-12-14', '2026-12-14');
  const rows = await as(db, IDS.admin, () => q<any>(db, `select * from export_payments(p_from => $1, p_to => $2)`, [a.p_from, a.p_to]));
  assert.equal(rows.length, 1); assert.equal(rows[0].method, 'cash'); assert.equal(Number(rows[0].amount), 30); assert.ok(rows[0].staff_name);
  assert.equal((await as(db, IDS.owner, () => q<any>(db, `select * from export_payments('2026-12-15','2026-12-20')`))).length, 0);
  await expectFail(as(db, IDS.owner, () => q(db, `select * from export_payments('2026-12-20','2026-12-15')`)), 'invalid_range');
  await expectFail(as(db, IDS.owner, () => q(db, `select * from export_payments('2024-01-01','2026-12-15')`)), 'invalid_range');
});

test('csv: BOM + quoting + formula-injection guard', () => {
  assert.equal(csvCell('=HYPERLINK("x")'), `"'=HYPERLINK(""x"")"`);
  assert.equal(csvCell('+1'), "'+1"); assert.equal(csvCell('-2'), "'-2"); assert.equal(csvCell('@cmd'), "'@cmd");
  assert.equal(csvCell('a,b'), '"a,b"'); assert.equal(csvCell('سلمى'), 'سلمى'); assert.equal(csvCell(null), ''); assert.equal(csvCell(40), '40');
  const out = toCsv(['a', 'b'], [[1, 'x\ny']]);
  assert.ok(out.startsWith('﻿a,b\r\n')); assert.ok(out.includes('1,"x\ny"'));
});
