import { useEffect, useState, type FormEvent } from "react";
import type {
  AuditReport,
  CheckStatus,
  CrawledPageSummary,
  LicenseStatus,
  WhiteLabelConfig
} from "@citepack/engine";
import {
  AlertTriangle,
  ArrowRight,
  Bot,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  FileText,
  Globe,
  KeyRound,
  Link2,
  Loader2,
  PackageCheck,
  ShieldAlert,
  Sparkles,
  Terminal,
  XCircle
} from "lucide-react";
import { FixPackStudio, type RuntimeConfig } from "./components/FixPackStudio";
import { ScoreRing } from "./components/ScoreRing";
import { WhiteLabelPrintView } from "./components/WhiteLabelPrintView";
import { CLIENT_ROUTES } from "./seo-routes";

type ResultTab = "checks" | "bots" | "crawler" | "fixpack";

const SAMPLE_URLS = [
  { label: "llmstxt.org", url: "https://llmstxt.org" },
  { label: "hono.dev", url: "https://hono.dev" },
  { label: "example.com", url: "https://example.com" }
];

const LICENSE_STORAGE_KEY = "citepack_license_key_v1";

export function App() {
  const pathname = typeof window !== "undefined" ? window.location.pathname : "/";
  const routeCopy = CLIENT_ROUTES[pathname] ?? CLIENT_ROUTES["/"]!;

  const [config, setConfig] = useState<RuntimeConfig>({
    brand: "CitePack",
    makerCheckoutUrl: "https://polar.sh",
    agencyCheckoutUrl: "https://polar.sh",
    demoMode: false,
    polarConfigured: false
  });

  const [urlInput, setUrlInput] = useState("");
  const [auditing, setAuditing] = useState(false);
  const [auditError, setAuditError] = useState<string | null>(null);
  const [report, setReport] = useState<AuditReport | null>(null);
  const [activeTab, setActiveTab] = useState<ResultTab>(routeCopy.defaultTab ?? "checks");
  const [statusFilter, setStatusFilter] = useState<"all" | CheckStatus>("all");

  const [licenseKey, setLicenseKey] = useState("");
  const [license, setLicense] = useState<LicenseStatus | null>(null);
  const [validatingLicense, setValidatingLicense] = useState(false);
  const [licenseError, setLicenseError] = useState<string | null>(null);

  const [crawledPages, setCrawledPages] = useState<CrawledPageSummary[]>([]);
  const [whiteLabel, setWhiteLabel] = useState<WhiteLabelConfig>({
    agencyName: "",
    agencyWebsite: "",
    clientName: "",
    accentColor: "#059669"
  });
  const [copiedBadge, setCopiedBadge] = useState<string | null>(null);

  const validateLicenseKey = async (rawKey: string) => {
    const trimmed = rawKey.trim();
    if (!trimmed) return;
    setValidatingLicense(true);
    setLicenseError(null);
    try {
      const res = await fetch("/api/license/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: trimmed })
      });
      const data = (await res.json()) as LicenseStatus;
      if (!res.ok || !data.valid) {
        setLicense(null);
        setLicenseError(data.message || "License key could not be verified.");
        return;
      }
      setLicenseKey(trimmed);
      setLicense(data);
      localStorage.setItem(LICENSE_STORAGE_KEY, trimmed);
    } catch {
      setLicenseError("Network error while validating license key.");
    } finally {
      setValidatingLicense(false);
    }
  };

  useEffect(() => {
    fetch("/api/config")
      .then((r) => (r.ok ? r.json() : null))
      .then((data: RuntimeConfig | null) => {
        if (data) setConfig(data);
      })
      .catch(() => {});

    const savedKey = localStorage.getItem(LICENSE_STORAGE_KEY);
    if (savedKey) {
      setLicenseKey(savedKey);
      void validateLicenseKey(savedKey);
    }

    // Support direct shareable audit deep links: /?url=https://target.com
    const params = new URLSearchParams(window.location.search);
    const initialUrl = params.get("url");
    if (initialUrl && initialUrl.trim()) {
      void runAudit(initialUrl.trim());
    }
  }, []);

  const runAudit = async (target: string) => {
    const clean = target.trim();
    if (!clean) return;
    setUrlInput(clean);
    setAuditing(true);
    setAuditError(null);
    setCrawledPages([]);
    try {
      const res = await fetch("/api/audit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: clean })
      });
      const data = (await res.json()) as AuditReport & { error?: string };
      if (!res.ok) {
        throw new Error(data.error || `Audit failed (HTTP ${res.status})`);
      }
      setReport(data);
      setStatusFilter("all");
      if (routeCopy.defaultTab) {
        setActiveTab(routeCopy.defaultTab);
      }
      // Keep browser URL shareable for 1-click outreach / team sharing
      if (typeof window !== "undefined") {
        const next = new URL(window.location.href);
        next.searchParams.set("url", data.targetUrl);
        window.history.replaceState({}, "", next.toString());
      }
    } catch (err) {
      setAuditError(err instanceof Error ? err.message : "Unable to audit URL.");
    } finally {
      setAuditing(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void runAudit(urlInput);
  };

  const origin = typeof window !== "undefined" ? window.location.origin : "https://citepack.dev";
  const badgeUrl = report
    ? `${origin}/api/badge.svg?domain=${encodeURIComponent(report.domain)}&score=${report.score}`
    : "";
  const badgeMarkdown = report
    ? `[![CitePack AI-Ready ${report.score}/100](${badgeUrl})](${origin})`
    : "";

  const copySnippet = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedBadge(id);
      setTimeout(() => setCopiedBadge(null), 1800);
    } catch {
      // ignore
    }
  };

  const filteredChecks = report
    ? report.checks.filter((c) => statusFilter === "all" || c.status === statusFilter)
    : [];

  return (
    <div className="min-h-screen bg-[#090b10] text-slate-100">
      {/* White-Label Printable PDF DOM (hidden on screen, shown on print) */}
      {report && (
        <WhiteLabelPrintView
          report={report}
          crawledPages={crawledPages}
          whiteLabel={whiteLabel}
        />
      )}

      {/* Main Interactive App */}
      <div className="no-print">
        {/* Top Navigation */}
        <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#090b10]/85 backdrop-blur-md">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
            <a href="/" className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-emerald-400">
                <PackageCheck className="h-4.5 w-4.5" />
              </div>
              <span className="text-base font-bold tracking-tight text-white">
                Cite<span className="text-emerald-400">Pack</span>
              </span>
            </a>

            <nav className="hidden items-center gap-6 text-xs font-medium text-slate-400 md:flex">
              <a href="/llms-txt-generator" className="transition hover:text-white">
                llms.txt Generator
              </a>
              <a href="/ai-robots-txt-checker" className="transition hover:text-white">
                AI Robots Checker
              </a>
              <a href="/geo-audit" className="transition hover:text-white">
                GEO Audit
              </a>
              <a href="#pricing" className="transition hover:text-white">
                Pricing
              </a>
              <a href="#cli" className="transition hover:text-white">
                CLI
              </a>
            </nav>

            <div className="flex items-center gap-2.5">
              {license?.valid ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/10 px-3 py-1 font-mono text-xs font-semibold text-emerald-300 capitalize">
                  <KeyRound className="h-3 w-3" /> {license.tier} Pass
                </span>
              ) : (
                <a
                  href="#pricing"
                  className="rounded-lg bg-emerald-500 px-3.5 py-1.5 text-xs font-bold text-slate-950 transition hover:bg-emerald-400"
                >
                  Lifetime Pass $29
                </a>
              )}
            </div>
          </div>
        </header>

        {/* Hero & Instant Auditor */}
        <section className="relative overflow-hidden border-b border-slate-800/70">
          <div
            className="pointer-events-none absolute inset-0 opacity-40"
            style={{
              backgroundImage:
                "radial-gradient(ellipse 60% 50% at 50% -10%, rgba(16, 185, 129, 0.22), transparent 70%)"
            }}
          />
          <div className="relative mx-auto max-w-4xl px-4 py-14 text-center sm:px-6 sm:py-20">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-1 text-xs font-medium text-emerald-300">
              <Sparkles className="h-3.5 w-3.5" /> {routeCopy.badge}
            </div>
            <h1 className="mt-5 text-3xl font-extrabold tracking-tight text-white sm:text-5xl sm:leading-[1.12]">
              {routeCopy.headline}
            </h1>
            <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-slate-400 sm:text-base">
              {routeCopy.subheadline}
            </p>

            {/* Instant Audit Form */}
            <form
              onSubmit={handleSubmit}
              className="mx-auto mt-8 flex max-w-2xl flex-col gap-2.5 rounded-2xl border border-slate-700/80 bg-[#111622] p-2 shadow-2xl shadow-emerald-950/20 sm:flex-row"
            >
              <div className="flex flex-1 items-center gap-2.5 px-3">
                <Globe className="h-4.5 w-4.5 shrink-0 text-slate-500" />
                <input
                  id="audit-url-input"
                  name="url"
                  type="text"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder="https://yoursite.com"
                  aria-label="Website URL to audit"
                  className="w-full bg-transparent py-2.5 font-mono text-sm text-white placeholder:text-slate-500 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={auditing || !urlInput.trim()}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-6 py-3 text-sm font-bold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50"
              >
                {auditing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Auditing...
                  </>
                ) : (
                  <>
                    Run Free Audit <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </form>

            {/* Quick Sample Buttons */}
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-xs text-slate-500">
              <span>Try instant sample:</span>
              {SAMPLE_URLS.map((s) => (
                <button
                  key={s.url}
                  type="button"
                  disabled={auditing}
                  onClick={() => void runAudit(s.url)}
                  className="rounded-md border border-slate-800 bg-[#111622] px-2.5 py-1 font-mono text-xs text-slate-300 transition hover:border-emerald-500/40 hover:text-emerald-300"
                >
                  {s.label}
                </button>
              ))}
            </div>

            {auditError && (
              <div className="mx-auto mt-5 flex max-w-2xl items-center gap-2.5 rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-left text-xs text-rose-200">
                <ShieldAlert className="h-4 w-4 shrink-0 text-rose-400" />
                <span>{auditError}</span>
              </div>
            )}
          </div>
        </section>

        {/* Live Audit Result Workspace */}
        {report && (
          <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
            {/* Score Summary Banner */}
            <div className="rounded-2xl border border-slate-800 bg-[#111622] p-6">
              <div className="flex flex-col gap-6 lg:flex-row lg:items-center">
                <ScoreRing score={report.score} grade={report.grade} />

                <div className="flex-1 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <h2 className="font-mono text-lg font-bold text-white">
                          {report.domain}
                        </h2>
                        <span className="rounded border border-slate-700 bg-slate-900 px-2 py-0.5 font-mono text-[11px] text-slate-400">
                          HTTP {report.page.statusCode}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-400">
                        Audited {report.targetUrl} • {report.discoveredUrls.length} URL(s) discovered
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          copySnippet(
                            "share-link",
                            `${origin}/?url=${encodeURIComponent(report.targetUrl)}`
                          )
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-200 transition hover:border-emerald-500/50 hover:text-white"
                      >
                        {copiedBadge === "share-link" ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-400" /> Link Copied
                          </>
                        ) : (
                          <>
                            <Link2 className="h-3.5 w-3.5" /> Share Report Link
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveTab("fixpack")}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-emerald-400"
                      >
                        <PackageCheck className="h-4 w-4" /> Get Deploy-Ready Fix Pack
                      </button>
                    </div>
                  </div>

                  {/* 4 Category Progress Bars */}
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    {report.categories.map((cat) => (
                      <div
                        key={cat.category}
                        className="rounded-xl border border-slate-800/90 bg-[#090b10] p-3"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-slate-300">{cat.label}</span>
                          <span className="font-mono font-bold text-white">
                            {cat.score}/{cat.maxScore}
                          </span>
                        </div>
                        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                          <div
                            className={`h-full rounded-full ${
                              cat.percentage >= 80
                                ? "bg-emerald-500"
                                : cat.percentage >= 50
                                  ? "bg-amber-400"
                                  : "bg-rose-500"
                            }`}
                            style={{ width: `${cat.percentage}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Result Navigation Tabs */}
            <div className="mt-6 flex flex-wrap gap-2 border-b border-slate-800 pb-3">
              {[
                { id: "checks" as const, label: "15-Point Checklist", icon: CheckCircle2 },
                {
                  id: "bots" as const,
                  label: `AI Crawlers (${9 - report.robots.searchBotsBlocked.length - report.robots.trainingBotsBlocked.length}/9 Allowed)`,
                  icon: Bot
                },
                { id: "crawler" as const, label: "AI Crawler View", icon: Eye },
                { id: "fixpack" as const, label: "Fix Pack & PDF Studio", icon: FileText }
              ].map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition ${
                      active
                        ? "bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/40"
                        : "text-slate-400 hover:bg-slate-800/70 hover:text-slate-200"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" /> {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Tab 1: 15-Point Checklist */}
            {activeTab === "checks" && (
              <div className="mt-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex gap-1.5">
                    {(["all", "fail", "warn", "pass"] as const).map((f) => {
                      const count =
                        f === "all"
                          ? report.checks.length
                          : report.checks.filter((c) => c.status === f).length;
                      return (
                        <button
                          key={f}
                          type="button"
                          onClick={() => setStatusFilter(f)}
                          className={`rounded-lg border px-3 py-1 text-xs font-medium capitalize transition ${
                            statusFilter === f
                              ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-300"
                              : "border-slate-800 bg-[#111622] text-slate-400 hover:text-white"
                          }`}
                        >
                          {f} ({count})
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid gap-3">
                  {filteredChecks.map((check) => (
                    <div
                      key={check.id}
                      className="rounded-xl border border-slate-800/90 bg-[#111622] p-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="flex items-start gap-3">
                          {check.status === "pass" ? (
                            <CheckCircle2 className="mt-0.5 h-4.5 w-4.5 shrink-0 text-emerald-400" />
                          ) : check.status === "warn" ? (
                            <AlertTriangle className="mt-0.5 h-4.5 w-4.5 shrink-0 text-amber-400" />
                          ) : (
                            <XCircle className="mt-0.5 h-4.5 w-4.5 shrink-0 text-rose-400" />
                          )}
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="text-sm font-semibold text-white">
                                {check.title}
                              </h3>
                              {check.evidence && (
                                <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-[11px] text-slate-300">
                                  {check.evidence}
                                </span>
                              )}
                            </div>
                            <p className="mt-1 text-xs text-slate-300">{check.summary}</p>
                            {check.status !== "pass" && (
                              <p className="mt-1.5 text-xs text-emerald-300/90">
                                Fix: {check.recommendation}
                              </p>
                            )}
                          </div>
                        </div>
                        <span className="font-mono text-xs font-bold text-slate-300">
                          {check.score}/{check.maxScore} pts
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Tab 2: AI Crawler Matrix */}
            {activeTab === "bots" && (
              <div className="mt-6 space-y-5">
                <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-[#111622]">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-800 bg-[#0d111b] text-slate-400">
                      <tr>
                        <th className="px-4 py-3 font-semibold">AI Crawler</th>
                        <th className="px-4 py-3 font-semibold">Vendor</th>
                        <th className="px-4 py-3 font-semibold">Role</th>
                        <th className="px-4 py-3 font-semibold">Access</th>
                        <th className="px-4 py-3 font-semibold">Matched RFC 9309 Rule</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/80">
                      {report.robots.bots.map((bot) => (
                        <tr key={bot.bot}>
                          <td className="px-4 py-3 font-mono font-semibold text-white">
                            {bot.bot}
                          </td>
                          <td className="px-4 py-3 text-slate-300">{bot.vendor}</td>
                          <td className="px-4 py-3">
                            <span
                              className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                                bot.role === "search"
                                  ? "bg-cyan-500/15 text-cyan-300"
                                  : "bg-slate-800 text-slate-300"
                              }`}
                            >
                              {bot.role === "search" ? "Search / Citation" : "Model Training"}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            {bot.allowed ? (
                              <span className="inline-flex items-center gap-1 font-semibold text-emerald-400">
                                <CheckCircle2 className="h-3.5 w-3.5" /> Allowed
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 font-semibold text-rose-400">
                                <XCircle className="h-3.5 w-3.5" /> Blocked
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 font-mono text-slate-400">
                            {bot.matchedRule} (group: {bot.userAgentGroup})
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {report.robots.rawText && (
                  <div className="rounded-2xl border border-slate-800 bg-[#111622] p-4">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Fetched /robots.txt Preview
                    </h3>
                    <pre className="mt-3 max-h-64 overflow-auto rounded-xl bg-[#090b10] p-4 font-mono text-xs text-slate-300">
                      {report.robots.rawText}
                    </pre>
                  </div>
                )}
              </div>
            )}

            {/* Tab 3: AI Crawler View */}
            {activeTab === "crawler" && (
              <div className="mt-6 space-y-5">
                {report.page.isLikelyJsShell && (
                  <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-xs text-rose-200">
                    <strong className="font-semibold">JS-Shell Warning:</strong> Non-JS AI crawlers see an almost empty page ({report.page.wordCount} words). Signals: {report.page.jsShellSignals.join("; ")}.
                  </div>
                )}

                <div className="grid gap-3 sm:grid-cols-4">
                  <div className="rounded-xl border border-slate-800 bg-[#111622] p-4">
                    <div className="text-xs text-slate-400">Raw HTML Size</div>
                    <div className="mt-1 font-mono text-lg font-bold text-white">
                      {(report.page.rawHtmlBytes / 1024).toFixed(1)} KB
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-800 bg-[#111622] p-4">
                    <div className="text-xs text-slate-400">Visible SSR Words</div>
                    <div className="mt-1 font-mono text-lg font-bold text-emerald-400">
                      {report.page.wordCount.toLocaleString()}
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-800 bg-[#111622] p-4">
                    <div className="text-xs text-slate-400">Est. LLM Tokens</div>
                    <div className="mt-1 font-mono text-lg font-bold text-cyan-300">
                      ~{report.page.estimatedTokens.toLocaleString()}
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-800 bg-[#111622] p-4">
                    <div className="text-xs text-slate-400">Signal-to-Noise</div>
                    <div className="mt-1 font-mono text-lg font-bold text-white">
                      {(report.page.signalToNoiseRatio * 100).toFixed(1)}%
                    </div>
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-800 bg-[#111622] p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-white">
                        Exact Clean Markdown Extracted for LLM Agents
                      </h3>
                      <p className="text-xs text-slate-400">
                        Schema.org JSON-LD types detected:{" "}
                        <span className="font-mono text-emerald-300">
                          {report.page.jsonLd.types.length > 0
                            ? report.page.jsonLd.types.join(", ")
                            : "None"}
                        </span>
                      </p>
                    </div>
                  </div>
                  <pre className="mt-4 max-h-[460px] overflow-auto whitespace-pre-wrap rounded-xl border border-slate-800 bg-[#090b10] p-4 font-mono text-xs leading-relaxed text-slate-300">
                    {report.page.markdown || "(No readable non-JS text extracted from HTML)"}
                  </pre>
                </div>
              </div>
            )}

            {/* Tab 4: Fix Pack & PDF Studio */}
            {activeTab === "fixpack" && (
              <div className="mt-6">
                <FixPackStudio
                  report={report}
                  config={config}
                  license={license}
                  licenseKey={licenseKey}
                  onValidateLicense={validateLicenseKey}
                  onClearLicense={() => {
                    localStorage.removeItem(LICENSE_STORAGE_KEY);
                    setLicense(null);
                    setLicenseKey("");
                  }}
                  validatingLicense={validatingLicense}
                  licenseError={licenseError}
                  crawledPages={crawledPages}
                  onCrawledPagesChange={setCrawledPages}
                  whiteLabel={whiteLabel}
                  onWhiteLabelChange={setWhiteLabel}
                />
              </div>
            )}

            {/* Shareable Viral Badge Strip */}
            <div className="mt-8 flex flex-col items-start justify-between gap-4 rounded-2xl border border-slate-800 bg-[#111622] p-5 sm:flex-row sm:items-center">
              <div className="space-y-1.5">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Embed Verified AI-Ready Badge (README / Footer)
                </span>
                <div>
                  <img
                    src={badgeUrl}
                    alt={`CitePack AI-Ready ${report.score}/100`}
                    className="h-6"
                  />
                </div>
              </div>
              <button
                type="button"
                onClick={() => copySnippet("badge", badgeMarkdown)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#090b10] px-3.5 py-2 font-mono text-xs text-slate-200 transition hover:border-emerald-500/50"
              >
                {copiedBadge === "badge" ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" /> Copied Markdown
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" /> Copy Badge Markdown
                  </>
                )}
              </button>
            </div>
          </main>
        )}

        {/* Pricing Section */}
        <section id="pricing" className="border-t border-slate-800/80 py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="text-center">
              <span className="text-xs font-semibold uppercase tracking-widest text-emerald-400">
                One-Time Pricing • Zero Subscriptions
              </span>
              <h2 className="mt-2 text-2xl font-bold text-white sm:text-3xl">
                Pay once. Fix unlimited sites forever.
              </h2>
              <p className="mt-2 text-sm text-slate-400">
                Global checkout &amp; VAT handled securely by Polar.sh (Merchant of Record). Instant license key delivery.
              </p>
            </div>

            <div className="mt-10 grid gap-5 md:grid-cols-3">
              <div className="rounded-2xl border border-slate-800 bg-[#111622] p-6">
                <h3 className="text-base font-bold text-white">Free Auditor</h3>
                <div className="mt-2 font-mono text-3xl font-extrabold text-white">$0</div>
                <p className="mt-1 text-xs text-slate-400">No signup or credit card</p>
                <ul className="mt-5 space-y-2.5 text-xs text-slate-300">
                  <li>✓ Unlimited single-page 15-point GEO audits</li>
                  <li>✓ 9 AI Crawler robots.txt matrix</li>
                  <li>✓ Raw AI Crawler Markdown preview</li>
                  <li>✓ Open-source <code>npx citepack check</code> CI gate</li>
                </ul>
              </div>

              <div className="relative rounded-2xl border border-emerald-500/50 bg-gradient-to-b from-emerald-950/30 to-[#111622] p-6">
                <span className="absolute -top-3 right-5 rounded-full bg-emerald-500 px-2.5 py-0.5 text-[11px] font-bold text-slate-950">
                  Most Popular
                </span>
                <h3 className="text-base font-bold text-white">Maker Lifetime Pass</h3>
                <div className="mt-2 flex items-baseline gap-1.5">
                  <span className="font-mono text-3xl font-extrabold text-emerald-400">$29</span>
                  <span className="text-xs text-slate-400">one-time</span>
                </div>
                <p className="mt-1 text-xs text-slate-400">For indie SaaS &amp; docs teams</p>
                <ul className="mt-5 space-y-2.5 text-xs text-slate-200">
                  <li>✓ Up to 50-page sitemap crawl per site</li>
                  <li>✓ 1-click ZIP Fix Pack (6 production files)</li>
                  <li>✓ AI-tuned <code>robots.txt</code> &amp; <code>schema.jsonld</code></li>
                  <li>✓ Unlock <code>npx citepack generate</code> CLI</li>
                </ul>
                <a
                  href={config.makerCheckoutUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-6 inline-flex w-full items-center justify-center rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-bold text-slate-950 transition hover:bg-emerald-400"
                >
                  Buy Maker Pass — $29
                </a>
              </div>

              <div className="rounded-2xl border border-cyan-500/40 bg-[#111622] p-6">
                <h3 className="text-base font-bold text-white">Agency Lifetime Pass</h3>
                <div className="mt-2 flex items-baseline gap-1.5">
                  <span className="font-mono text-3xl font-extrabold text-cyan-300">$79</span>
                  <span className="text-xs text-slate-400">one-time</span>
                </div>
                <p className="mt-1 text-xs text-slate-400">For web &amp; SEO agencies</p>
                <ul className="mt-5 space-y-2.5 text-xs text-slate-200">
                  <li>✓ Up to 200-page crawl for deep docs &amp; stores</li>
                  <li>✓ Custom-branded White-Label PDF Audit Reports</li>
                  <li>✓ Resell AI Search audits to unlimited clients</li>
                  <li>✓ All Maker Lifetime features included</li>
                </ul>
                <a
                  href={config.agencyCheckoutUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-6 inline-flex w-full items-center justify-center rounded-xl border border-cyan-400/50 bg-cyan-500/15 px-4 py-2.5 text-xs font-bold text-cyan-200 transition hover:bg-cyan-500/25"
                >
                  Buy Agency Pass — $79
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* Open-Source CLI & CI Gate Section */}
        <section id="cli" className="border-t border-slate-800/80 bg-[#0c101a]/60 py-14">
          <div className="mx-auto max-w-4xl px-4 sm:px-6">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-emerald-400">
              <Terminal className="h-4 w-4" /> Open-Source CLI &amp; GitHub Action
            </div>
            <h2 className="mt-2 text-2xl font-bold text-white">
              Prevent AI search regressions on every deploy
            </h2>
            <p className="mt-1.5 text-sm text-slate-400">
              Run CitePack locally or inside CI/CD so an accidental middleware rewrite or wildcard{" "}
              <code>robots.txt</code> rule never ships to production.
            </p>
            <div className="mt-5 rounded-2xl border border-slate-800 bg-[#090b10] p-5 font-mono text-xs leading-relaxed text-slate-300">
              <div className="text-slate-500"># 1. Free CI compliance gate (exits 1 if score &lt; 85)</div>
              <div className="text-emerald-300">npx citepack check https://yoursite.com --min-score 85</div>
              <div className="mt-4 text-slate-500"># 2. Generate deploy-ready Fix Pack directly into ./public (Maker/Agency Key)</div>
              <div className="text-cyan-300">npx citepack generate https://yoursite.com --key $CITEPACK_KEY --out ./public</div>
            </div>
          </div>
        </section>

        {/* Footer with Programmatic SEO Links */}
        <footer className="border-t border-slate-800/80 py-10 text-xs text-slate-500">
          <div className="mx-auto flex max-w-6xl flex-col justify-between gap-6 px-4 sm:flex-row sm:px-6">
            <div>
              <div className="font-bold text-slate-200">CitePack</div>
              <p className="mt-1 max-w-xs">
                Deterministic GEO / AEO &amp; <code>llms.txt</code> readiness auditor. Zero LLM API overhead.
              </p>
            </div>
            <div className="flex flex-wrap gap-x-6 gap-y-2">
              <a href="/llms-txt-generator" className="hover:text-slate-300">llms.txt Generator</a>
              <a href="/ai-robots-txt-checker" className="hover:text-slate-300">AI Robots Checker</a>
              <a href="/geo-audit" className="hover:text-slate-300">GEO Audit</a>
              <a href="/guides/nextjs" className="hover:text-slate-300">Next.js Guide</a>
              <a href="/guides/shopify" className="hover:text-slate-300">Shopify Guide</a>
              <a href="/guides/webflow" className="hover:text-slate-300">Webflow Guide</a>
              <a href="/guides/astro" className="hover:text-slate-300">Astro Guide</a>
              <a href="/llms.txt" className="font-mono text-emerald-400/80 hover:text-emerald-300">/llms.txt</a>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
