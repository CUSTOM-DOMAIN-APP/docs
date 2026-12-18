/**
 * The API spec the reference pages render. Every generated page under content/api-reference embeds
 * <Comp document="./openapi-v1.yaml" .../> and resolves against the schema id "./openapi-v1.yaml" below.
 * site/openapi-v1.yaml is a byte copy of the product repository's apps/app/openapi-v1.yaml (see DEPLOYMENT.md);
 * operations marked `x-internal: true` are dropped here, as the served GET /v1/openapi.json drops them, so an
 * internal route never renders or gets generated. tests/spec-sync.test.ts checks the copy against the served spec.
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { parse } from "yaml";
import { createOpenAPI } from "fumadocs-openapi/server";
import { publishedSpec } from "./openapi-published.mjs";

const SPEC_ID = "./openapi-v1.yaml";

export const openapi = createOpenAPI({
  input: {
    [SPEC_ID]: async () => publishedSpec(parse(await readFile(path.join(process.cwd(), "openapi-v1.yaml"), "utf8"))),
  },
});
