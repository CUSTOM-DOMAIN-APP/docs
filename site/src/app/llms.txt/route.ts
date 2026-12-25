import { llms } from "fumadocs-core/source";
import { source } from "@/lib/source";
import { withAgentInstructions } from "@/lib/agent-instructions";
import { withoutHiddenPages } from "@/lib/llms-index.mjs";

// Root-level /llms.txt (docs.customdomain.ai/llms.txt), which was a 404: the
// llms index existed only at /docs/llms.txt. Answer engines and the llms.txt
// convention look at the host root, so this serves the same index there.
// See https://llmstxt.org/.
const { index } = llms(source);

export function GET() {
  return new Response(withAgentInstructions(withoutHiddenPages(index())), {
    headers: { "content-type": "text/markdown; charset=utf-8" },
  });
}
