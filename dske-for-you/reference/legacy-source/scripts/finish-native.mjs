// Finishes the native projects in ONE command (needs internet + the real Supabase values).
//   SUPABASE_URL=https://<ref>.supabase.co SUPABASE_ANON_KEY=<anon> node scripts/finish-native.mjs [--dry-run] [--skip-ios]
// Order: npm install (x4, writes the 4 package-lock.json) -> build web -> `cap add` for any platform that is still incomplete
// (generated files only FILL GAPS: pbxproj, gradle-wrapper.jar, res templates; every file already in the repo wins)
// -> `cap sync` (copies the real web build into android assets/public and ios App/public) -> runs the packaging tests.
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, renameSync, rmSync } from 'node:fs';

const dry = process.argv.includes('--dry-run'), skipIos = process.argv.includes('--skip-ios');
const APPS = { customer: 'customer-pwa', staff: 'staff-app' };
const run = (cmd, args, cwd = '.') => { console.log(`\n$ (${cwd}) ${cmd} ${args.join(' ')}`); if (!dry) execFileSync(cmd, args, { cwd, stdio: 'inherit', env: process.env }); };

if (Number(process.versions.node.split('.')[0]) < 22) { console.error('Node 22+ required'); process.exit(1); }
if (!dry && (!process.env.SUPABASE_URL || !process.env.SUPABASE_ANON_KEY)) { console.error('Set SUPABASE_URL and SUPABASE_ANON_KEY (real public values; build-pwa refuses placeholders).'); process.exit(1); }

// 1) dependencies + lockfiles
run('npm', ['install']);
for (const p of ['windows', 'customer', 'staff']) run('npm', ['install', '--prefix', `packaging/${p}`]);

// 2) per app: web build, complete missing native platforms, sync
const incomplete = {
  android: (d) => !existsSync(`${d}/gradle/wrapper/gradle-wrapper.jar`) || !existsSync(`${d}/app/src/main/res/values/strings.xml`),
  ios: (d) => !existsSync(`${d}/App/App.xcodeproj/project.pbxproj`),
};
for (const [app, src] of Object.entries(APPS)) {
  const cwd = `packaging/${app}`;
  run('node', ['scripts/build-pwa.mjs', `--app=${src}`]);
  for (const platform of skipIos ? ['android'] : ['android', 'ios']) {
    const dir = `${cwd}/${platform}`, mine = `${dir}.mine`;
    if (!incomplete[platform](dir)) { console.log(`\n${app}/${platform}: already complete, skipping cap add`); continue; }
    if (dry) { console.log(`\n[dry-run] ${app}/${platform}: move ${dir} -> ${mine}, npx cap add ${platform}, copy ${mine} back over (existing files win), delete ${mine}`); continue; }
    const had = existsSync(dir); if (had) renameSync(dir, mine);
    try {
      run('npx', ['cap', 'add', platform], cwd);
      if (had) cpSync(mine, dir, { recursive: true, force: true });
      if (had) rmSync(mine, { recursive: true, force: true });
    } catch (e) {
      rmSync(dir, { recursive: true, force: true }); if (had) renameSync(mine, dir);
      console.error(`\n${app}/${platform}: cap add failed, your files were restored untouched. ${platform === 'ios' ? 'On Linux/Windows run this step on a Mac (or the native-ios workflow) or pass --skip-ios.' : ''}`);
      process.exit(1);
    }
  }
  run('npx', ['cap', 'sync'], cwd);
}

// 3) verify (the repo's own launcher icons survive: existing files are copied back over the generated ones)
run('npx', ['tsx', '--test', 'tests/packaging.test.ts', 'tests/pwa-assets.test.ts', 'tests/shared-assets.test.ts', 'tests/design.test.ts']);
console.log('\nDone. Commit: the 4 package-lock.json, packaging/*/android, packaging/*/ios (incl. App.xcodeproj, gradle-wrapper.jar, assets/public, App/public).');
