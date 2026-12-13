export interface SeoRouteMeta {
  path: string;
  title: string;
  description: string;
  h1: string;
  lead: string;
  sections: Array<{ heading: string; body: string }>;
}

export const SEO_ROUTES: Record<string, SeoRouteMeta> = {
  "/": {
    path: "/",
    title: "CitePack — AI Search Readiness & llms.txt Auditor + Fix Pack Generator",
    description:
      "Audit how ChatGPT, Perplexity, and Claude read your website across 15 deterministic technical checks and download a deploy-ready llms.txt, robots.txt, and JSON-LD Fix Pack in 10 seconds.",
    h1: "Make Your Website Readable & Citable by ChatGPT, Perplexity, and Claude",
    lead: "Most modern SaaS sites accidentally block AI search bots, serve empty JavaScript shells, or break /llms.txt with SPA HTML catch-all traps. CitePack runs 15 deterministic technical checks in seconds with zero login walls and builds a deploy-ready Fix Pack.",
    sections: [
      {
        heading: "15-Point Deterministic GEO & AEO Technical Audit",
        body: "CitePack evaluates nine AI crawler policies in robots.txt (OAI-SearchBot, ChatGPT-User, PerplexityBot, Claude-Web, GPTBot, ClaudeBot, Google-Extended, Applebot-Extended, CCBot), verifies /llms.txt and /llms-full.txt against the llmstxt.org standard, detects SPA HTML fallback traps, measures non-JS SSR visibility and signal-to-noise token ratios, and validates Schema.org JSON-LD entity graphs."
      },
      {
        heading: "One-Click Deployable Fix Pack — One-Time License, Zero Subscriptions",
        body: "Skip $99–$500/month enterprise GEO subscriptions. Unlock multi-page sitemap crawling and download a production-ready ZIP archive containing llms.txt, llms-full.txt, tuned robots.txt, schema.jsonld, INSTALL.md, and a white-label client audit PDF for a single one-time payment ($29 Maker / $79 Agency)."
      },
      {
        heading: "Open-Source CLI & CI Gate for Continuous Compliance",
        body: "Run npx citepack check https://yoursite.com --min-score 85 in GitHub Actions to guarantee future deployments never accidentally block AI crawlers or break your llms.txt index."
      }
    ]
  },
  "/llms-txt-generator": {
    path: "/llms-txt-generator",
    title: "Free llms.txt & llms-full.txt Generator + Spec Validator — CitePack",
    description:
      "Generate a spec-compliant /llms.txt and /llms-full.txt Markdown index from your sitemap automatically and verify your root file avoids SPA HTML catch-all traps.",
    h1: "Generate a Spec-Compliant llms.txt & llms-full.txt in 10 Seconds",
    lead: "Give ChatGPT, Claude, Perplexity, and coding agents a clean, token-efficient Markdown map of your product, docs, and pricing pages.",
    sections: [
      {
        heading: "Automatic llmstxt.org Compliance & Trap Detection",
        body: "CitePack checks MIME types, detects single-page-app HTML catch-all rewrites that return HTTP 200 HTML for /llms.txt, verifies H1/blockquote/H2 section formatting, and calculates exact token budgets."
      },
      {
        heading: "Multi-Page Sitemap Crawling Into Deployable ZIP",
        body: "Automatically categorize your Docs, Product, Pricing, and Blog URLs into a structured /llms.txt index plus a full-context /llms-full.txt file ready to drop into ./public/."
      }
    ]
  },
  "/ai-robots-txt-checker": {
    path: "/ai-robots-txt-checker",
    title: "AI Crawler robots.txt Checker (OAI-SearchBot, PerplexityBot, GPTBot, ClaudeBot) — CitePack",
    description:
      "Test whether your robots.txt blocks ChatGPT Search, Perplexity, Claude, or Gemini crawlers using an RFC 9309 parser and generate an explicit allow/disallow policy.",
    h1: "Check Which AI Search & Training Crawlers Your robots.txt Blocks",
    lead: "Blocking training crawlers without breaking live AI search citations requires separating OAI-SearchBot, ChatGPT-User, PerplexityBot, and Claude-Web from GPTBot and CCBot.",
    sections: [
      {
        heading: "RFC 9309 Exact-Group & Longest-Path Evaluation",
        body: "CitePack simulates all nine major AI crawlers against your live robots.txt and highlights accidental wildcard blocks before they erase your brand from answer engines."
      },
      {
        heading: "One-Click Balanced robots.txt Generator",
        body: "Choose whether to allow or disallow model training crawlers while keeping real-time AI search and citation bots cleanly permitted alongside your XML sitemap."
      }
    ]
  },
  "/geo-audit": {
    path: "/geo-audit",
    title: "Technical GEO & AEO Audit Tool for Indie SaaS & Agencies — CitePack",
    description:
      "Run a free 15-point Generative Engine Optimization (GEO) and Answer Engine Optimization (AEO) audit and export white-label client PDF reports.",
    h1: "Technical GEO & AEO Site Audit Built for Indie Founders and Agencies",
    lead: "Measure exactly what headless AI crawlers extract from your raw HTML, validate Schema.org entity graphs, and ship concrete fixes in minutes.",
    sections: [
      {
        heading: "See Your Site Through an AI Crawler's Eyes",
        body: "Compare raw HTML byte bloat against clean extracted Markdown and token estimates so you can immediately fix thin JS shells and low signal-to-noise pages."
      },
      {
        heading: "White-Label Agency Audit Reports",
        body: "Add your agency name and client brand to print-optimized PDF and Markdown audit deliverables bundled with a ready-to-deploy Fix Pack."
      }
    ]
  },
  "/guides/nextjs": {
    path: "/guides/nextjs",
    title: "Next.js App Router llms.txt & AI Search Optimization Guide — CitePack",
    description:
      "Step-by-step guide to deploying llms.txt, llms-full.txt, AI-aware robots.ts, and Schema.org JSON-LD in Next.js App Router without middleware HTML traps.",
    h1: "Next.js App Router AI Search & llms.txt Deployment Guide",
    lead: "Deploy static llms.txt files in public/, configure app/robots.ts for AI search bots, and render deterministic JSON-LD in app/layout.tsx.",
    sections: [
      {
        heading: "Avoid Middleware Rewrite Traps",
        body: "Exclude llms.txt, llms-full.txt, robots.txt, and sitemap.xml from your Next.js middleware matcher so internationalized or auth middleware never rewrites Markdown files to HTML."
      },
      {
        heading: "Verify With CitePack CLI in GitHub Actions",
        body: "Add npx citepack check https://your-nextjs-app.com --min-score 85 to your CI workflow to keep every release AI-citable."
      }
    ]
  },
  "/guides/shopify": {
    path: "/guides/shopify",
    title: "Shopify AI Search Readiness, robots.txt & Schema Guide — CitePack",
    description:
      "Optimize your Shopify storefront for ChatGPT Shopping, Perplexity, and AI product recommendations with clean Product JSON-LD and AI crawler access.",
    h1: "Shopify AI Search & Product Citability Checklist",
    lead: "Ensure your Shopify store exposes clean server-rendered product descriptions, valid Product & Organization JSON-LD, and open search-bot rules.",
    sections: [
      {
        heading: "Customize robots.txt.liquid Safely",
        body: "Keep OAI-SearchBot and PerplexityBot permitted on product and collection pages while blocking cart and checkout parameters."
      },
      {
        heading: "Verify Product Schema & Copy Density",
        body: "Run CitePack on your flagship product URLs to inspect raw HTML readability and structured entity coverage."
      }
    ]
  },
  "/guides/webflow": {
    path: "/guides/webflow",
    title: "Webflow llms.txt, robots.txt & JSON-LD AI Optimization Guide — CitePack",
    description:
      "Fix Webflow AI crawlability issues, publish /llms.txt cleanly with text/plain MIME headers, and inject SoftwareApplication & Organization JSON-LD.",
    h1: "Webflow AI Search Readiness & llms.txt Setup Guide",
    lead: "Audit your Webflow marketing site for AI crawler blocks, heavy script overhead, and missing structured data in seconds.",
    sections: [
      {
        heading: "Serve Clean Plain-Text llms.txt",
        body: "Use Webflow's llms.txt upload or Cloudflare edge routing so /llms.txt returns text/plain instead of an HTML 404 or redirect page."
      },
      {
        heading: "Export Fix Pack & Hand Off to Clients",
        body: "Webflow agencies can generate branded PDF audits and copy-paste JSON-LD snippets directly from CitePack."
      }
    ]
  },
  "/guides/astro": {
    path: "/guides/astro",
    title: "Astro Static Sites llms.txt & AI Readiness Guide — CitePack",
    description:
      "Ship a 100/100 AI Search Ready Astro site with zero-JS static HTML, public/llms.txt, automated sitemap generation, and Schema.org JSON-LD.",
    h1: "Astro AI Search & llms.txt Best Practices",
    lead: "Astro's zero-JS-by-default HTML gives you a massive head start for GEO/AEO. Add CitePack's Fix Pack to reach a perfect 100/100 readiness score.",
    sections: [
      {
        heading: "Drop Fix Pack Directly Into public/",
        body: "Copy llms.txt, llms-full.txt, and robots.txt generated by npx citepack generate straight into your Astro public/ folder."
      },
      {
        heading: "Keep Documentation Token-Efficient",
        body: "Use semantic <main> and <article> tags so AI agents extract clean Markdown with minimal navigation noise."
      }
    ]
  }
};

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function buildSelfRobotsTxt(origin: string): string {
  return [
    "# CitePack robots.txt — AI Search & Citation Friendly",
    "User-agent: *",
    "Allow: /",
    "Disallow: /api/crawl-batch",
    "Disallow: /api/license",
    "",
    "User-agent: OAI-SearchBot",
    "Allow: /",
    "",
    "User-agent: ChatGPT-User",
    "Allow: /",
    "",
    "User-agent: PerplexityBot",
    "Allow: /",
    "",
    "User-agent: Claude-Web",
    "Allow: /",
    "",
    "User-agent: GPTBot",
    "Allow: /",
    "",
    "User-agent: ClaudeBot",
    "Allow: /",
    "",
    "User-agent: Google-Extended",
    "Allow: /",
    "",
    `Sitemap: ${origin}/sitemap.xml`,
    ""
  ].join("\n");
}

