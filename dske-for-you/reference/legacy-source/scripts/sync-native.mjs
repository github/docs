// Builds a web app (production, needs SUPABASE_URL/ANON_KEY) and syncs it into its Capacitor Android/iOS projects.
//   node scripts/sync-native.mjs --app=customer|staff
import { execFileSync } from 'node:child_process';
const app = (process.argv.find((a) => a.startsWith('--app=')) ?? '--app=customer').slice(6);
const src = { customer: 'customer-pwa', staff: 'staff-app' }[app];
if (!src) { console.error('unknown app ' + app); process.exit(1); }
const run = (cmd, args, cwd) => execFileSync(cmd, args, { cwd, stdio: 'inherit' });
run('node', ['scripts/build-pwa.mjs', `--app=${src}`], '.');
run('npx', ['cap', 'sync'], `packaging/${app}`);
console.log(`\n${app}: synced. Android: open packaging/${app}/android in Android Studio · iOS: open packaging/${app}/ios/App/App.xcworkspace on a Mac.`);
