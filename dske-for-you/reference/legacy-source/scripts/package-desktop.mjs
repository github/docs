// Copies a built web app into the Windows shell:  node scripts/package-desktop.mjs --app=customer|staff [--mock]
import { cpSync, rmSync, mkdirSync, writeFileSync, existsSync } from 'node:fs';
const app = (process.argv.find((a) => a.startsWith('--app=')) ?? '--app=customer').slice(6);
const mock = process.argv.includes('--mock');
const from = { customer: 'customer-pwa', staff: 'staff-app' }[app];
if (!from) { console.error('unknown app ' + app); process.exit(1); }
const dist = `apps/${from}/${mock ? 'dist-mock' : 'dist'}`;
if (!existsSync(dist)) { console.error(`${dist} missing — run the build first`); process.exit(1); }
const out = 'packaging/windows/app';
rmSync(out, { recursive: true, force: true }); mkdirSync(out, { recursive: true });
cpSync(dist, `${out}/${app}`, { recursive: true });
writeFileSync(`${out}/target.txt`, app);
console.log(`desktop shell now carries the ${app} app (${dist})`);
