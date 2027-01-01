/**
 * Zero-PII Content-Led Growth (CLG) attribution continuity helpers.
 *
 * - Cookie name `xw_clg_attr` deliberately contains NO "session" substring so
 *   Cloudflare Edge HTML cache rules on xworktech.com are never bypassed.
 * - Never stores or transmits PII (no email, userId, username, or auth tokens).
 */

export const CLG_ATTRIBUTION_COOKIE_NAME = "xw_clg_attr";
export const CLG_ATTRIBUTION_STORAGE_KEY = "xw_clg_attribution";
export const CLG_ATTRIBUTION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 days

export type ClgExperimentGroup = "treatment" | "control" | "control_no_ad";

export type ClgAttribution = {
  utm_source: "xworktech_content";
  utm_medium: "house_ad";
  utm_campaign?: string;
  xw_src_path?: string;
  xw_ad_card?: string;
  xw_exp_group?: ClgExperimentGroup;
};

const SLUG_RE = /^[a-zA-Z0-9._-]{1,64}$/;
const CONTROL_CHAR_RE = /[\u0000-\u001F\u007F]/;

function sanitizeSlug(value: string | null | undefined): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  if (!trimmed || !SLUG_RE.test(trimmed)) return undefined;
  return trimmed;
}

function sanitizeSourcePath(
  value: string | null | undefined,
): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  if (
    !trimmed ||
    trimmed.length > 200 ||
    CONTROL_CHAR_RE.test(trimmed) ||
    trimmed.includes("\\") ||
    trimmed.includes("..") ||
    trimmed.startsWith("//")
  ) {
    return undefined;
  }
  if (!trimmed.startsWith("/blogs/") && !trimmed.startsWith("/ebooks/")) {
    return undefined;
  }
  return trimmed;
}

function sanitizeExpGroup(
  value: string | null | undefined,
): ClgExperimentGroup | undefined {
  if (
    value === "treatment" ||
    value === "control" ||
    value === "control_no_ad"
  ) {
    return value;
  }
  return undefined;
}

export function parseClgAttributionFromSearch(
  search: string | URLSearchParams,
): ClgAttribution | null {
  const params =
    typeof search === "string"
      ? new URLSearchParams(search.startsWith("?") ? search.slice(1) : search)
      : search;

  const utmSource = params.get("utm_source")?.trim();
  const utmMedium = params.get("utm_medium")?.trim();
  if (utmSource !== "xworktech_content" || utmMedium !== "house_ad") {
    return null;
  }

  const attribution: ClgAttribution = {
    utm_source: "xworktech_content",
    utm_medium: "house_ad",
  };

  const utmCampaign = sanitizeSlug(params.get("utm_campaign"));
  if (utmCampaign) attribution.utm_campaign = utmCampaign;

  const srcPath = sanitizeSourcePath(params.get("xw_src_path"));
  if (srcPath) attribution.xw_src_path = srcPath;

  const adCard = sanitizeSlug(params.get("xw_ad_card"));
  if (adCard) attribution.xw_ad_card = adCard;

  const expGroup = sanitizeExpGroup(params.get("xw_exp_group")?.trim());
  if (expGroup) attribution.xw_exp_group = expGroup;

  return attribution;
}

export function serializeClgAttribution(attribution: ClgAttribution): string {
  const payload: ClgAttribution = {
    utm_source: "xworktech_content",
    utm_medium: "house_ad",
  };
  if (attribution.utm_campaign) payload.utm_campaign = attribution.utm_campaign;
  if (attribution.xw_src_path) payload.xw_src_path = attribution.xw_src_path;
  if (attribution.xw_ad_card) payload.xw_ad_card = attribution.xw_ad_card;
  if (attribution.xw_exp_group) payload.xw_exp_group = attribution.xw_exp_group;
  return JSON.stringify(payload);
}

export function deserializeClgAttribution(
  raw: string | null | undefined,
): ClgAttribution | null {
  if (typeof raw !== "string" || !raw.trim()) {
    return null;
  }
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== "object") {
      return null;
    }
    const params = new URLSearchParams();
    for (const key of [
      "utm_source",
      "utm_medium",
      "utm_campaign",
      "xw_src_path",
      "xw_ad_card",
      "xw_exp_group",
    ]) {
      const value = parsed[key];
      if (typeof value === "string") {
        params.set(key, value);
      }
    }
    return parseClgAttributionFromSearch(params);
  } catch {
    return null;
  }
}

const ALLOWED_OUTBOUND_HOSTS = new Set([
  "console.svc.plus",
  "xworktech.com",
  "www.svc.plus",
]);

function isAuthOrConsoleCtaPath(pathname: string): boolean {
  return (
    pathname === "/register" ||
    pathname.startsWith("/register/") ||
    pathname === "/login" ||
    pathname.startsWith("/login/") ||
    pathname === "/panel/subscription" ||
    pathname.startsWith("/panel/subscription/")
  );
}

