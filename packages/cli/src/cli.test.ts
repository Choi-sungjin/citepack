import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { runCli } from "./index.js";

const SAMPLE_HTML = `<!doctype html>
<html lang="en">
<head>
  <title>Acme AI</title>
  <meta name="description" content="Deterministic developer workflow toolkit for SaaS engineering teams." />
  <link rel="canonical" href="https://acme.example/" />
</head>
<body>
  <main>
    <h1>Acme AI Developer Platform</h1>
    <p>Build reliable automation pipelines with transparent pricing and clean documentation.</p>
    <h2>Features</h2>
    <p>Zero-latency edge deploys, typed SDKs, and deterministic checks.</p>
  </main>
</body>
</html>`;

describe("CitePack CLI", () => {
  it("returns exit code 1 when score is below --min-score and 0 when meeting threshold", async () => {
    const mockFetch: typeof fetch = async (input) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url.endsWith("/robots.txt") || url.endsWith("/sitemap.xml") || url.includes("llms")) {
        return new Response("Not Found", { status: 404 });
      }
      return new Response(SAMPLE_HTML, {
        status: 200,
        headers: { "content-type": "text/html" }
      });
    };

    const logs: string[] = [];
    const errors: string[] = [];

    const failCode = await runCli(
      ["check", "https://acme.example", "--min-score", "90"],
      {
        fetchImpl: mockFetch,
        stdout: (s) => logs.push(s),
        stderr: (s) => errors.push(s)
      }
    );
    expect(failCode).toBe(1);
    expect(errors.join("\n")).toContain("CI Gate Failed");

    const passLogs: string[] = [];
    const passCode = await runCli(
      ["check", "https://acme.example", "--min-score", "20", "--json"],
      {
        fetchImpl: mockFetch,
        stdout: (s) => passLogs.push(s),
        stderr: () => {}
      }
    );
    expect(passCode).toBe(0);
    const parsed = JSON.parse(passLogs.join("\n")) as { domain: string; score: number };
    expect(parsed.domain).toBe("acme.example");
    expect(parsed.score).toBeGreaterThanOrEqual(20);
  });

  it("generates all 6 Fix Pack files to disk when licensed", async () => {
    const tempOut = await mkdtemp(join(tmpdir(), "citepack-cli-test-"));
    try {
      const mockFetch: typeof fetch = async (input) => {
        const url = typeof input === "string" ? input : input.toString();
        if (url.endsWith("/robots.txt")) {
          return new Response("User-agent: *\nAllow: /\n", {
            status: 200,
            headers: { "content-type": "text/plain" }
          });
        }
        if (url.endsWith("/sitemap.xml") || url.includes("llms")) {
          return new Response("Not Found", { status: 404 });
        }
        return new Response(SAMPLE_HTML, {
          status: 200,
          headers: { "content-type": "text/html" }
        });
      };

      const stdoutLines: string[] = [];
      const code = await runCli(
        [
          "generate",
          "https://acme.example",
          "--key",
          "DEMO-MAKER-LOCAL",
          "--out",
          tempOut,
          "--training-bots",
          "disallow"
        ],
        {
          fetchImpl: mockFetch,
          env: { CITEPACK_DEV_DEMO: "true" },
          stdout: (s) => stdoutLines.push(s),
          stderr: () => {}
        }
      );

      expect(code).toBe(0);
      expect(stdoutLines.join("\n")).toContain("Generated CitePack Fix Pack");

      const llms = await readFile(join(tempOut, "llms.txt"), "utf-8");
      const robots = await readFile(join(tempOut, "robots.txt"), "utf-8");
      const schema = await readFile(join(tempOut, "schema.jsonld"), "utf-8");

      expect(llms).toContain("# Acme AI");
      expect(robots).toContain("User-agent: GPTBot\nDisallow: /");
      expect(() => JSON.parse(schema)).not.toThrow();
    } finally {
      await rm(tempOut, { recursive: true, force: true });
    }
  });
});
