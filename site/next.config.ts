import path from "node:path";
import type { NextConfig } from "next";
import { createMDX } from "fumadocs-mdx/next";

// This app's content lives one level up (../content, per source.config.ts),
// outside `site/` itself. Both Turbopack's and Next's file-tracing root must
// therefore be pinned to the REPO ROOT (not this directory) -- pinning to
// `site/` makes Turbopack treat `../content` as outside its project
// boundary and refuse to resolve the generated `.source/server.ts` imports
// ("Module not found", even though the files are really there). The repo
// root has no package.json/lockfile of its own (site/ is the only Node
// project in this repo), so this can't accidentally escape into some larger
// unrelated monorepo the way a bare `next dev` walk-up-and-guess would.
const repoRoot = path.join(__dirname, "..");

// Reference pages that moved to a new group when the API tags were renamed: the old address keeps answering.
const API_REFERENCE_MOVES: Array<[string, string, string]> = [
  ["analytics", "attempts", "exportAttempts"],
  ["enterprise", "audit-history", "exportAudit"],
  ["enterprise", "audit-history", "getAudit"],
  ["enterprise", "audit-history", "getLimits"],
  ["enterprise", "audit-history", "getRbac"],
  ["enterprise", "audit-history", "recordAuditEvent"],
  ["monitor", "monitoring", "checkRecords"],
  ["monitor", "monitoring", "getConnectionMonitor"],
  ["monitor", "monitoring", "listMonitoredDomains"],
  ["power", "routing", "disableConnectionPower"],
  ["power", "routing", "enableConnectionPower"],
  ["power", "routing", "getApplicationDefaultOrigin"],
  ["power", "routing", "getConnectionPower"],
  ["power", "routing", "getConnectionPowerEligibility"],
  ["power", "routing", "listPoweredConnections"],
  ["power", "routing", "repowerConnection"],
  ["power", "routing", "setApplicationDefaultOrigin"],
  ["secure", "serving-and-https", "deprovisionConnectionCertificate"],
  ["secure", "serving-and-https", "getConnectionCertificate"],
  ["secure", "serving-and-https", "getConnectionCertificateEligibility"],
  ["secure", "serving-and-https", "importConnectionCertificate"],
  ["secure", "serving-and-https", "listCertificates"],
  ["secure", "serving-and-https", "provisionConnectionCertificate"],
  ["secure", "serving-and-https", "renewConnectionCertificate"],
  ["tenancy", "workspace", "ensureDefaultApiKey"],
  ["tenancy", "workspace", "provisionTenant"],
  ["tenancy", "workspace", "rotateDefaultApiKey"],
  ["tenancy", "workspace", "updateTenant"],
];

