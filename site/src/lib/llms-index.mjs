/**
 * Pages left out of the llms.txt indexes. Managed DNS is not available on the hosted service today, so its guide
 * has no line in the agent index. The page itself and the API reference pages stay.
 */

const HIDDEN_PAGES = ["/dns/managed-dns"];

/** Drops the index lines that link to a hidden page. */
export function withoutHiddenPages(index) {
  return index
    .split("\n")
    .filter((line) => !HIDDEN_PAGES.some((p) => line.includes(`${p})`) || line.includes(`${p}.md)`) || line.includes(`${p}.mdx)`)))
    .join("\n");
}
