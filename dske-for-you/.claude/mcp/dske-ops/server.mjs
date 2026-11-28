#!/usr/bin/env node
// dske-ops — read-only MCP server for the "Dske for you" project.
// Every number it returns comes from .claude/dske/decisions.md (single source of truth).
// It never touches the database, the network, or secrets. If decisions.md is missing it fails closed.
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(process.env.DSKE_PROJECT_ROOT || path.join(HERE, "..", "..", ".."));
const DECISIONS = path.join(ROOT, ".claude", "dske", "decisions.md");

// ---------- decisions ----------
export function loadDecisions(file = DECISIONS) {
  if (!fs.existsSync(file)) throw new Error(`decisions_missing: ${file} — restore it from DSKE_MASTER.md`);
  const map = new Map();
  for (const line of fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n").split("\n")) {
    const m = /^- ([a-z][a-z0-9_.-]*) = (.+)$/.exec(line.trim());
    if (m) map.set(m[1], m[2].trim());
  }
  return map;
}

export function pricingRules(d) {
  const rules = [];
  for (const [key, value] of d) {
    const m = /^price\.([a-z0-9_]+)\.(student|non_student|any)$/.exec(key);
    if (!m) continue;
    const v = /^(\d+|-)\/(\d+|-)/.exec(value);
    if (!v) throw new Error(`bad_price_lock: ${key} = ${value} (expected hourly/cap)`);
    rules.push({
      spaceCode: m[1],
      customerType: m[2] === "any" ? null : m[2],
      hourlyRate: v[1] === "-" ? null : Number(v[1]),
      dayCap: v[2] === "-" ? null : Number(v[2]),
    });
  }
  if (!rules.length) throw new Error("no_price_locks in decisions.md");
  return rules;
}

// ---------- pricing (mirror of lib/workspace/pricing.ts; the server stays the authority) ----------
export const roundMinutes = (minutes, inc = 15) => (minutes > 0 ? Math.ceil(minutes / inc) * inc : 0);
const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

export function findRule(rules, space, type) {
  const rule = rules.find((r) => r.spaceCode === space && r.customerType === type) ?? rules.find((r) => r.spaceCode === space && r.customerType === null);
  if (!rule) throw new Error(`no_pricing_rule:${space}`);
  return rule;
}

export function priceFor(rules, space, type, minutes, alreadyChargedToday = 0) {
  const rule = findRule(rules, space, type);
  if (rule.hourlyRate == null) throw new Error(`no_hourly_rate:${space}`);
  let amount = (rule.hourlyRate * minutes) / 60;
  if (rule.dayCap != null) amount = Math.min(amount, Math.max(rule.dayCap - alreadyChargedToday, 0));
  return round2(amount);
}

export function quote(d, input) {
  const rules = pricingRules(d);
  const inc = Number(d.get("billing.round_minutes") ?? 15);
  const rule = findRule(rules, input.spaceCode, input.customerType);
  const billedMinutes = roundMinutes(input.minutes, inc);
  const remainder = Math.max(billedMinutes - (input.prepaidMinutes ?? 0), 0);
  const amount = input.hasDayPass || remainder === 0 ? 0 : priceFor(rules, input.spaceCode, input.customerType, remainder, input.alreadyChargedToday ?? 0);
  return { currency: "EGP", billedMinutes, amount, rule, dayPassPrice: rule.dayCap, note: "Display mirror only; the API recomputes the charged amount." };
}

// ---------- hours (Africa/Cairo wall clock) ----------
const DOW = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const DAY_AR = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
const toMin = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

export function hoursTable(d) {
  return DOW.map((name, dow) => {
    const raw = d.get(`hours.${name}`) ?? d.get("hours.default");
    if (!raw) throw new Error("hours_missing: add hours.default to decisions.md");
    if (raw === "closed") return { dow, opens: null, closes: null };
    const m = /^(\d\d:\d\d)-(\d\d:\d\d)$/.exec(raw);
    if (!m) throw new Error(`bad_hours_lock: hours.${name} = ${raw}`);
    return { dow, opens: m[1], closes: m[2] };
  });
}

