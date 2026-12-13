import { strToU8, unzipSync, zipSync } from "fflate";
import type { FixPackFiles } from "./types.js";

export function buildFixPackZip(files: FixPackFiles): Uint8Array {
  const entries: Record<string, Uint8Array> = {};
  for (const [filename, content] of Object.entries(files)) {
    entries[filename] = strToU8(content);
  }
  return zipSync(entries, { level: 6 });
}

export function extractZipToRecord(zipBytes: Uint8Array): Record<string, string> {
  const unzipped = unzipSync(zipBytes);
  const decoder = new TextDecoder("utf-8");
  const out: Record<string, string> = {};
  for (const [name, bytes] of Object.entries(unzipped)) {
    out[name] = decoder.decode(bytes);
  }
  return out;
}
