# site/

Standalone [Fumadocs](https://fumadocs.dev) + Next.js app that renders this
repo's `../content/` directly. This is the entire deployable artifact for
`docs.customdomain.ai`, and there is no copy or sync step: `source.config.ts` points
`fumadocs-mdx` straight at `../content`, so editing a file in `content/` and
restarting `next dev` (or shipping a new container) is the whole update loop.

## Why this exists

Docs used to be rendered only inside `apps/app` (the main product) in the
`custom-domains` repo, synced in one direction from this repo's `content/` by a workflow that was
retired on 15 October 2026, together with the product's copy of the docs. This app serves
`docs.customdomain.ai` today, straight from this repo, and `apps/app/docs*`
permanently redirects here. See `../DEPLOYMENT.md` for the production
deployment and the follow-ups still open.

## Layout

- `source.config.ts`: the Fumadocs MDX collection config; `dir: "../content"`
  is the one line that makes this render the real content directory instead of
  a copy.
- `src/app/docs/`: the `/docs` route group. `[[...slug]]/page.tsx` renders
  any content page (including generated OpenAPI reference pages), `layout.tsx`
  wraps it in Fumadocs' `DocsLayout` (sidebar nav + search), `llms.txt/route.ts`
  serves an [llms.txt](https://llmstxt.org/) index of the whole tree. `llms-full.txt/route.ts`
  (at `/llms-full.txt` and `/docs/llms-full.txt`) serves the full text of every page in one file,
  and `indexnow-key.txt/route.ts` serves the IndexNow key file that the docs deploy step reads
  (`src/lib/indexnow.ts`).
- `src/app/api/search/route.ts`: the search index endpoint (Fumadocs' built-in
  static Orama search: no external search service/account).
- `src/lib/source.ts`: wires the content collection + the OpenAPI loader
  plugin into one Fumadocs "source".
- `src/lib/openapi.ts` + `openapi-v1.yaml`: `content/api-reference/**/*.mdx`
  pages embed `<OpenAPIPage document="./openapi-v1.yaml" .../>`-style
  components that resolve against this spec. `openapi-v1.yaml` here is a
  **vendored copy** of `apps/app/openapi-v1.yaml` in the product repo, not a
  new canonical location; see `../DEPLOYMENT.md` for how the two are kept in step.
- `src/lib/layout.shared.tsx`: nav/header options: the wordmark
  (`src/components/wordmark.tsx`), the sidebar links and the "Sign in" or
  "Console" pair.
- Theme: Fumadocs' chrome on site v2's design system, so the docs and
  customdomain.ai look the same. `src/shared/` holds exact copies of site v2's
  `site/shared/tokens.css` (Geist, Geist Mono, monochrome, light and dark),
  `fumadocs-map.css` (every `--color-fd-*` pointed at a site token) and the two
  Shiki themes, with their hashes in `src/shared/SOURCE.json`.
  `scripts/check-shared.mjs` runs before every build and fails when a copy was
  edited here or is stale against the site repo checked out beside this one.
  Never edit the copies: change `site/shared` in the site repo, copy the files,
  then run `node scripts/check-shared.mjs --write`.
  `src/app/docs-theme.css` maps the few Fumadocs colors the site has no token
  for (callouts, diffs) to site tokens, and `src/app/brand.css` holds the docs
  layout and type after Better Auth's docs. Fonts come from the `geist` package
  through next/font, so no font is requested from Google.
  `src/lib/code-themes.ts` reads the shared Shiki themes for MDX code blocks
  and the API reference samples.
- `next.config.ts`: `output: "standalone"` for the Docker image, plus
  `outputFileTracingRoot`/`turbopack.root` pinned to the repo root (required
  because content lives one level above `site/`; see the comments in that file
  and in `Dockerfile` for exactly why).

## Local development

```sh
cd site
npm install
npm run dev       # http://localhost:3000 -> redirects to /docs
```

## Production build

```sh
# from the REPO ROOT (not site/): source.config.ts needs ../content present
docker build -f site/Dockerfile -t docs-site .
docker run -p 3000:3000 docs-site
```

Verified manually: `npm run build` (Next 16 / Turbopack) compiles every
content page (including the generated OpenAPI reference pages) to static HTML,
and the `.next/standalone` server serves `/docs`, `/docs/<slug>`,
`/docs/llms.txt`, and `/api/search` correctly in production mode
(`NODE_ENV=production node site/server.js`).

## What's intentionally NOT here

- No custom branding/theme beyond Fumadocs' defaults: the ask was to render
  the existing content with basic nav/search, not a redesign.
- No CMS, no MDX authoring UI: content is still hand-edited MDX in
  `../content`, same as before.
- The old `sync-to-product.yml` workflow is retired; the product repo keeps only a
  slim agent export (see `../DEPLOYMENT.md`).
