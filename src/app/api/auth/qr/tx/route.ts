import { NextRequest, NextResponse } from "next/server";

import { oauthRequestOrigin } from "@/server/account/browserOAuth";
import {
  HEX_64_RE,
  buildDeviceSummary,
  resolveQrClientConfig,
  setQrTxCookie,
} from "@/server/account/qrAuth";
import {
  getAccountServiceApiBaseUrl,
  isSelfReferentialServiceTarget,
} from "@server/serviceConfig";

const RESPONSE_HEADERS = { "Cache-Control": "no-store" };

function errorResponse(status: number, error: string) {
  return NextResponse.json(
    { success: false, error },
    { status, headers: RESPONSE_HEADERS },
  );
}

type AccountsCreateQrTxResponse = {
  txId?: string;
  qrUrl?: string;
  confirmCode?: string;
  pollSecret?: string;
  expiresAt?: string;
  error?: string;
};

export async function POST(request: NextRequest) {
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

  const accountApiBase = getAccountServiceApiBaseUrl(origin.hostname);
  if (isSelfReferentialServiceTarget(accountApiBase, origin.hostname)) {
    return errorResponse(502, "account_service_misconfigured");
  }

  const client = resolveQrClientConfig(origin);
  const deviceSummary = buildDeviceSummary(request);

  try {
    const upstream = await fetch(`${accountApiBase}/qr/tx`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        clientId: client.clientId,
        clientOrigin: client.clientOrigin,
        deviceSummary,
      }),
      cache: "no-store",
    });

    const data = (await upstream
      .json()
      .catch(() => ({}))) as AccountsCreateQrTxResponse;

    if (!upstream.ok) {
      return errorResponse(
        upstream.status,
        typeof data.error === "string" && data.error.trim().length > 0
          ? data.error.trim()
          : "qr_tx_create_failed",
      );
    }

    if (
      typeof data.txId !== "string" ||
      !HEX_64_RE.test(data.txId) ||
      typeof data.pollSecret !== "string" ||
      !HEX_64_RE.test(data.pollSecret) ||
      typeof data.qrUrl !== "string" ||
      !data.qrUrl.startsWith("https://") ||
      typeof data.confirmCode !== "string" ||
      !/^\d{6}$/.test(data.confirmCode) ||
      typeof data.expiresAt !== "string"
    ) {
      return errorResponse(502, "invalid_qr_tx_response");
    }

    // Never return pollSecret to browser JS; keep it in an HttpOnly cookie scoped to /api/auth/qr.
    const response = NextResponse.json(
      {
        txId: data.txId,
        qrUrl: data.qrUrl,
        confirmCode: data.confirmCode,
        expiresAt: data.expiresAt,
      },
      { status: 201, headers: RESPONSE_HEADERS },
    );

    const secure =
      origin.protocol === "https:" || process.env.NODE_ENV === "production";
    setQrTxCookie(
      response,
      {
        txId: data.txId,
        pollSecret: data.pollSecret,
        clientId: client.clientId,
        expiresAt: data.expiresAt,
      },
      secure,
    );
    return response;
  } catch (error) {
    console.error("Accounts QR transaction creation failed", error);
    return errorResponse(502, "account_service_unreachable");
  }
}

export function GET() {
  return NextResponse.json(
    { success: false, error: "method_not_allowed" },
    { status: 405, headers: { ...RESPONSE_HEADERS, Allow: "POST" } },
  );
}
