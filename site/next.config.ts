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
      // Pages that moved into the Build and Design groups (DOC-2).
      { source: "/docs/guides/test-mode", destination: "/docs/build/sandbox", permanent: true },
      { source: "/docs/getting-started/api", destination: "/docs/build/api", permanent: true },
      { source: "/docs/widget-sdk/designing-the-widget", destination: "/docs/design/branding", permanent: true },
      {
        source: "/docs/widget-sdk",
        destination: "/docs/authentication/widget-tokens",
        permanent: true,
      },
      // Running the platform yourself is no longer documented: the self-hosting
      // section was removed, and its inbound links land on the hosted paths
      // instead of a 404. (/docs/getting-started/quickstart, the old self-hosted
      // quickstart's address, is a page again: the hosted Sandbox quickstart.)
      { source: "/docs/self-hosting", destination: "/docs/getting-started/overview", permanent: true },
      { source: "/docs/self-hosting/:path*", destination: "/docs/getting-started/overview", permanent: true },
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