const nextConfig: NextConfig = {
  // Self-contained server bundle for the Docker image (see Dockerfile).
  output: "standalone",
  outputFileTracingRoot: repoRoot,
  poweredByHeader: false,
  // Nothing on this site uses next/image, so the image optimizer endpoint (/_next/image)
  // has no job. Turning it off removes the endpoint.
  images: { unoptimized: true },
  turbopack: {
    root: repoRoot,
  },
  async rewrites() {
    return [
      // Every docs page as Markdown, at its own URL plus ".md" (and /docs.md for
      // the docs home). Served by app/docs-md; each page advertises it with
      // <link rel="alternate" type="text/markdown">.
      { source: "/docs.md", destination: "/docs-md" },
      { source: "/docs/:path*.md", destination: "/docs-md/:path*" },
      // The same Markdown for a request that asks for it (Accept: text/markdown), at the page's own URL.
      // After the ".md" rules, which match first, so a ".md" URL is never rewritten twice.
      { source: "/docs", has: [{ type: "header", key: "accept", value: ".*text/markdown.*" }], destination: "/docs-md" },
      { source: "/docs/:path*", has: [{ type: "header", key: "accept", value: ".*text/markdown.*" }], destination: "/docs-md/:path*" },
    ];
  },
  // A docs page answers HTML or Markdown by the Accept header, so a cache must key on it.
  async headers() {
    return [{ source: "/docs/:path*", headers: [{ key: "Vary", value: "Accept" }] }];
  },
  async redirects() {
    return [
      // Friendly entry point: docs.customdomain.ai/ -> the docs index.
      { source: "/", destination: "/docs", permanent: false },
      // Section landing paths that external links (marketing site, older
      // in-product docs links) point at but that have no page of their own —
      // send them to the real entry page. Fumadocs only renders routes that
      // have an .mdx file. (Carried over from apps/app's next.config.ts in the
      // custom-domains repo, which used to own these same two redirects when
      // it rendered /docs itself — see that repo's DEPLOYMENT-adjacent PR.)
      { source: "/docs/mcp", destination: "/docs/mcp/overview", permanent: true },
      // Pages that moved into the Build and Design groups (DOC-2). The getting-started/api
      // redirect lives with the other getting-started redirects (DOC-1).
      { source: "/docs/guides/test-mode", destination: "/docs/build/sandbox", permanent: true },
      { source: "/docs/guides/test-mode.md", destination: "/docs/build/sandbox.md", permanent: true },
      { source: "/docs/widget-sdk/designing-the-widget", destination: "/docs/design/branding", permanent: true },
      { source: "/docs/widget-sdk/designing-the-widget.md", destination: "/docs/design/branding.md", permanent: true },
      {
        source: "/docs/widget-sdk",
        destination: "/docs/authentication/widget-tokens",
        permanent: true,
      },
      // Running the platform yourself is no longer documented: the self-hosting
      // section was removed, and its inbound links land on the hosted paths
      // instead of a 404. (The old self-hosted quickstart's address, /docs/getting-started/quickstart,
      // now redirects to the terminal walkthrough.)
      { source: "/docs/self-hosting", destination: "/docs/quickstart", permanent: true },
      { source: "/docs/self-hosting/:path*", destination: "/docs/quickstart", permanent: true },
      // The getting-started section was folded into Quickstart, Widget, Build and MCP. The old pages keep
      // answering here, and the section address itself lands on the Quickstart.
      { source: "/docs/getting-started", destination: "/docs/quickstart", permanent: true },
      { source: "/docs/getting-started/quickstart", destination: "/docs/quickstart/terminal", permanent: true },
      { source: "/docs/getting-started/quickstart.md", destination: "/docs/quickstart/terminal.md", permanent: true },
      { source: "/docs/getting-started/go-live-checklist", destination: "/docs/quickstart/go-live-checklist", permanent: true },
      { source: "/docs/getting-started/go-live-checklist.md", destination: "/docs/quickstart/go-live-checklist.md", permanent: true },
      { source: "/docs/getting-started/console", destination: "/docs/quickstart/console", permanent: true },
      { source: "/docs/getting-started/console.md", destination: "/docs/quickstart/console.md", permanent: true },
      { source: "/docs/getting-started/widget", destination: "/docs/widget-sdk/widget", permanent: true },
      { source: "/docs/getting-started/widget.md", destination: "/docs/widget-sdk/widget.md", permanent: true },
      { source: "/docs/getting-started/api", destination: "/docs/build/api", permanent: true },
      { source: "/docs/getting-started/api.md", destination: "/docs/build/api.md", permanent: true },
      { source: "/docs/getting-started/cli", destination: "/docs/build/cli", permanent: true },
      { source: "/docs/getting-started/cli.md", destination: "/docs/build/cli.md", permanent: true },
      { source: "/docs/getting-started/mcp", destination: "/docs/mcp/get-started", permanent: true },
      { source: "/docs/getting-started/mcp.md", destination: "/docs/mcp/get-started.md", permanent: true },
      { source: "/docs/getting-started/overview", destination: "/docs/quickstart", permanent: true },
      { source: "/docs/getting-started/overview.md", destination: "/docs/quickstart.md", permanent: true },
      // The workspace default key routes are internal (x-internal in the spec): the public API answers 404, so their
      // generated pages were removed. Old links land on the page that explains the default key.
      ...["ensureDefaultApiKey", "rotateDefaultApiKey"].flatMap((op) => [
        { source: `/docs/api-reference/workspace/${op}`, destination: "/docs/authentication/overview", permanent: true },
        { source: `/docs/api-reference/workspace/${op}.md`, destination: "/docs/authentication/overview.md", permanent: true },
      ]),
      // The operator tenant routes (createTenant, getTenant, getStats) are internal too: the public API answers 404 since
      // hotfix 31, so their pages were removed. Both the current and the pre rename address land on the API reference home.
      ...["createTenant", "getTenant", "getStats"].flatMap((op) =>
        ["workspace", "tenancy/workspace"].flatMap((group) => [
          { source: `/docs/api-reference/${group}/${op}`, destination: "/docs/api-reference", permanent: true },
          { source: `/docs/api-reference/${group}/${op}.md`, destination: "/docs/api-reference.md", permanent: true },
        ]),
      ),
      ...API_REFERENCE_MOVES.flatMap(([from, to, op]) => [
        { source: `/docs/api-reference/${from}/${op}`, destination: `/docs/api-reference/${to}/${op}`, permanent: true },
        { source: `/docs/api-reference/${from}/${op}.md`, destination: `/docs/api-reference/${to}/${op}.md`, permanent: true },
      ]),
      // The Entri evaluation guide moved to the marketing blog, where dated,
      // promotable content belongs — docs and blog both ranking for "entri
      // alternative" split our own traffic between two of our hosts. A 301
      // (permanent: true) rather than a delete, because the docs page has
      // inbound links and accumulated ranking: dropping it to a 404 throws
      // that away, where a permanent redirect passes it to the new URL.
      // Cross-host, so the destination is absolute.
      {
        source: "/docs/guides/entri-alternative",
        destination:
          "https://customdomain.ai/blog/custom-domain-blog-2/how-to-evaluate-an-entri-alternative-46",
        permanent: true,
      },
    ];
  },
};

const withMDX = createMDX();

export default withMDX(nextConfig);
