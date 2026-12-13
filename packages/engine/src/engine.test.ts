import { describe, expect, it } from "vitest";
import {
  analyzeLlmsTxt,
  analyzeRobotsTxt,
  assertSafePublicUrl,
  auditSite,
  buildFixPackZip,
  extractPage,
  extractZipToRecord,
  generateFixPack,
  normalizeTargetUrl,
  parseSitemapXml,
  safeFetch,
  SsrfBlockedError
} from "./index.js";

describe("SSRF Protection", () => {
  it("blocks private IPs, localhost, metadata endpoints, and non-http protocols", () => {
    const dangerous = [
      "http://127.0.0.1/admin",
      "http://localhost:8787",
      "http://169.254.169.254/latest/meta-data/",
      "http://10.0.0.1",
      "http://192.168.1.50",
      "http://172.16.5.4",
      "http://[::1]:3000",
      "http://metadata.google.internal/computeMetadata/v1/",
      "http://2130706433",
      "http://0x7f000001",
      "file:///etc/passwd",
      "ftp://example.com",
      "https://user:pass@example.com"
    ];

    for (const target of dangerous) {
      expect(() => {
        const u = normalizeTargetUrl(target);
        assertSafePublicUrl(u);
      }, `Expected SSRF block for ${target}`).toThrow(SsrfBlockedError);
    }
  });

  it("allows valid public URLs and normalizes missing scheme", () => {
    const u = normalizeTargetUrl("example.com/docs#section");
    expect(() => assertSafePublicUrl(u)).not.toThrow();
    expect(u.toString()).toBe("https://example.com/docs");
  });

  it("blocks redirect chains targeting private IP addresses", async () => {
    const mockFetch: typeof fetch = async () =>
      new Response(null, {
        status: 302,
        headers: { location: "http://169.254.169.254/latest/meta-data/" }
      });

    await expect(
      safeFetch("https://public-site.example", { fetchImpl: mockFetch })
    ).rejects.toThrow(SsrfBlockedError);
  });
});

describe("RFC 9309 robots.txt AI Bot Parser", () => {
  it("respects bot-specific overrides over wildcard Disallow", () => {
    const robotsText = `
User-agent: *
Disallow: /

User-agent: OAI-SearchBot
Allow: /

User-agent: PerplexityBot
Allow: /

User-agent: GPTBot
Disallow: /

Sitemap: https://acme.dev/sitemap.xml
`;
    const report = analyzeRobotsTxt(robotsText, 200, "/");
    expect(report.found).toBe(true);
    expect(report.sitemaps).toEqual(["https://acme.dev/sitemap.xml"]);

    const byName = Object.fromEntries(report.bots.map((b) => [b.bot, b]));
    expect(byName["OAI-SearchBot"]?.allowed).toBe(true);
    expect(byName["PerplexityBot"]?.allowed).toBe(true);
    expect(byName["GPTBot"]?.allowed).toBe(false);
    expect(byName["ChatGPT-User"]?.allowed).toBe(false);
    expect(report.searchBotsBlocked).toContain("ChatGPT-User");
    expect(report.searchBotsBlocked).not.toContain("OAI-SearchBot");
  });
});

describe("llms.txt Validator & SPA HTML Trap Detection", () => {
  it("flags HTTP 200 HTML catch-all responses as SPA fallback traps", () => {
    const spaHtml = `<!doctype html><html><head><title>App</title></head><body><div id="root"></div></body></html>`;
    const res = analyzeLlmsTxt({
      llmsStatus: 200,
      llmsContentType: "text/html; charset=utf-8",
      llmsBody: spaHtml,
      llmsFullStatus: 200,
      llmsFullContentType: "text/plain",
      llmsFullBody: spaHtml
    });
    expect(res.found).toBe(false);
    expect(res.isHtmlFallbackTrap).toBe(true);
    expect(res.fullFound).toBe(false);
    expect(res.fullIsHtmlTrap).toBe(true);
  });

  it("validates compliant llmstxt.org Markdown files", () => {
    const md = `# Acme Cloud

> Fast serverless SQL database for TypeScript developers.

## Docs
- [Quickstart](https://acme.dev/docs/quickstart): Deploy in 60 seconds
- [Pricing](https://acme.dev/pricing): Usage-based pricing
`;
    const res = analyzeLlmsTxt({
      llmsStatus: 200,
      llmsContentType: "text/markdown; charset=utf-8",
      llmsBody: md,
      llmsFullStatus: 200,
      llmsFullContentType: "text/plain",
      llmsFullBody: md + "\n\nFull content here."
    });
    expect(res.found).toBe(true);
    expect(res.isHtmlFallbackTrap).toBe(false);
    expect(res.hasValidH1).toBe(true);
    expect(res.hasSummaryBlockquote).toBe(true);
    expect(res.h2Sections).toEqual(["Docs"]);
    expect(res.linkCount).toBe(2);
    expect(res.fullFound).toBe(true);
  });
});

