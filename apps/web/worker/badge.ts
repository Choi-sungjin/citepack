function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function renderScoreBadgeSvg(params: {
  label?: string;
  score: number;
  grade: string;
}): string {
  const safeScore = Math.max(0, Math.min(100, Math.round(params.score)));
  const label = escapeXml((params.label || "CitePack AI-Ready").slice(0, 28));
  const value = escapeXml(`${safeScore}/100 (${params.grade})`);

  const color =
    safeScore >= 85
      ? "#10b981"
      : safeScore >= 70
        ? "#06b6d4"
        : safeScore >= 50
          ? "#f59e0b"
          : "#ef4444";

  const leftWidth = Math.max(108, label.length * 6.8 + 18);
  const rightWidth = Math.max(88, value.length * 6.8 + 18);
  const totalWidth = Math.round(leftWidth + rightWidth);
  const leftMid = Math.round(leftWidth / 2);
  const rightMid = Math.round(leftWidth + rightWidth / 2);

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${totalWidth}" height="24" role="img" aria-label="${label}: ${value}">
  <linearGradient id="s" x2="0" y2="100%">
    <stop offset="0" stop-color="#fff" stop-opacity=".08"/>
    <stop offset="1" stop-opacity=".15"/>
  </linearGradient>
  <clipPath id="r">
    <rect width="${totalWidth}" height="24" rx="5" fill="#fff"/>
  </clipPath>
  <g clip-path="url(#r)">
    <rect width="${leftWidth}" height="24" fill="#0f172a"/>
    <rect x="${leftWidth}" width="${rightWidth}" height="24" fill="${color}"/>
    <rect width="${totalWidth}" height="24" fill="url(#s)"/>
  </g>
  <g fill="#fff" text-anchor="middle" font-family="ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace" font-size="11" font-weight="600">
    <text x="${leftMid}" y="16">${label}</text>
    <text x="${rightMid}" y="16">${value}</text>
  </g>
</svg>`;
}
