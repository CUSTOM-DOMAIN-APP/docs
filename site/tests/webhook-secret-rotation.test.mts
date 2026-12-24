/**
 * The webhook guide says, where an endpoint's secret is first shown, that a signing secret can be rotated by API
 * where rotation is switched on for the workspace, and links the API reference page. Run with `npm test` from site/.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const CONTENT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../content");

test("the webhook overview points to secret rotation next to the one-time secret", () => {
  const mdx = readFileSync(path.join(CONTENT, "webhooks/overview.mdx"), "utf8");
  const start = mdx.indexOf("is returned **once**");
  assert.ok(start >= 0, "the one-time secret callout is missing");
  const end = mdx.indexOf("An empty `events` array", start);
  const near = mdx.slice(start, end);
  assert.ok(near.includes("rotated by API"), "no sentence about rotating by API");
  assert.ok(near.includes("switched on for the workspace"), "no mention that rotation is switched on per workspace");
  assert.ok(near.includes("/docs/api-reference/webhooks/rotateWebhookSecret"), "no link to the API reference page");
});
