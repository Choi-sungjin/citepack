import { extractPage, parseSitemapXml } from "./html-extract.js";
import { analyzeLlmsTxt, looksLikeHtmlDocument } from "./llms-txt.js";
import { analyzeRobotsTxt } from "./robots.js";
import { normalizeTargetUrl, safeFetch, type SafeFetchOptions, type SafeFetchResult } from "./ssrf.js";
import type {
  AuditCheck,
  AuditReport,
  CategoryScore,
  CheckCategory,
  LetterGrade,
  LlmsTxtReport,
  PageExtract,
  RobotsReport
} from "./types.js";

const CATEGORY_LABELS: Record<CheckCategory, string> = {
  "ai-crawlers": "AI Crawler Access",
  "llms-txt": "llms.txt Standard",
  "ssr-content": "SSR & Content Visibility",
  "entity-schema": "Entity & Schema Citability"
};

export function scoreToGrade(score: number): LetterGrade {
  if (score >= 95) return "A+";
  if (score >= 88) return "A";
  if (score >= 80) return "B+";
  if (score >= 70) return "B";
  if (score >= 55) return "C";
  if (score >= 40) return "D";
  return "F";
}

export function buildStarterLlmsTxt(page: PageExtract, origin: string, discoveredUrls: string[]): string {
  const brand = page.title.split(/[|\-–—]/)[0]?.trim() || new URL(origin).hostname;
  const summary =
    page.description ||
    page.ogDescription ||
    `Official website and documentation for ${brand}.`;

  const topLinks = discoveredUrls.slice(0, 8);
  const lines: string[] = [
    `# ${brand}`,
    "",
    `> ${summary}`,
    "",
    "## Key Pages",
    `- [Home](${origin}/): Main overview of ${brand}`
  ];

  for (const url of topLinks) {
    if (url.replace(/\/+$/, "") === origin.replace(/\/+$/, "")) continue;
    try {
      const path = new URL(url).pathname.replace(/^\/|\/$/g, "");
      const label = path
        ? path
            .split("/")
            .pop()!
            .replace(/[-_]+/g, " ")
            .replace(/\b\w/g, (c) => c.toUpperCase())
        : "Page";
      lines.push(`- [${label}](${url})`);
    } catch {
      // skip invalid url
    }
  }

  lines.push("");
  return lines.join("\n");
}

