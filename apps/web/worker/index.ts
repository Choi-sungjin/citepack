import { Hono } from "hono";
import {
  auditSite,
  crawlPageSummary,
  scoreToGrade,
  SsrfBlockedError
} from "@citepack/engine";
import { renderScoreBadgeSvg } from "./badge.js";
import type { Env } from "./env.js";
import { validatePolarLicense } from "./license-service.js";
import {
  buildSelfLlmsFullTxt,
  buildSelfLlmsTxt,
  buildSelfRobotsTxt,
  buildSelfSitemapXml,
  injectSeoIntoHtml
} from "./seo-content.js";

const FALLBACK_HTML = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>CitePack</title>
  </head>
  <body>
    <div id="root"></div>
  </body>
</html>`;

export interface AppOptions {
  fetchImpl?: typeof fetch;
}

export function createApp(options: AppOptions = {}) {
  const app = new Hono<{ Bindings: Env }>();
  const fetchImpl = options.fetchImpl ?? fetch;

  // Health & public runtime config (zero secrets exposed)
  app.get("/api/config", (c) => {
    return c.json({
      brand: "CitePack",
      makerCheckoutUrl: c.env.POLAR_MAKER_CHECKOUT_URL || "https://polar.sh",
      agencyCheckoutUrl: c.env.POLAR_AGENCY_CHECKOUT_URL || "https://polar.sh",
      demoMode: c.env.ENABLE_DEV_DEMO === "true",
      polarConfigured: Boolean(c.env.POLAR_ORG_ID)
    });
  });

  // Free instant single-URL 15-point audit (5 parallel subrequests)
  app.post("/api/audit", async (c) => {
    let body: { url?: unknown };
    try {
      body = (await c.req.json()) as { url?: unknown };
    } catch {
      return c.json({ error: "Invalid JSON request body." }, 400);
    }

    if (typeof body.url !== "string" || !body.url.trim()) {
      return c.json({ error: "Please provide a valid URL to audit." }, 400);
    }

    try {
      const report = await auditSite(body.url, {
        timeoutMs: 6500,
        fetchImpl
      });
      return c.json(report);
    } catch (err) {
      if (err instanceof SsrfBlockedError) {
        return c.json({ error: err.message, code: "SSRF_BLOCKED" }, 400);
      }
      const message =
        err instanceof Error ? err.message : "Failed to fetch target URL.";
      return c.json(
        { error: `Could not audit URL: ${message}`, code: "FETCH_FAILED" },
        502
      );
    }
  });

  // Stateless Polar.sh license key validation
  app.post("/api/license/validate", async (c) => {
    let body: { key?: unknown };
    try {
      body = (await c.req.json()) as { key?: unknown };
    } catch {
      return c.json({ error: "Invalid JSON request body." }, 400);
    }
    const key = typeof body.key === "string" ? body.key : "";
    const status = await validatePolarLicense(key, c.env, fetchImpl);
    return c.json(status, status.valid ? 200 : 401);
  });

  // License-gated batched crawl (max 10 URLs per invocation — stays safely under Workers 50-subrequest limit)
  app.post("/api/crawl-batch", async (c) => {
    const key = c.req.header("x-license-key") ?? "";
    const license = await validatePolarLicense(key, c.env, fetchImpl);
    if (!license.valid) {
      return c.json(
        {
          error: license.message || "Valid Polar.sh license key required.",
          code: "LICENSE_REQUIRED"
        },
        401
      );
    }

    let body: { urls?: unknown };
    try {
      body = (await c.req.json()) as { urls?: unknown };
    } catch {
      return c.json({ error: "Invalid JSON request body." }, 400);
    }

    if (!Array.isArray(body.urls) || body.urls.length === 0) {
      return c.json({ error: "Provide a non-empty urls array." }, 400);
    }

    const sanitizedUrls = body.urls
      .filter((u): u is string => typeof u === "string" && u.trim().length > 0)
      .slice(0, 10);

    if (sanitizedUrls.length === 0) {
      return c.json({ error: "No valid URLs in batch." }, 400);
    }

    const pages = await Promise.all(
      sanitizedUrls.map((url) =>
        crawlPageSummary(url, { timeoutMs: 6000, fetchImpl })
      )
    );

    return c.json({
      tier: license.tier,
      maxPages: license.maxPages,
      whiteLabel: license.whiteLabel,
      pages
    });
  });

  // Dynamic SVG verified badge (organic viral loop)
  app.get("/api/badge.svg", async (c) => {
    const scoreParam = c.req.query("score");
    const domainParam = c.req.query("domain");

    let score = scoreParam !== undefined ? Number(scoreParam) : Number.NaN;
    let label = "CitePack AI-Ready";

    if (!Number.isFinite(score) && domainParam) {
      try {
        const report = await auditSite(domainParam, {
          timeoutMs: 5000,
          fetchImpl
        });
        score = report.score;
        label = `AI-Ready • ${report.domain}`;
      } catch {
        score = 0;
      }
    } else if (domainParam) {
      label = `AI-Ready • ${domainParam.replace(/^https?:\/\//i, "").split("/")[0]}`;
    }

    if (!Number.isFinite(score)) score = 100;
    const clamped = Math.max(0, Math.min(100, Math.round(score)));
    const svg = renderScoreBadgeSvg({
      label,
      score: clamped,
      grade: scoreToGrade(clamped)
    });

    return c.body(svg, 200, {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600"
    });
  });

  // Self-dogfooding AI search readiness files (ensures CitePack scores ~100/100!)
  app.get("/robots.txt", (c) => {
    const origin = new URL(c.req.url).origin;
    return c.text(buildSelfRobotsTxt(origin), 200, {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600"
    });
  });

  app.get("/sitemap.xml", (c) => {
    const origin = new URL(c.req.url).origin;
    return c.body(buildSelfSitemapXml(origin), 200, {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600"
    });
  });

  app.get("/llms.txt", (c) => {
    const origin = new URL(c.req.url).origin;
    return c.text(buildSelfLlmsTxt(origin), 200, {
      "Content-Type": "text/markdown; charset=utf-8",
      "Cache-Control": "public, max-age=3600"
    });
  });

  app.get("/llms-full.txt", (c) => {
    const origin = new URL(c.req.url).origin;
    return c.text(buildSelfLlmsFullTxt(origin), 200, {
      "Content-Type": "text/markdown; charset=utf-8",
      "Cache-Control": "public, max-age=3600"
    });
  });

  // Serve SPA HTML with edge-injected SEO meta, JSON-LD, and semantic SSR fallback
  app.get("*", async (c) => {
    const reqUrl = new URL(c.req.url);
    const pathname = reqUrl.pathname;

    // Pass through static asset files directly if ASSETS binding exists
    if (/\.[a-z0-9]{2,6}$/i.test(pathname) && c.env.ASSETS) {
      return c.env.ASSETS.fetch(c.req.raw);
    }

    let baseHtml = FALLBACK_HTML;
    if (c.env.ASSETS) {
      const assetRes = await c.env.ASSETS.fetch(
        new Request(new URL("/index.html", reqUrl.origin))
      );
      if (assetRes.ok) {
        baseHtml = await assetRes.text();
      }
    }

    const html = injectSeoIntoHtml(baseHtml, pathname, reqUrl.origin);
    return c.html(html, 200, {
      "Cache-Control": "public, max-age=300"
    });
  });

  return app;
}

const app = createApp();
export default app;
