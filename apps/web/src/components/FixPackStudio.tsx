import { useMemo, useState } from "react";
import {
  buildFixPackZip,
  generateFixPack,
  type AuditReport,
  type CrawledPageSummary,
  type FixPackFiles,
  type LicenseStatus,
  type WhiteLabelConfig
} from "@citepack/engine";
import {
  Check,
  Copy,
  Download,
  FileCode2,
  KeyRound,
  Layers,
  Loader2,
  Lock,
  Printer,
  ShieldCheck,
  Sparkles
} from "lucide-react";

export interface RuntimeConfig {
  brand: string;
  makerCheckoutUrl: string;
  agencyCheckoutUrl: string;
  demoMode: boolean;
  polarConfigured: boolean;
}

interface FixPackStudioProps {
  report: AuditReport;
  config: RuntimeConfig;
  license: LicenseStatus | null;
  licenseKey: string;
  onValidateLicense: (key: string) => Promise<void>;
  onClearLicense: () => void;
  validatingLicense: boolean;
  licenseError: string | null;
  crawledPages: CrawledPageSummary[];
  onCrawledPagesChange: (pages: CrawledPageSummary[]) => void;
  whiteLabel: WhiteLabelConfig;
  onWhiteLabelChange: (wl: WhiteLabelConfig) => void;
}

const FILE_TABS: Array<{ key: keyof FixPackFiles; label: string }> = [
  { key: "llms.txt", label: "llms.txt" },
  { key: "llms-full.txt", label: "llms-full.txt" },
  { key: "robots.txt", label: "robots.txt" },
  { key: "schema.jsonld", label: "schema.jsonld" },
  { key: "audit-report.md", label: "audit-report.md" },
  { key: "INSTALL.md", label: "INSTALL.md" }
];