export function evaluateChecks(params: {
  robots: RobotsReport;
  llmsTxt: LlmsTxtReport;
  sitemap: { found: boolean; url: string | null; urlCount: number };
  page: PageExtract;
}): { checks: AuditCheck[]; categories: CategoryScore[]; score: number; grade: LetterGrade } {
  const { robots, llmsTxt, sitemap, page } = params;
  const checks: AuditCheck[] = [];

  // 1. robots.txt exists (5)
  checks.push({
    id: "robots-exists",
    category: "ai-crawlers",
    title: "robots.txt Reachable",
    status: robots.found ? "pass" : "warn",
    score: robots.found ? 5 : 0,
    maxScore: 5,
    summary: robots.found
      ? `/robots.txt returned HTTP ${robots.statusCode}.`
      : `No /robots.txt found (HTTP ${robots.statusCode ?? "unreachable"}).`,
    recommendation: robots.found
      ? "Keep /robots.txt updated with explicit AI bot directives and a Sitemap pointer."
      : "Deploy a /robots.txt file explicitly permitting AI search bots and pointing to /sitemap.xml.",
    evidence: robots.found ? `Status ${robots.statusCode}, ${robots.sitemaps.length} sitemap directive(s)` : undefined
  });

  // 2. AI Search bots allowed (10)
  const blockedSearchCount = robots.searchBotsBlocked.length;
  const searchBotScore = blockedSearchCount === 0 ? 10 : blockedSearchCount === 1 ? 5 : 0;
  checks.push({
    id: "search-bots-allowed",
    category: "ai-crawlers",
    title: "AI Search & Citation Bots Allowed",
    status: blockedSearchCount === 0 ? "pass" : blockedSearchCount === 1 ? "warn" : "fail",
    score: searchBotScore,
    maxScore: 10,
    summary:
      blockedSearchCount === 0
        ? "All 4 AI search/citation crawlers (OAI-SearchBot, ChatGPT-User, PerplexityBot, Claude-Web) are allowed."
        : `Blocked search crawlers: ${robots.searchBotsBlocked.join(", ")}.`,
    recommendation:
      blockedSearchCount === 0
        ? "Search crawlers can index and cite your pages in real time."
        : `Allow ${robots.searchBotsBlocked.join(", ")} in /robots.txt so ChatGPT Search, Perplexity, and Claude can cite your site.`,
    evidence:
      blockedSearchCount > 0 ? `Blocked: ${robots.searchBotsBlocked.join(", ")}` : "4/4 search bots allowed"
  });

  // 3. Training bots explicit policy (4)
  const explicitAiBotGroups = robots.bots.filter(
    (b) => b.userAgentGroup !== "*" && b.userAgentGroup !== "none"
  ).length;
  const allBlockedByWildcard = robots.bots.every(
    (b) => !b.allowed && b.userAgentGroup === "*"
  );
  const trainingScore = allBlockedByWildcard
    ? 0
    : explicitAiBotGroups > 0
      ? 4
      : 2;
  checks.push({
    id: "training-bots-explicit",
    category: "ai-crawlers",
    title: "Explicit AI Bot Policy",
    status: trainingScore === 4 ? "pass" : trainingScore === 2 ? "warn" : "fail",
    score: trainingScore,
    maxScore: 4,
    summary: allBlockedByWildcard
      ? "Wildcard Disallow: / blocks every AI crawler indiscriminately."
      : explicitAiBotGroups > 0
        ? `Explicit User-agent rules configured for ${explicitAiBotGroups} AI crawler(s).`
        : "No explicit AI crawler User-agent directives found; relying on wildcard fallback.",
    recommendation:
      trainingScore === 4
        ? "Good separation between search/citation crawlers and training crawlers."
        : "Add explicit User-agent blocks for OAI-SearchBot, PerplexityBot, GPTBot, and ClaudeBot in /robots.txt."
  });

  // 4. Sitemap valid (6)
  const sitemapScore =
    sitemap.found && sitemap.urlCount > 0 ? 6 : sitemap.found ? 3 : 0;
  checks.push({
    id: "sitemap-valid",
    category: "ai-crawlers",
    title: "XML Sitemap Discovery",
    status: sitemapScore === 6 ? "pass" : sitemapScore === 3 ? "warn" : "fail",
    score: sitemapScore,
    maxScore: 6,
    summary:
      sitemap.found && sitemap.urlCount > 0
        ? `Valid XML sitemap found with ${sitemap.urlCount} indexable URL(s).`
        : sitemap.found
          ? "Sitemap returned 200 OK but contained 0 parseable <loc> URLs."
          : "No accessible /sitemap.xml found.",
    recommendation:
      sitemapScore === 6
        ? "Keep /sitemap.xml synced with new docs, pricing, and product pages."
        : "Publish /sitemap.xml and declare its full URL in /robots.txt."
  });

  // 5. llms.txt exists & not HTML trap (10)
  const llmsExistScore = llmsTxt.found ? 10 : 0;
  checks.push({
    id: "llms-txt-exists",
    category: "llms-txt",
    title: "/llms.txt Present (Non-HTML)",
    status: llmsTxt.found ? "pass" : "fail",
    score: llmsExistScore,
    maxScore: 10,
    summary: llmsTxt.found
      ? `/llms.txt served cleanly (${llmsTxt.contentType ?? "text/plain"}, ~${llmsTxt.estimatedTokens.toLocaleString()} tokens).`
      : llmsTxt.isHtmlFallbackTrap
        ? "SPA Fallback Trap: /llms.txt returned HTTP 200 with HTML instead of Markdown!"
        : `Missing /llms.txt (HTTP ${llmsTxt.statusCode ?? "unreachable"}).`,
    recommendation: llmsTxt.found
      ? "Keep /llms.txt deployed at your root domain with text/markdown or text/plain."
      : "Add a static /llms.txt file at the root of your public folder and exclude it from SPA HTML rewrite rules.",
    evidence: llmsTxt.contentType ? `Content-Type: ${llmsTxt.contentType}` : undefined
  });

  // 6. llms.txt structure compliance (7)
  let llmsStructScore = 0;
  if (llmsTxt.found) {
    if (llmsTxt.hasValidH1) llmsStructScore += 2;
    if (llmsTxt.hasSummaryBlockquote) llmsStructScore += 2;
    if (llmsTxt.h2Sections.length > 0 && llmsTxt.linkCount > 0) llmsStructScore += 3;
    else if (llmsTxt.linkCount > 0) llmsStructScore += 1;
  }
  checks.push({
    id: "llms-txt-structure",
    category: "llms-txt",
    title: "llmstxt.org Spec Compliance",
    status: llmsStructScore >= 6 ? "pass" : llmsStructScore >= 3 ? "warn" : "fail",
    score: llmsStructScore,
    maxScore: 7,
    summary: llmsTxt.found
      ? `H1: ${llmsTxt.hasValidH1 ? "OK" : "Missing"}, Summary: ${llmsTxt.hasSummaryBlockquote ? "OK" : "Missing"}, ${llmsTxt.h2Sections.length} H2 section(s), ${llmsTxt.linkCount} link(s).`
      : "Cannot evaluate spec structure without a valid /llms.txt file.",
    recommendation:
      llmsStructScore >= 6
        ? "Structure conforms cleanly to the llmstxt.org specification."
        : "Format /llms.txt with one `# Brand` H1, a `> Summary` blockquote, and `## Section` lists of `[Title](url)` links."
  });

  // 7. llms-full.txt available (5)
  checks.push({
    id: "llms-full-txt",
    category: "llms-txt",
    title: "/llms-full.txt Deep Context",
    status: llmsTxt.fullFound ? "pass" : "warn",
    score: llmsTxt.fullFound ? 5 : 0,
    maxScore: 5,
    summary: llmsTxt.fullFound
      ? `/llms-full.txt found (~${llmsTxt.fullEstimatedTokens.toLocaleString()} tokens of full context).`
      : llmsTxt.fullIsHtmlTrap
        ? "/llms-full.txt hit an SPA HTML fallback trap."
        : "No /llms-full.txt file found for deep agent ingestion.",
    recommendation: llmsTxt.fullFound
      ? "Agents can ingest your full documentation in a single request."
      : "Generate /llms-full.txt containing clean concatenated Markdown of your key product & docs pages."
  });

  // 8. llms.txt token budget (3)
  let tokenBudgetScore = 0;
  if (llmsTxt.found) {
    if (llmsTxt.estimatedTokens >= 40 && llmsTxt.estimatedTokens <= 8000) tokenBudgetScore = 3;
    else if (llmsTxt.estimatedTokens > 0 && llmsTxt.estimatedTokens <= 12000) tokenBudgetScore = 1;
  }
  checks.push({
    id: "llms-token-budget",
    category: "llms-txt",
    title: "llms.txt Token Efficiency",
    status: tokenBudgetScore === 3 ? "pass" : tokenBudgetScore === 1 ? "warn" : "fail",
    score: tokenBudgetScore,
    maxScore: 3,
    summary: llmsTxt.found
      ? `Estimated ${llmsTxt.estimatedTokens.toLocaleString()} tokens (target: 40–8,000 tokens).`
      : "No valid /llms.txt to measure token budget.",
    recommendation:
      tokenBudgetScore === 3
        ? "Ideal concise index size for LLM context windows."
        : "Keep /llms.txt concise (under 8,000 tokens) and offload long prose to /llms-full.txt."
  });

  // 9. SSR / No JS-wall (10)
  const ssrScore = page.isLikelyJsShell
    ? 0
    : page.wordCount >= 120
      ? 10
      : page.wordCount >= 50
        ? 6
        : 2;
  checks.push({
    id: "ssr-not-js-shell",
    category: "ssr-content",
    title: "Non-JS HTML Content Visibility (SSR)",
    status: ssrScore === 10 ? "pass" : ssrScore >= 6 ? "warn" : "fail",
    score: ssrScore,
    maxScore: 10,
    summary: page.isLikelyJsShell
      ? `Likely client-rendered JS shell detected (${page.wordCount} raw words): ${page.jsShellSignals.join("; ")}.`
      : `Raw HTTP HTML exposes ${page.wordCount.toLocaleString()} readable words without running JavaScript.`,
    recommendation:
      ssrScore === 10
        ? "Headless AI crawlers can read your core messaging without executing JavaScript."
        : "Pre-render or server-render (SSR/SSG) your hero, features, pricing, and docs copy so non-JS AI bots see real text.",
    evidence: `${page.wordCount} words / ~${page.estimatedTokens} tokens visible`
  });

  // 10. Signal-to-Noise ratio (5)
  const snrScore =
    page.wordCount < 40
      ? 0
      : page.signalToNoiseRatio >= 0.08
        ? 5
        : page.signalToNoiseRatio >= 0.03
          ? 3
          : 1;
  checks.push({
    id: "signal-to-noise",
    category: "ssr-content",
    title: "HTML Signal-to-Noise Ratio",
    status: snrScore === 5 ? "pass" : snrScore >= 3 ? "warn" : "fail",
    score: snrScore,
    maxScore: 5,
    summary: `Text-to-HTML ratio is ${(page.signalToNoiseRatio * 100).toFixed(1)}% (${page.plainTextLength.toLocaleString()} text chars / ${page.rawHtmlBytes.toLocaleString()} HTML bytes).`,
    recommendation:
      snrScore === 5
        ? "Clean semantic markup with minimal script/DOM bloat."
        : "Reduce inline JS/JSON hydration bloat and wrap core copy inside semantic <main> / <article> tags."
  });

  // 11. Heading hierarchy (5)
  const headingScore =
    page.h1List.length === 1 && page.h2List.length >= 2
      ? 5
      : page.h1List.length >= 1
        ? 3
        : 0;
  checks.push({
    id: "heading-hierarchy",
    category: "ssr-content",
    title: "Semantic Heading Hierarchy",
    status: headingScore === 5 ? "pass" : headingScore === 3 ? "warn" : "fail",
    score: headingScore,
    maxScore: 5,
    summary: `Found ${page.h1List.length} H1 and ${page.h2List.length} H2 heading(s) in raw HTML.`,
    recommendation:
      headingScore === 5
        ? "Clear single H1 and structured H2 sections make passages easy for LLMs to chunk and cite."
        : "Use exactly one descriptive <h1> and organize core features/FAQ under clear <h2> headings."
  });

  // 12. Content lead density & extractability (5)
  const densityScore =
    page.wordCount >= 180 && page.top30WordDensity >= 0.2
      ? 5
      : page.wordCount >= 80
        ? 3
        : page.wordCount >= 30
          ? 1
          : 0;
  checks.push({
    id: "content-lead-density",
    category: "ssr-content",
    title: "Passage Citability & Lead Density",
    status: densityScore === 5 ? "pass" : densityScore >= 3 ? "warn" : "fail",
    score: densityScore,
    maxScore: 5,
    summary: `Extracted ${page.wordCount.toLocaleString()} clean words (~${page.estimatedTokens.toLocaleString()} tokens) for LLM ingestion.`,
    recommendation:
      densityScore === 5
        ? "Rich, factual copy in the upper section increases citation likelihood in answer engines."
        : "Add concise factual statements (what the product does, who it serves, pricing, and key differentiators) near the top of the page."
  });

  // 13. Valid JSON-LD (9)
  const jsonLdScore =
    page.jsonLd.validCount > 0 && page.jsonLd.parseErrors.length === 0
      ? 9
      : page.jsonLd.validCount > 0
        ? 5
        : page.jsonLd.scriptCount > 0
          ? 2
          : 0;
  checks.push({
    id: "jsonld-valid",
    category: "entity-schema",
    title: "Valid Schema.org JSON-LD",
    status: jsonLdScore === 9 ? "pass" : jsonLdScore >= 2 ? "warn" : "fail",
    score: jsonLdScore,
    maxScore: 9,
    summary:
      page.jsonLd.validCount > 0
        ? `Found ${page.jsonLd.validCount} valid JSON-LD block(s): ${page.jsonLd.types.join(", ") || "typed graph"}.`
        : page.jsonLd.scriptCount > 0
          ? `Found ${page.jsonLd.scriptCount} JSON-LD block(s) with JSON syntax errors.`
          : "No <script type=\"application/ld+json\"> structured data found.",
    recommendation:
      jsonLdScore === 9
        ? "Valid JSON-LD gives answer engines deterministic entity metadata."
        : "Embed valid Schema.org JSON-LD (Organization, WebSite, SoftwareApplication/Product) in your document <head>."
  });

  // 14. Core entity richness (7)
  let entityScore = 0;
  if (page.jsonLd.hasOrganizationOrBrand) entityScore += 4;
  if (page.jsonLd.hasProductOrSoftware || page.jsonLd.hasFaqOrArticle) entityScore += 3;
  checks.push({
    id: "jsonld-entities",
    category: "entity-schema",
    title: "Brand & Product Entity Types",
    status: entityScore === 7 ? "pass" : entityScore >= 3 ? "warn" : "fail",
    score: entityScore,
    maxScore: 7,
    summary:
      entityScore === 7
        ? `Declares both brand/site identity and product/content schema (${page.jsonLd.types.join(", ")}).`
        : entityScore > 0
          ? `Partial entity coverage (${page.jsonLd.types.join(", ") || "limited"}).`
          : "Missing Organization/WebSite and Product/SoftwareApplication/FAQPage schema types.",
    recommendation:
      entityScore === 7
        ? "Strong entity disambiguation for knowledge graphs and AI citations."
        : "Include both Organization/WebSite and SoftwareApplication (or Product/FAQPage) in your JSON-LD graph."
  });

  // 15. Meta, Canonical & OpenGraph (9)
  let metaScore = 0;
  const missingMeta: string[] = [];
  if (page.title.length >= 5) metaScore += 2;
  else missingMeta.push("<title>");
  if (page.description.length >= 40 && page.description.length <= 220) metaScore += 3;
  else if (page.description.length > 0) metaScore += 1;
  else missingMeta.push("meta description");
  if (page.canonical) metaScore += 2;
  else missingMeta.push("canonical link");
  if (page.ogTitle && page.ogDescription) metaScore += 2;
  else missingMeta.push("OpenGraph tags");

  checks.push({
    id: "meta-canonical-og",
    category: "entity-schema",
    title: "Title, Description, Canonical & OpenGraph",
    status: metaScore >= 8 ? "pass" : metaScore >= 4 ? "warn" : "fail",
    score: metaScore,
    maxScore: 9,
    summary:
      missingMeta.length === 0
        ? "Complete title, meta description, canonical URL, and OpenGraph metadata."
        : `Missing or weak metadata: ${missingMeta.join(", ")}.`,
    recommendation:
      missingMeta.length === 0
        ? "Search and AI snippet extractors have clean canonical metadata."
        : `Add ${missingMeta.join(", ")} in your HTML <head>.`
  });

  const categoryOrder: CheckCategory[] = [
    "ai-crawlers",
    "llms-txt",
    "ssr-content",
    "entity-schema"
  ];

  const categories: CategoryScore[] = categoryOrder.map((cat) => {
    const items = checks.filter((c) => c.category === cat);
    const catScore = items.reduce((sum, c) => sum + c.score, 0);
    const catMax = items.reduce((sum, c) => sum + c.maxScore, 0);
    return {
      category: cat,
      label: CATEGORY_LABELS[cat],
      score: catScore,
      maxScore: catMax,
      percentage: catMax > 0 ? Math.round((catScore / catMax) * 100) : 0
    };
  });

  const totalScore = checks.reduce((sum, c) => sum + c.score, 0);
  const grade = scoreToGrade(totalScore);

  return { checks, categories, score: totalScore, grade };
}

