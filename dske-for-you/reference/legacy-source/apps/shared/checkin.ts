// Check-in code shared by both apps and the mock backends. The real checksum is computed by SQL (app.checkin_checksum);
// tests/qr-checkin.test.ts proves this TypeScript version produces the same value.
const CODE_RE = /^WS1\.([0-9a-zA-Z-]{1,64})\.([0-9a-f]{6})$/;
export async function checksum(id: string): Promise<string> {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`ws1:${id}`));
  return [...new Uint8Array(d)].slice(0, 3).map((b) => b.toString(16).padStart(2, '0')).join('');
}
export async function makeCode(id: string): Promise<string> { return `WS1.${id}.${await checksum(id)}`; }
export async function parseCode(code: string): Promise<string | null> {
  const m = CODE_RE.exec(code.trim()); if (!m) return null;
  return (await checksum(m[1]!)) === m[2] ? m[1]! : null;
}
