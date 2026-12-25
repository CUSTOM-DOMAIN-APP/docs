/**
 * Keeps the pages around the MCP overview honest about which tools the hosted server lists. The overview's "Stdio only
 * tools" section names the 19 tools that run only when you run the server yourself over stdio. Every other page that
 * names one of them in backticks (or in a code sample) must say "stdio" in the same paragraph, table or code block, and
 * the two MCP pages must not send an agent down a connect flow that starts with a tool the hosted server does not list.
 * Run with `npm test` from site/.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SITE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel: string) => readFileSync(path.join(SITE, "../content", rel), "utf8");

const OVERVIEW = read("mcp/overview.mdx");
const stdioSection = OVERVIEW.slice(OVERVIEW.indexOf("### Stdio only tools")).split(/\n## /)[0];
const STDIO_TOOLS = [...stdioSection.matchAll(/^\| `([a-z]+(?:-[a-z]+)+)` \|/gm)].map((m) => m[1]);

const PAGES = [
  "mcp/get-started.mdx",
  "mcp/chatgpt-and-codex.mdx",
  "agents/oauth-flow.mdx",
  "connect-flow/managed-connections.mdx",
  "connect-flow/offboarding.mdx",
  "use-cases/ai-agents.mdx",
  "user-journeys.mdx",
];

test("the overview lists the stdio only tools", () => {
  assert.equal(STDIO_TOOLS.length, 19);
  assert.ok(STDIO_TOOLS.includes("connect-domain") && STDIO_TOOLS.includes("discover-provider"));
});

for (const page of PAGES) {
  test(page + ": a stdio only tool is named only in a block that says stdio", () => {
    const bad: string[] = [];
    // A block is text between blank lines: a paragraph, a list item run, a table or a code fence.
    for (const block of read(page).split(/\n\s*\n/)) {
      const named = STDIO_TOOLS.filter((t) => new RegExp("(`|\"|')" + t + "(`|\"|')").test(block));
      if (named.length && !/stdio/i.test(block)) bad.push(named.join(", ") + " in: " + block.slice(0, 60).replace(/\n/g, " "));
    }
    assert.deepEqual(bad, []);
  });
}

test("the get started flow starts from tools the hosted server lists", () => {
  const page = read("mcp/get-started.mdx");
  const flow = page.slice(page.indexOf("## The flow an agent should follow")).split(/\n## /)[0];
  assert.doesNotMatch(flow, /^1\. `(discover-provider|connect-domain)/m);
  assert.match(flow, /widget/);
  assert.match(flow, /list-connections/);
});

test("the ChatGPT and Codex page and the token example use hosted tools", () => {
  assert.doesNotMatch(read("mcp/chatgpt-and-codex.mdx"), /"allowed_tools": \[[^\]]*"connect-domain"/);
  assert.doesNotMatch(read("agents/oauth-flow.mdx"), /"name":"connect-domain"/);
});
