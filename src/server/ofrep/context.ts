import { createHash, randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";

import { getAccountSession, type AccountSessionUser } from "@server/account/session";

import type {
  FlagEnvironment,
  OfrepClientAttrs,
  OfrepSchemaFile,
  TrustedEvaluationContext,
  TrustedRole,
} from "./types";

export const MAX_OFREP_BODY_BYTES = 4096;
export const MAX_CONTEXT_DEPTH = 2;
export const ANON_COOKIE_NAME = "ofrep_anon_tk";

const DEFAULT_RATE_LIMIT_PER_MIN = 120;
const RATE_LIMIT_WINDOW_MS = 60_000;
const VALID_ANON_TOKEN_RE = /^[a-zA-Z0-9_-]{8,64}$/;
const MAX_CLIENT_ATTR_LENGTH = 64;

const rateLimitBuckets = new Map<string, number[]>();

export interface RateLimitResult {
  readonly allowed: boolean;
  readonly retryAfterSeconds: number;
}

export function resolveRateLimitKey(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const realIp = request.headers.get("x-real-ip")?.trim();
  const auth = request.headers.get("authorization")?.trim();
  const raw = forwarded || realIp || (auth ? `auth:${auth}` : "anonymous-client");
  return createHash("sha256").update(raw, "utf8").digest("hex").slice(0, 16);
}

export function checkOfrepRateLimit(
  clientKey: string,
  options?: {
    limitPerMinute?: number;
    nowMs?: number;
    env?: Readonly<Record<string, string | undefined>>;
  },
): RateLimitResult {
  const env = options?.env ?? process.env;
  const envLimit = Number(env.OFREP_RATE_LIMIT_PER_MIN);
  const limit =
    options?.limitPerMinute ??
    (Number.isFinite(envLimit) && envLimit > 0
      ? Math.floor(envLimit)
      : DEFAULT_RATE_LIMIT_PER_MIN);
  const now = options?.nowMs ?? Date.now();
  const cutoff = now - RATE_LIMIT_WINDOW_MS;

  const existing = rateLimitBuckets.get(clientKey) ?? [];
  const active = existing.filter((ts) => ts > cutoff);

  if (active.length >= limit) {
    const oldest = active[0] ?? now;
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((oldest + RATE_LIMIT_WINDOW_MS - now) / 1000),
    );
    rateLimitBuckets.set(clientKey, active);
    return { allowed: false, retryAfterSeconds };
  }

  active.push(now);
  rateLimitBuckets.set(clientKey, active);
  return { allowed: true, retryAfterSeconds: 0 };
}

