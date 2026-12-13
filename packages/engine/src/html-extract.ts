import { estimateTokens } from "./llms-txt.js";
import type { JsonLdReport, PageExtract } from "./types.js";

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  mdash: "—",
  ndash: "–",
  hellip: "...",
  copy: "©",
  reg: "®",
  trade: "™",
  lsquo: "'",
  rsquo: "'",
  ldquo: '"',
  rdquo: '"'
};

export function decodeHtmlEntities(input: string): string {
  return input.replace(/&(#x[0-9a-fA-F]+|#\d+|[a-zA-Z]+);/g, (full, entity: string) => {
    if (entity.startsWith("#x") || entity.startsWith("#X")) {
      const cp = Number.parseInt(entity.slice(2), 16);
      return Number.isFinite(cp) ? String.fromCodePoint(cp) : full;
    }
    if (entity.startsWith("#")) {
      const cp = Number.parseInt(entity.slice(1), 10);
      return Number.isFinite(cp) ? String.fromCodePoint(cp) : full;
    }
    return NAMED_ENTITIES[entity.toLowerCase()] ?? full;
  });
}

function stripTags(html: string): string {
  return decodeHtmlEntities(html.replace(/<[^>]+>/g, " "))
    .replace(/\s+/g, " ")
    .trim();
}

function getAttr(tag: string, attrName: string): string {
  const re = new RegExp(
    `\\b${attrName}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'=<>` + "`" + `]+))`,
    "i"
  );
  const m = tag.match(re);
  return decodeHtmlEntities((m?.[1] ?? m?.[2] ?? m?.[3] ?? "").trim());
}

function extractMetaTag(html: string, attrKey: "name" | "property", targetValue: string): string {
  const re = /<meta\b[^>]*>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null) {
    const tag = m[0];
    const keyVal = getAttr(tag, attrKey).toLowerCase();
    if (keyVal === targetValue.toLowerCase()) {
      const content = getAttr(tag, "content");
      if (content) return content;
    }
  }
  return "";
}

function extractCanonical(html: string): string {
  const re = /<link\b[^>]*>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null) {
    const tag = m[0];
    const rel = getAttr(tag, "rel").toLowerCase();
    if (rel.split(/\s+/).includes("canonical")) {
      return getAttr(tag, "href");
    }
  }
  return "";
}

function extractJsonLd(html: string): JsonLdReport {
  const re = /<script\b[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let scriptCount = 0;
  let validCount = 0;
  const parseErrors: string[] = [];
  const typesSet = new Set<string>();

  const collectTypes = (node: unknown) => {
    if (!node || typeof node !== "object") return;
    if (Array.isArray(node)) {
      for (const item of node) collectTypes(item);
      return;
    }
    const record = node as Record<string, unknown>;
    const rawType = record["@type"];
    if (typeof rawType === "string") {
      typesSet.add(rawType);
    } else if (Array.isArray(rawType)) {
      for (const t of rawType) {
        if (typeof t === "string") typesSet.add(t);
      }
    }
    if (record["@graph"]) {
      collectTypes(record["@graph"]);
    }
  };

  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null) {
    scriptCount += 1;
    const rawJson = (m[1] ?? "").trim();
    if (!rawJson) {
      parseErrors.push(`JSON-LD block #${scriptCount} is empty.`);
      continue;
    }
    try {
      const parsed: unknown = JSON.parse(rawJson);
      validCount += 1;
      collectTypes(parsed);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Invalid JSON";
      parseErrors.push(`JSON-LD block #${scriptCount} parse error: ${msg}`);
    }
  }

  const types = Array.from(typesSet);
  const lowerTypes = new Set(types.map((t) => t.toLowerCase()));

  return {
    scriptCount,
    validCount,
    parseErrors,
    types,
    hasOrganizationOrBrand:
      lowerTypes.has("organization") ||
      lowerTypes.has("corporation") ||
      lowerTypes.has("localbusiness") ||
      lowerTypes.has("website") ||
      lowerTypes.has("person"),
    hasProductOrSoftware:
      lowerTypes.has("softwareapplication") ||
      lowerTypes.has("webapplication") ||
      lowerTypes.has("product") ||
      lowerTypes.has("service") ||
      lowerTypes.has("saas"),
    hasFaqOrArticle:
      lowerTypes.has("faqpage") ||
      lowerTypes.has("article") ||
      lowerTypes.has("blogposting") ||
      lowerTypes.has("techarticle") ||
      lowerTypes.has("howto")
  };
}

