import { PGlite } from '@electric-sql/pglite';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const MIGRATIONS = join(__dirname, '..', 'supabase', 'migrations');

export const IDS = {
  owner: '00000000-0000-0000-0000-0000000000a1',
  admin: '00000000-0000-0000-0000-0000000000b1',
  shift1: '00000000-0000-0000-0000-0000000000c1',
  shift2: '00000000-0000-0000-0000-0000000000c2',
  stud: '00000000-0000-0000-0000-0000000000d1',
  nonstud: '00000000-0000-0000-0000-0000000000d2',
};

/** `pre` runs before the migrations (e.g. a stub `auth` schema to mimic Supabase). */
export async function freshDb(pre = ''): Promise<PGlite> {
  const db = new PGlite();
  if (pre) await db.exec(pre);
  const files = readdirSync(MIGRATIONS).filter((f) => f.endsWith('.sql')).sort();
  for (const f of files) {
    try {
      await db.exec(readFileSync(join(MIGRATIONS, f), 'utf8'));
    } catch (e: any) {
      throw new Error(`migration ${f} failed: ${e.message}`);
    }
  }
  // test-only clock override (production keeps app.now() = now())
  await db.exec(`
    create table public.app_test_clock (ts timestamptz);
    grant select on public.app_test_clock to public;
    create or replace function app.now() returns timestamptz language sql stable as
      $$ select coalesce((select ts from public.app_test_clock limit 1), now()) $$;
  `);
  return db;
}

export async function setClock(db: PGlite, iso: string) {
  await db.exec(`delete from app_test_clock; insert into app_test_clock values ('${iso}')`);
}

/** Run as a given API identity: role + JWT sub. uid=null => anon. */
export async function as<T>(db: PGlite, uid: string | null, fn: () => Promise<T>): Promise<T> {
  await db.exec(`reset role; select set_config('request.jwt.claims', '${uid ? JSON.stringify({ sub: uid }) : ''}', false)`);
  await db.exec(uid ? 'set role authenticated' : 'set role anon');
  try {
    return await fn();
  } finally {
    await db.exec('reset role');
    await db.exec(`select set_config('request.jwt.claims', '', false)`);
  }
}

export async function asService<T>(db: PGlite, fn: () => Promise<T>): Promise<T> {
  await db.exec(`reset role; select set_config('request.jwt.claims', '', false); set role service_role`);
  try {
    return await fn();
  } finally {
    await db.exec('reset role');
  }
}

/** Seed identities as superuser (what the owner's setup script / Supabase Auth would do). */
export async function seedPeople(db: PGlite) {
  await db.exec(`
    insert into owner_identity values ('${IDS.owner}');
    insert into staff (auth_user_id, name, role) values
      ('${IDS.admin}', 'Admin Amr', 'admin'),
      ('${IDS.shift1}', 'Shift Sara', 'shift'),
      ('${IDS.shift2}', 'Shift Samy', 'shift');
    insert into customers (auth_user_id, name, phone, email, customer_type, email_confirmed) values
      ('${IDS.stud}', 'Student Salma', '01012345678', 'salma@example.com', 'student', true),
      ('${IDS.nonstud}', 'Normal Nader', '01112345678', 'nader@example.com', 'non_student', true);
  `);
}

export async function q<T = any>(db: PGlite, sql: string, params: any[] = []): Promise<T[]> {
  const r = await db.query<T>(sql, params);
  return r.rows;
}

/** Expect a SQL call to fail with a message containing `needle`. */
export async function expectFail(p: Promise<unknown>, needle: string) {
  try {
    await p;
  } catch (e: any) {
    if (!String(e.message).includes(needle)) throw new Error(`expected error containing "${needle}", got: ${e.message}`);
    return;
  }
  throw new Error(`expected failure containing "${needle}" but the call succeeded`);
}
