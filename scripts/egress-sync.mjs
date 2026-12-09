// egress-sync.mjs: keeps the address providers must allow in one place.
// The single constant is site/src/lib/egress.json. The paragraph that names it sits between
// {/* egress:start */} and {/* egress:end */} markers on each page that needs it, and this script
// writes that paragraph from the constant, so the pages cannot disagree with each other.
//
// Usage (repo root, plain Node, no install):
//   node scripts/egress-sync.mjs            check: exit 1 when a page differs from the constant
//   node scripts/egress-sync.mjs --write    rewrite the paragraphs from the constant
//   node scripts/egress-sync.mjs --product FILE
//                                           also compare the constant with CONNECT_EGRESS_IPV4 in
//                                           FILE (the product repo's apps/app/src/lib/provider-credentials.ts);
//                                           read only, nothing is fetched from any host
// The check also fails when a page (the changelog excepted, it keeps history as written) shows a
// different IPv4 address, or when a page in PAGES lacks its paragraph.

import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const CONSTANT_FILE = join(ROOT, "site/src/lib/egress.json");

/** Pages that carry the paragraph (every provider setup page that needs an IP allowlist). */
export const PAGES = ["content/dns/provider-setup.mdx", "content/dns/providers.mdx", "content/providers/namecheap.mdx"];
/** Pages that may name older addresses, because they record history. */
export const HISTORY_PAGES = ["content/changelog.mdx"];

const START = "{/* egress:start */}";
const END = "{/* egress:end */}";
const IPV4 = /\b(?:\d{1,3}\.){3}\d{1,3}\b/g;

export function readConstant() {
  const { ipv4 } = JSON.parse(readFileSync(CONSTANT_FILE, "utf8"));
  if (typeof ipv4 !== "string" || !/^(?:\d{1,3}\.){3}\d{1,3}$/.test(ipv4)) throw new Error("egress.json needs an ipv4 string");
  return ipv4;
}

/** The paragraph, from the constant. Plain words, no mechanics. */
export function paragraph(ipv4) {
  return `CustomDomain™ reaches your provider from \`${ipv4}\`. If a provider limits API access to a list of addresses, add it there. The address can change, and we give advance notice before it does.`;
}

/** The marked block as it should read. */
export function block(ipv4) {
  return `${START}\n${paragraph(ipv4)}\n${END}`;
}

/** The product repo's constant, read from its source text. */
export function productConstant(source) {
  const m = source.match(/export const CONNECT_EGRESS_IPV4\s*=\s*"([^"]+)"/);
  return m ? m[1] : undefined;
}

/** What is wrong with one page's text, as a list of sentences (empty when it is right). */
export function problems(page, text, ipv4) {
  const out = [];
  const s = text.indexOf(START);
  const e = text.indexOf(END);
  if (s < 0 || e < s) out.push(`${page}: the egress paragraph markers are missing`);
  else if (text.slice(s, e + END.length) !== block(ipv4)) out.push(`${page}: the egress paragraph differs from the constant (run node scripts/egress-sync.mjs --write)`);
  for (const found of new Set(text.match(IPV4) ?? [])) {
    if (found !== ipv4) out.push(`${page}: names ${found}, the constant is ${ipv4}`);
  }
  return out;
}

/** Rewrites the marked block of a page's text from the constant. */
export function rewrite(text, ipv4) {
  const s = text.indexOf(START);
  const e = text.indexOf(END);
  if (s < 0 || e < s) return undefined;
  return text.slice(0, s) + block(ipv4) + text.slice(e + END.length);
}

function main(argv) {
  const ipv4 = readConstant();
  const write = argv.includes("--write");
  const pi = argv.indexOf("--product");
  const failures = [];
  for (const page of PAGES) {
    const file = join(ROOT, page);
    const text = readFileSync(file, "utf8");
    if (write) {
      const next = rewrite(text, ipv4);
      if (next === undefined) failures.push(`${page}: the egress paragraph markers are missing`);
      else if (next !== text) writeFileSync(file, next);
      continue;
    }
    failures.push(...problems(page, text, ipv4));
  }
  if (!write) failures.push(...otherPages(ipv4));
  if (pi >= 0) {
    const theirs = productConstant(readFileSync(argv[pi + 1], "utf8"));
    if (theirs !== ipv4) failures.push(`the constant is ${ipv4} but the product repo says ${theirs}`);
  }
  if (failures.length) {
    for (const f of failures) console.error(f);
    process.exit(1);
  }
  console.log(write ? `egress paragraphs written for ${ipv4}` : `egress address ${ipv4} is consistent on ${PAGES.length} pages`);
}

/** Pages outside PAGES that name a different address (generated API pages and guides included). */
function otherPages(ipv4) {
  const out = [];
  const walk = (dir) => {
    for (const entry of readdirSync(join(ROOT, dir), { withFileTypes: true })) {
      const rel = `${dir}/${entry.name}`;
      if (entry.isDirectory()) walk(rel);
      else if (/\.mdx?$/.test(entry.name) && !PAGES.includes(rel) && !HISTORY_PAGES.includes(rel)) {
        for (const found of new Set(readFileSync(join(ROOT, rel), "utf8").match(IPV4) ?? [])) {
          if (found !== ipv4 && !ALLOWED_OTHER.has(found)) out.push(`${rel}: names ${found}, the constant is ${ipv4}`);
        }
      }
    }
  };
  walk("content");
  return out;
}

// Addresses that are examples or documentation ranges, not ours.
const ALLOWED_OTHER = new Set(["0.0.0.0", "127.0.0.1", "192.0.2.1", "198.51.100.1", "203.0.113.1", "203.0.113.10", "1.1.1.1", "8.8.8.8", "10.0.0.0", "172.16.0.0", "192.168.0.0", "169.254.169.254"]);

if (process.argv[1] === fileURLToPath(import.meta.url)) main(process.argv.slice(2));
