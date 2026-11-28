// Typed, never-undefined access to form fields and data-* attributes. A missing field reads as '' (never `undefined`),
// so handlers can trim/validate without a crash, and strict TypeScript (noUncheckedIndexedAccess) can verify every use.
export type FormKey = 'name' | 'phone' | 'email' | 'type' | 'password' | 'role' | 'q' | 'date' | 'time' | 'hours' | 'space' | 'space_code' | 'ref' | 'wallet' | 'capacity' | 'opens' | 'closes'
  | 'at' | 'cap' | 'cash' | 'counted' | 'category_id' | 'description' | 'from' | 'to' | 'hourly' | 'id' | 'label' | 'note' | 'number' | 'offer' | 'period'
  | 'price' | 'reason' | 'received' | 'valid_days' | 'decision';
export type DataKey = 'act' | 'id' | 'cust' | 'to' | 'tab' | 'space' | 'wallet' | 'number' | 'name' | 'active' | 'view' | 'mac' | 'bind';
type Reader = Record<string, string>;
const defaulting = <K extends string>(read: (k: string) => string | undefined): Record<K, string> =>
  new Proxy({} as Reader, { get: (_t, k) => (typeof k === 'string' ? read(k) ?? '' : undefined) }) as Record<K, string>;

export function formValues(form: HTMLFormElement): Record<FormKey, string> {
  const fd = new FormData(form);
  return defaulting<FormKey>((k) => { const v = fd.get(k); return typeof v === 'string' ? v : undefined; });
}
export function dataOf(el: HTMLElement): Record<DataKey, string> { return defaulting<DataKey>((k) => el.dataset[k]); }
