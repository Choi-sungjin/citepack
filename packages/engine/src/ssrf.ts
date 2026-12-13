export interface SafeFetchOptions {
  timeoutMs?: number;
  maxBytes?: number;
  maxRedirects?: number;
  allowPrivate?: boolean;
  userAgent?: string;
  accept?: string;
  fetchImpl?: typeof fetch;
}

export interface SafeFetchResult {
  url: string;
  finalUrl: string;
  status: number;
  ok: boolean;
  contentType: string | null;
  body: string;
  byteLength: number;
  truncated: boolean;
}

const DEFAULT_USER_AGENT = "CitePackBot/1.0 (+https://citepack.dev; AI Search Readiness Auditor)";

export class SsrfBlockedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SsrfBlockedError";
  }
}

export function normalizeTargetUrl(rawInput: string): URL {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    throw new SsrfBlockedError("URL cannot be empty.");
  }

  let candidate = trimmed;
  if (!/^[a-zA-Z][a-zA-Z\d+\-.]*:\/\//.test(candidate)) {
    candidate = `https://${candidate}`;
  }

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    throw new SsrfBlockedError("Invalid URL syntax.");
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new SsrfBlockedError(`Blocked protocol "${parsed.protocol}". Only http and https are allowed.`);
  }

  if (parsed.username || parsed.password) {
    throw new SsrfBlockedError("URLs containing credentials are not allowed.");
  }

  parsed.hash = "";
  return parsed;
}

function parseIpv4(host: string): number[] | null {
  const parts = host.split(".");
  if (parts.length !== 4) return null;
  const nums: number[] = [];
  for (const part of parts) {
    if (!/^\d+$/.test(part)) return null;
    const n = Number(part);
    if (!Number.isInteger(n) || n < 0 || n > 255) return null;
    nums.push(n);
  }
  return nums;
}

function isPrivateIpv4(octets: number[]): boolean {
  const [a = 0, b = 0] = octets;
  if (a === 0) return true; // 0.0.0.0/8
  if (a === 10) return true; // 10.0.0.0/8
  if (a === 127) return true; // 127.0.0.0/8 loopback
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local & cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
  if (a === 192 && b === 168) return true; // 192.168.0.0/16
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
  if (a === 198 && (b === 18 || b === 19)) return true; // benchmark
  if (a >= 224) return true; // multicast & reserved
  return false;
}

function isPrivateHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase().replace(/\.$/, "");
  if (!lower) return true;

  if (
    lower === "localhost" ||
    lower.endsWith(".localhost") ||
    lower.endsWith(".local") ||
    lower.endsWith(".internal") ||
    lower.endsWith(".lan") ||
    lower.endsWith(".home.arpa") ||
    lower === "metadata.google.internal"
  ) {
    return true;
  }

  // Block raw integer / hex / octal IP tricks (e.g., 2130706433 or 0x7f000001)
  if (/^(0x[0-9a-f]+|\d+)$/i.test(lower)) {
    return true;
  }

  // Bracketed IPv6 literal
  if (lower.startsWith("[") && lower.endsWith("]")) {
    const inner = lower.slice(1, -1);
    if (
      inner === "::1" ||
      inner === "::" ||
      inner.startsWith("fe80:") ||
      inner.startsWith("fc") ||
      inner.startsWith("fd") ||
      inner.startsWith("::ffff:")
    ) {
      return true;
    }
    return false;
  }

  // Unbracketed IPv6
  if (lower.includes(":")) {
    if (
      lower === "::1" ||
      lower === "::" ||
      lower.startsWith("fe80:") ||
      lower.startsWith("fc") ||
      lower.startsWith("fd") ||
      lower.startsWith("::ffff:")
    ) {
      return true;
    }
    return false;
  }

  const ipv4 = parseIpv4(lower);
  if (ipv4) {
    return isPrivateIpv4(ipv4);
  }

  // Require at least one dot for public DNS hostnames
  if (!lower.includes(".")) {
    return true;
  }

  return false;
}

export function assertSafePublicUrl(
  url: URL,
  options: { allowPrivate?: boolean } = {}
): void {
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new SsrfBlockedError(`Blocked protocol "${url.protocol}".`);
  }
  if (url.username || url.password) {
    throw new SsrfBlockedError("Blocked URL with embedded credentials.");
  }
  if (!options.allowPrivate && isPrivateHostname(url.hostname)) {
    throw new SsrfBlockedError(`Blocked private or internal host "${url.hostname}".`);
  }
}

async function readBodyWithLimit(
  response: Response,
  maxBytes: number
): Promise<{ text: string; byteLength: number; truncated: boolean }> {
  if (!response.body) {
    const text = await response.text();
    const bytes = new TextEncoder().encode(text);
    if (bytes.byteLength <= maxBytes) {
      return { text, byteLength: bytes.byteLength, truncated: false };
    }
    const sliced = bytes.slice(0, maxBytes);
    return {
      text: new TextDecoder("utf-8", { fatal: false }).decode(sliced),
      byteLength: sliced.byteLength,
      truncated: true
    };
  }

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  let truncated = false;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      if (total + value.byteLength > maxBytes) {
        const remaining = maxBytes - total;
        if (remaining > 0) {
          chunks.push(value.slice(0, remaining));
          total += remaining;
        }
        truncated = true;
        await reader.cancel().catch(() => {});
        break;
      }
      chunks.push(value);
      total += value.byteLength;
    }
  } finally {
    reader.releaseLock();
  }

  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return {
    text: new TextDecoder("utf-8", { fatal: false }).decode(merged),
    byteLength: total,
    truncated
  };
}

export async function safeFetch(
  rawUrl: string,
  options: SafeFetchOptions = {}
): Promise<SafeFetchResult> {
  const timeoutMs = options.timeoutMs ?? 6000;
  const maxBytes = options.maxBytes ?? 2 * 1024 * 1024;
  const maxRedirects = options.maxRedirects ?? 3;
  const fetchFn = options.fetchImpl ?? fetch;

  let currentUrl = normalizeTargetUrl(rawUrl);
  assertSafePublicUrl(currentUrl, { allowPrivate: options.allowPrivate });

  for (let hop = 0; hop <= maxRedirects; hop++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetchFn(currentUrl.toString(), {
        method: "GET",
        redirect: "manual",
        signal: controller.signal,
        headers: {
          "User-Agent": options.userAgent ?? DEFAULT_USER_AGENT,
          Accept:
            options.accept ??
            "text/html,application/xhtml+xml,text/plain,text/markdown,application/xml;q=0.9,*/*;q=0.8"
        }
      });

      if (
        response.status >= 300 &&
        response.status < 400 &&
        response.headers.get("location")
      ) {
        if (hop === maxRedirects) {
          throw new Error(`Exceeded maximum redirect hops (${maxRedirects}).`);
        }
        const location = response.headers.get("location")!;
        const nextUrl = new URL(location, currentUrl);
        assertSafePublicUrl(nextUrl, { allowPrivate: options.allowPrivate });
        currentUrl = nextUrl;
        continue;
      }

      const { text, byteLength, truncated } = await readBodyWithLimit(response, maxBytes);
      return {
        url: rawUrl,
        finalUrl: currentUrl.toString(),
        status: response.status,
        ok: response.ok,
        contentType: response.headers.get("content-type"),
        body: text,
        byteLength,
        truncated
      };
    } finally {
      clearTimeout(timer);
    }
  }

  throw new Error("Unreachable redirect termination.");
}