function wallClock(date, tz) {
  const f = new Intl.DateTimeFormat("en-US", { timeZone: tz, weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(date);
  const get = (t) => f.find((p) => p.type === t)?.value ?? "";
  return { dow: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(get("weekday")), minutes: Number(get("hour")) * 60 + Number(get("minute")) };
}

export function isOpen(table, tz, at) {
  const { dow, minutes } = wallClock(at, tz);
  const h = table[dow];
  return !!h?.opens && minutes >= toMin(h.opens) && minutes < toMin(h.closes);
}

export function hoursStatus(d, at = new Date()) {
  const tz = d.get("hours.timezone") ?? "Africa/Cairo";
  const table = hoursTable(d);
  const open = isOpen(table, tz, at);
  const { dow } = wallClock(at, tz);
  let next = null;
  for (let m = 1; !open && m <= 8 * 24 * 60; m++) {
    const t = new Date(at.getTime() + m * 60000);
    if (isOpen(table, tz, t)) { const w = wallClock(t, tz); next = { at: t.toISOString(), dayAr: DAY_AR[w.dow], opens: table[w.dow].opens }; break; }
  }
  const today = table[dow];
  const statusAr = open ? `مفتوح لحد ${today.closes}` : next ? `مقفول — بنفتح ${next.dayAr} ${next.opens}` : "مقفول";
  return { timezone: tz, at: at.toISOString(), isOpen: open, today, nextOpening: next, statusAr, refusalCode: open ? null : "outside_hours" };
}

// ---------- QR check-in code WS1.<id>.<checksum> (integrity check, not a secret) ----------
const checksum = (id) => createHash("sha256").update(`ws1:${id}`, "utf8").digest("hex").slice(0, 6);
export function checkinCode(action, value) {
  if (action === "make") {
    if (!/^[0-9a-zA-Z-]{1,64}$/.test(value)) throw new Error("invalid_id: 1-64 chars of [0-9a-zA-Z-]");
    return { code: `WS1.${value}.${checksum(value)}` };
  }
  const m = /^WS1\.([0-9a-zA-Z-]{1,64})\.([0-9a-f]{6})$/.exec(value.trim());
  const valid = !!m && checksum(m[1]) === m[2];
  return { valid, id: valid ? m[1] : null, reminder: "A valid checksum only proves the code is well-formed. Staff must still resolve it through a staff-only procedure." };
}

// ---------- audit: static checks for the defect classes recorded in DSKE_MASTER.md §9 ----------
const SKIP = new Set(["node_modules", ".git", ".expo", "dist", "build", "out", "ios", "android", "reference", ".claude", "coverage"]);
const EXT = /\.(ts|tsx|js|mjs|cjs|json)$/;
const isServer = (f) => /(^|\/)server\//.test(f);
const isRouters = (f) => /(^|\/)server\/routers\.ts$/.test(f);
const isUi = (f) => /(^|\/)(app|components)\//.test(f);
const isAppCode = (f) => /(^|\/)(app|components|lib|server|shared|hooks)\//.test(f);

export const LINE_RULES = [
  { id: "SEC-HARDCODED-SECRET", sev: "P0", when: isAppCode, test: (l) => /(sk_live_|sk_test_|sk-ant-|AKIA[0-9A-Z]{16}|-----BEGIN [A-Z ]*PRIVATE KEY-----|(PAYMOB|RESEND|RADIUS)_[A-Z_]*(KEY|SECRET)\s*[:=]\s*["'][^"']{8,})/.test(l), msg: "Secret-looking literal in source.", fix: "Move it to the environment / secret store and rotate it." },
  { id: "PAY-CLIENT-TOTAL", sev: "P0", when: isRouters, test: (l) => /createCashCheckout\s*:/.test(l) && /total\s*:\s*z\.number\(/.test(l), msg: "Cash checkout total and line amounts come from the client.", fix: "Accept item codes/quantities only; price every line on the server from the catalog and locked prices." },
  { id: "PAY-WEAK-TOKEN", sev: "P0", when: isServer, test: (l) => /Math\.random\(/.test(l) && /(barcode|token|checkout|qr|code)/i.test(l), msg: "Payment barcode/token built from Math.random (guessable, stored in plain text).", fix: "randomUUID() id + randomBytes(32) token; store only its sha256; compare with timingSafeEqual; 10-minute TTL." },
  { id: "PAY-WALLET-CLIENT-AMOUNT", sev: "P0", when: isRouters, test: (l) => /submitWalletTransfer\s*:/.test(l) && /amount\s*:\s*z\.number\(/.test(l), msg: "Wallet transfer amount comes from the client and is not tied to a pending payment.", fix: "Take paymentId; read the amount from that pending payment owned by ctx.user." },
  { id: "PAY-CONFIRM-NO-AMOUNT", sev: "P0", when: isRouters, test: (l) => /confirmWalletPayment\s*:/.test(l) && !/receivedAmount/.test(l), msg: "Staff approve a wallet transfer without typing the received amount.", fix: "Require receivedAmount === payment.amount, mark reference used, insert an owner alert — in one transaction." },
  { id: "AUTH-PUBLIC-CHECKOUT", sev: "P1", when: isRouters, test: (l) => /\b(create|createCashCheckout|createCheckout)\s*:\s*publicProcedure/.test(l), msg: "Checkout creation is public; the fail-closed payment lock requires an authenticated server user.", fix: "Use protectedProcedure and bind the checkout to ctx.user.id." },
  { id: "PRICE-HARDCODED-TYPE", sev: "P1", when: isServer, test: (l) => /(liveEstimate|priceFor|dayPassPrice)\([^)]*["'](student|non_student)["']/.test(l), msg: "Server pricing hardcodes the customer type.", fix: "Use the customer's verified type; default to non_student until verified." },
  { id: "ORDER-UNKNOWN-ITEM-ZERO", sev: "P1", when: isServer, test: (l) => /\?\.price\s*\?\?\s*0/.test(l), msg: "Unknown menu items are silently priced at 0.", fix: "Reject unknown or inactive item codes with BAD_REQUEST; price from the DB menu table." },
  { id: "REF-RUNTIME-IMPORT", sev: "P1", when: isAppCode, test: (l) => /(from\s+|require\()\s*["'][^"']*reference\/legacy-source/.test(l), msg: "Runtime import from reference/legacy-source.", fix: "Port the logic into lib/ or shared/; reference stays audit-only." },
  { id: "GATEWAY-LOCKED-OFF", sev: "P1", when: isAppCode, test: (l) => /paymob|fawry|stripe\.com|checkout\.stripe/i.test(l), msg: "Online gateway code while payments.gateway = none.", fix: "Remove it, or get the owner to unlock payments.gateway first." },
  { id: "ROLE-ADMIN-EXCLUDES-OWNER", sev: "P2", when: isServer, test: (l) => /role\s*!==\s*["']admin["']/.test(l), msg: "adminProcedure rejects the owner.", fix: "Allow ['admin', 'owner']." },
  { id: "DATA-EMAIL-AS-PHONE", sev: "P2", when: isServer, test: (l) => /phone\s*:\s*[\w.]*\.email\b/.test(l), msg: "Reception sees an email address labelled as phone.", fix: "Store the phone on the customer profile and return it explicitly." },
  { id: "UI-ALERT-ONLY", sev: "P2", when: isUi, test: (l) => /Alert\.alert\(/.test(l), msg: "Alert.alert does nothing on web.", fix: "Use an in-app confirmation sheet that works on native and web." },
];

const FILE_RULES = [
  {
    id: "PAY-NO-TRANSACTION", sev: "P0",
    check(file, text) {
      const out = [];
      for (const fn of ["confirmCashCheckout", "confirmWalletPayment", "settleCashCheckout", "closeWorkspaceSession"]) {
        const start = text.search(new RegExp(`export async function ${fn}\\b`));
        if (start < 0) continue;
        const next = text.slice(start + 10).search(/\nexport /);
        const body = text.slice(start, next < 0 ? undefined : start + 10 + next);
        const writes = (body.match(/db\.(update|insert)\(/g) || []).length;
        if (writes >= 2 && !/\.transaction\(/.test(body)) out.push({ line: lineOf(text, start), snippet: `${fn}: ${writes} writes, no transaction`, msg: "Multi-step money write without a transaction (partial state on failure).", fix: "Wrap the writes in db.transaction(async (tx) => …) and use conditional updates." });
      }
      return out;
    },
  },
  {
    id: "SESSION-NO-GUARDS", sev: "P1",
    check(file, text) {
      const start = text.search(/export async function openWorkspaceSession\b/);
      if (start < 0 || (/outside_hours/.test(text) && /space_full/.test(text))) return [];
      return [{ line: lineOf(text, start), snippet: "openWorkspaceSession", msg: "Opening a session checks neither business hours (outside_hours) nor capacity (space_full).", fix: "Check hours (admin/owner override), then capacity under a per-space lock, then insert — in one transaction." }];
    },
  },
  {
    id: "PNPM-IGNORED-FIELD", sev: "P2",
    check(file, text) {
      if (!/(^|\/)package\.json$/.test(file) || /node_modules/.test(file)) return [];
      const i = text.search(/"pnpm"\s*:\s*\{[^}]*onlyBuiltDependencies/);
      // pnpm 9 reads the package.json "pnpm" field; pnpm >= 10 ignores it. Only flag when the pinned pnpm is >= 10 (or unpinned).
      const pinned = /"packageManager"\s*:\s*"pnpm@(\d+)\./.exec(text);
      if (i < 0 || (pinned && Number(pinned[1]) < 10)) return [];
      return [{ line: lineOf(text, i), snippet: '"pnpm": { "onlyBuiltDependencies": … }', msg: "pnpm >= 10 ignores the package.json \"pnpm\" field, so build scripts for these packages may not run.", fix: "Move onlyBuiltDependencies to pnpm-workspace.yaml (pnpm >= 10), or pin pnpm 9 in packageManager." }];
    },
  },
  {
    id: "PRICE-DRIFT", sev: "P1",
    check(file, text, ctx) {
      const out = [];
      const re = /\{\s*spaceCode:\s*["'](\w+)["'],\s*customerType:\s*(?:["'](\w+)["']|null),\s*hourlyRate:\s*(\d+|null),\s*dayCap:\s*(\d+|null)\s*\}/g;
      for (let m; (m = re.exec(text)); ) {
        const lock = ctx.rules.find((r) => r.spaceCode === m[1] && r.customerType === (m[2] ?? null));
        const code = { hourlyRate: m[3] === "null" ? null : Number(m[3]), dayCap: m[4] === "null" ? null : Number(m[4]) };
        if (!lock) out.push({ line: lineOf(text, m.index), snippet: m[0], msg: `No locked price for ${m[1]}/${m[2] ?? "any"}.`, fix: "Add the price lock or remove the rule." });
        else if (lock.hourlyRate !== code.hourlyRate || lock.dayCap !== code.dayCap) out.push({ line: lineOf(text, m.index), snippet: m[0], msg: `Code says ${code.hourlyRate}/${code.dayCap ?? "-"}, lock says ${lock.hourlyRate}/${lock.dayCap ?? "-"}.`, fix: "Make the code match decisions.md (or lock the new price first)." });
      }
      return out;
    },
  },
];

function lineOf(text, index) { return text.slice(0, index).split("\n").length; }

function walk(dir, rel, files) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (files.length >= 3000) return;
    if (entry.isDirectory()) { if (!SKIP.has(entry.name)) walk(path.join(dir, entry.name), path.posix.join(rel, entry.name), files); }
    else if (EXT.test(entry.name) && fs.statSync(path.join(dir, entry.name)).size <= 512 * 1024) files.push(path.posix.join(rel, entry.name));
  }
}

export function audit(d, root = ROOT, only = []) {
  if (!fs.existsSync(root) || !fs.statSync(root).isDirectory()) throw new Error(`not_a_directory: ${root}`);
  const ctx = { rules: pricingRules(d) };
  const files = [];
  walk(root, "", files);
  const findings = [];
  const want = (id) => !only.length || only.includes(id);
  for (const f of files) {
    const text = fs.readFileSync(path.join(root, f), "utf8").replace(/\r\n/g, "\n");
    text.split("\n").forEach((l, i) => {
      for (const r of LINE_RULES) if (want(r.id) && r.when(f) && r.test(l)) findings.push({ rule: r.id, severity: r.sev, file: f, line: i + 1, snippet: l.trim().slice(0, 160), message: r.msg, fix: r.fix });
    });
    for (const r of FILE_RULES) if (want(r.id)) for (const hit of r.check(f, text, ctx)) findings.push({ rule: r.id, severity: r.sev, file: f, line: hit.line, snippet: hit.snippet.slice(0, 160), message: hit.msg, fix: hit.fix });
  }
  findings.sort((a, b) => a.severity.localeCompare(b.severity) || a.file.localeCompare(b.file) || a.line - b.line);
  const summary = { P0: 0, P1: 0, P2: 0 };
  for (const x of findings) summary[x.severity]++;
  return { root, scannedFiles: files.length, summary, findings };
}

// ---------- MCP wiring ----------
const json = (value) => ({ content: [{ type: "text", text: JSON.stringify(value, null, 2) }] });
const safely = (fn) => async (args) => {
  try { return json(await fn(args)); }
  catch (e) { return { isError: true, content: [{ type: "text", text: String(e?.message ?? e) }] }; }
};
const RO = { readOnlyHint: true, destructiveHint: false, openWorldHint: false };

export function buildServer() {
  const server = new McpServer({ name: "dske-ops", version: "1.0.0" });

  server.registerTool("dske_quote", {
    title: "Quote a workspace price",
    description: "Price a session from the locked prices in decisions.md (15-minute rounding, day cap, day pass, prepaid minutes). Use before showing, changing, or testing any price.",
    inputSchema: {
      spaceCode: z.string().describe("floor1 | floor2 | room_small | room_medium | room_large"),
      customerType: z.enum(["student", "non_student"]),
      minutes: z.number().min(0).max(24 * 60),
      alreadyChargedToday: z.number().min(0).default(0),
      prepaidMinutes: z.number().min(0).default(0),
      hasDayPass: z.boolean().default(false),
    },
    annotations: RO,
  }, safely((a) => quote(loadDecisions(), a)));

  server.registerTool("dske_hours", {
    title: "Business hours (Cairo)",
    description: "Is the space open at a moment (default now), today's hours, next opening, and the Arabic status line. Use for any hours / outside_hours logic or test.",
    inputSchema: { at: z.string().datetime({ offset: true }).optional().describe("ISO 8601 timestamp; default now") },
    annotations: RO,
  }, safely((a) => hoursStatus(loadDecisions(), a.at ? new Date(a.at) : new Date())));

  server.registerTool("dske_checkin_code", {
    title: "QR check-in code",
    description: "Make or verify a WS1.<id>.<checksum> check-in code (same algorithm as the legacy SQL app.checkin_checksum).",
    inputSchema: { action: z.enum(["make", "verify"]), value: z.string().min(1).max(100) },
    annotations: RO,
  }, safely((a) => checkinCode(a.action, a.value)));

  server.registerTool("dske_decisions", {
    title: "Locked decisions",
    description: "Read the locked project decisions (all, or keys starting with a prefix such as 'payments' or 'price'). Check before any change that touches money, hours, roles, integrations, or release.",
    inputSchema: { prefix: z.string().max(64).optional() },
    annotations: RO,
  }, safely((a) => {
    const d = loadDecisions();
    return { file: DECISIONS, decisions: Object.fromEntries([...d].filter(([k]) => !a.prefix || k.startsWith(a.prefix))) };
  }));

  server.registerTool("dske_audit", {
    title: "Audit the codebase",
    description: "Static scan of app/, components/, lib/, server/, shared/ for the project's known defect classes (client-trusted totals, weak payment tokens, missing transactions, missing hours/capacity guards, price drift from the locks, secrets, Alert.alert-only confirms). Run before and after any payment, session, pricing, or role change.",
    inputSchema: {
      root: z.string().optional().describe("Project root to scan; default is this project"),
      only: z.array(z.string()).default([]).describe("Limit to these rule ids"),
    },
    annotations: RO,
  }, safely((a) => audit(loadDecisions(), a.root ? path.resolve(a.root) : ROOT, a.only)));

  server.registerPrompt("promptmaster", {
    title: "PromptMaster rewrite",
    description: "Rewrite a raw request into a concrete, lock-checked task for this project before executing it.",
    argsSchema: { request: z.string().describe("The raw request") },
  }, ({ request }) => {
    let locks = "";
    try { locks = [...loadDecisions()].map(([k, v]) => `- ${k} = ${v}`).join("\n"); }
    catch (e) { locks = `UNAVAILABLE (${e.message}) — stop and restore decisions.md before acting.`; }
    return { messages: [{ role: "user", content: { type: "text", text: [
      "Apply the dske-promptmaster skill to this request.",
      "1. Rewrite it: deliverable, files, constraints, done-condition (commands that must pass), stop-condition.",
      "2. Name every waste pattern it triggers.",
      "3. Check it against the locks below; if it contradicts one, stop and show the conflict.",
      "4. Print a receipt of at most 5 lines, then execute the rewritten task.",
      "", "Locks:", locks, "", "Raw request:", request,
    ].join("\n") } }] };
  });

  return server;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await buildServer().connect(new StdioServerTransport());
}
