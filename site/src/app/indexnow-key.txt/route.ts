import { INDEXNOW_KEY } from "@/lib/indexnow";

// The IndexNow key file, at /indexnow-key.txt. Sent as keyLocation with every IndexNow ping.
export const revalidate = false;

export function GET() {
  return new Response(INDEXNOW_KEY, {
    headers: { "content-type": "text/plain; charset=utf-8" },
  });
}
