/**
 * A reference page repeats its operation's description in its front matter (the search index reads it), so a
 * page must carry the same words as site/openapi-v1.yaml. Compared with whitespace folded away, because the
 * generator folds lines differently from run to run. Run with `npm test` from site/ (Node 22.18 or later).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "yaml";

const SITE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CONTENT = path.resolve(SITE, "../content/api-reference");
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const spec: any = parse(readFileSync(path.join(SITE, "openapi-v1.yaml"), "utf8"));

const fold = (s: string) => s.replace(/\s+/g, " ").trim();

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = path.join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

test("every reference page repeats its operation's description as the spec words it", () => {
  const stale: string[] = [];
  for (const file of walk(CONTENT).filter((f) => f.endsWith(".mdx"))) {
    const text = readFileSync(file, "utf8");
    const op = text.match(/operations=\{\[\{"path":"([^"]+)","method":"([a-z]+)"\}\]\}/);
    if (!op) continue;
    const front = parse(text.split("---")[1]) as { _openapi?: { structuredData?: { contents?: { content: string }[] } } };
    const onPage = fold((front._openapi?.structuredData?.contents ?? []).map((c) => c.content).join(" "));
    const inSpec = fold(String(spec.paths?.[op[1]]?.[op[2]]?.description ?? ""));
    if (onPage !== inSpec) stale.push(path.relative(CONTENT, file));
  }
  assert.deepEqual(stale, []);
});
