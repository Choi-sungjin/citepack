import type { AuditReport, CrawledPageSummary, WhiteLabelConfig } from "@citepack/engine";

interface WhiteLabelPrintViewProps {
  report: AuditReport;
  crawledPages: CrawledPageSummary[];
  whiteLabel: WhiteLabelConfig;
}

export function WhiteLabelPrintView({
  report,
  crawledPages,
  whiteLabel
}: WhiteLabelPrintViewProps) {
  const accent = whiteLabel.accentColor || "#059669";
  const agencyName = whiteLabel.agencyName?.trim() || "CitePack Technical Audit";
  const clientName = whiteLabel.clientName?.trim() || report.domain;

  return (
    <div className="print-only bg-white text-slate-900">
      <div
        className="mb-6 border-b-4 pb-4"
        style={{ borderColor: accent }}
      >
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-slate-500">
              {agencyName}
              {whiteLabel.agencyWebsite ? ` • ${whiteLabel.agencyWebsite}` : ""}
            </p>
            <h1 className="mt-1 text-2xl font-bold text-slate-900">
              AI Search &amp; GEO Readiness Audit Report
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Prepared for <strong>{clientName}</strong> ({report.targetUrl}) •{" "}
              {report.auditedAt.slice(0, 10)}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 px-4 py-2 text-right">
            <div className="font-mono text-3xl font-bold" style={{ color: accent }}>
              {report.score}/100
            </div>
            <div className="text-xs font-semibold text-slate-600">
              Grade {report.grade}
            </div>
          </div>
        </div>
      </div>

      <section className="mb-6">
        <h2 className="mb-2 text-sm font-bold uppercase tracking-wider text-slate-700">
          Executive Category Scorecard
        </h2>
        <div className="grid grid-cols-4 gap-3">
          {report.categories.map((cat) => (
            <div key={cat.category} className="rounded border border-slate-200 p-3">
              <div className="text-xs font-medium text-slate-500">{cat.label}</div>
              <div className="mt-1 font-mono text-lg font-bold text-slate-900">
                {cat.score}/{cat.maxScore}
              </div>
              <div className="text-xs text-slate-500">{cat.percentage}% ready</div>
            </div>
          ))}
        </div>
      </section>

      <section className="mb-6">
        <h2 className="mb-2 text-sm font-bold uppercase tracking-wider text-slate-700">
          15-Point Deterministic Findings &amp; Remediation Plan
        </h2>
        <table className="w-full border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-300 text-left">
              <th className="py-1.5 pr-2">Status</th>
              <th className="py-1.5 pr-2">Check</th>
              <th className="py-1.5 pr-2">Score</th>
              <th className="py-1.5">Finding &amp; Recommended Action</th>
            </tr>
          </thead>
          <tbody>
            {report.checks.map((c) => (
              <tr key={c.id} className="border-b border-slate-200 align-top">
                <td className="py-1.5 pr-2 font-mono font-bold uppercase">
                  {c.status}
                </td>
                <td className="py-1.5 pr-2 font-semibold">{c.title}</td>
                <td className="py-1.5 pr-2 font-mono">
                  {c.score}/{c.maxScore}
                </td>
                <td className="py-1.5">
                  <div>{c.summary}</div>
                  {c.status !== "pass" && (
                    <div className="mt-0.5 text-slate-600">
                      Action: {c.recommendation}
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="mb-6">
        <h2 className="mb-2 text-sm font-bold uppercase tracking-wider text-slate-700">
          AI Crawler Access Matrix (robots.txt)
        </h2>
        <table className="w-full border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-300 text-left">
              <th className="py-1">Crawler</th>
              <th className="py-1">Vendor</th>
              <th className="py-1">Role</th>
              <th className="py-1">Status</th>
              <th className="py-1">Matched Rule</th>
            </tr>
          </thead>
          <tbody>
            {report.robots.bots.map((b) => (
              <tr key={b.bot} className="border-b border-slate-200">
                <td className="py-1 font-mono font-semibold">{b.bot}</td>
                <td className="py-1">{b.vendor}</td>
                <td className="py-1 capitalize">{b.role}</td>
                <td className="py-1 font-semibold">
                  {b.allowed ? "Allowed" : "BLOCKED"}
                </td>
                <td className="py-1 font-mono text-slate-600">{b.matchedRule}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {crawledPages.length > 0 && (
        <section>
          <h2 className="mb-2 text-sm font-bold uppercase tracking-wider text-slate-700">
            Fix Pack Coverage ({crawledPages.length} Pages Indexed)
          </h2>
          <p className="text-xs text-slate-600">
            Bundled remediation artifacts: <code>llms.txt</code>,{" "}
            <code>llms-full.txt</code>, <code>robots.txt</code>,{" "}
            <code>schema.jsonld</code>, <code>INSTALL.md</code>, and{" "}
            <code>audit-report.md</code>.
          </p>
        </section>
      )}
    </div>
  );
}
