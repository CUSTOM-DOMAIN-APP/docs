/**
 * Self host leftovers are gone from the docs (the owner's pick, 2026-12-23): no "Self-hosters set it with", no link to the
 * removed self-hosted encryption keys anchor, no BROWSER_MANUAL_ASSIST. Run with `npm test` from site/.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const CONTENT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../content");
const changelog = readFileSync(path.join(CONTENT, "changelog.mdx"), "utf8");

test("changelog has no self-hoster instruction for REACH_CHECKS_PER_TENANT_HOUR", () => {
  assert.ok(!/Self-hosters set it/.test(changelog));
  assert.ok(!changelog.includes("REACH_CHECKS_PER_TENANT_HOUR"));
});

test("changelog does not link to the removed self-hosted encryption keys anchor", () => {
  assert.ok(!changelog.includes("#encryption-keys-self-hosted"));
});

test("changelog does not mention BROWSER_MANUAL_ASSIST", () => {
  assert.ok(!changelog.includes("BROWSER_MANUAL_ASSIST"));
});

test("changelog gives no operator instructions to self hosters", () => {
  assert.ok(!changelog.includes("CHECKOUT_UI_MODE"));
  assert.ok(!/run your own\s+deployment/.test(changelog));
});

const read = (rel: string) => readFileSync(path.join(CONTENT, rel), "utf8");

test("no live page says managed DNS is rolling out gradually", () => {
  for (const page of ["dns/managed-dns.mdx", "guides/nameserver-migration.mdx"]) {
    assert.ok(!/rolling out/.test(read(page)), page);
  }
  assert.ok(read("guides/nameserver-migration.mdx").includes("not\navailable on the hosted service today"));
});

test("the README does not list a self-hosting folder", () => {
  const readme = readFileSync(path.join(CONTENT, "../README.md"), "utf8");
  assert.ok(!/self-hosting/.test(readme));
});
