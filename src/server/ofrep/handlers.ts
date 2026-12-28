import { NextRequest, NextResponse } from "next/server";

import type { AccountSessionUser } from "@server/account/session";

import {
  ANON_COOKIE_NAME,
  checkOfrepRateLimit,
  computeOfrepEtag,
  matchesIfNoneMatch,
  parseAndValidateOfrepBody,
  resolveRateLimitKey,
  resolveTrustedEvaluationContext,
  shouldUseSecureCookie,
} from "./context";
import { createOfrepRouter, type OfrepStaticRouter } from "./router";
import { findPublicFlag, loadOfrepSchemaBundle } from "./schema";
import { recordOfrepEvaluation } from "./telemetry";
import type { BackendId, OfrepSchemaBundle } from "./types";

const CACHE_CONTROL_OK = "private, max-age=15, must-revalidate";
const CACHE_CONTROL_FALLBACK = "no-store";

export interface OfrepHandlerDeps {
  readonly bundle?: OfrepSchemaBundle;
  readonly router?: OfrepStaticRouter;
  readonly env?: Readonly<Record<string, string | undefined>>;
  readonly rateLimitPerMinute?: number;
  readonly sessionResolver?: (
    req: NextRequest,
  ) => Promise<{ user: AccountSessionUser | null }>;
}

function attachAnonCookie(
  response: NextResponse,
  request: NextRequest,
  anonCookieToSet: string | undefined,
  env: Readonly<Record<string, string | undefined>>,
): NextResponse {
  if (anonCookieToSet) {
    response.cookies.set(ANON_COOKIE_NAME, anonCookieToSet, {
      httpOnly: true,
      path: "/",
      sameSite: "lax",
      secure: shouldUseSecureCookie(request, env),
    });
  }
  return response;
}

function extractFlagVersion(
  metadata?: Readonly<Record<string, string | number | boolean>>,
): string | undefined {
  const raw = metadata?.["gfeature.flag_version"];
  return typeof raw === "string" && raw.trim() ? raw.trim() : undefined;
}

function buildRateLimitResponse(retryAfterSeconds: number): NextResponse {
  return NextResponse.json(
    { errorCode: "GENERAL", errorDetails: "Rate limit exceeded" },
    {
      status: 429,
      headers: {
        "Retry-After": String(retryAfterSeconds),
        "Cache-Control": CACHE_CONTROL_FALLBACK,
      },
    },
  );
}

function buildInvalidContextResponse(errorDetails: string): NextResponse {
  return NextResponse.json(
    { errorCode: "INVALID_CONTEXT", errorDetails },
    {
      status: 400,
      headers: { "Cache-Control": CACHE_CONTROL_FALLBACK },
    },
  );
}

function buildFlagNotFoundResponse(key: string): NextResponse {
  return NextResponse.json(
    {
      key,
      errorCode: "FLAG_NOT_FOUND",
      errorDetails: "Flag not found",
    },
    {
      status: 404,
      headers: { "Cache-Control": CACHE_CONTROL_FALLBACK },
    },
  );
}

export async function handleOfrepBulkEvaluate(
  request: NextRequest,
  deps?: OfrepHandlerDeps,
): Promise<NextResponse> {
  const startedAt = Date.now();
  const env = deps?.env ?? process.env;
  const bundle = deps?.bundle ?? loadOfrepSchemaBundle();

  const rate = checkOfrepRateLimit(resolveRateLimitKey(request), {
    limitPerMinute: deps?.rateLimitPerMinute,
    env,
  });
  if (!rate.allowed) {
    return buildRateLimitResponse(rate.retryAfterSeconds);
  }

  const rawText = await request.text();
  const parsed = parseAndValidateOfrepBody(rawText);
  if (!parsed.ok) {
    return buildInvalidContextResponse(parsed.errorDetails);
  }

  const { trustedContext, anonCookieToSet } =
    await resolveTrustedEvaluationContext(request, parsed.context, bundle.schema, {
      env,
      sessionResolver: deps?.sessionResolver,
    });

  const etag = computeOfrepEtag(
    bundle.schema.revision,
    bundle.rules.revision,
    trustedContext,
  );
  if (matchesIfNoneMatch(request.headers.get("if-none-match"), etag)) {
    recordOfrepEvaluation({
      flagKey: "__bulk__",
      variant: "not-modified",
      reason: "CACHED",
      provider: "etag-cache",
      cacheStatus: "304",
      latencyMs: Date.now() - startedAt,
      targetingKey: trustedContext.targetingKey,
    });
    const response = new NextResponse(null, {
      status: 304,
      headers: {
        ETag: etag,
        "Cache-Control": CACHE_CONTROL_OK,
        "X-OFREP-Cache": "304",
      },
    });
    return attachAnonCookie(response, request, anonCookieToSet, env);
  }

  const router = deps?.router ?? createOfrepRouter({ bundle, env });
  const evaluationStarted = performance.now();
  const outcome = await router.evaluateAllPublicFlags(trustedContext);
  const latencyMs = performance.now() - evaluationStarted;

  for (const flag of outcome.flags) {
    const provider: BackendId =
      outcome.providersByKey.get(flag.key) ??
      router.resolveBackendForKey(flag.key);
    const errorType =
      outcome.errorTypesByKey.get(flag.key) ??
      (flag.reason === "ERROR" || flag.errorCode
        ? (flag.errorCode ?? "ERROR")
        : undefined);
    recordOfrepEvaluation({
      flagKey: flag.key,
      variant: flag.variant ?? "",
      sharedBatch: outcome.flags.length > 1,
      reason: flag.reason,
      provider,
      cacheStatus: outcome.degraded ? "FALLBACK" : "MISS",
      latencyMs,
      targetingKey: trustedContext.targetingKey,
      flagVersion: extractFlagVersion(flag.metadata),
      errorCode: flag.errorCode,
      errorType,
    });
  }

  const response = NextResponse.json(
    { flags: outcome.flags },
    {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        ETag: etag,
        "Cache-Control": outcome.degraded
          ? CACHE_CONTROL_FALLBACK
          : CACHE_CONTROL_OK,
        "X-OFREP-Cache": outcome.degraded ? "FALLBACK" : "MISS",
      },
    },
  );
  return attachAnonCookie(response, request, anonCookieToSet, env);
}

