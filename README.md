# CitePack

**Deterministic AI Search Readiness (GEO/AEO) & `llms.txt` Auditor, Open-Source CLI, and 1-Click Fix Pack Generator**

[![CI](https://github.com/Choi-sungjin/citepack/actions/workflows/ci.yml/badge.svg)](https://github.com/Choi-sungjin/citepack/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-10b981.svg)](./LICENSE)

> **Why we built CitePack:** When we audited 35 popular indie SaaS & dev-tool landing pages (including Linear, Resend, Cal.com, Railway, Turso, Carrd, Documenso, Fly.io, and Uneed), **57% (20/35) scored below 80/100** on AI Search Readiness because of fixable technical issues like missing `/llms.txt`, SPA HTML catch-all traps, missing Schema.org JSON-LD graphs, or thin JS shells.

CitePack inspects how non-JS AI crawlers (ChatGPT Search, Perplexity, Claude) actually read any public website across **15 deterministic technical checks** — with **zero LLM API calls**, **zero login walls**, and **zero database overhead**.

![CitePack 15-Point AI Search Readiness Scorecard](./docs/launch-assets/01-scorecard.png)

## Key Capabilities

- **15-Point Deterministic Audit (0–100 Score, Grade A+ to F)**:
  - **AI Crawler Access (25 pts)**: Full RFC 9309 `robots.txt` evaluation across 9 AI bots (`OAI-SearchBot`, `ChatGPT-User`, `PerplexityBot`, `Claude-Web`, `GPTBot`, `ClaudeBot`, `Google-Extended`, `Applebot-Extended`, `CCBot`) + XML sitemap discovery.
  - **`llms.txt` Standard (25 pts)**: `llmstxt.org` structure validator + **SPA HTML catch-all trap detector** (catches `HTTP 200` + `text/html` false positives!), `/llms-full.txt`, and token budget check.
  - **SSR & Content Visibility (25 pts)**: Raw non-JS HTML word count, JS-shell detection, signal-to-noise ratio, heading hierarchy, and clean Markdown preview.
  - **Entity & Schema Citability (25 pts)**: Schema.org `application/ld+json` syntax & entity coverage (`Organization`, `WebSite`, `SoftwareApplication`, `Product`, `FAQPage`), canonical, and OpenGraph tags.
- **1-Click Deployable Fix Pack (`.zip`)**: Crawls up to 50–200 sitemap/internal pages in parallel 10-page batches (staying strictly inside Cloudflare Workers Free Tier's 50-subrequest limit) and packages `llms.txt`, `llms-full.txt`, tuned `robots.txt`, valid `schema.jsonld`, `audit-report.md`, and `INSTALL.md` directly in the browser via `fflate`.
- **White-Label Client PDF Reports**: `@media print`-optimized agency branding for web & SEO consultants.
- **Shareable Deep Links & Dynamic SVG Badges**: Link directly to `/?url=https://yoursite.com` for instant auto-audits and embed `/api/badge.svg?domain=...&score=...` in READMEs.
- **Hardened SSRF Protection**: Blocks private IPv4/IPv6 ranges, `localhost`, cloud metadata IPs (`169.254.169.254`), non-HTTP schemes, and private redirect chains with a 2 MB response size cap.

## Screenshots

| 9-Bot `robots.txt` Matrix | Raw AI Crawler Markdown View | Multi-Page Fix Pack & PDF Studio |
| :---: | :---: | :---: |
| ![AI Crawlers](./docs/launch-assets/02-ai-crawlers.png) | ![AI Crawler View](./docs/launch-assets/03-crawler-view.png) | ![Fix Pack Studio](./docs/launch-assets/04-fixpack-studio.png) |

## CLI & GitHub Actions CI Gate

```bash
# Free CI gate — fails with exit code 1 if score drops below 85
npx citepack check https://yoursite.com --min-score 85

# Generate all 6 Fix Pack files directly into ./public (Maker/Agency Polar.sh license key)
npx citepack generate https://yoursite.com --key "$CITEPACK_LICENSE_KEY" --org "$POLAR_ORG_ID" --out ./public
```

## Monorepo Architecture

| Path | Description |
| :--- | :--- |
| `packages/engine` | Pure Web-Standards TypeScript audit engine, SSRF guard, Fix Pack generator & ZIP builder |
| `packages/cli` | `citepack` CLI (`check` + `generate`) reusing `@citepack/engine` |
| `apps/web` | Hono Cloudflare Worker API + edge-injected SEO landing pages + self-dogfooded `/llms.txt` (100/100) + React/Tailwind UI |
| `scripts/setup-and-deploy.sh` | Interactive Polar.sh + Cloudflare Workers free-tier deployment wizard |
| `packages/cli/README.md` | CLI & GitHub Actions CI gate documentation |

## Local Development

```bash
npm install
npm run typecheck
npm test
npm run build
```

Copy `apps/web/.dev.vars.example` to `apps/web/.dev.vars` (`ENABLE_DEV_DEMO=true`), then run:

```bash
npm run dev:worker
```

Open `http://localhost:8787` (supports local demo keys `DEMO-MAKER-LOCAL` and `DEMO-AGENCY-LOCAL`).

## Zero-Capital Production Deployment (Cloudflare Workers + Polar.sh)

Run the interactive deployment wizard after creating your free [Polar.sh](https://polar.sh) and [Cloudflare](https://cloudflare.com) accounts:

```bash
./scripts/setup-and-deploy.sh
```

## License

MIT — see [LICENSE](./LICENSE).
