#!/usr/bin/env node
// PreToolUse(Bash) hook — blocks irreversible or out-of-policy shell commands (exit 2 = blocked, reason shown to Claude).
let raw = "";
for await (const chunk of process.stdin) raw += chunk;
let cmd;
try { cmd = String(JSON.parse(raw).tool_input?.command ?? ""); }
catch (e) { console.error(`guard-bash: unreadable hook input (${e.message}); blocking to stay safe.`); process.exit(2); }

const RULES = [
  [/\brm\s+(-[a-z]*r[a-z]*f|-[a-z]*f[a-z]*r|-r\s+-f|-f\s+-r)\b/i, "recursive force delete"],
  [/\brm\b[^;&|]*reference\/legacy-source/, "deleting the read-only reference tree"],
  [/\bgit\s+push\b[^;&|]*(\s--force\b|\s-f\b|--force-with-lease)/, "force push"],
  [/\bgit\s+reset\s+--hard\b/, "git reset --hard"],
  [/\bgit\s+clean\s+-[a-z]*f/, "git clean -f"],
  [/(^|[\s;&|])sudo\s/, "sudo"],
  [/\b(curl|wget)\b[^|;&]*\|\s*(sudo\s+)?(ba|z)?sh\b/, "piping a download into a shell"],
  [/\b(drop\s+(table|database|schema)|truncate\s+table)\b/i, "destructive SQL"],
  [/\bdrizzle-kit\s+drop\b/, "drizzle-kit drop"],
  [/\b(eas\s+submit|--auto-submit|npm\s+publish|pnpm\s+publish)\b/, "publishing (release.auto_publish = off)"],
  [/\b(cat|less|more|head|tail|bat|type|cp|scp)\s+[^;&|]*\.env(\.[a-z]+)?\b/i, "reading or copying .env through the shell"],
  [/\b(printenv|env)\s*($|[;&|>])/, "dumping environment variables"],
];

for (const [re, why] of RULES) {
  if (re.test(cmd)) {
    console.error(`Blocked by DSKE guard (${why}). Do not retry or work around this; explain what you need and ask the user.`);
    process.exit(2);
  }
}
process.exit(0);
