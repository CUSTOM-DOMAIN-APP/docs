import { llmsFullText } from "@/lib/llms-full";

// /docs/llms-full.txt: the same file as /llms-full.txt, next to /docs/llms.txt.
export const revalidate = false;

export async function GET() {
  return new Response(await llmsFullText(), {
    headers: { "content-type": "text/markdown; charset=utf-8" },
  });
}
