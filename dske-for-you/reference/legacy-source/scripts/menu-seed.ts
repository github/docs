// Writes out/menu-seed.sql: the real printed menu as categories + items. Safe to run twice (never duplicates, never overwrites prices you changed later).
import { mkdirSync, writeFileSync } from 'node:fs';
import { MENU, MENU_CATEGORIES } from '../apps/shared/menu-data';

const q = (s: string) => `'${s.replace(/'/g, "''")}'`;
export function menuSql(): string {
  return `-- Real menu (${MENU.length} items). Existing items with the same name are left untouched, so later price edits survive a re-run.
begin;
insert into menu_categories (name, sort_order) values
${MENU_CATEGORIES.map((c) => `  (${q(c.name)}, ${c.sort})`).join(',\n')}
on conflict (name) do nothing;
${MENU.map((m) => `insert into menu_items (category_id, name, description, price)
select c.id, ${q(m.ar)}, ${q(m.en)}, ${m.price} from menu_categories c
where c.name = ${q(m.cat)} and not exists (select 1 from menu_items i where i.name = ${q(m.ar)});`).join('\n')}
commit;
`;
}
if (require.main === module) {
  mkdirSync('out', { recursive: true }); writeFileSync('out/menu-seed.sql', menuSql());
  console.log(`menu: ${MENU.length} items in ${MENU_CATEGORIES.length} categories -> out/menu-seed.sql`);
}
