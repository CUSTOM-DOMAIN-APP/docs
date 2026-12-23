/**
 * The Markdown form of a generated API reference page carries the lines written in its MDX (for the managed DNS pages,
 * "Not available on the hosted service today."), not only the text built from the OpenAPI spec. pageMarkdown (the .md
 * pages, Copy Markdown and llms-full.txt) builds an API page's body with these two helpers. Run with `npm test` from site/.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { apiPageProse, withProse } from "../src/lib/api-page-prose.mjs";

const SITE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const LINE = "Not available on the hosted service today.";
const PAGES = ["addManagedDNSRecords", "deleteManagedDNSRecord", "getManagedDNS", "startManagedDNS"];

for (const name of PAGES) {
  test(`${name}: the Markdown body starts with the not available line, then the operation text`, () => {
    const raw = readFileSync(path.join(SITE, "../content/api-reference/managed-dns", `${name}.mdx`), "utf8");
    const body = withProse(apiPageProse(raw), "## `POST /v1/example`\n\nThe operation text.");
    assert.ok(body.startsWith(`${LINE}\n\n## `), body.slice(0, 120));
    assert.ok(!body.includes("export default"), "generated component code stays out");
  });
}

test("a generated page with no written lines adds nothing", () => {
  const raw = "---\ntitle: x\n---\n\n{/* generated */}\n\nexport default function Layout() {}\n";
  assert.equal(apiPageProse(raw), "");
  assert.equal(withProse("", "BODY"), "BODY");
});

test("a page source without front matter still yields its lines", () => {
  assert.equal(apiPageProse(`${LINE}\n\n{/* generated */}\nexport const x = 1;`), LINE);
});

test("markdown.ts uses the helpers for generated API pages", () => {
  const src = readFileSync(path.join(SITE, "src/lib/markdown.ts"), "utf8");
  assert.match(src, /withProse\(apiPageProse\(await page\.data\.getText\("raw"\)\)/);
});
