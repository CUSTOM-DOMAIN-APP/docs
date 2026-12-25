/**
 * Managed DNS is off on the hosted service today (the owner's pick, 2026-12-23). The guide and the four API reference
 * pages open with one line saying so, and the llms.txt indexes carry no line for the guide. The OpenAPI document is not
 * touched. Run with `npm test` from site/.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { withoutHiddenPages } from "../src/lib/llms-index.mjs";

const SITE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CONTENT = path.resolve(SITE, "../content");
const LINE = "Not available on the hosted service today.";

const PAGES = [
  "dns/managed-dns.mdx",
  "api-reference/managed-dns/addManagedDNSRecords.mdx",
  "api-reference/managed-dns/deleteManagedDNSRecord.mdx",
  "api-reference/managed-dns/getManagedDNS.mdx",
  "api-reference/managed-dns/startManagedDNS.mdx",
];

test("the pages that list the ways to connect say DNS hosting is not available", () => {
  for (const page of ["faq.mdx", "dns/providers.mdx", "connect-flow/overview.mdx", "concepts/glossary.mdx"]) {
    const src = readFileSync(path.join(CONTENT, page), "utf8").replace(/\s+/g, " ");
    assert.match(src, /not available on the hosted service today/i, page);
  }
});

test("the buying page says buying is not available and never that it is live", () => {
  const src = readFileSync(path.join(CONTENT, "sell/buying-a-domain.mdx"), "utf8");
  assert.equal(firstBodyLine(src), LINE);
  assert.ok(!/Buying is live/i.test(src));
});

/** The first line after the front matter. */
function firstBodyLine(src: string): string {
  const end = src.indexOf("\n---\n", 4);
  assert.ok(src.startsWith("---\n") && end > 0, "page has front matter");
  return src.slice(end + 5).split("\n").find((l) => l.trim() !== "") ?? "";
}

for (const page of PAGES) {
  test(`${page} opens with the not available line`, () => {
    assert.equal(firstBodyLine(readFileSync(path.join(CONTENT, page), "utf8")), LINE);
  });
}

test("the llms index drops the managed DNS guide line and keeps the rest", () => {
  const index = [
    "# Docs",
    "",
    "- [Bring your own records](/docs/dns/bring-your-own-records): Add the records yourself.",
    "- [Managed DNS](/docs/dns/managed-dns): Point a domain's nameservers at us once.",
    "- [Start managed DNS](/docs/api-reference/managed-dns/startManagedDNS): x",
  ].join("\n");
  const out = withoutHiddenPages(index);
  assert.ok(!out.includes("/docs/dns/managed-dns)"));
  assert.ok(out.includes("/docs/dns/bring-your-own-records"));
});

test("both llms.txt routes use the filter", () => {
  for (const route of ["src/app/llms.txt/route.ts", "src/app/docs/llms.txt/route.ts"]) {
    assert.match(readFileSync(path.join(SITE, route), "utf8"), /withoutHiddenPages/, route);
  }
});
