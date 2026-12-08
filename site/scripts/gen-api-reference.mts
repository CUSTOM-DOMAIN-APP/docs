// Regenerates content/api-reference/** from site/openapi-v1.yaml with fumadocs-openapi.
// Run from site/: npx tsx scripts/gen-api-reference.mts   (see DEPLOYMENT.md, item 3).
// It rewrites every page, so afterwards keep only the pages whose text really changed
// (the generator folds long lines differently from older runs) and update the meta.json files.
import { generateFiles } from "fumadocs-openapi";
import { openapi } from "../src/lib/openapi";

void generateFiles({
  input: openapi,
  output: "../content/api-reference",
  per: "operation",
  groupBy: "tag",
  includeDescription: true,
});
