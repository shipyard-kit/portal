import "server-only";

import type { NextRequest, NextResponse } from "next/server";

export const QR_TX_COOKIE_NAME = "xc_qr_tx";
export const QR_TX_COOKIE_PATH = "/api/auth/qr";
export const QR_TX_COOKIE_MAX_AGE_SECONDS = 120;
export const HEX_64_RE = /^[0-9a-f]{64}$/i;

export type QrClientConfig = {
  clientId:
    | "portal"
    | "console"
    | "xconnect"
    | "xworkmate-cloud"
    | "xworkmate-remote-desktop";
  clientOrigin: string;
};

const PORTAL_ALLOWED_ORIGINS = new Set([
  "https://www.svc.plus",
  "https://portal.svc.plus",
  "https://xworkmate.svc.plus",
  "https://xworktech.com",
]);

const EXACT_CLIENT_ORIGINS: ReadonlyArray<QrClientConfig> = [
  { clientId: "console", clientOrigin: "https://console.svc.plus" },
  { clientId: "xconnect", clientOrigin: "https://xconnect.svc.plus" },
  {
    clientId: "xworkmate-cloud",
    clientOrigin: "https://xworkmate-cloud.svc.plus",
  },
  {
    clientId: "xworkmate-remote-desktop",
    clientOrigin: "https://xworkmate-remote-desktop.svc.plus",
  },
];

export type StoredQrTxCookie = {
  txId: string;
  pollSecret: string;
  clientId: QrClientConfig["clientId"];
  expiresAt?: string;
};

export function resolveQrClientConfig(origin: URL): QrClientConfig {
  const normalizedOrigin = `${origin.protocol}//${origin.host}`.toLowerCase();
  if (PORTAL_ALLOWED_ORIGINS.has(normalizedOrigin)) {
    return { clientId: "portal", clientOrigin: normalizedOrigin };
  }
  const exactMatch = EXACT_CLIENT_ORIGINS.find(
    (entry) => entry.clientOrigin === normalizedOrigin,
  );
  if (exactMatch) {
    return exactMatch;
  }
  // In local development, map localhost requests to the canonical portal client.
  const hostname = origin.hostname.toLowerCase();
  if (
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname === "[::1]"
  ) {
    return { clientId: "portal", clientOrigin: "https://www.svc.plus" };
  }
  return { clientId: "portal", clientOrigin: "https://www.svc.plus" };
}

export function buildDeviceSummary(request: NextRequest): string {
  const ua = request.headers.get("user-agent")?.trim() ?? "";
  if (!ua) {
    return "Web Browser";
  }
  return ua.replace(/[\x00-\x1f\x7f]/g, " ").slice(0, 128);
}

export function setQrTxCookie(
  response: NextResponse,
  payload: StoredQrTxCookie,
  secure: boolean,
) {
  response.cookies.set(QR_TX_COOKIE_NAME, JSON.stringify(payload), {
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: QR_TX_COOKIE_PATH,
    maxAge: QR_TX_COOKIE_MAX_AGE_SECONDS,
  });
}

export function clearQrTxCookie(response: NextResponse, secure: boolean) {
  response.cookies.set(QR_TX_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: QR_TX_COOKIE_PATH,
    maxAge: 0,
  });
}

export function parseQrTxCookie(
  raw: string | undefined,
): StoredQrTxCookie | null {
  if (!raw) {
    return null;
  }
  try {
    const parsed = JSON.parse(raw) as Partial<StoredQrTxCookie>;
    if (
      typeof parsed.txId !== "string" ||
      !HEX_64_RE.test(parsed.txId) ||
      typeof parsed.pollSecret !== "string" ||
      !HEX_64_RE.test(parsed.pollSecret) ||
      typeof parsed.clientId !== "string" ||
      !parsed.clientId
    ) {
      return null;
    }
    return {
      txId: parsed.txId,
      pollSecret: parsed.pollSecret,
      clientId: parsed.clientId as QrClientConfig["clientId"],
      ...(typeof parsed.expiresAt === "string"
        ? { expiresAt: parsed.expiresAt }
        : {}),
    };
  } catch {
    return null;
  }
}

export function sanitizeRelativeReturnPath(
  value: string | null | undefined,
  fallback = "/panel",
): string {
  if (!value || /[\\\x00-\x20\x7f]/.test(value)) {
    return fallback;
  }
  if (!value.startsWith("/") || value.startsWith("//")) {
    return fallback;
  }
  try {
    const resolved = new URL(value, "https://return-path.invalid");
    if (
      resolved.origin !== "https://return-path.invalid" ||
      !resolved.pathname.startsWith("/") ||
      resolved.pathname.startsWith("//")
    ) {
      return fallback;
    }
    return `${resolved.pathname}${resolved.search}${resolved.hash}`;
  } catch {
    return fallback;
  }
}
