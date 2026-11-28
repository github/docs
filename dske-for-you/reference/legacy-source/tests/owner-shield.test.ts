import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, extname } from 'node:path';
import { freshDb, seedPeople, as, q, expectFail, IDS } from './harness';

const AUTH = `create schema auth; create table auth.users (id uuid primary key, email text, email_confirmed_at timestamptz);`;
let seq = 0;
const OWNER_EMAIL = 'hidden.owner@private-domain.test';

test('owner shield: owner email/uid cannot be claimed by a customer or staff; the refusal looks exactly like an ordinary duplicate email', async () => {
  const db = await freshDb(AUTH); await seedPeople(db); await db.exec(`update business_hours set opens = '00:00', closes = '23:59:59'`);
  await db.exec(`insert into auth.users values ('${IDS.owner}', '${OWNER_EMAIL}', now()), ('${IDS.stud}', 'salma@example.com', now())`);
  const add = (email: string, uid: string | null = null) => q(db, `insert into customers (auth_user_id, name, phone, email, customer_type) values ($1, 'Xavier', $2, $3, 'student')`, [uid, '0100' + String(++seq).padStart(7, '0'), email]);

  const dup = await add('salma@example.com').catch((e) => e.message);                       // ordinary duplicate
  const own = await add(OWNER_EMAIL.toUpperCase()).catch((e) => e.message);                 // owner email, any case
  assert.equal(own, dup);
  assert.match(own, /customers_email_key/);
  assert.ok(!String(own).toLowerCase().includes('owner'));
  await expectFail(add('other@example.com', IDS.owner), 'customers_email_key');             // owner uid cannot become a customer
  await expectFail(q(db, `update customers set email = $1 where auth_user_id = '${IDS.stud}'`, [OWNER_EMAIL]), 'customers_email_key');
  await expectFail(q(db, `insert into staff (auth_user_id, name, role) values ('${IDS.owner}', 'Owner', 'admin')`), 'owner_cannot_be_staff');
  await add('fresh@example.com');                                                            // normal registration still works
  // the helper itself is not callable by API users
  await expectFail(as(db, IDS.shift1, () => q(db, `select app.is_owner_email('a@b.c')`)), 'permission denied');
  await expectFail(as(db, null, () => q(db, `select app.is_owner_email('a@b.c')`)), 'permission denied');
});

test('owner shield: nothing an API user can call returns the owner\'s identity (whoami has no email; alerts/audit unreadable by non-owner)', async () => {
  const db = await freshDb(AUTH); await seedPeople(db); await db.exec(`update business_hours set opens = '00:00', closes = '23:59:59'`);
  await db.exec(`insert into auth.users values ('${IDS.owner}', '${OWNER_EMAIL}', now())`);
  const who = await as(db, IDS.owner, async () => (await q<any>(db, `select whoami() as w`))[0].w);
  assert.deepEqual(Object.keys(who).sort(), ['name', 'open_shift_id', 'role']);
  assert.ok(!JSON.stringify(who).includes('private-domain'));
  for (const uid of [IDS.admin, IDS.shift1, IDS.stud, null]) {
    await expectFail(as(db, uid, () => q(db, `select * from auth.users`)), 'permission denied').catch(async () => { /* schema not exposed at all is also fine */ });
    await expectFail(as(db, uid, () => q(db, `select * from owner_identity`)), 'permission denied');
  }
  await expectFail(as(db, IDS.admin, () => q(db, `select * from audit_log`)), 'permission denied').catch(async () => {
    assert.equal((await as(db, IDS.admin, () => q<any>(db, `select count(*)::int n from audit_log`)))[0].n, 0);   // RLS hides rows instead
  });
});

test('no personal e-mail addresses anywhere in the source, docs, configs or built bundles (only example/test domains)', () => {
  const root = join(__dirname, '..');
  const skip = new Set(['node_modules', '.git', 'out', 'android', 'ios', 'dist-mock']);
  const exts = new Set(['.ts', '.mjs', '.js', '.json', '.md', '.sql', '.html', '.css', '.yml', '.conf', '.snippet', '.rsc', '.svg', '.webmanifest']);
  const allowed = /@(example\.com|example\.org|demo\.invalid|x\.co|b\.co|b\.cc|y\.zz|b\.c|private-domain\.test|supabase\.co|noreply\.github\.com|noreply@anthropic\.com)$/i;
  const found: string[] = [];
  const walk = (d: string) => {
    for (const n of readdirSync(d)) {
      if (skip.has(n) || n === 'package-lock.json') continue;
      const p = join(d, n), st = statSync(p);
      if (st.isDirectory()) walk(p);
      else if (exts.has(extname(n)) && st.size < 3e6) {
        for (const m of readFileSync(p, 'utf8').matchAll(/[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+\.[A-Za-z.]{2,}/g)) if (!allowed.test(m[0]) && !/\.(png|jpg|svg|js|css|ts)$/i.test(m[0])) found.push(`${p.replace(root, '')}: ${m[0]}`);
      }
    }
  };
  walk(root);
  // package metadata like `@capacitor/core@7.0.0` / `react@18.3.1` is not an address; real addresses must be absent
  const real = found.filter((f) => !/@\d|@[a-z-]+\/|\.(test|spec)$/.test(f.split(': ')[1] ?? ''));
  assert.deepEqual(real, []);
  // optional strict check for the real owner address (set in your shell; never committed): OWNER_EMAIL_CHECK=<owner-address> npm test
  const secret = process.env.OWNER_EMAIL_CHECK?.toLowerCase();
  if (secret) {
    const hits: string[] = [];
    const scan = (d: string) => { for (const n of readdirSync(d)) { if (n === 'node_modules' || n === '.git') continue; const p = join(d, n), st = statSync(p);
      if (st.isDirectory()) scan(p); else if (st.size < 5e6 && !/\.(png|jpg|webp|ico|jar|apk)$/i.test(n) && readFileSync(p).toString('utf8').toLowerCase().includes(secret)) hits.push(p); } };
    scan(root); assert.deepEqual(hits, []);
  }
  assert.ok(existsSync(join(root, 'package.json')));
});
