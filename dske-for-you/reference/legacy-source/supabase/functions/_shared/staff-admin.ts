// Creates staff accounts (Auth user + staff row). Only admins (shift supervisors only) and the owner (anyone) may call it.
// The owner's login address can never be taken: the refusal is the same "email_unavailable" as for any existing address.
export type Role = 'owner' | 'admin' | 'shift';
export interface StaffAdminDeps {
  throttle(key: string, max: number, windowSeconds: number): Promise<boolean>;
  isOwnerEmail(email: string): Promise<boolean>;
  createAuthUser(email: string, password: string): Promise<string>;      // throws 'email_exists' when taken
  insertStaff(uid: string, name: string, role: 'admin' | 'shift'): Promise<void>;
  deleteAuthUser(uid: string): Promise<void>;
  log?(m: string): void;
}
export interface CreateStaffInput { name?: unknown; email?: unknown; password?: unknown; role?: unknown }
export type Result = { status: number; body: { ok: boolean; code: string; staff_uid?: string } };

const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/;
export const weakPassword = (p: string) => p.length < 10 || !/[A-Za-z]/.test(p) || !/\d/.test(p) || new Set(p).size < 6 || /password|12345678|qwerty/i.test(p);

export async function createStaff(deps: StaffAdminDeps, caller: { role: Role | null; uid: string }, input: CreateStaffInput): Promise<Result> {
  const fail = (status: number, code: string): Result => ({ status, body: { ok: false, code } });
  if (caller.role !== 'admin' && caller.role !== 'owner') return fail(403, 'forbidden');
  const name = typeof input.name === 'string' ? input.name.trim() : '';
  const email = typeof input.email === 'string' ? input.email.trim().toLowerCase() : '';
  const password = typeof input.password === 'string' ? input.password : '';
  const role = input.role;
  if (name.length < 2 || name.length > 80) return fail(400, 'invalid_name');
  if (!EMAIL.test(email)) return fail(400, 'invalid_email');
  if (role !== 'shift' && role !== 'admin') return fail(400, 'invalid_role');
  if (caller.role === 'admin' && role !== 'shift') return fail(403, 'forbidden');
  if (weakPassword(password)) return fail(400, 'weak_password');
  if (!(await deps.throttle(`staff-create:${caller.uid}`, 20, 3600))) return fail(429, 'too_many_requests');

  if (await deps.isOwnerEmail(email)) return fail(409, 'email_unavailable');
  let uid: string;
  try { uid = await deps.createAuthUser(email, password); }
  catch (e) { return (e as Error).message === 'email_exists' ? fail(409, 'email_unavailable') : (deps.log?.(`createAuthUser: ${(e as Error).message}`), fail(500, 'failed')); }
  try { await deps.insertStaff(uid, name, role); }
  catch (e) {
    deps.log?.(`insertStaff: ${(e as Error).message}`);
    await deps.deleteAuthUser(uid).catch((x) => deps.log?.(`rollback_failed: ${(x as Error).message}`));   // never leave an orphan login
    return fail(500, 'failed');
  }
  return { status: 200, body: { ok: true, code: 'created', staff_uid: uid } };
}
