#!/usr/bin/env node
/*
 * apply-catalog.mjs [--check]: fills the generated parts of the docs from catalog-facts.json, the data file the product
 * repository writes (scripts/gen-catalog-facts.mjs there) from its feature catalog. Three kinds of part, all between
 * marker comments, so nothing else on a page is touched:
 *
 *   plans-table      the table of what each plan includes (content/billing/plans-and-quotas.mdx)
 *   console-links    the "Open in console" links of a page, one per console screen the catalog gives it (added after the
 *                    page's front matter when the page has none; a link the page already makes by hand is not repeated)
 *   providers-floor, providers-recognized, providers-sign-in, mcp-tools, mcp-tools-word   a count printed inline
 *   coverage         the coverage table of the plans page: the active provider count always, and the top-level domain and
 *                    country figures only once catalog-facts.json carries a `coverage` block (written by the product
 *                    repository's generator after its coverage test passes; never typed here)
 *
 * A marker is {/* catalog:NAME *\/} ... {/* /catalog:NAME *\/} in a page, or <!-- catalog:NAME --> ... <!-- /catalog:NAME --> in
 * a Markdown file. Never edit between them: change the catalog in the product repository, run its generator with
 * --docs, and commit the result here.
 *
 *   node scripts/apply-catalog.mjs           write
 *   node scripts/apply-catalog.mjs --check   change nothing; exit 1 when a part is stale, a marker is missing or a catalog docs page does not exist
 *
 * No dependency and no network. The build workflow runs --check and the tests (scripts/apply-catalog.test.mjs; run with node --test scripts/*.test.mjs).
 */
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const OPEN = "(?:<!--|\\{/\\*)";
const CLOSE = "(?:--!?>|\\*/\\})";
const BLOCK = (name) => new RegExp(`${OPEN} catalog:${name} ${CLOSE}([\\s\\S]*?)${OPEN} /catalog:${name} ${CLOSE}`, "g");

const WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
const TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
/** A whole number below 100 in words ("forty-six"). */
export function numberWord(n) {
  if (n < 20) return WORDS[n];
  return TENS[Math.floor(n / 10)] + (n % 10 ? "-" + WORDS[n % 10] : "");
}

/** The plans table as Markdown: a row per feature, a bold row per group, Yes or No per plan. */
export function plansTable(facts) {
  const head = ["Feature", ...facts.plans.map((p) => p.name)];
  const lines = [`| ${head.join(" | ")} |`, `| ${head.map(() => "---").join(" | ")} |`];
  for (const g of facts.groups) {
    lines.push(`| **${g.name}** | ${facts.plans.map(() => "").join(" | ")} |`);
    for (const r of g.rows) {
      const name = r.docs ? `[${r.name}](/docs/${r.docs})` : r.name;
      lines.push(`| ${name} | ${facts.plans.map((p) => (r.included[p.id] ? "Yes" : "No")).join(" | ")} |`);
    }
  }
  return lines.join("\n");
}

/** A count with thousands separators ("1,435"). */
const fmt = (n) => Number(n).toLocaleString("en-US");

/**
 * The coverage table and its notes. Every figure comes from catalog-facts.json: the providers recognized by name always
 * (counts.providers_recognized, or counts.providers from a generator that does not write it yet), the providers
 * that offer a sign in (counts.providers_sign_in) and those with automatic setup when the generator writes counts.providers_automatic (it is measured from GET /v1/providers),
 * coverage.tlds.root_zone, coverage.tlds.registrar_lookup and coverage.countries_and_territories.country_code_tlds when the
 * product repository's generator has written them. A figure that is not in the file is not printed (no row, no note).
 */
export function coverageBlock(facts) {
  const tlds = facts.coverage?.tlds;
  const countries = facts.coverage?.countries_and_territories;
  const rows = [];
  const notes = [];
  if (tlds && Number.isFinite(tlds.root_zone)) {
    rows.push(`| Top-level domains | A domain under any of the ${fmt(tlds.root_zone)} delegated top-level domains can be checked |`);
    notes.push(
      "The top-level domain figure is the size of the IANA root zone. \"Can be checked\" means the name is accepted, its registrable name is found, and its DNS host is found from its name servers. It does not mean every DNS provider can write records under every top-level domain.",
    );
    if (Number.isFinite(tlds.registrar_lookup)) {
      notes.push(`${fmt(tlds.registrar_lookup)} of them have a registrar lookup server in IANA's list. Connecting does not depend on that lookup.`);
    }
  }
  if (countries && Number.isFinite(countries.country_code_tlds)) {
    rows.push(`| Countries and territories | ${fmt(countries.country_code_tlds)} |`);
    notes.push(
      "Countries and territories are those with a delegated country-code top-level domain, leaving out `.eu` (not a country), `.su` (legacy) and `.gb` (a second code for the United Kingdom, which uses `.uk`). The count includes territories and uninhabited places, so it is larger than the number of sovereign states.",
    );
  }
  const recognized = facts.counts.providers_recognized ?? facts.counts.providers;
  const signIn = facts.counts.providers_sign_in;
  const automatic = facts.counts.providers_automatic;
  rows.push(
    `| DNS and registrar providers | ${fmt(recognized)} recognized${Number.isFinite(signIn) ? `, ${fmt(signIn)} with a sign in` : ""}${Number.isFinite(automatic) ? `, ${fmt(automatic)} with automatic setup` : ""} |`,
  );
  notes.push(
    `Recognized means named by CustomDomain™ from a domain's name servers or chosen by name in the connect flow. ${Number.isFinite(signIn) ? "With a sign in means your customer is offered a sign in and pastes nothing; the [provider list](https://customdomain.ai/dns-providers) shows the way in at each. " : ""}The live list of providers with automatic setup is at \`GET https://api.customdomain.ai/v1/providers\`.`,
  );
  const lines = ["| Coverage | Every plan |", "| --- | --- |", ...rows];
  if (notes.length) lines.push("", ...notes.flatMap((n, i) => (i ? ["", n] : [n])));
  return lines.join("\n");
}

