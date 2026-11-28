// Pure helpers (no Electron import) so they can be unit-tested in plain Node.
const path = require('node:path');
const fs = require('node:fs');

/** Which app + where its files are. WORKSPACE_APP_DIR (tests) wins; otherwise app/<target>/ next to this file. */
function resolveRoot() {
  if (process.env.WORKSPACE_APP_DIR) return path.resolve(process.env.WORKSPACE_APP_DIR);
  let target = process.env.WORKSPACE_APP;
  const marker = path.join(__dirname, 'app', 'target.txt');
  if (!target && fs.existsSync(marker)) target = fs.readFileSync(marker, 'utf8').trim();
  if (!['customer', 'staff'].includes(target)) target = 'customer';
  return path.join(__dirname, 'app', target);
}

/** Maps app://workspace/<path> to a file inside root. Anything escaping root is refused. */
function fileFor(root, urlStr) {
  const u = new URL(urlStr);
  if (u.host !== 'workspace') return null;
  const rel = decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname);
  const full = path.normalize(path.join(root, rel));
  if (full !== root && !full.startsWith(root + path.sep)) return null;
  return fs.existsSync(full) && fs.statSync(full).isFile() ? full : null;
}

module.exports = { fileFor, resolveRoot };
