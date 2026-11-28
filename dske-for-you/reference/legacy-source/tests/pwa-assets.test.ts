import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
const ROOT = join(__dirname, '..');

for (const app of ['customer-pwa', 'staff-app']) {
  test(`${app}: every icon the manifest and index.html name is really in the build (installable on Android + iOS)`, () => {
    execFileSync('node', ['scripts/build-pwa.mjs', `--app=${app}`, '--mock'], { cwd: ROOT, stdio: 'pipe' });
    const dist = join(ROOT, 'apps', app, 'dist-mock');
    const m = JSON.parse(readFileSync(join(dist, 'manifest.webmanifest'), 'utf8'));
    assert.ok(m.icons.some((i: any) => i.sizes === '192x192' && i.type === 'image/png'));
    assert.ok(m.icons.some((i: any) => i.sizes === '512x512' && i.purpose === 'maskable'));
    for (const i of m.icons) assert.ok(existsSync(join(dist, i.src)), `${app}: ${i.src}`);
    const html = readFileSync(join(dist, 'index.html'), 'utf8');
    assert.match(html, /rel="apple-touch-icon" href="apple-touch-icon.png"/);
    assert.ok(existsSync(join(dist, 'apple-touch-icon.png')));
    assert.equal(readFileSync(join(dist, 'icon-192.png')).subarray(1, 4).toString(), 'PNG');
  });
}
