import { NextRequest, NextResponse } from "next/server";

import { getAccountSession } from "@server/account/session";
import {
  evaluateBooleanFlag,
  type FeatureFlagContext,
} from "@server/featureFlags/provider";

export const dynamic = "force-dynamic";

const ALLOWED_FLAG_DEFAULTS: Record<string, boolean> = {
  "panel-ai-workspace-cloud-web": false,
};

/**
 * @deprecated Prefer the canonical OFREP v1 endpoint (`POST /ofrep/v1/evaluate/flags`
 * or `POST /ofrep/v1/evaluate/flags/{key}`). Retained temporarily for compatibility
 * with any external callers.
 */
const NO_STORE_HEADERS = {
  "Cache-Control": "private, no-store",
  Deprecation: "true",
  Link: '</ofrep/v1/evaluate/flags>; rel="successor-version"',
};

function parseRequestedKeys(raw: string | null): string[] {
  if (!raw) return Object.keys(ALLOWED_FLAG_DEFAULTS);
  return raw
    .split(",")
    .map((key) => key.trim())
    .filter((key) => Object.hasOwn(ALLOWED_FLAG_DEFAULTS, key));
}

export async function GET(request: NextRequest) {
  const session = await getAccountSession(request).catch(() => ({
    user: null,
    token: null,
  }));

  const user = session.user as
    | { id?: string; uuid?: string; role?: string; tenantId?: string }
    | null;

  // Never pass email, cookies, or session tokens into targeting attributes.
  const context: FeatureFlagContext = {
    targetingKey: user?.id || user?.uuid || user?.tenantId || "anonymous",
    ...(user?.tenantId ? { tenantId: user.tenantId } : {}),
    role: user?.role || "guest",
    edition: "cloud-web",
  };

  const keys = parseRequestedKeys(request.nextUrl.searchParams.get("keys"));
  const flags: Record<string, boolean> = {};
  const meta: Record<
    string,
    { provider: string; mode: string; degraded: boolean }
  > = {};

  for (const key of keys) {
    const result = await evaluateBooleanFlag(
      key,
      ALLOWED_FLAG_DEFAULTS[key],
      context,
    );
    flags[key] = result.value;
    meta[key] = {
      provider: result.provider,
      mode: result.mode,
      degraded: result.degraded,
    };
  }

  return NextResponse.json(
    { ok: true, flags, meta },
    { status: 200, headers: NO_STORE_HEADERS },
  );
}
