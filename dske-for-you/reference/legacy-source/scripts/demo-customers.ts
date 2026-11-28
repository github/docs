// Writes out/demo-customers.sql (100 fake, e-mail-confirmed customers) and out/demo-customers-remove.sql.
// Everything is tagged with @demo.invalid so it can be removed with one statement and can never receive real mail.
import { mkdirSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { demoCustomers } from '../apps/shared/demo-data';

const uid = (n: number) => { const h = createHash('sha1').update(`demo-customer-${n}`).digest('hex'); return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`; };
const q = (s: string) => `'${s.replace(/'/g, "''")}'`;
const list = demoCustomers(Number(process.env.DEMO_COUNT ?? 100));
const sql = `-- ${list.length} DEMO customers (fake names, fake phones, @demo.invalid e-mails). Safe to run twice.
begin;
insert into auth.users (id, email, email_confirmed_at, aud, role, created_at, updated_at)
values
${list.map((c) => `  ('${uid(c.n)}', ${q(c.email)}, now(), 'authenticated', 'authenticated', now(), now())`).join(',\n')}
on conflict (id) do nothing;
insert into customers (auth_user_id, name, phone, email, customer_type, email_confirmed)
values
${list.map((c) => `  ('${uid(c.n)}', ${q(c.name)}, ${q(c.phone)}, ${q(c.email)}, '${c.type}', true)`).join(',\n')}
on conflict do nothing;
commit;
`;
const remove = `-- removes every demo customer (and their demo auth users). Real customers are never touched.
begin;
delete from customers where email like '%@demo.invalid';
delete from auth.users where email like '%@demo.invalid';
commit;
`;
mkdirSync('out', { recursive: true });
writeFileSync('out/demo-customers.sql', sql); writeFileSync('out/demo-customers-remove.sql', remove);
console.log(`demo customers: ${list.length} (${list.filter((c) => c.type === 'student').length} students) -> out/demo-customers.sql`);