export async function handleOfrepSingleEvaluate(
  request: NextRequest,
  flagKey: string,
  deps?: OfrepHandlerDeps,
): Promise<NextResponse> {
  const startedAt = Date.now();
  const env = deps?.env ?? process.env;
  const bundle = deps?.bundle ?? loadOfrepSchemaBundle();

  const rate = checkOfrepRateLimit(resolveRateLimitKey(request), {
    limitPerMinute: deps?.rateLimitPerMinute,
    env,
  });
  if (!rate.allowed) {
    return buildRateLimitResponse(rate.retryAfterSeconds);
  }

  const rawText = await request.text();
  const parsed = parseAndValidateOfrepBody(rawText);
  if (!parsed.ok) {
    return buildInvalidContextResponse(parsed.errorDetails);
  }

  const flag = findPublicFlag(bundle, flagKey);
  if (!flag) {
    return buildFlagNotFoundResponse(flagKey);
  }

  const { trustedContext, anonCookieToSet } =
    await resolveTrustedEvaluationContext(request, parsed.context, bundle.schema, {
      env,
      sessionResolver: deps?.sessionResolver,
    });

  const etag = computeOfrepEtag(
    bundle.schema.revision,
    bundle.rules.revision,
    trustedContext,
    flag.key,
  );
  if (matchesIfNoneMatch(request.headers.get("if-none-match"), etag)) {
    recordOfrepEvaluation({
      flagKey: flag.key,
      variant: "not-modified",
      reason: "CACHED",
      provider: "etag-cache",
      cacheStatus: "304",
      latencyMs: Date.now() - startedAt,
      targetingKey: trustedContext.targetingKey,
    });
    const response = new NextResponse(null, {
      status: 304,
      headers: {
        ETag: etag,
        "Cache-Control": CACHE_CONTROL_OK,
        "X-OFREP-Cache": "304",
      },
    });
    return attachAnonCookie(response, request, anonCookieToSet, env);
  }

  const router = deps?.router ?? createOfrepRouter({ bundle, env });
  const evaluationStarted = performance.now();
  const outcome = await router.evaluateFlag(flag, trustedContext);
  const latencyMs = performance.now() - evaluationStarted;

  const errorType =
    outcome.errorType ??
    (outcome.result.reason === "ERROR" || outcome.result.errorCode
      ? (outcome.result.errorCode ?? "ERROR")
      : undefined);

  recordOfrepEvaluation({
    flagKey: flag.key,
    variant: outcome.result.variant ?? "",
    reason: outcome.result.reason,
    provider: outcome.provider,
    cacheStatus: outcome.degraded ? "FALLBACK" : "MISS",
    latencyMs,
    targetingKey: trustedContext.targetingKey,
    flagVersion: extractFlagVersion(outcome.result.metadata),
    errorCode: outcome.result.errorCode,
    errorType,
  });

  const response = NextResponse.json(outcome.result, {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ETag: etag,
      "Cache-Control": outcome.degraded
        ? CACHE_CONTROL_FALLBACK
        : CACHE_CONTROL_OK,
      "X-OFREP-Cache": outcome.degraded ? "FALLBACK" : "MISS",
    },
  });
  return attachAnonCookie(response, request, anonCookieToSet, env);
}