export function appendClgAttributionToUrl(
  href: string,
  attribution: ClgAttribution | null,
  currentOrigin = "https://xworktech.com",
): string {
  if (!attribution || !href || !href.trim()) {
    return href;
  }
  const trimmed = href.trim();
  const isRelative = trimmed.startsWith("/") && !trimmed.startsWith("//");

  let parsed: URL;
  try {
    parsed = isRelative ? new URL(trimmed, currentOrigin) : new URL(trimmed);
  } catch {
    return href;
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return href;
  }

  if (
    !isRelative &&
    !ALLOWED_OUTBOUND_HOSTS.has(parsed.hostname.toLowerCase())
  ) {
    return href;
  }

  if (!isAuthOrConsoleCtaPath(parsed.pathname)) {
    return href;
  }

  const entries: Array<[string, string | undefined]> = [
    ["utm_source", attribution.utm_source],
    ["utm_medium", attribution.utm_medium],
    ["utm_campaign", attribution.utm_campaign],
    ["xw_src_path", attribution.xw_src_path],
    ["xw_ad_card", attribution.xw_ad_card],
    ["xw_exp_group", attribution.xw_exp_group],
  ];

  for (const [key, value] of entries) {
    if (value && !parsed.searchParams.has(key)) {
      parsed.searchParams.set(key, value);
    }
  }

  if (isRelative) {
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  }
  return parsed.toString();
}

export function buildClgGa4SignUpParams(
  attribution: ClgAttribution | null,
  method = "email",
): Record<string, string> {
  const params: Record<string, string> = { method };
  if (!attribution) {
    return params;
  }
  params.utm_source = attribution.utm_source;
  params.utm_medium = attribution.utm_medium;
  if (attribution.utm_campaign) {
    params.utm_campaign = attribution.utm_campaign;
  }
  if (attribution.xw_src_path) {
    params.xw_src_path = attribution.xw_src_path;
  }
  if (attribution.xw_ad_card) {
    params.xw_ad_card = attribution.xw_ad_card;
  }
  if (attribution.xw_exp_group) {
    params.xw_exp_group = attribution.xw_exp_group;
  }
  return params;
}

function readCookieValue(cookieHeader: string, name: string): string | null {
  const parts = cookieHeader.split(";");
  for (const part of parts) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    if (key === name) {
      try {
        return decodeURIComponent(part.slice(idx + 1).trim());
      } catch {
        return null;
      }
    }
  }
  return null;
}

export function persistClgAttribution(attribution: ClgAttribution): void {
  if (typeof window === "undefined") return;
  const serialized = serializeClgAttribution(attribution);
  try {
    window.sessionStorage.setItem(CLG_ATTRIBUTION_STORAGE_KEY, serialized);
  } catch {
    // Ignore storage quota or private browsing errors.
  }
  try {
    const secure = window.location.protocol === "https:" ? "; Secure" : "";
    document.cookie = `${CLG_ATTRIBUTION_COOKIE_NAME}=${encodeURIComponent(serialized)}; Path=/; Max-Age=${CLG_ATTRIBUTION_MAX_AGE_SECONDS}; SameSite=Lax${secure}`;
  } catch {
    // Ignore cookie write errors.
  }
}

export function readStoredClgAttribution(): ClgAttribution | null {
  if (typeof window === "undefined") return null;
  try {
    const fromStorage = deserializeClgAttribution(
      window.sessionStorage.getItem(CLG_ATTRIBUTION_STORAGE_KEY),
    );
    if (fromStorage) return fromStorage;
  } catch {
    // Ignore storage access errors.
  }
  try {
    const rawCookie = readCookieValue(
      document.cookie ?? "",
      CLG_ATTRIBUTION_COOKIE_NAME,
    );
    return deserializeClgAttribution(rawCookie);
  } catch {
    return null;
  }
}

export function captureClgAttributionFromLocation(): ClgAttribution | null {
  if (typeof window === "undefined") return null;
  const fromQuery = parseClgAttributionFromSearch(window.location.search);
  if (fromQuery) {
    persistClgAttribution(fromQuery);
    return fromQuery;
  }
  return readStoredClgAttribution();
}

export function emitClgSignUpEvent(method = "email"): void {
  if (typeof window === "undefined") return;
  const attribution = captureClgAttributionFromLocation();
  const payload = buildClgGa4SignUpParams(attribution, method);
  const maybeGtag = (
    window as Window & {
      gtag?: (
        command: string,
        eventName: string,
        params?: Record<string, string>,
      ) => void;
    }
  ).gtag;
  if (typeof maybeGtag === "function") {
    try {
      maybeGtag("event", "sign_up", payload);
    } catch {
      // Never block auth navigation on analytics errors.
    }
  }
}
