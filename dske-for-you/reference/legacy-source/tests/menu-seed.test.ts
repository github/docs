// The real menu seed: sane data, loads into the real schema, and is safe to run twice without touching later edits.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { freshDb, q } from './harness';
import { MENU, MENU_CATEGORIES } from '../apps/shared/menu-data';
import { menuSql } from '../scripts/menu-seed';
import { makeTranslator, hasArabic } from '../apps/shared/i18n';
import { EN_DICT } from '../apps/customer-pwa/src/i18n-en';

test('menu data: unique names, positive prices, every category exists, every item has an English name', () => {
  assert.equal(new Set(MENU.map((m) => m.ar)).size, MENU.length);
  for (const m of MENU) { assert.ok(m.price > 0 && Number.isFinite(m.price), m.ar); assert.ok(MENU_CATEGORIES.some((c) => c.name === m.cat), m.ar); assert.ok(m.en.length > 2); }
});

test('menu seed loads, is idempotent, and keeps a price the owner changed afterwards', async () => {
  const db = await freshDb();
  await db.exec(menuSql());
  assert.equal((await q<any>(db, `select count(*)::int n from menu_items where name = any($1)`, [MENU.map((m) => m.ar)]))[0].n, MENU.length);
  await db.exec(`update menu_items set price = 99 where name = 'كابتشينو'`);
  await db.exec(menuSql());
  assert.equal((await q<any>(db, `select count(*)::int n from menu_items where name = any($1)`, [MENU.map((m) => m.ar)]))[0].n, MENU.length);
  assert.equal(Number((await q<any>(db, `select price from menu_items where name = 'كابتشينو'`))[0].price), 99);
  const bad = await q<any>(db, `select i.name from menu_items i join menu_categories c on c.id = i.category_id where i.price <= 0 or not i.active`);
  assert.deepEqual(bad, []);
});

test('English mode shows the printed English names for every menu item and category', () => {
  const tr = makeTranslator(EN_DICT);
  for (const m of MENU) assert.equal(tr(m.ar), m.en);
  for (const c of MENU_CATEGORIES) { assert.equal(tr(c.name), c.en); assert.ok(!hasArabic(tr(c.name))); }
});
