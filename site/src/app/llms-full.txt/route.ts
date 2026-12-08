import { llmsFullText } from "@/lib/llms-full";

// Root-level /llms-full.txt (docs.customdomain.ai/llms-full.txt): the full text of every docs page.
// Built once at build time, like the pages.
export const revalidate = false;

export async function GET() {
  return new Response(await llmsFullText(), {
    headers: { "content-type": "text/markdown; charset=utf-8" },
  });
}