/** The console links a page gets from the catalog, minus routes the page already links by hand. */
export function consoleLinks(facts, slug, manualRoutes) {
  const entry = facts.console_links.find((e) => e.docs === slug);
  if (!entry) return "";
  const have = new Set(manualRoutes.map((r) => r.split("?")[0]));
  return entry.links
    .filter((l) => !have.has(l.route.split("?")[0]))
    .map((l) => `<OpenInConsole to="${l.route}" label="${l.label}" />`)
    .join("\n");
}

/** The inline value of a count part, or null for a name this script does not know. */
function inline(facts, name) {
  const c = facts.counts;
  if (name === "providers-floor") return String(c.providers_floor);
  if (name === "providers-recognized") return fmt(c.providers_recognized ?? c.providers);
  if (name === "providers-sign-in" && Number.isFinite(c.providers_sign_in)) return fmt(c.providers_sign_in);
  if (name === "mcp-tools") return String(c.mcp_tools);
  if (name === "mcp-tools-word") return numberWord(c.mcp_tools).replace(/^./, (x) => x.toUpperCase());
  return null;
}

const FRONT = /^---\n[\s\S]*?\n---\n/;
const ROUTES = /<OpenInConsole[^>]*\sto="([^"]+)"/g;

/** The text of one file with every generated part filled. `slug` is the page's path under content/, or null for a root file. */
export function applyBlocks(text, facts, slug) {
  let out = text;
  const isMdx = slug !== null;
  for (const name of ["plans-table", "coverage", "providers-floor", "providers-recognized", "providers-sign-in", "mcp-tools", "mcp-tools-word"]) {
    out = out.replace(BLOCK(name), (whole, _body) => {
      const open = whole.match(new RegExp(`^${OPEN} catalog:${name} ${CLOSE}`))[0];
      const close = whole.match(new RegExp(`${OPEN} /catalog:${name} ${CLOSE}$`))[0];
      if (name === "plans-table") return `${open}\n\n${plansTable(facts)}\n\n${close}`;
      if (name === "coverage") return `${open}\n\n${coverageBlock(facts)}\n\n${close}`;
      return `${open}${inline(facts, name) ?? _body}${close}`; // a count the facts do not hold keeps the text it had
    });
  }
  if (isMdx) {
    const manual = [...out.replace(BLOCK("console-links"), "").matchAll(ROUTES)].map((m) => m[1]);
    const links = consoleLinks(facts, slug, manual);
    const open = "{/* catalog:console-links */}";
    const close = "{/* /catalog:console-links */}";
    if (BLOCK("console-links").test(out)) {
      out = out.replace(BLOCK("console-links"), () => (links ? `${open}\n${links}\n${close}` : `${open}${close}`));
    } else if (links) {
      const front = out.match(FRONT);
      const at = front ? front[0].length : 0;
      out = `${out.slice(0, at)}\n${open}\n${links}\n${close}\n${out.slice(at)}`;
    }
  }
  return out;
}

/** Every Markdown file this script maintains: the pages under content/ and the two root files. */
function files() {
  const out = [];
  const walk = (dir) => {
    for (const n of readdirSync(dir)) {
      const p = join(dir, n);
      if (statSync(p).isDirectory()) walk(p);
      else if (n.endsWith(".mdx")) out.push(p);
    }
  };
  walk(join(ROOT, "content"));
  for (const n of ["README.md", "AGENTS.md"]) if (existsSync(join(ROOT, n))) out.push(join(ROOT, n));
  return out;
}

const slugOf = (file) => {
  const rel = relative(join(ROOT, "content"), file);
  if (rel.startsWith("..")) return null;
  return rel.replace(/\.mdx$/, "").replace(/\/index$/, "");
};

function main() {
  const check = process.argv.includes("--check");
  const factsPath = join(ROOT, "catalog-facts.json");
  if (!existsSync(factsPath)) {
    console.error("apply-catalog: catalog-facts.json is missing; run the product repository's scripts/gen-catalog-facts.mjs --docs <this checkout>");
    process.exit(1);
  }
  const facts = JSON.parse(readFileSync(factsPath, "utf8"));
  let bad = 0;
  const slugs = new Set(files().map(slugOf).filter(Boolean));
  for (const e of facts.console_links) {
    if (!slugs.has(e.docs) && !slugs.has(e.docs + "/index")) {
      console.error(`apply-catalog: the catalog names the docs page "${e.docs}", which does not exist`);
      bad++;
    }
  }
  const mustHave = [["content/billing/plans-and-quotas.mdx", "plans-table"], ["content/billing/plans-and-quotas.mdx", "coverage"]];
  for (const [rel, name] of mustHave) {
    const p = join(ROOT, rel);
    if (!existsSync(p) || !BLOCK(name).test(readFileSync(p, "utf8"))) {
      console.error(`apply-catalog: ${rel} has no catalog:${name} marker`);
      bad++;
    }
  }
  for (const f of files()) {
    const text = readFileSync(f, "utf8");
    const next = applyBlocks(text, facts, slugOf(f));
    if (next === text) continue;
    if (check) {
      console.error(`apply-catalog: ${relative(ROOT, f)} is stale`);
      bad++;
    } else {
      writeFileSync(f, next);
      console.log(`apply-catalog: updated ${relative(ROOT, f)}`);
    }
  }
  if (bad) process.exit(1);
  console.log(check ? "apply-catalog: every generated part is current" : "apply-catalog: done");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
