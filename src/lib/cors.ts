import { appendVaryHeader } from "./agentReadiness";

const DEFAULT_CORS_ALLOWED_ORIGINS = [
  "https://console.svc.plus",
  "https://observability.svc.plus",
  "https://xworkmate.svc.plus",
  "https://xworkmate-cloud.svc.plus",
  "https://xworkmate-remote-desktop.svc.plus",
  "http://localhost:3000",
].join(",");

const CORS_ALLOW_METHODS = "GET,POST,PUT,PATCH,DELETE,OPTIONS";
const CORS_ALLOW_HEADERS =
  "Content-Type, Authorization, X-Requested-With, X-Account-Session";

/** Normalizes an HTTP(S) origin string (trimming and lowercasing scheme+host). */
function normalizeCorsOrigin(
  value: string | null | undefined,
): string | null {
  const trimmed = value?.trim();
  if (!trimmed) {
    return null;
  }
  try {
    const url = new URL(trimmed);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      return null;
    }
    if (url.username || url.password) {
      return null;
    }
    if (url.pathname !== "/" || url.search || url.hash) {
      return null;
    }
    return url.origin;
  } catch {
    return null;
  }
}

export function parseCorsAllowedOrigins(
  raw: string | undefined = process.env.CORS_ALLOWED_ORIGINS,
): Set<string> {
  const source = raw?.trim() || DEFAULT_CORS_ALLOWED_ORIGINS;
  const allowed = new Set<string>();
  for (const entry of source.split(",")) {
    const normalized = normalizeCorsOrigin(entry);
    if (normalized) {
      allowed.add(normalized);
    }
  }
  return allowed;
}

export function resolveCorsAllowOrigin(
  requestOrigin: string | null | undefined,
  allowedOrigins: ReadonlySet<string>,
): string | null {
  const normalized = normalizeCorsOrigin(requestOrigin);
  if (!normalized || !allowedOrigins.has(normalized)) {
    return null;
  }
  return normalized;
}

export function applyCorsHeaders(
  headers: Headers,
  matchedOrigin: string,
): void {
  headers.set("Access-Control-Allow-Origin", matchedOrigin);
  headers.set("Access-Control-Allow-Credentials", "true");
  headers.set("Access-Control-Allow-Methods", CORS_ALLOW_METHODS);
  headers.set("Access-Control-Allow-Headers", CORS_ALLOW_HEADERS);
  appendVaryHeader(headers, "Origin");
}