export function buildSelfSitemapXml(origin: string): string {
  const urls = Object.keys(SEO_ROUTES).map(
    (path) => `  <url><loc>${origin}${path === "/" ? "/" : path}</loc></url>`
  );
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`;
}

export function buildSelfLlmsTxt(origin: string): string {
  return `# CitePack

> Deterministic AI Search Readiness (GEO/AEO) & llms.txt Auditor and 1-Click Fix Pack generator for SaaS sites, developer docs, and web agencies.

Canonical domain: ${origin}
Full machine-readable context: ${origin}/llms-full.txt

## Product
- [Instant AI Search Readiness Auditor](${origin}/): Run 15 deterministic GEO/AEO checks on any public URL in 10 seconds with zero login wall.
- [llms.txt & llms-full.txt Generator](${origin}/llms-txt-generator): Validate llmstxt.org compliance, catch SPA HTML fallback traps, and generate multi-page Markdown indexes.
- [AI Crawler robots.txt Checker](${origin}/ai-robots-txt-checker): Test 9 AI search and training bots against your live robots.txt using RFC 9309 rules.
- [Technical GEO & AEO Site Audit](${origin}/geo-audit): Inspect raw HTML vs AI Crawler Markdown views and export white-label client PDF audit reports.

## Framework Guides
- [Next.js App Router Guide](${origin}/guides/nextjs): Deploy llms.txt and AI-ready JSON-LD without middleware rewrite traps.
- [Shopify AI Search Guide](${origin}/guides/shopify): Optimize product schema and robots.txt.liquid for AI shopping citations.
- [Webflow AI Optimization Guide](${origin}/guides/webflow): Serve plain-text llms.txt and clean structured data on Webflow sites.
- [Astro AI Readiness Guide](${origin}/guides/astro): Achieve a 100/100 AI Search Readiness score on static Astro builds.

## Pricing
- Free Tier: Unlimited single-page 15-point audits, AI Crawler View, and shareable verified score badges.
- Maker Lifetime Pass ($29 one-time): Up to 50-page sitemap crawl, deploy-ready Fix Pack ZIP (llms.txt, llms-full.txt, robots.txt, schema.jsonld), and CLI automation.
- Agency Lifetime Pass ($79 one-time): Up to 200-page crawl plus custom-branded white-label client PDF & Markdown audit reports.
`;
}

export function buildSelfLlmsFullTxt(origin: string): string {
  const sections = Object.values(SEO_ROUTES).map((route) => {
    const body = route.sections
      .map((s) => `### ${s.heading}\n${s.body}`)
      .join("\n\n");
    return `---\n## ${route.h1}\nSource: ${origin}${route.path}\n\n${route.lead}\n\n${body}\n`;
  });
  return [
    "# CitePack — Full Machine-Readable Documentation",
    "",
    "> CitePack is a zero-LLM deterministic AI Search Readiness auditor, Fix Pack ZIP generator, and open-source CLI built for indie SaaS founders, developer documentation teams, and technical SEO agencies.",
    "",
    ...sections
  ].join("\n");
}

