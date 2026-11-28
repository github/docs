// Native packaging sanity: Capacitor projects exist, ids are distinct, web assets are the ones the app builds, Android can reach the net.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

const ROOT = join(__dirname, '..');
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8');
const APPS = { customer: 'customer-pwa', staff: 'staff-app' } as const;

test('capacitor: each app has its own id, points at its own build output and has Android + iOS projects', () => {
  const ids = new Set<string>();
  for (const [name, src] of Object.entries(APPS)) {
    const cfg = JSON.parse(read(`packaging/${name}/capacitor.config.json`));
    assert.equal(cfg.webDir, `../../apps/${src}/dist`);
    assert.match(cfg.appId, /^com\.orca4y\.workspace\.(customer|staff)$/); ids.add(cfg.appId);
    assert.equal(cfg.server.androidScheme, 'https');
    assert.equal(cfg.android.allowMixedContent, false);                              // no http content inside the app
    assert.ok(existsSync(join(ROOT, `packaging/${name}/android/app/build.gradle`)));
    assert.ok(existsSync(join(ROOT, `packaging/${name}/ios/App/App.xcodeproj`)));
    assert.ok(read(`packaging/${name}/android/app/build.gradle`).includes(`applicationId "${cfg.appId}"`));
    const manifest = read(`packaging/${name}/android/app/src/main/AndroidManifest.xml`);
    assert.match(manifest, /android\.permission\.INTERNET/);
    assert.doesNotMatch(manifest, /usesCleartextTraffic="true"/);
    if (name === 'staff') {
      assert.match(manifest, /uses-permission android:name="android\.permission\.CAMERA"/);
      assert.match(manifest, /uses-feature android:name="android\.hardware\.camera" android:required="false"/);
    } else assert.doesNotMatch(manifest, /android\.permission\.CAMERA/);
  }
  assert.equal(ids.size, 2);
});

test('capacitor: the web assets inside the native projects are the app\'s real build (same entry files, same app)', () => {
  for (const [name, src] of Object.entries(APPS)) {
    const web = `packaging/${name}/android/app/src/main/assets/public`;
    for (const f of ['index.html', 'main.js', 'styles.css', 'manifest.webmanifest']) assert.ok(existsSync(join(ROOT, web, f)), `${name}: ${f}`);
    assert.equal(read(`${web}/index.html`).replace(/\s+/g, ''), read(`apps/${src}/index.html`).replace(/\s+/g, '').replace(/<scriptsrc="cordova\.js"><\/script>/, ''));
  }
});

test('windows shell: hardened window settings and a build script that exists', () => {
  const main = read('packaging/windows/main.js');
  assert.match(main, /nodeIntegration: false/); assert.match(main, /contextIsolation: true/); assert.match(main, /sandbox: true/);
  assert.match(main, /setPermissionRequestHandler/);
  const pkg = JSON.parse(read('packaging/windows/package.json'));
  assert.equal(pkg.main, 'main.js'); assert.equal(pkg.build.win.target, 'nsis');
  assert.ok(existsSync(join(ROOT, 'scripts/package-desktop.mjs')));
});

test('native icons: both apps ship their own launcher icons (not the Capacitor default) and the iOS icon has no alpha channel', () => {
  const { readFileSync } = require('node:fs');
  for (const [name, color] of [['customer', '#0f766e'], ['staff', '#1d4ed8']] as const) {
    const res = `packaging/${name}/android/app/src/main/res`;
    assert.match(read(`${res}/values/ic_launcher_background.xml`), new RegExp(color, 'i'));
    for (const d of ['mdpi', 'hdpi', 'xhdpi', 'xxhdpi', 'xxxhdpi']) for (const f of ['ic_launcher', 'ic_launcher_round', 'ic_launcher_foreground']) assert.ok(existsSync(join(ROOT, `${res}/mipmap-${d}/${f}.png`)), `${name} ${d} ${f}`);
    const ios = readFileSync(join(ROOT, `packaging/${name}/ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png`));
    assert.equal(ios.readUInt32BE(16), 1024); assert.equal(ios.readUInt32BE(20), 1024);
    assert.equal(ios[25], 2, 'PNG colour type must be RGB (2): App Store rejects an alpha channel');
  }
});

test('cloud build workflows exist for Android (APK + signed AAB) and iOS, with the secrets they need', () => {
  const a = read('.github/workflows/native-android.yml'), i = read('.github/workflows/native-ios.yml');
  for (const w of [a, i]) { assert.match(w, /workflow_dispatch/); assert.match(w, /SUPABASE_URL/); assert.match(w, /sync-native\.mjs/); }
  assert.match(a, /assembleDebug/); assert.match(a, /bundleRelease/); assert.match(a, /ANDROID_KEYSTORE_B64/);
  assert.match(i, /macos-latest/); assert.match(i, /xcodebuild/);
});

test('build-pwa refuses placeholder Supabase values (a build against example.supabase.co can never sign anyone in)', () => {
  const run = (url: string, key: string) => spawnSync('node', ['scripts/build-pwa.mjs', '--app=customer-pwa', '--out=/tmp/ws-placeholder-guard'], { cwd: ROOT, env: { ...process.env, SUPABASE_URL: url, SUPABASE_ANON_KEY: key }, encoding: 'utf8' });
  for (const [url, key] of [['https://example.supabase.co', 'eyJrealLookingKey'], ['http://abcd.supabase.co', 'eyJrealLookingKey'], ['https://abcd.supabase.co', 'dummy-key'], ['not a url', 'eyJk']] as const) {
    const r = run(url, key);
    assert.notEqual(r.status, 0, `${url} / ${key} must be refused`);
    assert.match(r.stderr, /Refusing to build|not a valid URL/);
  }
});

test('android release builds are shrunk (R8) with Capacitor keep rules, and versionCode follows the CI run number', () => {
  for (const name of Object.keys(APPS)) {
    const g = read(`packaging/${name}/android/app/build.gradle`), r = read(`packaging/${name}/android/app/proguard-rules.pro`);
    assert.match(g, /minifyEnabled true/); assert.match(g, /shrinkResources true/); assert.match(g, /GITHUB_RUN_NUMBER/);
    assert.match(r, /keep class com\.getcapacitor\.\*\*/); assert.match(r, /JavascriptInterface/);
  }
});
