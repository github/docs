import { test } from 'node:test';
import assert from 'node:assert/strict';
import { freshDb, seedPeople, as, asService, setClock, q, expectFail, IDS } from './harness';
import { createStaff, weakPassword, type StaffAdminDeps } from '../supabase/functions/_shared/staff-admin';

function deps(over: Partial<StaffAdminDeps> = {}) {
  const made: any[] = [], deleted: string[] = [];
  const d: StaffAdminDeps = {
    async throttle() { return true; }, async isOwnerEmail(e) { return e === 'owner@private-domain.test'; },
    async createAuthUser(e) { if (e === 'taken@example.com') throw new Error('email_exists'); return 'uid-' + e; },
    async insertStaff(uid, name, role) { made.push({ uid, name, role }); }, async deleteAuthUser(u) { deleted.push(u); }, ...over,
  };
  return { d, made, deleted };
}
const good = { name: 'Sara Ali', email: 'Sara@Example.com', password: 'Str0ng-Pass-9', role: 'shift' };

test('createStaff: admin may create shift supervisors only, owner may create admins too; shift/anon/customer are refused', async () => {
  let t = deps(); let r = await createStaff(t.d, { role: 'admin', uid: 'a' }, good);
  assert.equal(r.status, 200); assert.deepEqual(t.made, [{ uid: 'uid-sara@example.com', name: 'Sara Ali', role: 'shift' }]);   // e-mail lower-cased
  t = deps(); assert.equal((await createStaff(t.d, { role: 'admin', uid: 'a' }, { ...good, role: 'admin' })).status, 403); assert.equal(t.made.length, 0);
  t = deps(); assert.equal((await createStaff(t.d, { role: 'owner', uid: 'o' }, { ...good, role: 'admin' })).status, 200);
  for (const role of ['shift', null] as const) assert.equal((await createStaff(deps().d, { role, uid: 'x' }, good)).status, 403);
  assert.equal((await createStaff(deps().d, { role: 'customer' as any, uid: 'x' }, good)).status, 403);
});

test('createStaff: validation (name, e-mail, role, strong password) and throttling', async () => {
  const run = (over: object) => createStaff(deps().d, { role: 'owner', uid: 'o' }, { ...good, ...over });
  assert.equal((await run({ name: ' ' })).body.code, 'invalid_name');
  assert.equal((await run({ email: 'not-an-email' })).body.code, 'invalid_email');
  assert.equal((await run({ role: 'owner' })).body.code, 'invalid_role');                 // nobody can mint an owner
  assert.equal((await run({ role: 'customer' })).body.code, 'invalid_role');
  for (const p of ['short1', 'allletterslong', '1234567890', 'aaaaaaaaaa1', 'Password123456', '']) { assert.equal((await run({ password: p })).body.code, 'weak_password', p); assert.ok(weakPassword(p)); }
  assert.equal(weakPassword('Str0ng-Pass-9'), false);
  const slow = deps({ async throttle() { return false; } });
  assert.equal((await createStaff(slow.d, { role: 'owner', uid: 'o' }, good)).status, 429); assert.equal(slow.made.length, 0);
});

test('createStaff: owner address and existing addresses give the SAME answer; a failed staff insert rolls the Auth user back', async () => {
  const a = await createStaff(deps().d, { role: 'owner', uid: 'o' }, { ...good, email: 'owner@private-domain.test' });
  const b = await createStaff(deps().d, { role: 'owner', uid: 'o' }, { ...good, email: 'taken@example.com' });
  assert.deepEqual(a, b); assert.equal(a.body.code, 'email_unavailable');
  const t = deps({ async insertStaff() { throw new Error('db down'); } });
  const r = await createStaff(t.d, { role: 'owner', uid: 'o' }, good);
  assert.equal(r.status, 500); assert.deepEqual(t.deleted, ['uid-sara@example.com']);
  assert.ok(!JSON.stringify(r).includes('db down'));                                        // internals never leak
});

test('set_staff_active: admin manages shift only, owner manages all, never self/owner; blocked while a shift is open; admin actions alert the owner', async () => {
  const db = await freshDb(); await seedPeople(db); await db.exec(`update business_hours set opens = '00:00', closes = '23:59:59'`); await setClock(db, '2026-12-05T10:00:00+02:00');
  const id = async (uid: string) => (await q<any>(db, `select id from staff where auth_user_id = '${uid}'`))[0].id;
  const set = (uid: string, target: string, on: boolean) => as(db, uid, () => q(db, `select set_staff_active($1, $2)`, [target, on]));
  const [admin, s1, s2] = [await id(IDS.admin), await id(IDS.shift1), await id(IDS.shift2)];
  await set(IDS.admin, s2, false);
  assert.equal((await q<any>(db, `select active from staff where id = '${s2}'`))[0].active, false);
  assert.equal((await as(db, IDS.shift2, () => q<any>(db, `select app.role() r`)))[0].r, null);       // a deactivated login is nobody
  assert.equal((await q<any>(db, `select count(*)::int n from alerts where kind = 'staff_status_changed'`))[0].n, 1);
  await set(IDS.admin, s2, true);
  await expectFail(set(IDS.admin, admin, false), 'cannot_change_self');
  await expectFail(set(IDS.shift1, s2, false), 'forbidden');
  await as(db, IDS.shift1, () => q(db, `select start_shift(0)`));
  await expectFail(set(IDS.admin, s1, false), 'shift_open');
  await expectFail(set(IDS.admin, '00000000-0000-0000-0000-00000000dead', false), 'staff_not_found');
  await set(IDS.owner, admin, false);                                                                  // owner may deactivate an admin, silently
  assert.equal((await q<any>(db, `select count(*)::int n from alerts where kind = 'staff_status_changed'`))[0].n, 2);
  await set(IDS.owner, admin, true);
  await expectFail(as(db, IDS.stud, () => q(db, `select set_staff_active($1, false)`, [s2])), 'forbidden');
  await expectFail(as(db, null, () => q(db, `select set_staff_active($1, false)`, [s2])), 'permission denied');
  await expectFail(as(db, IDS.admin, () => q(db, `select is_owner_email_public('a@b.c')`)), 'permission denied');
  await asService(db, async () => assert.equal((await q<any>(db, `select is_owner_email_public('a@b.c') r`))[0].r, false));
});
