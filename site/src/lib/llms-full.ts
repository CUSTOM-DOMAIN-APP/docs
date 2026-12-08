/**
 * The text of llms-full.txt: every docs page in full, as one Markdown document.
 * Served at /llms-full.txt and /docs/llms-full.txt (same convention as llms.txt, see https://llmstxt.org/).
 */

import { source } from "@/lib/source";
import { pageDescription } from "@/lib/page-description";
import { pageMarkdown, SITE } from "@/lib/markdown";

const HEADER = [
  "# CustomDomain™ documentation (full text)",
  "",
  `> Every page of ${SITE}/docs in one file. The short index is ${SITE}/llms.txt.`,
  "",
].join("\n");

/** All pages, joined with a rule between them. Each page keeps its own title, description and Source line. */
export async function llmsFullText(): Promise<string> {
  const parts: string[] = [];
  for (const page of source.getPages()) {
    const slug = page.slugs.length > 0 ? page.slugs : undefined;
    parts.push((await pageMarkdown(page, pageDescription(slug, page))).trim());
  }
  return `${HEADER}\n${parts.join("\n\n---\n\n")}\n`;
}
