// Windows shell (Electron) smoke tests: launches the real shell under a virtual display with the mock-backed customer app.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, execFileSync, type ChildProcess } from 'node:child_process';
import { join } from 'node:path';

// eslint-disable-next-line @typescript-eslint/no-var-requires
const { _electron: electron } = require('playwright');
const ROOT = join(__dirname, '..');
const SHELL = join(ROOT, 'packaging', 'windows');
let xvfb: ChildProcess | undefined, env: Record<string, string>;

before(async () => {
  execFileSync('node', ['scripts/build-pwa.mjs', '--mock'], { cwd: ROOT, stdio: 'pipe' });
  env = { ...process.env as Record<string, string>, WORKSPACE_TEST: '1', WORKSPACE_APP_DIR: join(ROOT, 'apps', 'customer-pwa', 'dist-mock') };
  if (!process.env.DISPLAY) {
    xvfb = spawn('Xvfb', [':97', '-screen', '0', '1280x900x24'], { stdio: 'ignore' });
    env.DISPLAY = ':97';
    await new Promise((r) => setTimeout(r, 800));
  }
});
after(() => { xvfb?.kill(); });

const launch = () => electron.launch({ executablePath: require(join(SHELL, 'node_modules', 'electron')), args: [SHELL, '--no-sandbox'], cwd: SHELL, env });

test('shell opens the app from the private origin, page has no Node access, CSP is applied, nothing throws', async () => {
  const eapp = await launch();
  const win = await eapp.firstWindow();
  const errors: string[] = [];
  win.on('pageerror', (e: Error) => errors.push(e.message));
  await win.waitForSelector('text=أهلاً بيك', { timeout: 20000 });
  assert.equal(await win.evaluate(() => location.origin), 'app://workspace');
  assert.equal(await win.evaluate(() => typeof (window as any).require + typeof (window as any).process), 'undefinedundefined');
  assert.equal(await win.evaluate(() => (window as any).workspaceShell?.platform), 'windows-desktop');
  const csp = await win.evaluate(async () => (await fetch('/index.html')).headers.get('content-security-policy'));
  assert.match(String(csp), /default-src 'self'/); assert.match(String(csp), /frame-src 'none'/);
  await win.evaluate(() => { const el = document.createElement('script'); el.textContent = 'window.__injected = 1'; document.body.appendChild(el); });
  assert.equal(await win.evaluate(() => (window as any).__injected), undefined);                    // inline script blocked by CSP
  assert.deepEqual(errors, []);
  await eapp.close();
});

test('shell: path traversal is refused, unknown files 404, outside links never replace the app', async () => {
  const eapp = await launch();
  const win = await eapp.firstWindow();
  await win.waitForSelector('text=أهلاً بيك', { timeout: 20000 });
  const status = (p: string) => win.evaluate(async (u: string) => (await fetch(u)).status, p);
  assert.equal(await status('/main.js'), 200);
  assert.equal(await status('/nope.js'), 404);
  assert.equal(await status('/..%2f..%2fmain.js'), 404);
  assert.equal(await status('/%2e%2e/%2e%2e/main.js'), 200);                       // the URL parser collapses it to /main.js — still inside the app folder
  await win.evaluate(() => { location.href = 'https://example.com/pay'; });         // what the checkout redirect does
  await new Promise((r) => setTimeout(r, 800));
  assert.equal(await win.evaluate(() => location.origin), 'app://workspace');
  assert.deepEqual(await eapp.evaluate(() => (global as any).__opened), ['https://example.com/pay']);   // handed to the default browser
  assert.equal(eapp.windows().length, 1);
  await eapp.close();
});

test('shell helpers: fileFor never leaves the app folder', () => {
  const { fileFor } = require(join(SHELL, 'serve.js').replace(/\\/g, '/')) as { fileFor: (r: string, u: string) => string | null };
  const root = join(ROOT, 'apps', 'customer-pwa', 'dist-mock');
  assert.equal(fileFor(root, 'app://workspace/'), join(root, 'index.html'));
  assert.equal(fileFor(root, 'app://workspace/../../package.json'), null);
  assert.equal(fileFor(root, 'app://other/index.html'), null);
});
