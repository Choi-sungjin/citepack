import type { LlmsTxtReport } from "./types.js";

export function estimateTokens(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  const byChars = Math.ceil(trimmed.length / 4);
  const words = trimmed.split(/\s+/).length;
  const byWords = Math.ceil(words * 1.33);
  return Math.round((byChars + byWords) / 2);
}

export function looksLikeHtmlDocument(body: string, contentType: string | null): boolean {
  const ct = (contentType ?? "").toLowerCase();
  if (ct.includes("text/html") || ct.includes("application/xhtml+xml")) {
    return true;
  }
  const head = body.trimStart().slice(0, 500).toLowerCase();
  if (
    head.startsWith("<!doctype html") ||
    head.startsWith("<html") ||
    head.startsWith("<head") ||
    head.startsWith("<body") ||
    head.includes("<div id=\"root\"") ||
    head.includes("<div id=\"__next\"") ||
    head.includes("<script")
  ) {
    return true;
  }
  return false;
}

export function analyzeLlmsTxt(params: {
  llmsStatus: number | null;
  llmsContentType: string | null;
  llmsBody: string;
  llmsFullStatus: number | null;
  llmsFullContentType: string | null;
  llmsFullBody: string;
}): LlmsTxtReport {
  const rawFound =
    params.llmsStatus !== null && params.llmsStatus >= 200 && params.llmsStatus < 300;
  const isHtmlFallbackTrap =
    rawFound && looksLikeHtmlDocument(params.llmsBody, params.llmsContentType);
  const found = rawFound && !isHtmlFallbackTrap && params.llmsBody.trim().length > 0;

  const issues: string[] = [];
  let hasValidH1 = false;
  let hasSummaryBlockquote = false;
  const h2Sections: string[] = [];
  let linkCount = 0;

  if (!rawFound) {
    issues.push("No /llms.txt file found (HTTP status was not 2xx).");
  } else if (isHtmlFallbackTrap) {
    issues.push(
      "SPA Catch-All Trap detected: /llms.txt returned HTTP 200 with HTML instead of text/markdown or text/plain."
    );
  } else if (!params.llmsBody.trim()) {
    issues.push("/llms.txt exists but is empty.");
  } else {
    const lines = params.llmsBody.replace(/\r\n/g, "\n").split("\n");
    const h1Lines = lines.filter((line) => /^#\s+\S/.test(line.trim()));
    hasValidH1 = h1Lines.length === 1;
    if (h1Lines.length === 0) {
      issues.push("Missing top-level H1 heading (# Site Name) required by llmstxt.org spec.");
    } else if (h1Lines.length > 1) {
      issues.push(`Found ${h1Lines.length} H1 headings; llmstxt.org expects exactly one H1.`);
    }

    hasSummaryBlockquote = lines.some((line) => /^>\s+\S/.test(line.trim()));
    if (!hasSummaryBlockquote) {
      issues.push("Missing blockquote summary (> concise description) right after H1.");
    }

    for (const line of lines) {
      const m = line.trim().match(/^##\s+(.+)$/);
      if (m?.[1]) {
        h2Sections.push(m[1].trim());
      }
    }
    if (h2Sections.length === 0) {
      issues.push("No H2 sections (## Docs, ## Product, etc.) organizing site links.");
    }

    const linkMatches = params.llmsBody.match(/\[[^\]]+\]\((https?:\/\/[^)\s]+|\/[^)\s]+)\)/g);
    linkCount = linkMatches ? linkMatches.length : 0;
    if (linkCount === 0) {
      issues.push("No Markdown links ([Title](url)) found inside /llms.txt.");
    }
  }

  const estimatedTokens = found ? estimateTokens(params.llmsBody) : 0;
  if (found && estimatedTokens > 12000) {
    issues.push(
      `/llms.txt is very large (~${estimatedTokens.toLocaleString()} tokens). Keep /llms.txt concise as an index and put long docs in /llms-full.txt.`
    );
  }

  const fullRawFound =
    params.llmsFullStatus !== null &&
    params.llmsFullStatus >= 200 &&
    params.llmsFullStatus < 300;
  const fullIsHtmlTrap =
    fullRawFound && looksLikeHtmlDocument(params.llmsFullBody, params.llmsFullContentType);
  const fullFound =
    fullRawFound && !fullIsHtmlTrap && params.llmsFullBody.trim().length > 0;
  const fullEstimatedTokens = fullFound ? estimateTokens(params.llmsFullBody) : 0;

  return {
    found,
    statusCode: params.llmsStatus,
    contentType: params.llmsContentType,
    isHtmlFallbackTrap,
    hasValidH1,
    hasSummaryBlockquote,
    h2Sections,
    linkCount,
    estimatedTokens,
    rawPreview: found ? params.llmsBody.slice(0, 6000) : "",
    issues,
    fullFound,
    fullStatusCode: params.llmsFullStatus,
    fullIsHtmlTrap,
    fullEstimatedTokens
  };
}
