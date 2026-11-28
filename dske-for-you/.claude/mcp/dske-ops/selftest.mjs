#!/usr/bin/env node
// Self-test: starts server.mjs over stdio as a real MCP client and checks known answers.
// Run: node .claude/mcp/dske-ops/selftest.mjs   (exit code 0 = all checks passed)
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const client = new Client({ name: "dske-selftest", version: "1.0.0" });
await client.connect(new StdioClientTransport({ command: process.execPath, args: [path.join(here, "server.mjs")], stderr: "inherit" }));

let failed = 0;
const check = (name, ok, detail = "") => { console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok ? "" : `  -> ${detail}`}`); if (!ok) failed++; };
const call = async (name, args) => {
  const r = await client.callTool({ name, arguments: args });
  if (r.isError) throw new Error(`${name}: ${r.content[0].text}`);
  return JSON.parse(r.content[0].text);
};

const tools = (await client.listTools()).tools.map((t) => t.name).sort();
check("lists 5 tools", tools.join() === "dske_audit,dske_checkin_code,dske_decisions,dske_hours,dske_quote", tools.join());
check("tools are read-only", (await client.listTools()).tools.every((t) => t.annotations?.readOnlyHint === true));

let q = await call("dske_quote", { spaceCode: "floor1", customerType: "student", minutes: 60 });
check("floor1 student 60 min = 15 EGP", q.amount === 15, JSON.stringify(q));
q = await call("dske_quote", { spaceCode: "floor1", customerType: "student", minutes: 600 });
check("floor1 student capped at 60 EGP", q.amount === 60, JSON.stringify(q));
q = await call("dske_quote", { spaceCode: "floor2", customerType: "non_student", minutes: 61 });
check("61 min bills 75 min = 31.25 EGP", q.billedMinutes === 75 && q.amount === 31.25, JSON.stringify(q));
q = await call("dske_quote", { spaceCode: "floor2", customerType: "student", minutes: 200, hasDayPass: true });
check("day pass covers the session", q.amount === 0 && q.dayPassPrice === 80, JSON.stringify(q));
q = await call("dske_quote", { spaceCode: "room_large", customerType: "non_student", minutes: 90 });
check("room_large 90 min = 270 EGP, no cap", q.amount === 270 && q.dayPassPrice === null, JSON.stringify(q));

let h = await call("dske_hours", { at: "2026-11-27T10:00:00Z" });
check("Friday 12:00 Cairo is closed, opens 16:00", h.isOpen === false && h.nextOpening?.opens === "16:00" && h.refusalCode === "outside_hours", JSON.stringify(h));
h = await call("dske_hours", { at: "2026-11-27T15:00:00Z" });
check("Friday 17:00 Cairo is open", h.isOpen === true, JSON.stringify(h));
h = await call("dske_hours", { at: "2026-11-28T06:00:00Z" });
check("Saturday 08:00 Cairo is closed, opens 08:30", h.isOpen === false && h.nextOpening?.opens === "08:30", JSON.stringify(h));

const made = await call("dske_checkin_code", { action: "make", value: "cust-42" });
const good = await call("dske_checkin_code", { action: "verify", value: made.code });
const bad = await call("dske_checkin_code", { action: "verify", value: made.code.replace(/.$/, (c) => (c === "0" ? "1" : "0")) });
check("check-in code round-trips and rejects tampering", good.valid && good.id === "cust-42" && !bad.valid, JSON.stringify({ made, good, bad }));

const dec = await call("dske_decisions", { prefix: "payments" });
check("payment gateway is locked off", /^none/.test(dec.decisions["payments.gateway"] ?? ""), JSON.stringify(dec));

const fixture = fs.mkdtempSync(path.join(os.tmpdir(), "dske-audit-"));
try {
  fs.mkdirSync(path.join(fixture, "server"));
  fs.writeFileSync(path.join(fixture, "server", "routers.ts"), "createCashCheckout: protectedProcedure.input(z.object({ total: z.number().positive() }))\n");
  fs.mkdirSync(path.join(fixture, "lib"));
  fs.writeFileSync(path.join(fixture, "lib", "data.ts"), '{ spaceCode: "floor1", customerType: "student", hourlyRate: 15, dayCap: 70 }\n');
  const a = await call("dske_audit", { root: fixture });
  const ids = a.findings.map((f) => f.rule);
  check("audit catches client-trusted total", ids.includes("PAY-CLIENT-TOTAL"), JSON.stringify(ids));
  check("audit catches price drift (cap 70 vs lock 60)", ids.includes("PRICE-DRIFT"), JSON.stringify(ids));
} finally {
  fs.rmSync(fixture, { recursive: true, force: true });
}

const prompts = (await client.listPrompts()).prompts.map((p) => p.name);
check("promptmaster prompt is exposed", prompts.includes("promptmaster"), prompts.join());
const pm = await client.getPrompt({ name: "promptmaster", arguments: { request: "add Paymob" } });
check("promptmaster prompt carries the locks", /payments\.gateway = none/.test(pm.messages[0].content.text));

await client.close();
console.log(failed ? `\n${failed} check(s) FAILED` : "\nAll checks passed.");
process.exit(failed ? 1 : 0);
