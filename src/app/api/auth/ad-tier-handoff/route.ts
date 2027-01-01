export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";

import {
  isAdTier,
  validateAdTierReturnTo,
  type AdTier,
} from "@/lib/ads-config";
import { resolveForwardedHost } from "@server/account/requestHost";
import { getAccountSession } from "@server/account/session";
import {
  AD_TIER_HANDOFF_TTL_SECONDS,
  buildAdTierSyncRedirectUrl,
  signAdTierToken,
} from "@server/ads/handoff";
import { getAccountServiceApiBaseUrl } from "@server/serviceConfig";

const NO_STORE_HEADERS = { "Cache-Control": "private, no-store" };
const UPSTREAM_TIMEOUT_MS = 3000;

type UpstreamAdTierPayload = {
  authenticated?: unknown;
  hasActivePaidSubscription?: unknown;
  tier?: unknown;
};

async function resolveAuthenticatedAdTier(
  request: NextRequest,
  token: string,
): Promise<AdTier> {
  const requestHost = resolveForwardedHost(request);
  const accountApiBase = getAccountServiceApiBaseUrl(requestHost);
  const endpoint = `${accountApiBase}/ad-tier`;

  try {
    const headers = new Headers({
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
    });
    const response = await fetch(endpoint, {
      method: "GET",
      headers,
      cache: "no-store",
      redirect: "manual",
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });

    if (!response.ok) {
      // Fail closed to "free" for an authenticated session so 3rd-party guest ads
      // are never leaked on upstream failure.
      return "free";
    }

    const payload = (await response
      .json()
      .catch(() => null)) as UpstreamAdTierPayload | null;
    if (payload && isAdTier(payload.tier)) {
      if (payload.tier === "paid" || payload.tier === "guest") {
        return payload.tier;
      }
      return "free";
    }

    return "free";
  } catch {
    return "free";
  }
}

export async function GET(request: NextRequest) {
  const returnToValidation = validateAdTierReturnTo(
    request.nextUrl.searchParams.get("return_to"),
  );
  if (!returnToValidation.ok) {
    return NextResponse.json(
      {
        error: returnToValidation.error,
        message:
          "return_to must be an https://xworktech.com/docs/..., /blogs/..., or /ebooks/... URL.",
      },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const signingSecret = process.env.AD_TIER_SIGNING_SECRET?.trim();
  if (!signingSecret) {
    return NextResponse.json(
      {
        error: "ad_tier_handoff_unconfigured",
        message: "AD_TIER_SIGNING_SECRET is not configured.",
      },
      { status: 503, headers: NO_STORE_HEADERS },
    );
  }

  const promptParam = request.nextUrl.searchParams.get("prompt")?.trim();
  const session = await getAccountSession(request);
  const isAuthenticated = Boolean(session.user && session.token);

  if (!isAuthenticated && promptParam === "login") {
    const handoffReturnPath = `/api/auth/ad-tier-handoff?return_to=${encodeURIComponent(returnToValidation.url)}`;
    const loginPath = `/login?redirect=${encodeURIComponent(handoffReturnPath)}`;
    return new NextResponse(null, {
      status: 302,
      headers: {
        ...NO_STORE_HEADERS,
        Location: loginPath,
      },
    });
  }

  const tier: AdTier =
    isAuthenticated && session.token
      ? await resolveAuthenticatedAdTier(request, session.token)
      : "guest";

  const expSec = Math.floor(Date.now() / 1000) + AD_TIER_HANDOFF_TTL_SECONDS;
  const signedToken = signAdTierToken(tier, expSec, signingSecret);

  const redirectUrl = buildAdTierSyncRedirectUrl({
    section: returnToValidation.section,
    token: signedToken,
    relativePath: returnToValidation.relativePath,
  });

  return NextResponse.redirect(redirectUrl, {
    status: 302,
    headers: NO_STORE_HEADERS,
  });
}
