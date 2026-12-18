/**
 * The published form of the vendored API spec: the document without its `x-internal: true` operations, the same
 * rule the product repository applies before it serves GET /v1/openapi.json (infra/scripts/check_openapi_sync.py,
 * published()). Shared by lib/openapi.ts (what the site renders) and tests/spec-sync.test.ts (what is checked), so
 * an internal route can never get a reference page. Plain JavaScript so Node runs it in the tests with no build.
 */

export const HTTP_VERBS = ["get", "put", "post", "delete", "patch", "head", "options", "trace"];

/**
 * @param {unknown} op
 * @returns {boolean}
 */
function isInternal(op) {
  return typeof op === "object" && op !== null && /** @type {Record<string, unknown>} */ (op)["x-internal"] === true;
}

/**
 * The operations the spec marks `x-internal: true`, with the id, path and method of each.
 * @param {any} doc
 * @returns {{ operationId: string, path: string, method: string }[]}
 */
export function internalOperations(doc) {
  /** @type {{ operationId: string, path: string, method: string }[]} */
  const out = [];
  for (const [path, item] of Object.entries(doc?.paths ?? {})) {
    if (typeof item !== "object" || item === null) continue;
    for (const [method, op] of Object.entries(item)) {
      if (HTTP_VERBS.includes(method) && isInternal(op)) {
        out.push({ operationId: String(/** @type {any} */ (op).operationId ?? ""), path, method });
      }
    }
  }
  return out;
}

/**
 * The spec without its internal operations. A path left with no operation is dropped with them.
 * @template T
 * @param {T} doc
 * @returns {T}
 */
export function publishedSpec(doc) {
  const d = /** @type {any} */ (doc);
  if (typeof d !== "object" || d === null || typeof d.paths !== "object" || d.paths === null) return doc;
  /** @type {Record<string, unknown>} */
  const paths = {};
  for (const [path, item] of Object.entries(d.paths)) {
    if (typeof item !== "object" || item === null) {
      paths[path] = item;
      continue;
    }
    const kept = Object.fromEntries(Object.entries(item).filter(([k, v]) => !(HTTP_VERBS.includes(k) && isInternal(v))));
    const hadOps = Object.keys(item).some((k) => HTTP_VERBS.includes(k));
    const keepsOps = Object.keys(kept).some((k) => HTTP_VERBS.includes(k));
    if (hadOps && !keepsOps) continue;
    paths[path] = kept;
  }
  return /** @type {T} */ ({ ...d, paths });
}
