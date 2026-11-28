import { test } from 'node:test';
import assert from 'node:assert/strict';
import { freshDb, as, q, expectFail } from './harness';

const U = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, '0')}`;

test('bootstrap SQL: owner is a hidden ghost (not in staff), admin/shift get their roles, rerun is idempotent, quotes are safe', async () => {
  const { bootstrapSql } = await import('../scripts/bootstrap-people.mjs' as string);
  const sql: string = bootstrapSql({ owner: U(1), admins: [{ id: U(2), name: "Amr O'Brien" }], shifts: [{ id: U(3), name: 'Sara' }] });
  const db = await freshDb();
  await db.exec(sql); await db.exec(sql);
  const role = (u: string) => as(db, u, async () => (await q<any>(db, `select app.role() as r`))[0].r);
  assert.equal(await role(U(1)), 'owner'); assert.equal(await role(U(2)), 'admin'); assert.equal(await role(U(3)), 'shift');
  assert.equal((await q<any>(db, `select count(*)::int n from staff`))[0].n, 2);
  assert.equal((await q<any>(db, `select count(*)::int n from staff where auth_user_id = '${U(1)}'`))[0].n, 0);
  assert.equal((await q<any>(db, `select name from staff where auth_user_id = '${U(2)}'`))[0].name, "Amr O'Brien");
  assert.equal(await as(db, U(3), async () => (await q<any>(db, `select count(*)::int n from staff`))[0].n), 0);   // a shift supervisor cannot list staff
  assert.equal(await as(db, U(2), async () => (await q<any>(db, `select count(*)::int n from staff`))[0].n), 2);   // admin can
  await expectFail(as(db, U(2), () => q(db, `select * from owner_identity`)), 'permission denied');                    // nobody can even read the owner row
  assert.throws(() => bootstrapSql({ owner: 'nope' }), /invalid uuid/);
  assert.throws(() => bootstrapSql({ owner: U(1), admins: [{ id: U(1), name: 'Dup' }] }), /twice/);
  assert.throws(() => bootstrapSql({ owner: U(1), shifts: [{ id: U(4), name: '' }] }), /name required/);
  assert.throws(() => bootstrapSql({ owner: U(1), shifts: [{ id: "x'; drop table staff;--", name: 'Bad' }] }), /invalid uuid/);
});

test('exactly one owner: a second owner is refused (even by the bootstrap SQL), re-running the same owner is fine, staff/admins are unlimited', async () => {
  const { bootstrapSql } = await import('../scripts/bootstrap-people.mjs' as string);
  const db = await freshDb();
  await db.exec(bootstrapSql({ owner: U(1) })); await db.exec(bootstrapSql({ owner: U(1) }));
  await expectFail(db.exec(bootstrapSql({ owner: U(9) })), 'owner_identity_single');
  await expectFail(db.exec(`insert into owner_identity values ('${U(8)}')`), 'owner_identity_single');
  const many = { owner: U(1), admins: Array.from({ length: 5 }, (_, i) => ({ id: U(100 + i), name: `Admin ${i}` })), shifts: Array.from({ length: 25 }, (_, i) => ({ id: U(200 + i), name: `Shift ${i}` })) };
  await db.exec(bootstrapSql(many));
  assert.equal((await q<any>(db, `select count(*)::int n from staff`))[0].n, 30);
  assert.equal((await q<any>(db, `select count(*)::int n from owner_identity`))[0].n, 1);
});
