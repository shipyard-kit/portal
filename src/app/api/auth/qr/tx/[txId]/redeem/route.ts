import { NextRequest, NextResponse } from "next/server";

import {
  SESSION_COOKIE_NAME,
  clearMfaCookie,
  deriveMaxAgeFromExpires,
} from "@lib/authGateway";
import { oauthRequestOrigin } from "@/server/account/browserOAuth";
import {
  HEX_64_RE,
  QR_TX_COOKIE_NAME,
  clearQrTxCookie,
  parseQrTxCookie,
} from "@/server/account/qrAuth";
import {
  getAccountServiceApiBaseUrl,
  isSelfReferentialServiceTarget,
} from "@server/serviceConfig";

const RESPONSE_HEADERS = { "Cache-Control": "no-store" };

function errorResponse(status: number, error: string, extra?: Record<string, unknown>) {
  return NextResponse.json(
    { success: false, error, ...(extra ?? {}) },
    { status, headers: RESPONSE_HEADERS },
  );
}

type AccountsRedeemResponse = {
  token?: string;
  access_token?: string;
  expiresAt?: string;
  expires_in?: number;
  clientId?: string;
  clientOrigin?: string;
  status?: string;
  error?: string;
  user?: Record<string, unknown>;
};

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ txId: string }> },
) {
  let origin: URL;
  try {
    origin = oauthRequestOrigin(request);
  } catch {
    return errorResponse(400, "invalid_request");
  }

  const suppliedOrigin = request.headers.get("origin");
  if (suppliedOrigin && suppliedOrigin !== origin.origin) {
    return errorResponse(403, "invalid_origin");
  }

  const { txId } = await context.params;
  if (typeof txId !== "string" || !HEX_64_RE.test(txId)) {
    return errorResponse(400, "invalid_tx_id");
  }

  const stored = parseQrTxCookie(request.cookies.get(QR_TX_COOKIE_NAME)?.value);
  if (!stored || stored.txId.toLowerCase() !== txId.toLowerCase()) {
    return errorResponse(403, "invalid_poll_secret");
  }

  const accountApiBase = getAccountServiceApiBaseUrl(origin.hostname);
  if (isSelfReferentialServiceTarget(accountApiBase, origin.hostname)) {
    return errorResponse(502, "account_service_misconfigured");
  }

  const secure =
    origin.protocol === "https:" || process.env.NODE_ENV === "production";

  try {
    const upstream = await fetch(
      `${accountApiBase}/qr/tx/${encodeURIComponent(txId)}/redeem`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          pollSecret: stored.pollSecret,
          clientId: stored.clientId,
        }),
        cache: "no-store",
      },
    );

    const data = (await upstream
      .json()
      .catch(() => ({}))) as AccountsRedeemResponse;

    if (!upstream.ok) {
      const code =
        typeof data.error === "string" && data.error.trim().length > 0
          ? data.error.trim()
          : "qr_tx_redeem_failed";
      const status = typeof data.status === "string" ? data.status : undefined;
      const response = errorResponse(
        upstream.status,
        code,
        status ? { status } : undefined,
      );
      // Keep the cookie while pending so the browser can continue polling.
      const keepCookie =
        upstream.status === 409 &&
        code === "qr_tx_not_approved" &&
        status === "pending";
      if (!keepCookie) {
        clearQrTxCookie(response, secure);
      }
      return response;
    }

    const sessionToken =
      typeof data.token === "string" && data.token.trim().length > 0
        ? data.token.trim()
        : typeof data.access_token === "string" &&
            data.access_token.trim().length > 0
          ? data.access_token.trim()
          : "";
    if (!sessionToken) {
      const response = errorResponse(502, "missing_session_token");
      clearQrTxCookie(response, secure);
      return response;
    }

    const maxAge =
      typeof data.expires_in === "number" && data.expires_in > 0
        ? Math.floor(data.expires_in)
        : deriveMaxAgeFromExpires(data.expiresAt);

    // Do not echo the raw session token to browser JS; set it strictly as HttpOnly cookie.
    const response = NextResponse.json(
      {
        success: true,
        authenticated: true,
        ...(data.user ? { user: data.user } : {}),
      },
      { status: 200, headers: RESPONSE_HEADERS },
    );
    const hostname = origin.hostname.toLowerCase();
    const domain =
      hostname === "svc.plus" || hostname.endsWith(".svc.plus")
        ? ".svc.plus"
        : undefined;
    response.cookies.set({
      name: SESSION_COOKIE_NAME,
      value: sessionToken,
      httpOnly: true,
      secure,
      sameSite: "lax",
      path: "/",
      maxAge,
      ...(domain ? { domain } : {}),
    });
    clearQrTxCookie(response, secure);
    clearMfaCookie(response);
    return response;
  } catch (error) {
    console.error("Accounts QR transaction redeem failed", error);
    return errorResponse(502, "account_service_unreachable");
  }
}

export function GET() {
  return NextResponse.json(
    { success: false, error: "method_not_allowed" },
    { status: 405, headers: { ...RESPONSE_HEADERS, Allow: "POST" } },
  );
}
