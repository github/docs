// Pure checkout rules shared by the API and the app (no I/O, fully unit-tested).

export const CASH_QR_PREFIX = "DSKE-CASH/1";
export const CASH_QR_TTL_MS = 10 * 60 * 1000;
export const WALLET_SUBMIT_TTL_MS = 60 * 60 * 1000;

export type CheckoutLineKind = "session" | "order" | "day_pass";
export interface CheckoutLine {
  kind: CheckoutLineKind;
  paymentId: number;
  labelAr: string;
  labelEn: string;
  amount: number;
}

export const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

/** Exact to the piaster: amounts are stored with 2 decimals. */
export const sameAmount = (a: number, b: number) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(round2(a) - round2(b)) < 0.005;

export const totalOf = (lines: Pick<CheckoutLine, "amount">[]) => round2(lines.reduce((sum, line) => sum + line.amount, 0));

export function buildCashQr(checkoutId: string, token: string): string {
  return `${CASH_QR_PREFIX}:${checkoutId}:${token}`;
}

export function parseCashQr(payload: string): { checkoutId: string; token: string } | null {
  const match = /^DSKE-CASH\/1:([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}):([A-Za-z0-9_-]{32,64})$/i.exec(payload.trim());
  return match ? { checkoutId: match[1].toLowerCase(), token: match[2] } : null;
}

/** Egyptian mobile numbers: 010 / 011 / 012 / 015 + 8 digits. Spaces, dashes and a +20 prefix are tolerated. */
export function normalizeEgyptPhone(raw: string): string | null {
  const digits = raw.replace(/[\s-]/g, "").replace(/^\+?20(?=1)/, "0");
  return /^01[0125][0-9]{8}$/.test(digits) ? digits : null;
}

export function normalizeReference(raw: string): string | null {
  const value = raw.trim();
  return /^[0-9A-Za-z-]{6,40}$/.test(value) ? value : null;
}

/** Unique key that makes a wallet reference single-use per receiving wallet. */
export const transferRefKey = (receiver: string, reference: string) => `${receiver}:${reference.toLowerCase()}`;
