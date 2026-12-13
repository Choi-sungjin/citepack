import { describe, expect, it } from "vitest";
import { auditSite } from "@citepack/engine";
import { createApp } from "./index.js";
import type { Env } from "./env.js";

const BASE_ENV: Env = {
  POLAR_API_BASE: "https://sandbox-api.polar.sh",
  POLAR_ORG_ID: "org-123",
  POLAR_MAKER_BENEFIT_ID: "ben-maker",
  POLAR_AGENCY_BENEFIT_ID: "ben-agency",
  POLAR_MAKER_CHECKOUT_URL: "https://polar.sh/maker",
  POLAR_AGENCY_CHECKOUT_URL: "https://polar.sh/agency",
  ENABLE_DEV_DEMO: "false"
};

describe("Cloudflare Worker Hono API & Dogfooding", () => {
  it("blocks SSRF targets on POST /api/audit with HTTP 400", async () => {
    const app = createApp();
    const res = await app.request(
      "/api/audit",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: "http://169.254.169.254/latest/meta-data/" })
      },
      BASE_ENV
    );
    expect(res.status).toBe(400);
    const json = (await res.json()) as { code?: string };
    expect(json.code).toBe("SSRF_BLOCKED");
  });

  it("validates Polar.sh Maker and Agency license keys and rejects revoked keys", async () => {
    const mockFetch: typeof fetch = async (input, init) => {
      const url = typeof input === "string" ? input : input.toString();
      expect(url).toBe("https://sandbox-api.polar.sh/v1/customer-portal/license-keys/validate");
      const parsed = JSON.parse(String(init?.body ?? "{}")) as { key?: string };

      if (parsed.key === "KEY-AGENCY") {
        return new Response(
          JSON.stringify({
            license_key: {
              status: "granted",
              benefit_id: "ben-agency",
              display_key: "****-AGNC"
            }
          }),
          { status: 200, headers: { "content-type": "application/json" } }
        );
      }
      if (parsed.key === "KEY-MAKER") {
        return new Response(
          JSON.stringify({
            license_key: {
              status: "granted",
              benefit_id: "ben-maker",
              display_key: "****-MAKR"
            }
          }),
          { status: 200, headers: { "content-type": "application/json" } }
        );
      }
      return new Response(JSON.stringify({ detail: "Not found" }), { status: 404 });
    };

    const app = createApp({ fetchImpl: mockFetch });

    const makerRes = await app.request(
      "/api/license/validate",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: "KEY-MAKER" })
      },
      BASE_ENV
    );
    expect(makerRes.status).toBe(200);
    expect(await makerRes.json()).toMatchObject({
      valid: true,
      tier: "maker",
      maxPages: 50,
      whiteLabel: false
    });

    const agencyRes = await app.request(
      "/api/license/validate",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: "KEY-AGENCY" })
      },
      BASE_ENV
    );
    expect(agencyRes.status).toBe(200);
    expect(await agencyRes.json()).toMatchObject({
      valid: true,
      tier: "agency",
      maxPages: 200,
      whiteLabel: true
    });

    const badRes = await app.request(
      "/api/license/validate",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: "BAD-KEY" })
      },
      BASE_ENV
    );
    expect(badRes.status).toBe(401);
  });

  it("gates /api/crawl-batch behind a valid license key and caps batch size to 10", async () => {
    const mockFetch: typeof fetch = async (input) => {
      const url = typeof input === "string" ? input : input.toString();
      return new Response(
        `<html><head><title>Page for ${url}</title></head><body><main><h1>Hello</h1><p>Content at ${url}</p></main></body></html>`,
        { status: 200, headers: { "content-type": "text/html" } }
      );
    };

    const app = createApp({ fetchImpl: mockFetch });
    const devEnv: Env = { ...BASE_ENV, ENABLE_DEV_DEMO: "true" };

    // Unauthenticated rejected
    const unauth = await app.request(
      "/api/crawl-batch",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ urls: ["https://example.com/a"] })
      },
      devEnv
    );
    expect(unauth.status).toBe(401);

    // Authenticated with 12 URLs caps to 10 per invocation
    const urls = Array.from({ length: 12 }, (_, i) => `https://example.com/p-${i}`);
    const okRes = await app.request(
      "/api/crawl-batch",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-License-Key": "DEMO-MAKER-LOCAL"
        },
        body: JSON.stringify({ urls })
      },
      devEnv
    );
    expect(okRes.status).toBe(200);
    const data = (await okRes.json()) as { pages: unknown[]; tier: string };
    expect(data.tier).toBe("maker");
    expect(data.pages).toHaveLength(10);
  });

  it("renders valid SVG badge and achieves >=95/100 self-dogfooding score", async () => {
    const app = createApp();

    const badgeRes = await app.request(
      "/api/badge.svg?domain=citepack.dev&score=98",
      {},
      BASE_ENV
    );
    expect(badgeRes.status).toBe(200);
    expect(badgeRes.headers.get("content-type")).toContain("image/svg+xml");
    const svg = await badgeRes.text();
    expect(svg).toContain("98/100 (A+)");

    // Dogfood CitePack's own edge responses through auditSite!
    const selfFetch: typeof fetch = async (input) => {
      const url = typeof input === "string" ? input : input.toString();
      return app.request(url, {}, BASE_ENV);
    };
    const selfReport = await auditSite("https://citepack.dev/", {
      fetchImpl: selfFetch
    });
    expect(selfReport.score).toBeGreaterThanOrEqual(95);
    expect(selfReport.grade).toBe("A+");
    expect(selfReport.llmsTxt.found).toBe(true);
    expect(selfReport.llmsTxt.fullFound).toBe(true);
    expect(selfReport.robots.searchBotsBlocked).toEqual([]);
  });
});
