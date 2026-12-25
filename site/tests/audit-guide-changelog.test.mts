/**
 * The audit log guide tells how to read the whole log (cursor and limit) and how to export it, and the changelog
 * carries the entry for the release. Run with `npm test` from site/ (Node 22.18 or later).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const CONTENT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../content");
const read = (rel: string) => readFileSync(path.join(CONTENT, rel), "utf8");

test("the audit log guide covers paging with cursor and limit, and the export", () => {
  const guide = read("guides/audit-log.mdx");
  for (const word of ["next_cursor", "`cursor`", "`limit`", "/v1/audit/export", "until it is switched on for the workspace"]) {
    assert.ok(guide.includes(word), word);
  }
});

test("the changelog has the December 24, 2026 entry and no long or short dash in it", () => {
  const entries = read("changelog.mdx").split("\n").filter((l) => l.startsWith("- **December 24, 2026"));
  assert.ok(entries.length >= 1, "no December 24, 2026 entry");
  for (const e of entries) {
    assert.ok(!e.includes(String.fromCharCode(8211)) && !e.includes(String.fromCharCode(8212)), e);
  }
});