export function injectSeoIntoHtml(
  baseHtml: string,
  pathname: string,
  origin: string
): string {
  const route = SEO_ROUTES[pathname] ?? SEO_ROUTES["/"]!;
  const canonicalUrl = `${origin}${route.path === "/" ? "/" : route.path}`;

  const jsonLd = JSON.stringify({
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${origin}/#organization`,
        name: "CitePack",
        url: origin
      },
      {
        "@type": "WebSite",
        "@id": `${origin}/#website`,
        name: "CitePack",
        url: origin,
        description: route.description,
        publisher: { "@id": `${origin}/#organization` }
      },
      {
        "@type": "SoftwareApplication",
        "@id": `${origin}/#app`,
        name: "CitePack",
        url: origin,
        applicationCategory: "DeveloperApplication",
        operatingSystem: "Any",
        description: route.description,
        offers: [
          {
            "@type": "Offer",
            name: "Free Instant Auditor",
            price: "0",
            priceCurrency: "USD"
          },
          {
            "@type": "Offer",
            name: "Maker Lifetime Pass",
            price: "29",
            priceCurrency: "USD"
          },
          {
            "@type": "Offer",
            name: "Agency Lifetime Pass",
            price: "79",
            priceCurrency: "USD"
          }
        ]
      }
    ]
  });

  const headTags = [
    `<title>${escapeHtml(route.title)}</title>`,
    `<meta name="description" content="${escapeHtml(route.description)}" />`,
    `<link rel="canonical" href="${escapeHtml(canonicalUrl)}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:title" content="${escapeHtml(route.title)}" />`,
    `<meta property="og:description" content="${escapeHtml(route.description)}" />`,
    `<meta property="og:url" content="${escapeHtml(canonicalUrl)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escapeHtml(route.title)}" />`,
    `<meta name="twitter:description" content="${escapeHtml(route.description)}" />`,
    `<script type="application/ld+json">${jsonLd}</script>`
  ].join("\n    ");

  const ssrFallback = `<main data-ssr-fallback="true">
      <h1>${escapeHtml(route.h1)}</h1>
      <p>${escapeHtml(route.lead)}</p>
      ${route.sections
        .map(
          (s) =>
            `<section><h2>${escapeHtml(s.heading)}</h2><p>${escapeHtml(s.body)}</p></section>`
        )
        .join("\n      ")}
      <nav aria-label="CitePack tools and guides">
        <a href="/llms-txt-generator">llms.txt Generator</a>
        <a href="/ai-robots-txt-checker">AI robots.txt Checker</a>
        <a href="/geo-audit">GEO Technical Audit</a>
        <a href="/guides/nextjs">Next.js Guide</a>
        <a href="/guides/shopify">Shopify Guide</a>
        <a href="/guides/webflow">Webflow Guide</a>
        <a href="/guides/astro">Astro Guide</a>
      </nav>
    </main>`;

  return baseHtml
    .replace(/<title>[\s\S]*?<\/title>/i, headTags)
    .replace(/<div id="root"><\/div>/i, `<div id="root">${ssrFallback}</div>`);
}
