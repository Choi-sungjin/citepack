#!/usr/bin/env node
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import {
  auditSite,
  crawlPageSummary,
  generateFixPack,
  type AuditReport,
  type CrawledPageSummary
} from "@citepack/engine";

export interface CliDeps {
  fetchImpl?: typeof fetch;
  stdout?: (line: string) => void;
  stderr?: (line: string) => void;
  env?: Record<string, string | undefined>;
}

interface ParsedArgs {
  command: string;
  positional: string[];
  flags: Record<string, string | boolean>;
}

export function parseCliArgs(argv: string[]): ParsedArgs {
  const positional: string[] = [];
  const flags: Record<string, string | boolean> = {};

  for (let i = 0; i < argv.length; i++) {
    const token = argv[i]!;
    if (token.startsWith("--")) {
      const eqIdx = token.indexOf("=");
      if (eqIdx > 2) {
        flags[token.slice(2, eqIdx)] = token.slice(eqIdx + 1);
      } else {
        const key = token.slice(2);
        const next = argv[i + 1];
        if (next && !next.startsWith("--")) {
          flags[key] = next;
          i += 1;
        } else {
          flags[key] = true;
        }
      }
    } else {
      positional.push(token);
    }
  }

  return {
    command: positional[0] ?? "help",
    positional: positional.slice(1),
    flags
  };
}

function formatReportTable(report: AuditReport): string {
  const lines: string[] = [
    "",
    `CitePack AI Search Readiness Audit — ${report.domain}`,
    `URL:   ${report.targetUrl}`,
    `Score: ${report.score}/100 (Grade ${report.grade})`,
    "",
    "Category Breakdown:"
  ];

  for (const cat of report.categories) {
    lines.push(
      `  - ${cat.label.padEnd(28)} ${String(cat.score).padStart(2)}/${String(cat.maxScore).padEnd(2)} (${cat.percentage}%)`
    );
  }

  lines.push("", "15-Point Technical Checks:");
  for (const check of report.checks) {
    const icon =
      check.status === "pass" ? "[PASS]" : check.status === "warn" ? "[WARN]" : "[FAIL]";
    lines.push(
      `  ${icon} ${check.title} (${check.score}/${check.maxScore}) — ${check.summary}`
    );
  }

  if (report.robots.searchBotsBlocked.length > 0) {
    lines.push(
      "",
      `WARNING: Blocked AI Search bots: ${report.robots.searchBotsBlocked.join(", ")}`
    );
  }

  lines.push("");
  return lines.join("\n");
}

async function verifyCliLicense(params: {
  key: string;
  orgId: string;
  apiBase: string;
  devDemo: boolean;
  fetchImpl: typeof fetch;
}): Promise<{ valid: boolean; maxPages: number; whiteLabel: boolean; message?: string }> {
  const key = params.key.trim();
  if (!key) {
    return {
      valid: false,
      maxPages: 1,
      whiteLabel: false,
      message: "Missing --key <POLAR_LICENSE_KEY> (or CITEPACK_LICENSE_KEY env var)."
    };
  }

  if (params.devDemo) {
    if (key === "DEMO-MAKER-LOCAL") {
      return { valid: true, maxPages: 50, whiteLabel: false };
    }
    if (key === "DEMO-AGENCY-LOCAL") {
      return { valid: true, maxPages: 200, whiteLabel: true };
    }
  }

  if (!params.orgId) {
    return {
      valid: false,
      maxPages: 1,
      whiteLabel: false,
      message: "Missing --org <POLAR_ORG_ID> (or POLAR_ORG_ID env var)."
    };
  }

  const endpoint = `${params.apiBase.replace(/\/+$/, "")}/v1/customer-portal/license-keys/validate`;
  const res = await params.fetchImpl(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ key, organization_id: params.orgId })
  });

  if (!res.ok) {
    return {
      valid: false,
      maxPages: 1,
      whiteLabel: false,
      message: `Polar.sh license validation failed (HTTP ${res.status}).`
    };
  }

  const data = (await res.json()) as {
    license_key?: { status?: string; benefit_id?: string };
  };
  if (data.license_key?.status !== "granted") {
    return {
      valid: false,
      maxPages: 1,
      whiteLabel: false,
      message: `License key status is "${data.license_key?.status ?? "invalid"}".`
    };
  }

  return { valid: true, maxPages: 50, whiteLabel: true };
}

