#!/usr/bin/env node
// Runs the dske_audit MCP tool on a project root as a real MCP client, prints the findings, and exits 1 on any P0.
// Run: node .claude/mcp/dske-ops/audit-cli.mjs [root]   (default root: the project that holds .claude/)
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(process.argv[2] ?? path.join(here, "..", "..", ".."));
const client = new Client({ name: "dske-audit-cli", version: "1.0.0" });
await client.connect(new StdioClientTransport({ command: process.execPath, args: [path.join(here, "server.mjs")], stderr: "inherit" }));
try {
  const r = await client.callTool({ name: "dske_audit", arguments: { root } });
  if (r.isError) throw new Error(r.content[0].text);
  const report = JSON.parse(r.content[0].text);
  for (const f of report.findings) console.log(`${f.severity} ${f.rule} ${f.file}:${f.line}  ${f.message}`);
  console.log(`dske_audit: scanned ${report.scannedFiles} files · P0=${report.summary.P0} P1=${report.summary.P1} P2=${report.summary.P2}`);
  process.exitCode = report.summary.P0 > 0 ? 1 : 0;
} finally {
  await client.close();
}
