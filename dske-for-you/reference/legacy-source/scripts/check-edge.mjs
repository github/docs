// Type-checks every Edge Function entry point with Deno (the real Supabase runtime). `jsr:` is mapped to the npm build of the same client
// so it also works where jsr.io is unreachable.   usage: node scripts/check-edge.mjs
import { readdirSync, existsSync, writeFileSync, mkdtempSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';

const dir = 'supabase/functions';
const map = join(mkdtempSync(join(tmpdir(), 'edge-')), 'importmap.json');
writeFileSync(map, JSON.stringify({ imports: { 'jsr:@supabase/supabase-js@2': 'npm:@supabase/supabase-js@2' } }));
const entries = readdirSync(dir).filter((d) => !d.startsWith('_') && existsSync(join(dir, d, 'index.ts'))).map((d) => join(dir, d, 'index.ts'));
let failed = 0;
for (const f of entries) {
  const r = spawnSync('npx', ['deno', 'check', `--import-map=${map}`, f], { encoding: 'utf8' });
  if (r.status !== 0) { failed++; console.error(`FAIL ${f}\n${r.stderr}`); } else console.log(`ok   ${f}`);
}
console.log(`${entries.length - failed}/${entries.length} edge functions type-check`);
process.exit(failed ? 1 : 0);
