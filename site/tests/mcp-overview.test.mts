/**
 * Keeps the MCP overview honest about the tools. The hosted server at https://mcp.customdomain.ai lists 29 tools in its
 * server card (https://mcp.customdomain.ai/.well-known/mcp/server-card.json). content/mcp/overview.mdx must name exactly
 * those 29 in its Tools table, and every other tool the page names must sit in the "Stdio only tools" section, which
 * says they run only over stdio. Run with `npm test` from site/. MCP_CARD_OFFLINE=1 skips only the network comparison;
 * MCP_CARD_URL points it at another deployment.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SITE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PAGE = readFileSync(path.join(SITE, "../content/mcp/overview.mdx"), "utf8");
const CARD_URL = process.env.MCP_CARD_URL ?? "https://mcp.customdomain.ai/.well-known/mcp/server-card.json";

// The hosted tools, in the order the server card lists them (read 2026-12-21).
const HOSTED = [
  "check-connection-status", "list-connections", "check-certificate-status", "recheck-connection",
  "diagnose-connection", "get-widget-setup", "list-applications", "get-application", "create-application",
  "update-application", "get-connect-target", "set-connect-target", "mint-widget-token", "list-api-keys",
  "create-api-key", "revoke-api-key", "list-webhooks", "create-webhook", "update-webhook", "test-webhook",
  "delete-webhook", "list-webhook-deliveries", "list-members", "invite-member", "change-member-role",
  "remove-member", "read-audit-log", "get-usage", "get-analytics",
];

const STDIO_HEADING = "### Stdio only tools";
const split = PAGE.indexOf(STDIO_HEADING);
const toolRows = (md: string) => [...md.matchAll(/^\| `([a-z]+(?:-[a-z]+)+)` \|/gm)].map((m) => m[1]);

test("the stdio only section exists", () => {
  assert.ok(split > 0, "overview.mdx has no '" + STDIO_HEADING + "' section");
  assert.match(PAGE.slice(split), /only\s+when you run the server yourself over the `stdio` transport/);
});

test("the Tools table names exactly the 29 hosted tools, in server order", () => {
  assert.ok(split > 0);
  assert.deepEqual(toolRows(PAGE.slice(0, split)), HOSTED);
});

test("the page says 29 hosted tools and does not claim 48", () => {
  assert.match(PAGE, /hosted server lists 29 tools/);
  assert.doesNotMatch(PAGE, /\b48 tools\b|\bforty-eight\b/i);
});

test("no hosted tool is repeated in the stdio only section, and the stdio tools are not in the hosted table", () => {
  assert.ok(split > 0);
  const stdio = toolRows(PAGE.slice(split).split(/\n## /)[0]);
  assert.ok(stdio.length > 0, "the stdio only section lists no tools");
  assert.deepEqual(stdio.filter((n) => HOSTED.includes(n)), []);
  assert.equal(new Set(stdio).size, stdio.length);
});

test("the hosted list equals the live server card", { skip: process.env.MCP_CARD_OFFLINE === "1" }, async () => {
  const res = await fetch(CARD_URL);
  assert.equal(res.status, 200);
  const card = (await res.json()) as { tools: { name: string }[] };
  assert.deepEqual(card.tools.map((t) => t.name), HOSTED);
});