export async function runCli(argv: string[], deps: CliDeps = {}): Promise<number> {
  const stdout = deps.stdout ?? ((line: string) => console.log(line));
  const stderr = deps.stderr ?? ((line: string) => console.error(line));
  const fetchImpl = deps.fetchImpl ?? fetch;
  const env = deps.env ?? process.env;

  const { command, positional, flags } = parseCliArgs(argv);

  if (command === "help" || command === "--help" || command === "-h") {
    stdout(`CitePack CLI — Deterministic AI Search Readiness & llms.txt Auditor

Usage:
  citepack check <url> [--min-score 80] [--json]
  citepack generate <url> --key <POLAR_KEY> --out ./public [--max-pages 25] [--training-bots allow|disallow]

Examples:
  npx citepack check https://yoursite.com --min-score 85
  npx citepack generate https://yoursite.com --key $CITEPACK_LICENSE_KEY --out ./public`);
    return 0;
  }

  const targetUrl = positional[0];
  if (!targetUrl) {
    stderr(`Error: Missing target URL for command "${command}". Run "citepack help" for usage.`);
    return 2;
  }

  const allowPrivate = Boolean(flags["allow-private"]);

  if (command === "check") {
    const minScore =
      flags["min-score"] !== undefined ? Number(flags["min-score"]) : 0;
    const jsonOutput = Boolean(flags["json"]);

    try {
      const report = await auditSite(targetUrl, {
        fetchImpl,
        allowPrivate,
        timeoutMs: 8000
      });

      if (jsonOutput) {
        stdout(JSON.stringify(report, null, 2));
      } else {
        stdout(formatReportTable(report));
      }

      if (Number.isFinite(minScore) && minScore > 0 && report.score < minScore) {
        stderr(
          `CI Gate Failed: Score ${report.score}/100 is below required --min-score ${minScore}.`
        );
        return 1;
      }
      return 0;
    } catch (err) {
      stderr(`Audit Error: ${err instanceof Error ? err.message : String(err)}`);
      return 1;
    }
  }

  if (command === "generate") {
    const key = String(flags["key"] ?? env["CITEPACK_LICENSE_KEY"] ?? "");
    const orgId = String(flags["org"] ?? env["POLAR_ORG_ID"] ?? "");
    const apiBase = String(
      flags["api-base"] ?? env["POLAR_API_BASE"] ?? "https://api.polar.sh"
    );
    const outDir = resolve(String(flags["out"] ?? "./citepack-out"));
    const trainingPolicy =
      flags["training-bots"] === "disallow" ? "disallow" : "allow";

    const license = await verifyCliLicense({
      key,
      orgId,
      apiBase,
      devDemo: env["CITEPACK_DEV_DEMO"] === "true",
      fetchImpl
    });

    if (!license.valid) {
      stderr(`License Error: ${license.message}`);
      return 1;
    }

    try {
      const report = await auditSite(targetUrl, {
        fetchImpl,
        allowPrivate,
        timeoutMs: 8000
      });

      const requestedPages =
        flags["max-pages"] !== undefined ? Number(flags["max-pages"]) : 25;
      const limit = Math.max(
        1,
        Math.min(
          license.maxPages,
          Number.isFinite(requestedPages) ? requestedPages : 25,
          report.discoveredUrls.length
        )
      );

      const urls = report.discoveredUrls.slice(0, limit);
      const pages: CrawledPageSummary[] = [];

      // Crawl in parallel batches of 5
      for (let i = 0; i < urls.length; i += 5) {
        const batch = urls.slice(i, i + 5);
        const results = await Promise.all(
          batch.map((u) => crawlPageSummary(u, { fetchImpl, allowPrivate, timeoutMs: 8000 }))
        );
        pages.push(...results);
      }

      const files = generateFixPack(report, pages, {
        trainingBotPolicy: trainingPolicy,
        whiteLabel:
          typeof flags["agency"] === "string" || typeof flags["client"] === "string"
            ? {
                agencyName: typeof flags["agency"] === "string" ? flags["agency"] : undefined,
                clientName: typeof flags["client"] === "string" ? flags["client"] : undefined
              }
            : undefined
      });

      await mkdir(outDir, { recursive: true });
      for (const [name, content] of Object.entries(files)) {
        await writeFile(resolve(outDir, name), content, "utf-8");
      }

      stdout(
        `Generated CitePack Fix Pack (${Object.keys(files).length} files, ${pages.length} pages crawled) in ${outDir}`
      );
      return 0;
    } catch (err) {
      stderr(`Generate Error: ${err instanceof Error ? err.message : String(err)}`);
      return 1;
    }
  }

  stderr(`Unknown command "${command}". Run "citepack help" for usage.`);
  return 2;
}

// Execute only when run directly as CLI binary
const isDirectEntry =
  typeof process !== "undefined" &&
  process.argv[1] &&
  import.meta.url.endsWith(process.argv[1].replace(/\\/g, "/"));

if (isDirectEntry) {
  runCli(process.argv.slice(2)).then((code) => {
    process.exitCode = code;
  });
}
