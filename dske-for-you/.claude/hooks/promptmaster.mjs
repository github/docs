#!/usr/bin/env node
// UserPromptSubmit hook — runs PromptMaster automatically on every request.
// 1) Applies `lock: key = value` / `unlock key` when it is the first line of the prompt.
// 2) Blocks prompts that contain a secret (exit 2: the prompt is erased and never reaches the model).
// 3) Prints the locked decisions + the waste/lock signals it found; Claude Code adds stdout to the context.
import fs from "node:fs";
import path from "node:path";

const root = process.env.CLAUDE_PROJECT_DIR || process.cwd();
const file = path.join(root, ".claude", "dske", "decisions.md");

let raw = "";
for await (const chunk of process.stdin) raw += chunk;
let prompt;
try { prompt = String(JSON.parse(raw).prompt ?? ""); }
catch (e) { console.error(`promptmaster hook: unreadable hook input (${e.message})`); process.exit(1); }

if (/(sk-ant-[A-Za-z0-9_-]{10,}|sk_live_[A-Za-z0-9]{10,}|AKIA[0-9A-Z]{16}|-----BEGIN [A-Z ]*PRIVATE KEY-----|ghp_[A-Za-z0-9]{30,})/.test(prompt)) {
  console.error("Blocked: this prompt contains what looks like a secret. Remove it and keep secrets in the environment/secret store (safety.secrets).");
  process.exit(2);
}

if (!fs.existsSync(file)) {
  console.log(`[DSKE PromptMaster] WARNING: ${file} is missing, so no decision is enforced. Restore it from DSKE_MASTER.md before changing money, hours, roles, or releases.`);
  process.exit(0);
}

const notes = [];
const first = prompt.split(/\r?\n/, 1)[0].trim();
const lock = /^lock:\s*([a-z][a-z0-9_.-]{0,63})\s*=\s*(.{1,200})$/i.exec(first);
const unlock = /^unlock\s+([a-z][a-z0-9_.-]{0,63})\s*$/i.exec(first);
if (lock || unlock) {
  const key = (lock ?? unlock)[1].toLowerCase();
  const lines = fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n").split("\n");
  const at = lines.findIndex((l) => l.startsWith(`- ${key} = `));
  if (lock) {
    const entry = `- ${key} = ${lock[2].trim()}`;
    if (at >= 0) lines[at] = entry;
    else { if (!lines.includes("## locked")) lines.push("", "## locked"); lines.splice(lines.indexOf("## locked") + 1, 0, entry); }
    notes.push(`LOCK APPLIED: ${key} = ${lock[2].trim()}`);
  } else if (at >= 0) { lines.splice(at, 1); notes.push(`UNLOCKED: ${key}`); }
  else notes.push(`UNLOCK IGNORED: no decision named ${key}`);
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, lines.join("\n"));
  fs.renameSync(tmp, file);
}

const decisions = fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n").split("\n").filter((l) => /^- [a-z]/.test(l));
const p = prompt.toLowerCase();
const SIGNALS = [
  [/paymob|fawry|stripe|payment gateway|بوابة (دفع|الدفع)|دفع (إلكتروني|اونلاين|أونلاين)/i, "LOCK CONFLICT payments.gateway = none — surface the conflict; do not add a gateway unless the user unlocks it."],
  [/from scratch|start over|rewrite (the )?(whole|entire)|من الصفر|من جديد/i, "LOCK CONFLICT product.build_mode = incremental — propose the smallest slice instead of recreating the project."],
  [/telegram|تيليجرام|تليجرام/i, "LOCK CHECK integrations.telegram = off — needs owner secrets, route and verification first."],
  [/(publish|release|upload|submit).{0,40}(play store|app store|testflight|google play)|eas submit|apk|aab|ارفع|انشر/i, "LOCK CHECK release.* — no build/publish claims without a real successful build; auto publish is off."],
  [/(price|سعر|أسعار|اسعار|تسعير)/i, "Prices are locked in decisions.md (price.*). Call dske_quote; change a price only through `lock: price.<space>.<type> = hourly/cap`."],
  [/(hours|مواعيد|ساعات العمل|الجمعة)/i, "Hours are locked (hours.*). Call dske_hours for any hours logic or test."],
  // \b is ASCII-only in JS, so Arabic alternatives sit outside the \b groups.
  [/^((fix|improve|optimi[sz]e|clean ?up|refactor|make it (better|work))\b|صلح|حسن|ظبط)/i, "WASTE vague-verb — name the file/function, the observed vs expected behaviour, and the done-condition."],
  [/\b(everything|all of it|whole app)\b|كل حاجة|كل شيء|كل الملفات/i, "WASTE unbounded-scope — split into one slice with its own done-condition."],
];
for (const [re, msg] of SIGNALS) if (re.test(p)) notes.push(msg);

console.log([
  "[DSKE PromptMaster — automatic]",
  "Apply the dske-promptmaster skill now: rewrite → audit waste → check locks → receipt (≤5 lines) → execute.",
  ...(notes.length ? ["Signals:", ...notes.map((n) => `  • ${n}`)] : ["Signals: none"]),
  `Locked decisions (${path.relative(root, file)}):`,
  ...decisions,
].join("\n"));
