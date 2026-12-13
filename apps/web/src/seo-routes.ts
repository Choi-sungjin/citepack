export interface ClientRouteCopy {
  path: string;
  badge: string;
  headline: string;
  subheadline: string;
  defaultTab?: "checks" | "bots" | "crawler" | "fixpack";
}

export const CLIENT_ROUTES: Record<string, ClientRouteCopy> = {
  "/": {
    path: "/",
    badge: "Deterministic GEO / AEO Auditor • Zero Subscriptions",
    headline: "Is your site invisible to ChatGPT, Perplexity & Claude?",
    subheadline:
      "Run 15 deterministic technical checks in 10 seconds with zero login walls. Inspect what AI crawlers actually read and download a deploy-ready llms.txt, robots.txt & JSON-LD Fix Pack."
  },
  "/llms-txt-generator": {
    path: "/llms-txt-generator",
    badge: "llmstxt.org Spec Validator & Generator",
    headline: "Audit & generate a spec-compliant llms.txt & llms-full.txt",
    subheadline:
      "Catch SPA HTML catch-all traps, validate Markdown headings & token budgets, and crawl up to 200 sitemap pages into a ready-to-deploy ZIP pack.",
    defaultTab: "fixpack"
  },
  "/ai-robots-txt-checker": {
    path: "/ai-robots-txt-checker",
    badge: "RFC 9309 AI Bot Access Matrix",
    headline: "Check which AI crawlers your robots.txt blocks",
    subheadline:
      "Separate live AI search bots (OAI-SearchBot, PerplexityBot, Claude-Web) from training crawlers (GPTBot, ClaudeBot, CCBot) and generate an error-free robots.txt.",
    defaultTab: "bots"
  },
  "/geo-audit": {
    path: "/geo-audit",
    badge: "Technical GEO & Agency PDF Audit",
    headline: "Full 15-point GEO & AI Search Readiness Audit",
    subheadline:
      "Benchmark SSR visibility, HTML signal-to-noise ratio, Schema.org entities, and export white-label client PDF audit reports in one click."
  },
  "/guides/nextjs": {
    path: "/guides/nextjs",
    badge: "Next.js App Router Playbook",
    headline: "Ship a 100/100 AI-Ready Next.js App Router site",
    subheadline:
      "Test your Next.js deployment for middleware HTML rewrites on /llms.txt, AI bot blocks in app/robots.ts, and missing JSON-LD entity graphs."
  },
  "/guides/shopify": {
    path: "/guides/shopify",
    badge: "Shopify AI Shopping Playbook",
    headline: "Audit your Shopify store for ChatGPT & Perplexity citations",
    subheadline:
      "Verify Product & Organization JSON-LD, check robots.txt.liquid crawler access, and inspect clean server-rendered product copy."
  },
  "/guides/webflow": {
    path: "/guides/webflow",
    badge: "Webflow Agency Playbook",
    headline: "Make Webflow sites 100% readable by AI answer engines",
    subheadline:
      "Detect script-heavy bloat, verify clean text/plain /llms.txt serving, and export client-branded PDF audit reports."
  },
  "/guides/astro": {
    path: "/guides/astro",
    badge: "Astro Static Sites Playbook",
    headline: "Hit 100/100 AI Search Readiness on Astro",
    subheadline:
      "Pair Astro's clean static HTML with CitePack's generated public/llms.txt, llms-full.txt, and Schema.org JSON-LD graph."
  }
};
