/**
 * Providers that are not offered stay out of the live pages, and the errors page has the reserved_hostname code.
 * Old changelog entries are history and are left alone. Run with `npm test` from site/ (Node 22.18 or later).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const CONTENT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../content");

function pages(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? pages(p) : /\.mdx?$/.test(e.name) ? [p] : [];
  });
}

// Every live page: all of content/ except the changelog, which is history.
const live = pages(CONTENT)
  .filter((p) => path.relative(CONTENT, p) !== "changelog.mdx")
  .map((p) => ({ rel: path.relative(CONTENT, p), text: readFileSync(p, "utf8") }));

const NOT_OFFERED = [/REG\.RU/i, /\bregru\b/i];

test("a provider that is not offered is not named on a live page", () => {
  const hits: string[] = [];
  for (const { rel, text } of live) {
    text.split("\n").forEach((line, i) => {
      if (NOT_OFFERED.some((re) => re.test(line))) hits.push(`${rel}:${i + 1}`);
    });
  }
  assert.deepEqual(hits, []);
});

test("the errors page lists reserved_hostname with its status and advice", () => {
  const ref = readFileSync(path.join(CONTENT, "reference.mdx"), "utf8");
  const row = ref.split("\n").find((l) => l.startsWith("| `reserved_hostname`"));
  assert.ok(row, "reserved_hostname row missing");
  assert.match(row, /\| 400 \|/);
  assert.match(row, /another hostname/);
  assert.match(row, /retry/i);
});
