// egress-sync.test.mjs: run with `node --test scripts/egress-sync.test.mjs` from the repo root.
// Fails when a page's egress paragraph or any other page's address drifts from the single constant
// (site/src/lib/egress.json). The last test also compares that constant with the product repo's constant
// (CONNECT_EGRESS_IPV4), but only when CD_PRODUCT_EGRESS_FILE names the product repo's
// apps/app/src/lib/provider-credentials.ts; without it that test is skipped. The product repo's
// scripts/docs-sync-pr.sh --check sets it and runs this file, so run that script to compare the two repos.
// This repo's own workflows do not run this file, so nothing here fails a docs pull request by itself.
// The comparison reads a file, never a host.

import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { PAGES, block, paragraph, problems, productConstant, readConstant, rewrite } from "./egress-sync.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

test("every allowlist page carries the paragraph from the constant", () => {
  const ipv4 = readConstant();
  for (const page of PAGES) {
    const text = readFileSync(join(ROOT, page), "utf8");
    assert.deepEqual(problems(page, text, ipv4), []);
    assert.ok(text.includes(paragraph(ipv4)), `${page} has the paragraph`);
  }
});

test("the script's check passes on the whole content tree", () => {
  execFileSync("node", [join(ROOT, "scripts/egress-sync.mjs")], { stdio: "pipe" });
});

test("a drifted address or paragraph is caught, and --write repairs it", () => {
  const ipv4 = readConstant();
  const page = `intro\n${block("9.9.9.9")}\nmore`;
  const found = problems("x.mdx", page, ipv4);
  assert.equal(found.length, 2);
  assert.equal(rewrite(page, ipv4), `intro\n${block(ipv4)}\nmore`);
  assert.equal(rewrite("no markers", ipv4), undefined);
  assert.equal(problems("x.mdx", "no markers", ipv4).length, 1);
});

test("the paragraph says the address can change and names no internals", () => {
  const text = paragraph("100.48.24.176");
  assert.match(text, /can change/);
  assert.match(text, /advance notice/);
  assert.doesNotMatch(text, /CONNECT_|control plane|\u2014|\u2013/);
});

test("the general API reference names no address and points to the provider pages", () => {
  const text = readFileSync(join(ROOT, "content/api-reference/index.mdx"), "utf8");
  assert.doesNotMatch(text, /\b(?:\d{1,3}\.){3}\d{1,3}\b/);
  assert.match(text, /\/docs\/dns\/provider-setup#our-servers-address-for-allowlists/);
});

test("the constant matches the product repo's constant", { skip: !process.env.CD_PRODUCT_EGRESS_FILE }, () => {
  const theirs = productConstant(readFileSync(process.env.CD_PRODUCT_EGRESS_FILE, "utf8"));
  assert.equal(readConstant(), theirs);
});
