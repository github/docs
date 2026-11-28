// Windows desktop shell for the web apps. Serves the built app from a private https-like origin (app://workspace) so
// service workers / storage work, never enables Node in the page, and sends every outside link to the default browser.
const { app, BrowserWindow, protocol, net, shell, session } = require('electron');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { fileFor, resolveRoot } = require('./serve');

const ORIGIN = 'app://workspace';
const CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; font-src 'self'; connect-src 'self' https://*.supabase.co wss://*.supabase.co; frame-src 'none'; object-src 'none'; base-uri 'none'";

protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true } }]);

function createWindow(root) {
  const win = new BrowserWindow({
    width: 1100, height: 780, minWidth: 380, minHeight: 600, autoHideMenuBar: true, show: false,
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, webSecurity: true, preload: path.join(__dirname, 'preload.js') },
  });
  win.once('ready-to-show', () => win.show());
  // WORKSPACE_TEST: record instead of launching a real browser (lets automated tests observe where links go)
  const openOutside = (url) => {
    if (!/^https:\/\//.test(url)) return;
    if (process.env.WORKSPACE_TEST) { (global.__opened = global.__opened || []).push(url); return; }
    shell.openExternal(url);
  };
  win.webContents.setWindowOpenHandler(({ url }) => { openOutside(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith(ORIGIN + '/')) { e.preventDefault(); openOutside(url); } });
  win.loadURL(ORIGIN + '/');
  return win;
}

app.whenReady().then(() => {
  const root = resolveRoot();
  protocol.handle('app', (req) => {
    const f = fileFor(root, req.url);
    return f ? net.fetch(pathToFileURL(f).toString()) : new Response('not found', { status: 404 });
  });
  session.defaultSession.webRequest.onHeadersReceived((d, cb) => {
    cb({ responseHeaders: { ...d.responseHeaders, 'Content-Security-Policy': [CSP] } });
  });
  session.defaultSession.setPermissionRequestHandler((_wc, _perm, cb) => cb(false));
  createWindow(root);
  app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) createWindow(root); });
});
app.on('window-all-closed', () => app.quit());
