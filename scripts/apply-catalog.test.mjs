/*
 * Tests for scripts/apply-catalog.mjs: a changed plan row changes the printed table, a stale page is caught by
 * --check, a link already made by hand is not repeated, and the counts print as words and numbers. Run: node --test scripts/*.test.mjs
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { applyBlocks, coverageBlock, numberWord, plansTable } from "./apply-catalog.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));

const facts = () => ({
  plans: [{ id: "starter", name: "Starter" }, { id: "growth", name: "Growth" }],
  groups: [{ id: "g", name: "Connect", rows: [
    { id: "a", name: "Widget", docs: "widget-sdk/overview", included: { starter: true, growth: true } },
    { id: "b", name: "Secure", docs: null, included: { starter: false, growth: true } },
  ] }],
  console_links: [{ docs: "p", links: [{ route: "/app/x", label: "Open X in console", feature: "a" }] }],
  counts: { providers: 339, providers_floor: 300, mcp_tools: 46 },
});

test("the table has a row per feature and Yes or No per plan", () => {
  const t = plansTable(facts());
  assert.match(t, /\| \[Widget\]\(\/docs\/widget-sdk\/overview\) \| Yes \| Yes \|/);
  assert.match(t, /\| Secure \| No \| Yes \|/);
});

test("changing a plan row changes the table, and the old text is then stale", () => {
  const page = "{/* catalog:plans-table */}{/* /catalog:plans-table */}\n";
  const before = applyBlocks(page, facts(), "billing/x");
  const f = facts();
  f.groups[0].rows[1].included.starter = true;
  const after = applyBlocks(before, f, "billing/x");
  assert.notEqual(after, before);
  assert.match(after, /\| Secure \| Yes \| Yes \|/);
  assert.equal(applyBlocks(after, f, "billing/x"), after, "applying twice changes nothing");
});

test("console links are added after the front matter, once, and skip a route the page links by hand", () => {
  const page = "---\ntitle: P\n---\n\nBody\n";
  const once = applyBlocks(page, facts(), "p");
  assert.match(once, /---\n\n\{\/\* catalog:console-links \*\/\}\n<OpenInConsole to="\/app\/x" label="Open X in console" \/>/);
  assert.equal(applyBlocks(once, facts(), "p"), once);
  const manual = "---\ntitle: P\n---\n\n<OpenInConsole to=\"/app/x?tab=1\" label=\"Open\" />\n";
  assert.equal(applyBlocks(manual, facts(), "p"), manual);
});

test("counts print inline, in Markdown and MDX comment styles", () => {
  const md = "more than <!-- catalog:providers-floor -->0<!-- /catalog:providers-floor --> hosts; {/* catalog:mcp-tools */}0{/* /catalog:mcp-tools */} tools; <!-- catalog:mcp-tools-word -->x<!-- /catalog:mcp-tools-word -->";
  assert.equal(applyBlocks(md, facts(), null), "more than <!-- catalog:providers-floor -->300<!-- /catalog:providers-floor --> hosts; {/* catalog:mcp-tools */}46{/* /catalog:mcp-tools */} tools; <!-- catalog:mcp-tools-word -->Forty-six<!-- /catalog:mcp-tools-word -->");
  assert.equal(numberWord(21), "twenty-one");
});

test("coverage adds the automatic count once the generator writes it, and prefers providers_recognized", () => {
  const f = facts();
  f.counts.providers_recognized = 341;
  f.counts.providers_automatic = 80;
  assert.match(coverageBlock(f), /\| DNS and registrar providers \| 341 recognized, 80 with automatic setup \|/);
  assert.doesNotMatch(coverageBlock(f), /sign in/);
});

test("the sign in count prints in the coverage row and inline once the generator writes it", () => {
  const f = facts();
  const md = "{/* catalog:providers-sign-in */}7{/* /catalog:providers-sign-in */} of them";
  assert.equal(applyBlocks(md, f, null), md, "without the count the text stays");
  Object.assign(f.counts, { providers_recognized: 345, providers_sign_in: 236, providers_automatic: 80 });
  assert.match(coverageBlock(f), /\| 345 recognized, 236 with a sign in, 80 with automatic setup \|/);
  assert.match(coverageBlock(f), /is offered a sign in and pastes nothing/);
  assert.equal(applyBlocks(md, f, null), "{/* catalog:providers-sign-in */}236{/* /catalog:providers-sign-in */} of them");
});

test("the recognized count prints inline", () => {
  const md = "recognizes {/* catalog:providers-recognized */}0{/* /catalog:providers-recognized */} providers";
  assert.equal(applyBlocks(md, facts(), null), "recognizes {/* catalog:providers-recognized */}339{/* /catalog:providers-recognized */} providers");
});

test("a comment closed with --!> also ends a block", () => {
  const md = "<!-- catalog:providers-floor -->0<!-- /catalog:providers-floor --!>";
  assert.equal(applyBlocks(md, facts(), null), "<!-- catalog:providers-floor -->300<!-- /catalog:providers-floor --!>");
});

test("coverage prints the provider count alone until the facts carry a coverage block", () => {
  const t = coverageBlock(facts());
  assert.match(t, /\| DNS and registrar providers \| 339 recognized \|/);
  assert.doesNotMatch(t, /active/, "the count is said as recognized, not active");
  assert.match(t, /GET https:\/\/api\.customdomain\.ai\/v1\/providers/);
  assert.doesNotMatch(t, /Top-level domains|Countries and territories/);
});

test("coverage prints the top-level domain and country rows, with the label Countries and territories, from the facts", () => {
  const f = facts();
  f.coverage = { tlds: { root_zone: 1000, registrar_lookup: 900 }, countries_and_territories: { country_code_tlds: 200 } };
  const t = coverageBlock(f);
  assert.match(t, /\| Top-level domains \| A domain under any of the 1,000 delegated top-level domains can be checked \|/);
  assert.match(t, /\| Countries and territories \| 200 \|/);
  assert.match(t, /900 of them have a registrar lookup server/);
  assert.doesNotMatch(t, /1,435|245/, "no figure is typed in the script");
});

test("--check exits 1 on a stale checkout and 0 once written", () => {
  const dir = mkdtempSync(join(tmpdir(), "apply-catalog-"));
  mkdirSync(join(dir, "scripts"));
  mkdirSync(join(dir, "content/billing"), { recursive: true });
  mkdirSync(join(dir, "content/p"), { recursive: true });
  cpSync(join(HERE, "apply-catalog.mjs"), join(dir, "scripts/apply-catalog.mjs"));
  writeFileSync(join(dir, "catalog-facts.json"), JSON.stringify(facts()));
  writeFileSync(join(dir, "content/billing/plans-and-quotas.mdx"), "{/* catalog:plans-table */}{/* /catalog:plans-table */}\n{/* catalog:coverage */}{/* /catalog:coverage */}\n");
  writeFileSync(join(dir, "content/p.mdx"), "---\ntitle: P\n---\n\nBody\n");
  const run = (...a) => spawnSync("node", ["scripts/apply-catalog.mjs", ...a], { cwd: dir, encoding: "utf8" });
  assert.equal(run("--check").status, 1);
  assert.equal(run().status, 0);
  assert.equal(run("--check").status, 0);
  assert.match(readFileSync(join(dir, "content/p.mdx"), "utf8"), /OpenInConsole/);
  const f = facts();
  f.groups[0].rows[0].included.starter = false;
  writeFileSync(join(dir, "catalog-facts.json"), JSON.stringify(f));
  assert.equal(run("--check").status, 1, "a changed plan row makes the page stale");
});