function extractHeadings(html: string, level: 1 | 2): string[] {
  const re = new RegExp(`<h${level}\\b[^>]*>([\\s\\S]*?)<\\/h${level}>`, "gi");
  const results: string[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null) {
    const text = stripTags(m[1] ?? "");
    if (text) results.push(text);
  }
  return results;
}

function extractInternalLinks(html: string, baseUrl: string): string[] {
  let base: URL;
  try {
    base = new URL(baseUrl);
  } catch {
    return [];
  }

  const seen = new Set<string>();
  const links: string[] = [];
  const re = /<a\b[^>]*href\s*=\s*(?:"([^"]*)"|'([^']*)')[^>]*>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null) {
    const href = decodeHtmlEntities((m[1] ?? m[2] ?? "").trim());
    if (!href || href.startsWith("#") || href.startsWith("mailto:") || href.startsWith("tel:") || href.startsWith("javascript:")) {
      continue;
    }
    try {
      const resolved = new URL(href, base);
      if (resolved.origin !== base.origin) continue;
      if (/\.(png|jpe?g|gif|webp|svg|ico|pdf|zip|gz|mp4|mp3|woff2?|ttf|css|js|json|xml)$/i.test(resolved.pathname)) {
        continue;
      }
      resolved.hash = "";
      resolved.search = "";
      const normalized = resolved.toString().replace(/\/+$/, "") || resolved.origin;
      if (!seen.has(normalized)) {
        seen.add(normalized);
        links.push(normalized);
      }
    } catch {
      // ignore malformed href
    }
  }
  return links.slice(0, 200);
}

export function htmlToCleanMarkdown(rawHtml: string, baseUrl?: string): string {
  // Prefer <body> if present
  const bodyMatch = rawHtml.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i);
  let working = bodyMatch?.[1] ?? rawHtml;

  // Strip non-content elements
  working = working
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<svg\b[^>]*>[\s\S]*?<\/svg>/gi, " ")
    .replace(/<template\b[^>]*>[\s\S]*?<\/template>/gi, " ")
    .replace(/<iframe\b[^>]*>[\s\S]*?<\/iframe>/gi, " ");

  // Prefer <main> or <article> when it carries substantial text
  const mainMatch =
    working.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i) ??
    working.match(/<article\b[^>]*>([\s\S]*?)<\/article>/i);
  if (mainMatch?.[1] && stripTags(mainMatch[1]).length >= 120) {
    working = mainMatch[1];
  } else {
    // Strip global chrome when falling back to full body
    working = working
      .replace(/<nav\b[^>]*>[\s\S]*?<\/nav>/gi, " ")
      .replace(/<footer\b[^>]*>[\s\S]*?<\/footer>/gi, " ")
      .replace(/<aside\b[^>]*>[\s\S]*?<\/aside>/gi, " ");
  }

  // Convert structural blocks to Markdown
  working = working
    .replace(/<pre\b[^>]*>([\s\S]*?)<\/pre>/gi, (_all, code: string) => {
      const text = decodeHtmlEntities(code.replace(/<[^>]+>/g, "")).trim();
      return text ? `\n\n\`\`\`\n${text}\n\`\`\`\n\n` : "\n";
    })
    .replace(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi, (_a, inner: string) => `\n\n# ${stripTags(inner)}\n\n`)
    .replace(/<h2\b[^>]*>([\s\S]*?)<\/h2>/gi, (_a, inner: string) => `\n\n## ${stripTags(inner)}\n\n`)
    .replace(/<h3\b[^>]*>([\s\S]*?)<\/h3>/gi, (_a, inner: string) => `\n\n### ${stripTags(inner)}\n\n`)
    .replace(/<h4\b[^>]*>([\s\S]*?)<\/h4>/gi, (_a, inner: string) => `\n\n#### ${stripTags(inner)}\n\n`)
    .replace(/<blockquote\b[^>]*>([\s\S]*?)<\/blockquote>/gi, (_a, inner: string) => {
      const text = stripTags(inner);
      return text ? `\n\n> ${text}\n\n` : "\n";
    })
    .replace(/<li\b[^>]*>([\s\S]*?)<\/li>/gi, (_a, inner: string) => {
      const text = stripTags(inner);
      return text ? `\n- ${text}` : "";
    })
    .replace(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi, (_a, attrs: string, inner: string) => {
      const label = stripTags(inner);
      if (!label) return "";
      const href = getAttr(`<a ${attrs}>`, "href");
      if (!href || href.startsWith("#") || href.startsWith("javascript:")) return label;
      let finalHref = href;
      if (baseUrl) {
        try {
          finalHref = new URL(href, baseUrl).toString();
        } catch {
          finalHref = href;
        }
      }
      return `[${label}](${finalHref})`;
    })
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|section|article|tr|header)>/gi, "\n\n")
    .replace(/<[^>]+>/g, " ");

  const decoded = decodeHtmlEntities(working);
  const lines = decoded
    .split("\n")
    .map((line) => line.replace(/[ \t]+/g, " ").trim())
    .filter((line, idx, arr) => !(line === "" && arr[idx - 1] === ""));

  return lines.join("\n").trim();
}

