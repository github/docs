// "Scan QR -> enter phone only" login, made safe.
// A phone number is not a secret, so the phone alone NEVER opens an account. Flow:
//   * same device: the Supabase session stored on the device is still valid -> no prompt at all;
//   * new/expired device: phone -> a one-time sign-in link is emailed to the address registered at signup.
// The response is identical whether or not the phone exists (no account enumeration) and attempts are rate-limited.
import { normalizeEgPhone } from './phone.ts';

export interface PhoneLoginDeps {
  throttle(key: string, max: number, windowSeconds: number): Promise<boolean>;
  findCustomerEmail(phone: string): Promise<string | null>;
  sendMagicLink(email: string): Promise<void>;
  log?(msg: string): void;
}

export const LIMITS = { perPhone: { max: 3, windowSeconds: 900 }, perIp: { max: 20, windowSeconds: 900 } } as const;

export async function phoneLogin(
  deps: PhoneLoginDeps, rawPhone: unknown, ip: string | null,
): Promise<{ status: number; body: { ok: boolean; code: string } }> {
  const phone = normalizeEgPhone(rawPhone);
  if (!phone) return { status: 400, body: { ok: false, code: 'invalid_phone' } };

  const okPhone = await deps.throttle(`phone:${phone}`, LIMITS.perPhone.max, LIMITS.perPhone.windowSeconds);
  const okIp = ip ? await deps.throttle(`ip:${ip}`, LIMITS.perIp.max, LIMITS.perIp.windowSeconds) : true;
  if (!okPhone || !okIp) return { status: 429, body: { ok: false, code: 'too_many_requests' } };

  try {
    const email = await deps.findCustomerEmail(phone);
    if (email) await deps.sendMagicLink(email);
  } catch (e) {
    deps.log?.(`phone_login_failed: ${(e as Error).message}`); // never reveal to the caller
  }
  return { status: 200, body: { ok: true, code: 'sent_if_registered' } };
}
