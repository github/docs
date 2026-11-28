import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { commonCopy } from "@/lib/workspace/copy/common";
import { customerCopy } from "@/lib/workspace/copy/customer";
import { errorCopy } from "@/lib/workspace/copy/errors";
import { insightsCopy } from "@/lib/workspace/copy/insights";
import { staffCopy } from "@/lib/workspace/copy/staff";
import { copy } from "@/lib/workspace/i18n";
import { WORKSPACE_ERRORS } from "@/shared/workspace/errors";

type Entry = { ar: string; en: string };
const dictionaries: Record<string, Record<string, Entry>> = { commonCopy, customerCopy, staffCopy, insightsCopy, errorCopy };
/** Keys whose Arabic UI text is intentionally Latin (the language switch names the other language). */
const LATIN_OK = new Set(["switchLang"]);
const placeholders = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
const ARABIC = /[؀-ۿ]/;

describe("copy dictionaries (Arabic source + English)", () => {
  it("never defines the same key twice (a later spread would silently win)", () => {
    const keys = [commonCopy, customerCopy, staffCopy, insightsCopy].flatMap((d) => Object.keys(d));
    expect(keys.filter((k, i) => keys.indexOf(k) !== i)).toEqual([]);
    expect(Object.keys(copy)).toHaveLength(keys.length);
  });

  it("has non-empty Arabic and English text with the same {placeholders}", () => {
    const problems: string[] = [];
    for (const [name, dict] of Object.entries(dictionaries)) {
      for (const [key, entry] of Object.entries(dict)) {
        if (!entry.ar?.trim() || !entry.en?.trim()) problems.push(`${name}.${key}: empty`);
        else if (!ARABIC.test(entry.ar) && entry.ar !== entry.en && !LATIN_OK.has(key)) problems.push(`${name}.${key}: Arabic text has no Arabic letters`);
        if (placeholders(entry.ar).join() !== placeholders(entry.en).join()) problems.push(`${name}.${key}: {${placeholders(entry.ar)}} vs {${placeholders(entry.en)}}`);
      }
    }
    expect(problems).toEqual([]);
  });

  it("translates every server error code", () => {
    expect(WORKSPACE_ERRORS.filter((code) => !(code in errorCopy))).toEqual([]);
  });

  it("labels every alert kind the server can raise", () => {
    const dir = join(__dirname, "..", "server", "workspace");
    const kinds = new Set<string>();
    for (const file of readdirSync(dir).filter((f) => f.endsWith(".ts"))) {
      for (const m of readFileSync(join(dir, file), "utf8").matchAll(/raiseAlert\(\w+, "([a-z_]+)"/g)) kinds.add(m[1]);
    }
    expect(kinds.size).toBeGreaterThan(10);
    expect([...kinds].filter((k) => !(`alert_${k}` in copy))).toEqual([]);
  });
});
