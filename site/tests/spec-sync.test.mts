/**
 * Keeps the API reference honest. site/openapi-v1.yaml, less its `x-internal: true` operations, must equal the spec
 * served at https://api.customdomain.ai/v1/openapi.json, and no internal operation may have a page under
 * content/api-reference. Run with `npm test` from site/ (Node 22.18 or later runs the TypeScript directly).
 * SPEC_SYNC_OFFLINE=1 skips only the network comparison; SPEC_URL points it at another deployment.
 * The product renders the served JSON with PyYAML (YAML 1.1 booleans: an unquoted yes, no, on or off is a boolean),
 * while this site reads YAML 1.2 (those stay strings). The comparison reads the copy the PyYAML way, so it checks the
 * same thing the product's check-openapi-sync gate checks; a separate todo test names the scalars the two read apart.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parse, type ScalarTag, type Tags } from "yaml";
import { internalOperations, publishedSpec, HTTP_VERBS } from "../src/lib/openapi-published.mjs";

const SITE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CONTENT = path.resolve(SITE, "../content/api-reference");
const SPEC_URL = process.env.SPEC_URL ?? "https://api.customdomain.ai/v1/openapi.json";

const SOURCE = readFileSync(path.join(SITE, "openapi-v1.yaml"), "utf8");
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const spec: any = parse(SOURCE);

// PyYAML's YAML 1.1 booleans (not y or n, which PyYAML leaves as strings).
const BOOL = "tag:yaml.org,2002:bool";
const pyBool = (test: RegExp, value: boolean): ScalarTag => ({ tag: BOOL, default: true, test, resolve: () => value });
function parseLikePyYaml(src: string): unknown {
  return parse(src, {
    version: "1.1",
    customTags: (tags: Tags) => [
      ...tags.filter((t) => !(typeof t === "object" && t.tag === BOOL)),
      pyBool(/^(?:yes|Yes|YES|true|True|TRUE|on|On|ON)$/, true),
      pyBool(/^(?:no|No|NO|false|False|FALSE|off|Off|OFF)$/, false),
    ],
  });
}

function differences(a: unknown, b: unknown, at = ""): string[] {
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null || Array.isArray(a) !== Array.isArray(b)) {
    return a === b ? [] : [`${at || "/"}: ${JSON.stringify(a)?.slice(0, 80)} against ${JSON.stringify(b)?.slice(0, 80)}`];
  }
  const x = a as Record<string, unknown>;
  const y = b as Record<string, unknown>;
  return [...new Set([...Object.keys(x), ...Object.keys(y)])].flatMap((k) => differences(x[k], y[k], `${at}/${k}`));
}

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = path.join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

const files = walk(CONTENT);
const pages = files.filter((f) => f.endsWith(".mdx"));

test("the spec marks the default key and operator tenant routes internal", () => {
  const ids = internalOperations(spec).map((o) => o.operationId);
  for (const id of ["ensureDefaultApiKey", "rotateDefaultApiKey", "createTenant", "getTenant", "getStats"]) {
    assert.ok(ids.includes(id), `${id} is not internal; internal operations: ${ids.join(", ")}`);
  }
});

test("no x-internal operation has a reference page", () => {
  for (const op of internalOperations(spec)) {
    const marker = JSON.stringify({ path: op.path, method: op.method });
    for (const file of pages) {
      assert.notEqual(path.basename(file, ".mdx"), op.operationId, `${file} documents internal ${op.operationId}`);
      assert.ok(!readFileSync(file, "utf8").includes(marker), `${file} renders internal ${op.method} ${op.path}`);
    }
    for (const meta of files.filter((f) => f.endsWith("meta.json"))) {
      const listed: string[] = JSON.parse(readFileSync(meta, "utf8")).pages ?? [];
      assert.ok(!listed.includes(op.operationId), `${meta} lists internal ${op.operationId}`);
    }
  }
});

test("every published operation has a reference page", () => {
  const rendered = pages.map((f) => readFileSync(f, "utf8")).join("\n");
  const missing: string[] = [];
  for (const [p, item] of Object.entries(publishedSpec(spec).paths as Record<string, Record<string, unknown>>)) {
    for (const method of Object.keys(item).filter((k) => HTTP_VERBS.includes(k))) {
      if (!rendered.includes(JSON.stringify({ path: p, method }))) missing.push(`${method.toUpperCase()} ${p}`);
    }
  }
  assert.deepEqual(missing, [], "operations in the spec with no page under content/api-reference");
});

test("the vendored spec equals the served spec", { skip: process.env.SPEC_SYNC_OFFLINE === "1" }, async () => {
  const res = await fetch(SPEC_URL, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(30_000) });
  assert.equal(res.status, 200, `${SPEC_URL} answered ${res.status}`);
  const served = await res.json();
  const diff = differences(publishedSpec(parseLikePyYaml(SOURCE)), served);
  assert.deepEqual(
    diff.slice(0, 40),
    [],
    `site/openapi-v1.yaml differs from the served spec in ${diff.length} place(s): copy apps/app/openapi-v1.yaml from ` +
      "the product repository's deployed commit and regenerate the changed pages (DEPLOYMENT.md, item 3)",
  );
});

// Todo until the product spec quotes them: an unquoted yes or no is a string here and a boolean in the served JSON,
// so a generated client and this site disagree on the value. The fix is in the product's apps/app/openapi-v1.yaml.
test("the spec has no scalar that YAML 1.1 and 1.2 read differently", { todo: "quote yes and no in the product spec" }, () => {
  assert.deepEqual(differences(spec, parseLikePyYaml(SOURCE)), []);
});
