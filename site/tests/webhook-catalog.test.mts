/**
 * The event catalog table in content/webhooks/overview.mdx must list exactly the events in the vendored spec's
 * `webhooks` section, which is generated from the product's event list. A new event that is not in the table,
 * or a row for an event the platform cannot send, fails here. Run with `npm test` from site/.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "yaml";

const SITE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function catalogRows(mdx: string): string[] {
  const start = mdx.indexOf("## Event catalog");
  assert.ok(start >= 0, "overview.mdx has no Event catalog section");
  const section = mdx.slice(start, mdx.indexOf("\n## ", start + 1));
  return [...section.matchAll(/^\| `([a-z_.]+)` \|/gm)].map((m) => m[1]);
}

test("the webhook catalog lists every event in the spec and nothing else", () => {
  const spec = parse(readFileSync(path.join(SITE, "openapi-v1.yaml"), "utf8")) as { webhooks?: Record<string, unknown> };
  const events = Object.keys(spec.webhooks ?? {}).sort();
  const rows = catalogRows(readFileSync(path.resolve(SITE, "../content/webhooks/overview.mdx"), "utf8"));
  assert.equal(new Set(rows).size, rows.length, "a catalog row is listed twice");
  assert.deepEqual([...rows].sort(), events);
});