export function FixPackStudio({
  report,
  config,
  license,
  licenseKey,
  onValidateLicense,
  onClearLicense,
  validatingLicense,
  licenseError,
  crawledPages,
  onCrawledPagesChange,
  whiteLabel,
  onWhiteLabelChange
}: FixPackStudioProps) {
  const [keyInput, setKeyInput] = useState(licenseKey);
  const [trainingBotPolicy, setTrainingBotPolicy] = useState<"allow" | "disallow">("allow");
  const [activeFile, setActiveFile] = useState<keyof FixPackFiles>("llms.txt");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const maxDiscoverable = Math.max(1, report.discoveredUrls.length);
  const tierCap = license?.valid ? license.maxPages : 1;
  const maxSelectable = Math.min(maxDiscoverable, tierCap);
  const [targetPageCount, setTargetPageCount] = useState<number>(
    Math.min(maxDiscoverable, 25)
  );

  const [crawling, setCrawling] = useState(false);
  const [crawlProgress, setCrawlProgress] = useState({ done: 0, total: 0 });
  const [crawlError, setCrawlError] = useState<string | null>(null);

  const effectiveLimit = Math.min(targetPageCount, maxSelectable);

  const fixPack = useMemo<FixPackFiles | null>(() => {
    if (!license?.valid) return null;
    return generateFixPack(report, crawledPages, {
      trainingBotPolicy,
      whiteLabel: license.whiteLabel ? whiteLabel : undefined
    });
  }, [license, report, crawledPages, trainingBotPolicy, whiteLabel]);

  const copyText = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // clipboard blocked
    }
  };

  const handleCrawlAndBuild = async () => {
    if (!license?.valid || !licenseKey) return;
    setCrawling(true);
    setCrawlError(null);

    const urlsToCrawl = report.discoveredUrls.slice(0, effectiveLimit);
    setCrawlProgress({ done: 0, total: urlsToCrawl.length });

    const collected: CrawledPageSummary[] = [];
    const batchSize = 10;

    try {
      for (let i = 0; i < urlsToCrawl.length; i += batchSize) {
        const chunk = urlsToCrawl.slice(i, i + batchSize);
        const res = await fetch("/api/crawl-batch", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-License-Key": licenseKey
          },
          body: JSON.stringify({ urls: chunk })
        });
        if (!res.ok) {
          const errJson = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(errJson.error || `Batch crawl failed (HTTP ${res.status})`);
        }
        const data = (await res.json()) as { pages: CrawledPageSummary[] };
        collected.push(...data.pages);
        setCrawlProgress({ done: collected.length, total: urlsToCrawl.length });
      }
      onCrawledPagesChange(collected);
    } catch (err) {
      setCrawlError(err instanceof Error ? err.message : "Crawl failed.");
    } finally {
      setCrawling(false);
    }
  };

  const handleDownloadZip = () => {
    if (!fixPack) return;
    const zipBytes = buildFixPackZip(fixPack);
    const buffer = zipBytes.buffer.slice(
      zipBytes.byteOffset,
      zipBytes.byteOffset + zipBytes.byteLength
    ) as ArrayBuffer;
    const blob = new Blob([buffer], { type: "application/zip" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `citepack-${report.domain.replace(/[^a-z0-9.-]/gi, "_")}.zip`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Free Starter llms.txt (Always available) */}
      <div className="rounded-2xl border border-slate-800/90 bg-[#111622] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-medium text-emerald-300">
              <Sparkles className="h-3.5 w-3.5" /> Free Starter Preview
            </span>
            <h3 className="mt-2 text-base font-semibold text-white">
              Single-Page Starter <code>/llms.txt</code>
            </h3>
            <p className="text-xs text-slate-400">
              Immediate baseline index from your homepage metadata &amp; top discovered links.
            </p>
          </div>
          <button
            type="button"
            onClick={() => copyText("starter", report.starterLlmsTxt)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-emerald-500/50 hover:text-white"
          >
            {copiedId === "starter" ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-400" /> Copied
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" /> Copy Starter
              </>
            )}
          </button>
        </div>
        <pre className="mt-4 max-h-56 overflow-auto rounded-xl border border-slate-800 bg-[#090b10] p-4 font-mono text-xs leading-relaxed text-slate-300">
          {report.starterLlmsTxt}
        </pre>
      </div>

      {/* Pro / Agency Fix Pack Section */}
      {!license?.valid ? (
        <div className="rounded-2xl border border-emerald-500/30 bg-gradient-to-b from-emerald-950/25 via-[#111622] to-[#111622] p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-xs font-semibold text-amber-300">
                <Lock className="h-3.5 w-3.5" /> Unlock Full Multi-Page Fix Pack (One-Time License)
              </div>
              <h3 className="mt-2.5 text-xl font-bold tracking-tight text-white">
                Crawl up to {Math.min(report.discoveredUrls.length, 200)} discovered pages &amp; download all 6 deploy-ready files
              </h3>
              <p className="mt-1.5 text-sm text-slate-300">
                Stop paying $99–$500/mo for bloated enterprise GEO dashboards. Pay once via Polar.sh (MoR) and get lifetime access to multi-page{" "}
                <code className="text-emerald-300">llms.txt</code>,{" "}
                <code className="text-emerald-300">llms-full.txt</code>, AI-tuned{" "}
                <code className="text-emerald-300">robots.txt</code>, valid{" "}
                <code className="text-emerald-300">schema.jsonld</code>, CLI generation, and client-ready PDF audit reports.
              </p>
            </div>
          </div>

          <div className="mt-5 grid gap-4 md:grid-cols-2">
            <div className="flex flex-col justify-between rounded-xl border border-slate-700/80 bg-[#0c101a] p-5">
              <div>
                <div className="flex items-baseline justify-between">
                  <span className="text-sm font-semibold text-white">Maker Lifetime Pass</span>
                  <span className="font-mono text-2xl font-bold text-emerald-400">$29</span>
                </div>
                <p className="mt-1 text-xs text-slate-400">One-time payment • No recurring billing</p>
                <ul className="mt-3 space-y-1.5 text-xs text-slate-300">
                  <li>• Crawl up to 50 sitemap &amp; internal pages per site</li>
                  <li>• 1-click ZIP: llms.txt, llms-full.txt, robots.txt, schema.jsonld, INSTALL.md</li>
                  <li>• Unlimited domains + <code>npx citepack generate</code> CLI unlock</li>
                </ul>
              </div>
              <a
                href={config.makerCheckoutUrl}
                target="_blank"
                rel="noreferrer"
                className="mt-4 inline-flex w-full items-center justify-center rounded-lg bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400"
              >
                Get Maker Lifetime Pass — $29
              </a>
            </div>

            <div className="flex flex-col justify-between rounded-xl border border-cyan-500/40 bg-[#0c101a] p-5">
              <div>
                <div className="flex items-baseline justify-between">
                  <span className="text-sm font-semibold text-white">Agency Lifetime Pass</span>
                  <span className="font-mono text-2xl font-bold text-cyan-300">$79</span>
                </div>
                <p className="mt-1 text-xs text-slate-400">Resell client audits for $300+ • Unlimited clients</p>
                <ul className="mt-3 space-y-1.5 text-xs text-slate-300">
                  <li>• Crawl up to 200 pages per site for full docs &amp; catalogs</li>
                  <li>• Custom White-Label Agency PDF &amp; Markdown Audit Reports</li>
                  <li>• Everything in Maker Pass + commercial client rights</li>
                </ul>
              </div>
              <a
                href={config.agencyCheckoutUrl}
                target="_blank"
                rel="noreferrer"
                className="mt-4 inline-flex w-full items-center justify-center rounded-lg border border-cyan-400/60 bg-cyan-500/15 px-4 py-2.5 text-sm font-semibold text-cyan-200 transition hover:bg-cyan-500/25"
              >
                Get Agency Lifetime Pass — $79
              </a>
            </div>
          </div>

          {/* License Key Input */}
          <div className="mt-5 rounded-xl border border-slate-800 bg-[#090b10] p-4">
            <label
              htmlFor="license-key-input"
              className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-300"
            >
              <KeyRound className="h-3.5 w-3.5 text-emerald-400" /> Already have a Polar.sh License Key?
            </label>
            <div className="mt-2.5 flex flex-col gap-2 sm:flex-row">
              <input
                id="license-key-input"
                name="licenseKey"
                type="text"
                value={keyInput}
                onChange={(e) => setKeyInput(e.target.value)}
                placeholder="Paste your Polar license key (e.g. XXXX-XXXX-XXXX)"
                className="flex-1 rounded-lg border border-slate-700 bg-[#111622] px-3.5 py-2 font-mono text-xs text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
              />
              <button
                type="button"
                disabled={validatingLicense || !keyInput.trim()}
                onClick={() => onValidateLicense(keyInput)}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-100 px-4 py-2 text-xs font-semibold text-slate-950 transition hover:bg-white disabled:opacity-50"
              >
                {validatingLicense ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" /> Verifying...
                  </>
                ) : (
                  "Activate Key"
                )}
              </button>
            </div>
            {licenseError && (
              <p className="mt-2 text-xs text-rose-400">{licenseError}</p>
            )}
            {config.demoMode && (
              <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-800 pt-3">
                <span className="text-[11px] font-medium text-amber-300">
                  Local Dev Sandbox Keys:
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setKeyInput("DEMO-MAKER-LOCAL");
                    void onValidateLicense("DEMO-MAKER-LOCAL");
                  }}
                  className="rounded border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 font-mono text-[11px] text-emerald-300 hover:bg-emerald-500/20"
                >
                  Test Maker ($29)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setKeyInput("DEMO-AGENCY-LOCAL");
                    void onValidateLicense("DEMO-AGENCY-LOCAL");
                  }}
                  className="rounded border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-1 font-mono text-[11px] text-cyan-300 hover:bg-cyan-500/20"
                >
                  Test Agency ($79 + White-Label PDF)
                </button>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-5 rounded-2xl border border-emerald-500/35 bg-[#111622] p-6">
          {/* Active License Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-white capitalize">
                    {license.tier} Lifetime Pass Active
                  </span>
                  {license.demo && (
                    <span className="rounded bg-amber-500/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-300">
                      LOCAL DEMO
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-400">
                  Key {license.displayKey} • Up to {license.maxPages} pages/site
                  {license.whiteLabel ? " • White-Label PDF Unlocked" : ""}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClearLicense}
              className="text-xs text-slate-400 underline-offset-2 hover:text-slate-200 hover:underline"
            >
              Switch / Clear Key
            </button>
          </div>

          {/* Crawl Controls */}
          <div className="grid gap-4 md:grid-cols-3">
            <div className="rounded-xl border border-slate-800 bg-[#090b10] p-4">
              <label htmlFor="crawl-page-limit" className="text-xs font-semibold text-slate-300">
                Pages to Crawl ({effectiveLimit} / {maxDiscoverable} discovered)
              </label>
              <input
                id="crawl-page-limit"
                name="crawlPageLimit"
                type="range"
                min={1}
                max={maxSelectable}
                value={effectiveLimit}
                onChange={(e) => setTargetPageCount(Number(e.target.value))}
                className="mt-2.5 w-full accent-emerald-500"
              />
              <p className="mt-1 text-[11px] text-slate-500">
                Crawls in parallel 10-page edge batches.
              </p>
            </div>

            <div className="rounded-xl border border-slate-800 bg-[#090b10] p-4">
              <span className="text-xs font-semibold text-slate-300">
                Model Training Bots Policy (<code>robots.txt</code>)
              </span>
              <div className="mt-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => setTrainingBotPolicy("allow")}
                  className={`flex-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                    trainingBotPolicy === "allow"
                      ? "border-emerald-500 bg-emerald-500/15 text-emerald-300"
                      : "border-slate-700 text-slate-400 hover:text-slate-200"
                  }`}
                >
                  Allow All
                </button>
                <button
                  type="button"
                  onClick={() => setTrainingBotPolicy("disallow")}
                  className={`flex-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                    trainingBotPolicy === "disallow"
                      ? "border-amber-500 bg-amber-500/15 text-amber-300"
                      : "border-slate-700 text-slate-400 hover:text-slate-200"
                  }`}
                >
                  Search Only
                </button>
              </div>
              <p className="mt-1 text-[11px] text-slate-500">
                AI Search bots remain allowed in both presets.
              </p>
            </div>

            <div className="flex flex-col justify-between rounded-xl border border-slate-800 bg-[#090b10] p-4">
              <span className="text-xs font-semibold text-slate-300">
                Build Multi-Page Fix Pack
              </span>
              <button
                type="button"
                disabled={crawling}
                onClick={() => void handleCrawlAndBuild()}
                className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-500 px-3.5 py-2 text-xs font-bold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50"
              >
                {crawling ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Crawling {crawlProgress.done}/{crawlProgress.total}...
                  </>
                ) : (
                  <>
                    <Layers className="h-4 w-4" /> Crawl {effectiveLimit} Pages &amp; Generate
                  </>
                )}
              </button>
            </div>
          </div>

          {crawlError && (
            <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-300">
              {crawlError}
            </div>
          )}

          {/* Agency White-Label Controls */}
          {license.whiteLabel && (
            <div className="rounded-xl border border-cyan-500/30 bg-cyan-950/15 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
                  Agency White-Label PDF &amp; Report Branding
                </span>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-400 px-3 py-1.5 text-xs font-bold text-slate-950 transition hover:bg-cyan-300"
                >
                  <Printer className="h-3.5 w-3.5" /> Print / Save White-Label PDF
                </button>
              </div>
              <div className="mt-3 grid gap-3 sm:grid-cols-4">
                <input
                  id="wl-agency-name"
                  name="agencyName"
                  aria-label="Agency name"
                  type="text"
                  value={whiteLabel.agencyName ?? ""}
                  onChange={(e) =>
                    onWhiteLabelChange({ ...whiteLabel, agencyName: e.target.value })
                  }
                  placeholder="Your Agency Name"
                  className="rounded-lg border border-slate-700 bg-[#090b10] px-3 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                />
                <input
                  id="wl-agency-website"
                  name="agencyWebsite"
                  aria-label="Agency website"
                  type="text"
                  value={whiteLabel.agencyWebsite ?? ""}
                  onChange={(e) =>
                    onWhiteLabelChange({ ...whiteLabel, agencyWebsite: e.target.value })
                  }
                  placeholder="agency.com"
                  className="rounded-lg border border-slate-700 bg-[#090b10] px-3 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                />
                <input
                  id="wl-client-name"
                  name="clientName"
                  aria-label="Client name"
                  type="text"
                  value={whiteLabel.clientName ?? ""}
                  onChange={(e) =>
                    onWhiteLabelChange({ ...whiteLabel, clientName: e.target.value })
                  }
                  placeholder={`Client (${report.domain})`}
                  className="rounded-lg border border-slate-700 bg-[#090b10] px-3 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                />
                <label htmlFor="wl-accent-color" className="flex items-center gap-2 rounded-lg border border-slate-700 bg-[#090b10] px-3 py-1.5 text-xs text-slate-300">
                  <span>Accent</span>
                  <input
                    id="wl-accent-color"
                    name="accentColor"
                    type="color"
                    value={whiteLabel.accentColor || "#059669"}
                    onChange={(e) =>
                      onWhiteLabelChange({ ...whiteLabel, accentColor: e.target.value })
                    }
                    className="h-5 w-8 cursor-pointer rounded border-0 bg-transparent"
                  />
                </label>
              </div>
            </div>
          )}

          {/* File Inspector & Download */}
          {fixPack && (
            <div className="rounded-xl border border-slate-800 bg-[#090b10]">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 px-4 py-3">
                <div className="flex flex-wrap gap-1.5">
                  {FILE_TABS.map((tab) => (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setActiveFile(tab.key)}
                      className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-mono text-xs transition ${
                        activeFile === tab.key
                          ? "bg-emerald-500/20 text-emerald-300"
                          : "text-slate-400 hover:bg-slate-800 hover:text-slate-200"
                      }`}
                    >
                      <FileCode2 className="h-3 w-3" /> {tab.label}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => copyText(activeFile, fixPack[activeFile])}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:border-slate-500"
                  >
                    {copiedId === activeFile ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-400" /> Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" /> Copy
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadZip}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-1.5 text-xs font-bold text-slate-950 transition hover:bg-emerald-400"
                  >
                    <Download className="h-3.5 w-3.5" /> Download Fix Pack (.zip)
                  </button>
                </div>
              </div>
              <pre className="max-h-96 overflow-auto p-4 font-mono text-xs leading-relaxed text-slate-300">
                {fixPack[activeFile]}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