export function resetOfrepRateLimitForTesting(): void {
  rateLimitBuckets.clear();
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function measureNestingDepth(value: unknown): number {
  if (Array.isArray(value)) {
    if (value.length === 0) return 0;
    return 1 + Math.max(...value.map(measureNestingDepth));
  }
  if (isPlainObject(value)) {
    const entries = Object.values(value);
    if (entries.length === 0) return 0;
    return 1 + Math.max(...entries.map(measureNestingDepth));
  }
  return 0;
}

export type ParsedOfrepBodyResult =
  | { ok: true; context: Record<string, unknown> }
  | { ok: false; errorDetails: string };

export function parseAndValidateOfrepBody(
  rawText: string,
): ParsedOfrepBodyResult {
  if (Buffer.byteLength(rawText, "utf8") > MAX_OFREP_BODY_BYTES) {
    return {
      ok: false,
      errorDetails: `Request body exceeds ${MAX_OFREP_BODY_BYTES} bytes limit`,
    };
  }
  if (!rawText.trim()) {
    return { ok: true, context: {} };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { ok: false, errorDetails: "Request body is not valid JSON" };
  }

  if (!isPlainObject(parsed)) {
    return { ok: false, errorDetails: "Request body must be a JSON object" };
  }

  if (parsed.context === undefined || parsed.context === null) {
    return { ok: true, context: {} };
  }

  if (!isPlainObject(parsed.context)) {
    return { ok: false, errorDetails: "context must be a JSON object" };
  }

  const depth = measureNestingDepth(parsed.context);
  if (depth > MAX_CONTEXT_DEPTH) {
    return {
      ok: false,
      errorDetails: `Context nesting depth exceeds max depth ${MAX_CONTEXT_DEPTH}`,
    };
  }

  return { ok: true, context: parsed.context };
}

function mapSessionRole(user: AccountSessionUser | null): TrustedRole {
  if (!user) return "anonymous";
  switch (user.role) {
    case "admin":
      return "admin";
    case "operator":
      return "operator";
    case "user":
      return "tenant";
  }
}

function resolveFlagEnvironment(
  env: Readonly<Record<string, string | undefined>>,
): FlagEnvironment {
  const raw = env.FLAG_ENV?.trim().toLowerCase();
  if (raw === "dev" || raw === "staging" || raw === "prod") {
    return raw;
  }
  return "prod";
}

function pickClientAttrs(
  rawContext: Record<string, unknown>,
  allowlist: readonly string[],
): OfrepClientAttrs {
  const allowed = new Set(allowlist);
  const attrs: Record<string, string> = {};
  for (const key of ["appVersion", "platform", "locale", "deviceTier"] as const) {
    if (!allowed.has(key)) continue;
    const raw = rawContext[key];
    if (typeof raw !== "string") continue;
    const trimmed = raw.trim();
    if (trimmed && trimmed.length <= MAX_CLIENT_ATTR_LENGTH) {
      attrs[key] = trimmed;
    }
  }
  return attrs;
}

export interface ResolvedContextResult {
  readonly trustedContext: TrustedEvaluationContext;
  readonly anonCookieToSet?: string;
}

export async function resolveTrustedEvaluationContext(
  request: NextRequest,
  rawContext: Record<string, unknown>,
  schema: OfrepSchemaFile,
  options?: {
    env?: Readonly<Record<string, string | undefined>>;
    sessionResolver?: (req: NextRequest) => Promise<{ user: AccountSessionUser | null }>;
  },
): Promise<ResolvedContextResult> {
  const env = options?.env ?? process.env;
  const sessionResolver = options?.sessionResolver ?? getAccountSession;

  let user: AccountSessionUser | null = null;
  try {
    const session = await sessionResolver(request);
    user = session?.user ?? null;
  } catch (error) {
    console.warn("ofrep.session_lookup_failed", error instanceof Error ? error.name : "unknown");
    user = null;
  }

  const role = mapSessionRole(user);
  const authenticated = user !== null;
  const isInternal = role === "admin" || role === "operator";
  const clientAttrs = pickClientAttrs(rawContext, schema.clientContextAllowlist);
  const environment = resolveFlagEnvironment(env);

  if (authenticated && user) {
    const userId = user.id || user.uuid;
    const userPlan = (user as { plan?: unknown }).plan;
    return {
      trustedContext: {
        targetingKey: userId,
        authenticated: true,
        userId,
        ...(user.tenantId ? { tenantId: user.tenantId } : {}),
        role,
        ...(typeof userPlan === "string" && userPlan.trim()
          ? { plan: userPlan.trim() }
          : {}),
        isInternal,
        environment,
        clientAttrs,
      },
    };
  }

  const existingCookie = request.cookies.get(ANON_COOKIE_NAME)?.value?.trim();
  const hasValidAnonCookie =
    Boolean(existingCookie) && VALID_ANON_TOKEN_RE.test(existingCookie!);
  const anonId = hasValidAnonCookie
    ? existingCookie!
    : `anon_${randomUUID().replace(/-/g, "")}`;

  return {
    trustedContext: {
      targetingKey: anonId,
      authenticated: false,
      role: "anonymous",
      isInternal: false,
      environment,
      clientAttrs,
    },
    anonCookieToSet: hasValidAnonCookie ? undefined : anonId,
  };
}

export function computeOfrepEtag(
  schemaRevision: string,
  rulesRevision: string,
  trustedContext: TrustedEvaluationContext,
  scopeKey?: string,
): string {
  const sortedAttrs = Object.keys(trustedContext.clientAttrs)
    .sort()
    .reduce<Record<string, string>>((acc, key) => {
      const value =
        trustedContext.clientAttrs[key as keyof OfrepClientAttrs];
      if (value !== undefined) {
        acc[key] = value;
      }
      return acc;
    }, {});

  const canonical = JSON.stringify({
    ...(scopeKey ? { key: scopeKey } : {}),
    tk: trustedContext.targetingKey,
    auth: trustedContext.authenticated,
    role: trustedContext.role,
    tenantId: trustedContext.tenantId ?? "",
    plan: trustedContext.plan ?? "",
    internal: trustedContext.isInternal,
    env: trustedContext.environment,
    attrs: sortedAttrs,
  });

  const hash = createHash("sha256")
    .update(canonical, "utf8")
    .digest("hex")
    .slice(0, 16);
  return `W/"${schemaRevision}-${rulesRevision}-${hash}"`;
}

function stripWeakPrefix(tag: string): string {
  const trimmed = tag.trim();
  return trimmed.startsWith("W/") || trimmed.startsWith("w/")
    ? trimmed.slice(2).trim()
    : trimmed;
}

export function matchesIfNoneMatch(
  ifNoneMatchHeader: string | null,
  currentEtag: string,
): boolean {
  if (!ifNoneMatchHeader?.trim()) {
    return false;
  }
  const target = stripWeakPrefix(currentEtag);
  for (const part of ifNoneMatchHeader.split(",")) {
    const candidate = part.trim();
    if (!candidate) continue;
    if (candidate === "*") return true;
    if (stripWeakPrefix(candidate) === target) {
      return true;
    }
  }
  return false;
}

export function shouldUseSecureCookie(
  request: NextRequest,
  env: Readonly<Record<string, string | undefined>> = process.env,
): boolean {
  const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  if (forwardedProto === "https") return true;
  if (request.nextUrl.protocol === "https:") return true;
  return env.NODE_ENV === "production";
}