async function fetchQuietly(
  url: string,
  options: SafeFetchOptions
): Promise<SafeFetchResult | null> {
  try {
    return await safeFetch(url, options);
  } catch {
    return null;
  }
}

export async function auditSite(
  rawUrl: string,
  options: SafeFetchOptions = {}
): Promise<AuditReport> {
  const normalized = normalizeTargetUrl(rawUrl);
  const origin = normalized.origin;

  // 5 parallel subrequests — strictly within Cloudflare Workers Free 50-subrequest limit
  const [pageRes, robotsRes, sitemapRes, llmsRes, llmsFullRes] = await Promise.all([
    safeFetch(normalized.toString(), { ...options, maxBytes: 1_500_000 }),
    fetchQuietly(`${origin}/robots.txt`, { ...options, maxBytes: 256_000 }),
    fetchQuietly(`${origin}/sitemap.xml`, { ...options, maxBytes: 1_000_000 }),
    fetchQuietly(`${origin}/llms.txt`, { ...options, maxBytes: 512_000 }),
    fetchQuietly(`${origin}/llms-full.txt`, { ...options, maxBytes: 1_000_000 })
  ]);

  const finalParsed = new URL(pageRes.finalUrl);
  const finalOrigin = finalParsed.origin;

  const page = extractPage({
    url: normalized.toString(),
    finalUrl: pageRes.finalUrl,
    statusCode: pageRes.status,
    contentType: pageRes.contentType,
    html: pageRes.body
  });

  const robots = analyzeRobotsTxt(
    robotsRes?.body ?? "",
    robotsRes?.status ?? null,
    finalParsed.pathname || "/"
  );

  let sitemapFound =
    sitemapRes !== null &&
    sitemapRes.status >= 200 &&
    sitemapRes.status < 300 &&
    !looksLikeHtmlDocument(sitemapRes.body, sitemapRes.contentType);

  let sitemapUrl: string | null = sitemapFound ? `${origin}/sitemap.xml` : null;
  let sitemapUrls: string[] = [];

  if (sitemapFound && sitemapRes) {
    const parsed = parseSitemapXml(sitemapRes.body, finalOrigin);
    sitemapUrls = parsed.urls;
    if (sitemapUrls.length === 0 && parsed.childSitemaps[0]) {
      const childRes = await fetchQuietly(parsed.childSitemaps[0], {
        ...options,
        maxBytes: 1_000_000
      });
      if (childRes && childRes.ok) {
        sitemapUrls = parseSitemapXml(childRes.body, finalOrigin).urls;
      }
    }
  } else if (robots.sitemaps[0]) {
    const altRes = await fetchQuietly(robots.sitemaps[0], {
      ...options,
      maxBytes: 1_000_000
    });
    if (altRes && altRes.ok && !looksLikeHtmlDocument(altRes.body, altRes.contentType)) {
      sitemapFound = true;
      sitemapUrl = robots.sitemaps[0];
      sitemapUrls = parseSitemapXml(altRes.body, finalOrigin).urls;
    }
  }

  const llmsTxt = analyzeLlmsTxt({
    llmsStatus: llmsRes?.status ?? null,
    llmsContentType: llmsRes?.contentType ?? null,
    llmsBody: llmsRes?.body ?? "",
    llmsFullStatus: llmsFullRes?.status ?? null,
    llmsFullContentType: llmsFullRes?.contentType ?? null,
    llmsFullBody: llmsFullRes?.body ?? ""
  });

  const { checks, categories, score, grade } = evaluateChecks({
    robots,
    llmsTxt,
    sitemap: { found: sitemapFound, url: sitemapUrl, urlCount: sitemapUrls.length },
    page
  });

  // Merge sitemap URLs and discovered internal links (deduplicated, homepage first)
  const discoveredSet = new Set<string>([page.finalUrl.replace(/\/+$/, "") || finalOrigin]);
  for (const u of sitemapUrls) discoveredSet.add(u.replace(/\/+$/, "") || finalOrigin);
  for (const u of page.internalLinks) discoveredSet.add(u.replace(/\/+$/, "") || finalOrigin);
  const discoveredUrls = Array.from(discoveredSet).slice(0, 200);

  const starterLlmsTxt = buildStarterLlmsTxt(page, finalOrigin, discoveredUrls);

  return {
    targetUrl: page.finalUrl,
    origin: finalOrigin,
    domain: finalParsed.hostname,
    auditedAt: new Date().toISOString(),
    score,
    grade,
    categories,
    checks,
    robots,
    llmsTxt,
    sitemap: {
      found: sitemapFound,
      url: sitemapUrl,
      urlCount: sitemapUrls.length,
      sampleUrls: sitemapUrls.slice(0, 15)
    },
    page,
    discoveredUrls,
    starterLlmsTxt
  };
}