export function extractPage(params: {
  url: string;
  finalUrl: string;
  statusCode: number;
  contentType: string | null;
  html: string;
}): PageExtract {
  const html = params.html;
  const rawHtmlBytes = new TextEncoder().encode(html).byteLength;

  const titleMatch = html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
  const title = stripTags(titleMatch?.[1] ?? "");
  const description = extractMetaTag(html, "name", "description");
  const canonical = extractCanonical(html);
  const htmlTagMatch = html.match(/<html\b[^>]*>/i);
  const lang = htmlTagMatch ? getAttr(htmlTagMatch[0], "lang") : "";
  const ogTitle = extractMetaTag(html, "property", "og:title");
  const ogDescription = extractMetaTag(html, "property", "og:description");
  const ogImage = extractMetaTag(html, "property", "og:image");

  const h1List = extractHeadings(html, 1);
  const h2List = extractHeadings(html, 2);
  const jsonLd = extractJsonLd(html);
  const internalLinks = extractInternalLinks(html, params.finalUrl);

  const markdown = htmlToCleanMarkdown(html, params.finalUrl);
  const plainText = markdown
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/^[#>-]+\s*/gm, "")
    .replace(/\s+/g, " ")
    .trim();

  const plainTextLength = plainText.length;
  const words = plainText ? plainText.split(/\s+/).filter(Boolean) : [];
  const wordCount = words.length;
  const estimatedTokens = estimateTokens(markdown);
  const signalToNoiseRatio =
    rawHtmlBytes > 0 ? Number((plainTextLength / rawHtmlBytes).toFixed(4)) : 0;

  // Measure word density in top 30% of text (informational lead)
  const top30Slice = plainText.slice(0, Math.max(1, Math.ceil(plainText.length * 0.3)));
  const top30Words = top30Slice ? top30Slice.split(/\s+/).filter(Boolean).length : 0;
  const top30WordDensity =
    wordCount > 0 ? Number((top30Words / Math.min(wordCount, 200)).toFixed(2)) : 0;

  const jsShellSignals: string[] = [];
  if (/<div\b[^>]*id\s*=\s*["'](root|app|__next|__nuxt)["'][^>]*>\s*<\/div>/i.test(html)) {
    jsShellSignals.push("Empty SPA mount container (<div id=\"root|app|__next\"></div>)");
  }
  if (/enable javascript|you need to enable javascript|requires javascript/i.test(html)) {
    jsShellSignals.push("JavaScript-required fallback notice detected");
  }
  const scriptCount = (html.match(/<script\b/gi) ?? []).length;
  if (scriptCount >= 3 && wordCount < 50) {
    jsShellSignals.push(`${scriptCount} script tags with only ${wordCount} visible SSR words`);
  }

  const isLikelyJsShell =
    jsShellSignals.length > 0 && wordCount < 80;

  return {
    url: params.url,
    finalUrl: params.finalUrl,
    statusCode: params.statusCode,
    contentType: params.contentType,
    rawHtmlBytes,
    title,
    description,
    canonical,
    lang,
    ogTitle,
    ogDescription,
    ogImage,
    h1List,
    h2List,
    markdown,
    plainTextLength,
    wordCount,
    estimatedTokens,
    signalToNoiseRatio,
    top30WordDensity,
    isLikelyJsShell,
    jsShellSignals,
    jsonLd,
    internalLinks
  };
}

export function parseSitemapXml(xml: string, origin: string): {
  urls: string[];
  childSitemaps: string[];
} {
  const urls: string[] = [];
  const childSitemaps: string[] = [];
  const isSitemapIndex = /<sitemapindex\b/i.test(xml);

  const re = /<loc>\s*([\s\S]*?)\s*<\/loc>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(xml)) !== null) {
    const loc = decodeHtmlEntities((m[1] ?? "").trim());
    if (!loc) continue;
    try {
      const parsed = new URL(loc);
      if (parsed.origin !== origin) continue;
      if (isSitemapIndex) {
        childSitemaps.push(parsed.toString());
      } else {
        urls.push(parsed.toString());
      }
    } catch {
      // ignore invalid URL
    }
  }

  return {
    urls: Array.from(new Set(urls)).slice(0, 200),
    childSitemaps: Array.from(new Set(childSitemaps)).slice(0, 5)
  };
}
