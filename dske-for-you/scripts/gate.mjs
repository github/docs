#!/usr/bin/env node
// One command for the whole release gate: types, lint, tests (unit + integration when TEST_DATABASE_URL is set),
// the dske-ops MCP self-test, and dske_audit (fails on any P0). Prints a summary table; exit 1 if any step failed.
// Run: pnpm gate        With integration tests: TEST_DATABASE_URL=mysql://…/xxx_test pnpm gate
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";

const kit = ".claude/mcp/dske-ops";
const steps = [
  ["types", "pnpm", ["-s", "check"]],
  ["lint", "pnpm", ["-s", "lint"]],
  ["tests", "pnpm", ["-s", "test"]],
  ["mcp self-test", "node", [`${kit}/selftest.mjs`]],
  ["dske_audit", "node", [`${kit}/audit-cli.mjs`, "."]],
];

if (!existsSync(`${kit}/node_modules`)) {
  console.log("Installing the dske-ops kit dependencies (npm ci)…");
  spawnSync("npm", ["ci", "--prefix", kit, "--no-audit", "--no-fund"], { stdio: "inherit" });
}

const results = [];
for (const [name, cmd, args] of steps) {
  console.log(`\n━━ ${name} ━━`);
  const started = Date.now();
  const run = spawnSync(cmd, args, { stdio: "inherit", env: process.env });
  results.push({ name, ok: run.status === 0, seconds: ((Date.now() - started) / 1000).toFixed(1) });
}

console.log("\n━━ gate ━━");
for (const r of results) console.log(`${r.ok ? "PASS" : "FAIL"}  ${r.name.padEnd(14)} ${r.seconds}s`);
if (!process.env.TEST_DATABASE_URL) console.log("NOTE  integration tests were skipped (TEST_DATABASE_URL not set)");
process.exitCode = results.every((r) => r.ok) ? 0 : 1;
