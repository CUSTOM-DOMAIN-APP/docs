# AGENTS.md

Instructions for AI coding agents working with this repository or implementing custom domains.

## What this is

CustomDomain™ (customdomain.ai) is managed infrastructure that lets a platform's users connect their own domain in one click: automatic DNS configuration and automatic SSL/TLS issuance and renewal. The census catalogues DNS hosts, registrars and domain platforms. Some have an automatic path (provider OAuth, Domain Connect or a scoped API key) and the rest use a guided flow with automatic verification. The live list and split are served at `https://api.customdomain.ai/v1/providers/census`; read them rather than repeating a number from here.

There is normally **no separate ownership-challenge step and no verification TXT record to add** on the guided path (claiming a domain another account removed may ask for an ownership record). Control is proven by the rail itself: an OAuth authorization, a one-click provider apply, a secure sign-in to the account that holds the domain, a scoped API key, the domain's nameservers answering as ours (DNS hosting), or the records appearing in the domain's own authoritative DNS. See https://docs.customdomain.ai/docs/concepts/ownership-and-setup-types.

## Connect a domain in 3 steps (REST)

Base URL: `https://api.customdomain.ai` (API docs: https://docs.customdomain.ai/docs/api-reference)

```bash
# 1. Create a connection for the user's domain
curl -X POST https://api.customdomain.ai/v1/connections \
  -H "Authorization: Bearer $API_KEY" \
  -d '{"domain": "app.customer.com", "application_id": "<app>"}'

# 2. Start one-click provider authorization (or fall back to guided manual records)
curl -X POST https://api.customdomain.ai/v1/connections/<ID>/oauth:start \
  -H "Authorization: Bearer $API_KEY"

# 3. Poll until live (DNS written, records value-checked, TLS issued)
curl https://api.customdomain.ai/v1/connections/<ID> \
  -H "Authorization: Bearer $API_KEY"
```

Connection status is one of `pending`, `propagating`, `live`, `failed`. A `failed` connection carries `error_code` of `propagation_timeout` or `setup_incomplete`, and clears automatically if the records later resolve. Do not invent other status names.

Endpoint shapes are illustrative; always follow https://docs.customdomain.ai/docs/api-reference for exact schemas.

## MCP server (for agents)

Hosted MCP endpoint: `https://mcp.customdomain.ai/mcp` (streamable HTTP; an API key, an OAuth client credentials token via `https://mcp.customdomain.ai/token`, or a delegated agent token). <!-- catalog:mcp-tools-word -->Forty-eight<!-- /catalog:mcp-tools-word --> tools, among them: discover a domain's provider, connect, diagnose, recheck, re-apply and disconnect a domain, check a domain's certificate and the workspace's billing standing, list connections, forward a domain, add email records, search for and suggest domains, read domain orders, check, start and roll back a move of a domain's nameservers, and list the workspace's connected provider accounts, find the saved keys that may act for a domain and write the domain's records with one. `create-domain-order` is fail closed and off on the hosted service. **No tool accepts DNS records as input.** Record values are computed server-side from vetted templates, which closes off prompt-injection paths that end in arbitrary DNS writes.

```bash
claude mcp add --transport http customdomain https://mcp.customdomain.ai/mcp
```

Docs: https://docs.customdomain.ai/docs/mcp/overview

## Key references

- Product: https://customdomain.ai
- Documentation: https://docs.customdomain.ai/docs (agent index: https://docs.customdomain.ai/docs/llms.txt)
- Embeddable widget: https://customdomain.ai/connect-domain-widget
- Sign up: https://app.customdomain.ai/signup
- Questions this file does not answer: connect@customdomain.ai

## Conventions for edits in this repo

Markdown only. Plain, technically accurate language. American English. Keep files under 300 KB.

- **No em dashes or en dashes in new or edited text.** Restructure with a period, comma, colon, semicolon or parentheses, and write numeric ranges with "to" ("30 to 60 seconds"). A spaced hyphen is not a substitute. Older pages still contain dashes: rewrite them in any line you change, and leave untouched lines alone.
- **Brand:** write the product name as **CustomDomain™**: one word, capital C and capital D, with the ™, every time the product is meant. "custom domain" in lowercase is the generic thing a customer connects.
- **Identifiers never change to match the brand:** Domain Connect `providerId`/`serviceId`, npm package names (`customdomain-js`, `@customdomain/react`), `window.customdomain`, `customdomain:*` events, `CustomDomainError`, env var names, hostnames and URLs stay exactly as they are.
- **Say the minimum (the owner's rule, 2026-11-06).** Everything here is public. Describe what a reader needs to use the product, and nothing about how it works inside: that is a trade secret. Prefer general words over specifics, a category ("service providers") over a name unless a duty requires the name, and "we may" over a description of a mechanism. Pages about terms, privacy, data handling or security say only what a law, a contract or a platform's rules require, in the fewest words. When a page would otherwise state something no longer true, remove or soften it rather than add detail. A pull request that adds such a sentence names the duty behind it.
- **Generated parts are not edited by hand.** The plans table, the coverage table, the "Open in console" links between `catalog:console-links` markers and the counts between `catalog:` markers come from `catalog-facts.json`, written by the product repository's generator. Run `node scripts/apply-catalog.mjs` after it updates the file; the build fails on a stale part.
