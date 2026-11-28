import { freshDb, seedPeople, q } from './harness';
(async () => {
  const db = await freshDb();
  await seedPeople(db); await db.exec(`update business_hours set opens = '00:00', closes = '23:59:59'`);
  console.log('migrations OK; spaces:', (await q(db, 'select count(*)::int c from spaces'))[0].c,
              'rules:', (await q(db, 'select count(*)::int c from pricing_rules'))[0].c);
})().catch((e) => { console.error('FAIL', e.message); process.exit(1); });
