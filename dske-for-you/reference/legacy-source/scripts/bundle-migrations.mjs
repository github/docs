// Writes the single SQL file you paste into Supabase's SQL editor:  node scripts/bundle-migrations.mjs  ->  out/all-migrations.sql
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
export function bundle(dir = 'supabase/migrations') {
  return readdirSync(dir).filter((f) => f.endsWith('.sql')).sort().map((f) => `-- ===== ${f} =====\n${readFileSync(join(dir, f), 'utf8')}\n`).join('\n');
}
if (import.meta.url === `file://${process.argv[1]}`) {
  mkdirSync('out', { recursive: true }); writeFileSync('out/all-migrations.sql', bundle());
  console.log('wrote out/all-migrations.sql');
}
