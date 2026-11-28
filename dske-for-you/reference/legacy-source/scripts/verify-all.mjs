// One-command verification:  npm run verify [-- --only=ui,csp]
// Runs every tests/*.test.ts in its own process (own timeout), so one slow or hung file cannot hide the rest,
// and prints a pass/fail table. Needs `npx playwright install chromium` once; uses xvfb-run for the Electron shell test when no display.
import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';

const only = (process.argv.find((a) => a.startsWith('--only=')) ?? '').slice(7).split(',').filter(Boolean);
const TIMEOUT_MS = 280_000;
const hasXvfb = spawnSync('sh', ['-c', 'command -v xvfb-run'], { encoding: 'utf8' }).status === 0;
const files = readdirSync('tests').filter((f) => f.endsWith('.test.ts') && (!only.length || only.includes(f.replace('.test.ts', '')))).sort();

let failed = 0;
const rows = [];
for (const f of files) {
  const useX = f === 'desktop.test.ts' && !process.env.DISPLAY && hasXvfb;
  const [cmd, args] = useX ? ['xvfb-run', ['-a', 'npx', 'tsx', '--test', `tests/${f}`]] : ['npx', ['tsx', '--test', `tests/${f}`]];
  const t0 = Date.now();
  const r = spawnSync(cmd, args, { encoding: 'utf8', timeout: TIMEOUT_MS });
  const out = `${r.stdout ?? ''}`;
  const pass = Number(/^# pass (\d+)/m.exec(out)?.[1] ?? 0);
  const fail = Number(/^# fail (\d+)/m.exec(out)?.[1] ?? 0);
  const timedOut = r.error !== undefined && /ETIMEDOUT/.test(String(r.error));
  const ok = r.status === 0 && fail === 0 && !timedOut;
  if (!ok) failed++;
  rows.push(`${ok ? 'PASS' : 'FAIL'}  ${f.padEnd(28)} ${String(pass).padStart(3)} ok ${String(fail).padStart(2)} fail  ${((Date.now() - t0) / 1000).toFixed(0).padStart(4)}s${timedOut ? '  (timeout)' : ''}`);
  console.log(rows.at(-1));
}
console.log(`\n${files.length - failed}/${files.length} test files green`);
process.exit(failed === 0 ? 0 : 1);
