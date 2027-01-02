import { NextRequest, NextResponse } from "next/server";

import {
  SESSION_COOKIE_NAME,
  deriveMaxAgeFromExpires,
} from "@lib/authGateway";
import { oauthRequestOrigin } from "@/server/account/browserOAuth";
import {
  HEX_64_RE,
  sanitizeRelativeReturnPath,
} from "@/server/account/qrAuth";
import {
  getAccountServiceBaseUrl,
  isSelfReferentialServiceTarget,
} from "@server/serviceConfig";

const SECURITY_HEADERS = {
  "Cache-Control": "no-store",
  "Referrer-Policy": "no-referrer",
};

function errorResponse(status: number, error: string) {
  return NextResponse.json(
    { success: false, error },
    { status, headers: SECURITY_HEADERS },
  );
}

type AccountsHandoffRedeemResponse = {
  valid?: boolean;
  targetOrigin?: string;
  returnPath?: string;
  sessionToken?: string;
  expiresAt?: string;
  expires_in?: number;
  error?: string;
};

export async function GET(request: NextRequest) {
  const internalServiceToken = process.env.INTERNAL_SERVICE_TOKEN?.trim();
  if (!internalServiceToken) {
    return errorResponse(503, "handoff_not_configured");
  }

  let origin: URL;
  try {
    origin = oauthRequestOrigin(request);
  } catch {
    return errorResponse(400, "invalid_request");
  }

  const code = request.nextUrl.searchParams.get("code")?.trim() ?? "";
  if (!HEX_64_RE.test(code)) {
    return errorResponse(401, "invalid_handoff_code");
  }

  const accountBaseUrl = getAccountServiceBaseUrl(origin.hostname);
  if (isSelfReferentialServiceTarget(accountBaseUrl, origin.hostname)) {
    return errorResponse(502, "account_service_misconfigured");
  }

  const targetOrigin = origin.origin;

  try {
    const upstream = await fetch(
      `${accountBaseUrl}/api/internal/portal/handoff/redeem`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          "X-Service-Token": internalServiceToken,
        },
        body: JSON.stringify({
          handoffCode: code,
          targetOrigin,
        }),
        cache: "no-store",
      },
    );

    const data = (await upstream
      .json()
      .catch(() => ({}))) as AccountsHandoffRedeemResponse;

    if (!upstream.ok) {
      const errorCode =
        typeof data.error === "string" && data.error.trim().length > 0
          ? data.error.trim()
          : "invalid_handoff_code";
      const status =
        upstream.status === 403 ? 403 : upstream.status >= 500 ? 502 : 401;
      return errorResponse(status, errorCode);
    }

    const sessionToken =
      typeof data.sessionToken === "string" ? data.sessionToken.trim() : "";
    if (data.valid !== true || !sessionToken) {
      return errorResponse(401, "invalid_handoff_code");
    }

    if (
      typeof data.targetOrigin === "string" &&
      data.targetOrigin.trim().length > 0 &&
      data.targetOrigin.trim() !== targetOrigin
    ) {
      return errorResponse(403, "target_origin_mismatch");
    }

    const safeReturnPath = sanitizeRelativeReturnPath(
      data.returnPath ?? request.nextUrl.searchParams.get("return_path"),
      "/panel",
    );
    const redirectUrl = new URL(safeReturnPath, targetOrigin);

    const maxAge =
      typeof data.expires_in === "number" && data.expires_in > 0
        ? Math.floor(data.expires_in)
        : deriveMaxAgeFromExpires(data.expiresAt);

    const response = NextResponse.redirect(redirectUrl, {
      status: 302,
      headers: SECURITY_HEADERS,
    });

    const hostname = origin.hostname.toLowerCase();
    const domain =
      hostname === "svc.plus" || hostname.endsWith(".svc.plus")
        ? ".svc.plus"
        : undefined;
    const secure =
      origin.protocol === "https:" || process.env.NODE_ENV === "production";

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

    return response;
  } catch (error) {
    console.error("Portal handoff redeem failed", error);
    return errorResponse(502, "account_service_unreachable");
  }
}
