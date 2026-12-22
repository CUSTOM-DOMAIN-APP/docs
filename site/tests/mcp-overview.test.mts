/**
 * Keeps the MCP overview honest about the tools. The hosted server at https://mcp.customdomain.ai lists 29 tools in its
 * server card (https://mcp.customdomain.ai/.well-known/mcp/server-card.json). content/mcp/overview.mdx must name exactly
 * those 29 in its Tools table, and every other tool the page names must sit in the "Stdio only tools" section, which
 * says they run only over stdio. The page prints no tool count (the product repo's mcp-docs-sync test forbids one), and
 * its "Confirm and dry run" section must give each hosted tool the confirm type the card gives it. Run with `npm test` from site/. MCP_CARD_OFFLINE=1 skips only the network comparison;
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

test("the page prints no tool count and keeps the sentence the docs sync test reads", () => {
  const flat = PAGE.replace(/\s+/g, " ");
  assert.match(flat, /registers the tools below/);
  assert.doesNotMatch(flat, /\b\d+ (?:hosted |more |stdio )?tools\b/i);
  assert.doesNotMatch(flat, /\b(?:forty-eight|twenty-nine|nineteen) (?:hosted |more )?tools\b/i);
  assert.doesNotMatch(flat, /\bthe (?:29|19|48) (?:hosted )?tools\b/);
});

// The type of the confirm argument of each hosted tool that has one, as the server card gives it (read 2026-12-21).
// Every hosted confirm is text that repeats the target; none is a true or false value.
const HOSTED_CONFIRM_TYPE: Record<string, string> = Object.fromEntries(
  [
    "create-application", "update-application", "set-connect-target", "mint-widget-token", "create-api-key",
    "revoke-api-key", "create-webhook", "update-webhook", "test-webhook", "delete-webhook", "invite-member",
    "change-member-role", "remove-member",
  ].map((n) => [n, "string"]),
);

test("the Confirm and dry run section gives each hosted tool its text confirm, never a true or false one", () => {
  const start = PAGE.indexOf("## Confirm and dry run");
  assert.ok(start > 0, "no 'Confirm and dry run' section");
  const section = PAGE.slice(start).split(/\n## /)[0];
  const bullets = section.split(/\n(?=- \*\*)/).slice(1);
  assert.ok(bullets.length >= 3);
  const named = new Set<string>();
  for (const b of bullets) {
    const flat = b.replace(/\s+/g, " ");
    const tools = [...flat.split(") take")[0].matchAll(/`([a-z]+(?:-[a-z]+)+)`/g)].map((m) => m[1]);
    const booleans = /optional booleans/.test(flat);
    for (const t of tools) {
      named.add(t);
      if (booleans) {
        assert.ok(!HOSTED.includes(t), t + " is on the hosted server, whose confirm is text, but is listed with the true or false confirm");
        assert.match(flat, /stdio/);
      } else if (HOSTED_CONFIRM_TYPE[t]) {
        assert.match(flat, /text `confirm`/, t + " takes a text confirm on the hosted server");
      }
    }
  }
  for (const t of ["invite-member", "test-webhook"]) assert.ok(named.has(t), t + " is missing from the Confirm and dry run section");
  assert.doesNotMatch(section.replace(/\s+/g, " "), /Of these, `invite-member`/);
});

test("the Tools table shows confirm for every hosted tool that takes one", () => {
  const rows = new Map(PAGE.slice(0, split).split("\n").filter((l) => l.startsWith("| `")).map((l) => [l.split("`")[1], l]));
  for (const t of Object.keys(HOSTED_CONFIRM_TYPE)) assert.match(rows.get(t) ?? "", /confirm\??[ ,}]/, t + " row shows confirm");
  assert.match(rows.get("invite-member") ?? "", /repeats the (?:person's )?email address/);
  assert.match(rows.get("test-webhook") ?? "", /repeats the endpoint's id/);
});

test("no hosted tool is repeated in the stdio only section, and the stdio tools are not in the hosted table", () => {
  assert.ok(split > 0);
  const stdio = toolRows(PAGE.slice(split).split(/\n## /)[0]);
  assert.ok(stdio.length > 0, "the stdio only section lists no tools");
  assert.deepEqual(stdio.filter((n) => HOSTED.includes(n)), []);
  assert.equal(new Set(stdio).size, stdio.length);
});

test("the hosted list and each tool's confirm type equal the live server card", { skip: process.env.MCP_CARD_OFFLINE === "1" }, async () => {
  const res = await fetch(CARD_URL);
  assert.equal(res.status, 200);
  const card = (await res.json()) as { tools: { name: string; inputSchema?: { properties?: Record<string, { type?: string }> } }[] };
  assert.deepEqual(card.tools.map((t) => t.name), HOSTED);
  const live: Record<string, string> = {};
  for (const t of card.tools) {
    const c = t.inputSchema?.properties?.confirm;
    if (c) live[t.name] = String(c.type);
  }
  assert.deepEqual(live, HOSTED_CONFIRM_TYPE);
});
