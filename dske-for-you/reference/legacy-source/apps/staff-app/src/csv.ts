// CSV for Excel (UTF-8 BOM so Arabic opens correctly). Cells that start with = + - @ are prefixed with ' so a malicious
// customer name like "=HYPERLINK(...)" can never run as a formula in the accountant's Excel.
export function csvCell(v: unknown): string {
  let s = v == null ? '' : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
export function toCsv(headers: string[], rows: unknown[][]): string {
  return '﻿' + [headers, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
}