describe("HTML Extraction, Scoring, and Fix Pack ZIP Integrity", () => {
  it("detects empty SPA JS shells and scores rich SSR pages much higher", async () => {
    const spaHtml = `<!doctype html><html><head><title>Blank</title></head><body><div id="root"></div><script src="/a.js"></script><script src="/b.js"></script><script src="/c.js"></script></body></html>`;
    const spaPage = extractPage({
      url: "https://spa.example",
      finalUrl: "https://spa.example/",
      statusCode: 200,
      contentType: "text/html",
      html: spaHtml
    });
    expect(spaPage.isLikelyJsShell).toBe(true);

    const richHtml = `<!doctype html>
<html lang="en">
<head>
  <title>CitePack — AI Search Readiness Auditor</title>
  <meta name="description" content="Audit how ChatGPT, Perplexity, and Claude read your website and download a deploy-ready llms.txt Fix Pack in 10 seconds." />
  <link rel="canonical" href="https://rich.example/" />
  <meta property="og:title" content="CitePack" />
  <meta property="og:description" content="Deterministic GEO & llms.txt readiness auditor." />
  <script type="application/ld+json">
    {
      "@context": "https://schema.org",
      "@graph": [
        { "@type": "Organization", "name": "CitePack", "url": "https://rich.example" },
        { "@type": "SoftwareApplication", "name": "CitePack", "applicationCategory": "DeveloperApplication" }
      ]
    }
  </script>
</head>
<body>
  <main>
    <h1>Make Your Website Readable and Citable by AI Search Engines</h1>
    <p>Modern buyers ask ChatGPT, Perplexity, and Claude before clicking Google links. If your site blocks AI search bots, serves an empty JavaScript shell, or lacks an llms.txt index, answer engines skip your brand completely.</p>
    <h2>15 Deterministic Technical Checks</h2>
    <p>CitePack inspects robots.txt permissions across nine major AI crawlers, validates your llms.txt and llms-full.txt files against the llmstxt.org specification, flags SPA HTML fallback traps, parses Schema.org JSON-LD entity graphs, and measures your raw HTML signal-to-noise token budget without burning LLM API credits.</p>
    <h2>Instant Deployable Fix Pack</h2>
    <p>Download ready-to-ship llms.txt, llms-full.txt, optimized robots.txt, and valid JSON-LD files in a single ZIP archive or automate continuous compliance checks with our open-source CLI and GitHub Actions workflow. Built for indie SaaS founders, developer documentation teams, and technical SEO agencies who want deterministic results with zero recurring subscription fees.</p>
    <a href="/docs">Documentation</a>
    <a href="/pricing">Pricing</a>
  </main>
</body>
</html>`;

    const mockFetch: typeof fetch = async (input) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url.endsWith("/robots.txt")) {
        return new Response(
          "User-agent: *\nAllow: /\n\nUser-agent: OAI-SearchBot\nAllow: /\n\nUser-agent: PerplexityBot\nAllow: /\n\nSitemap: https://rich.example/sitemap.xml\n",
          { status: 200, headers: { "content-type": "text/plain" } }
        );
      }
      if (url.endsWith("/sitemap.xml")) {
        return new Response(
          `<urlset><url><loc>https://rich.example/</loc></url><url><loc>https://rich.example/docs</loc></url><url><loc>https://rich.example/pricing</loc></url></urlset>`,
          { status: 200, headers: { "content-type": "application/xml" } }
        );
      }
      if (url.endsWith("/llms.txt")) {
        return new Response(
          "# CitePack\n\n> Deterministic AI Search Readiness Auditor & Fix Pack generator for SaaS sites and documentation.\n\n## Product\n- [Home](https://rich.example/): Main auditor\n- [Docs](https://rich.example/docs): Technical documentation and CLI usage\n- [Pricing](https://rich.example/pricing): Lifetime licenses\n",
          { status: 200, headers: { "content-type": "text/markdown; charset=utf-8" } }
        );
      }
      if (url.endsWith("/llms-full.txt")) {
        return new Response("# CitePack Full Docs\n\nDetailed documentation content.", {
          status: 200,
          headers: { "content-type": "text/markdown" }
        });
      }
      return new Response(richHtml, {
        status: 200,
        headers: { "content-type": "text/html; charset=utf-8" }
      });
    };

    const report = await auditSite("https://rich.example", { fetchImpl: mockFetch });
    expect(report.score).toBeGreaterThanOrEqual(92);
    expect(report.grade === "A+" || report.grade === "A").toBe(true);
    expect(report.checks).toHaveLength(15);
    expect(report.sitemap.urlCount).toBe(3);

    const files = generateFixPack(report, [], {
      trainingBotPolicy: "disallow",
      whiteLabel: { agencyName: "Apex GEO Studio", clientName: "Rich Corp" }
    });
    expect(files["robots.txt"]).toContain("User-agent: GPTBot\nDisallow: /");
    expect(files["robots.txt"]).toContain("User-agent: OAI-SearchBot\nAllow: /");
    expect(files["audit-report.md"]).toContain("Apex GEO Studio");
    expect(files["audit-report.md"]).toContain("Rich Corp");
    expect(() => JSON.parse(files["schema.jsonld"])).not.toThrow();

    const zipBytes = buildFixPackZip(files);
    const extracted = extractZipToRecord(zipBytes);
    expect(Object.keys(extracted).sort()).toEqual([
      "INSTALL.md",
      "audit-report.md",
      "llms-full.txt",
      "llms.txt",
      "robots.txt",
      "schema.jsonld"
    ]);
    expect(extracted["llms.txt"]).toContain("# CitePack");
  });

  it("parses sitemap XML and filters cross-origin URLs", () => {
    const xml = `<urlset>
      <url><loc>https://site.dev/</loc></url>
      <url><loc>https://site.dev/docs</loc></url>
      <url><loc>https://evil.com/phish</loc></url>
    </urlset>`;
    const parsed = parseSitemapXml(xml, "https://site.dev");
    expect(parsed.urls).toEqual(["https://site.dev/", "https://site.dev/docs"]);
  });
});
