import type { LetterGrade } from "@citepack/engine";

interface ScoreRingProps {
  score: number;
  grade: LetterGrade;
}

export function ScoreRing({ score, grade }: ScoreRingProps) {
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, score));
  const dashOffset = circumference - (clamped / 100) * circumference;

  const strokeColor =
    clamped >= 85
      ? "#10b981"
      : clamped >= 70
        ? "#22d3ee"
        : clamped >= 50
          ? "#f59e0b"
          : "#f43f5e";

  const gradeBadgeClass =
    clamped >= 85
      ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
      : clamped >= 70
        ? "bg-cyan-500/15 text-cyan-300 border-cyan-500/30"
        : clamped >= 50
          ? "bg-amber-500/15 text-amber-300 border-amber-500/30"
          : "bg-rose-500/15 text-rose-300 border-rose-500/30";

  return (
    <div className="relative flex h-36 w-36 shrink-0 items-center justify-center">
      <svg className="h-36 w-36 -rotate-90" viewBox="0 0 128 128" aria-label={`Score ${clamped} out of 100`}>
        <circle
          cx="64"
          cy="64"
          r={radius}
          fill="none"
          stroke="rgba(148, 163, 184, 0.14)"
          strokeWidth="10"
        />
        <circle
          cx="64"
          cy="64"
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          className="transition-all duration-700 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-mono text-3xl font-bold tracking-tight text-white">
          {clamped}
        </span>
        <span className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
          / 100
        </span>
        <span
          className={`mt-1 rounded-full border px-2 py-0.5 font-mono text-[11px] font-semibold ${gradeBadgeClass}`}
        >
          Grade {grade}
        </span>
      </div>
    </div>
  );
}
