import "server-only";

import {
  FEATURE_FLAG_CATALOG,
  type FeatureFlagBackend,
  type FeatureFlagBackendReadiness,
  type FeatureFlagSource,
  type FeatureFlagStatusRow,
  type FeatureFlagValue,
} from "@extensions/builtin/user-center/lib/feature-flags-admin";
import { GuanceAdapter } from "@server/ofrep/adapters/guance";
import type {
  FlagEnvironment,
  TrustedEvaluationContext,
  TrustedRole,
} from "@server/ofrep/types";

export type GFeatureMode = "local_snapshot" | "remote_ofrep";

const DEFAULT_GFEATURE_TIMEOUT_MS = 800;

export type FeatureFlagContext = {
  targetingKey?: string;
  tenantId?: string;
  role?: string;
  edition?: string;
  appVersion?: string;
  [key: string]: string | number | boolean | undefined;
};

export type FeatureFlagDetailResult<T extends FeatureFlagValue> = {
  value: T;
  variant?: string;
  reason?: string;
};

export interface FeatureFlagProvider {
  readonly name: string;
  readonly mode: GFeatureMode | "fallback";
  getBooleanValue(
    flagKey: string,
    defaultValue: boolean,
    context?: FeatureFlagContext,
  ): Promise<boolean>;
  getBooleanDetails?(
    flagKey: string,
    defaultValue: boolean,
    context?: FeatureFlagContext,
  ): Promise<FeatureFlagDetailResult<boolean>>;
  getStringValue?(
    flagKey: string,
    defaultValue: string,
    context?: FeatureFlagContext,
  ): Promise<string>;
  getStringDetails?(
    flagKey: string,
    defaultValue: string,
    context?: FeatureFlagContext,
  ): Promise<FeatureFlagDetailResult<string>>;
}

export type FeatureFlagHookEvent = {
  flagKey: string;
  backend: FeatureFlagBackend;
  variant: string;
  reason: string;
  outcome: "ok" | "error";
  durationMs: number;
  rumContext: Record<string, string | number | boolean>;
};

export interface FeatureFlagHook {
  readonly name: string;
  before?(flagKey: string, context: Record<string, string | number | boolean>): void;
  after?(event: FeatureFlagHookEvent): void;
  error?(event: FeatureFlagHookEvent): void;
}

export type FeatureFlagHooksTelemetry = {
  hooksCount: number;
  totalEvaluations: number;
  errorCount: number;
  lastEvaluationAt: string | null;
  recent: FeatureFlagHookEvent[];
};

export type FeatureFlagConfig = {
  backend: FeatureFlagBackend;
  endpoint?: string;
  clientToken?: string;
  environment?: string;
  project?: string;
  workspaceId?: string;
  mode: GFeatureMode;
  appVersion?: string;
  configured: boolean;
};

type RuntimeOverride = {
  value: FeatureFlagValue;
  reason?: string;
  updatedAt: string;
  updatedBy?: string;
};

const KNOWN_BOOL_TRUE = new Set(["1", "true", "yes", "on"]);
const KNOWN_BOOL_FALSE = new Set(["0", "false", "no", "off"]);

function parseBooleanToken(raw: string | undefined): boolean | undefined {
  if (!raw) return undefined;
  const normalized = raw.trim().toLowerCase();
  if (KNOWN_BOOL_TRUE.has(normalized)) return true;
  if (KNOWN_BOOL_FALSE.has(normalized)) return false;
  return undefined;
}

function safeHost(rawUrl: string | undefined): string | undefined {
  if (!rawUrl) return undefined;
  try {
    return new URL(rawUrl).host;
  } catch {
    return undefined;
  }
}

/**
 * Strips potentially sensitive fields (tokens, emails, secrets) before passing
 * evaluation context to any external OpenFeature/GFeature provider or hook.
 */
export function sanitizeFlagContext(
  input?: FeatureFlagContext,
): Record<string, string | number | boolean> {
  const result: Record<string, string | number | boolean> = {};
  if (!input) return result;
  for (const [key, value] of Object.entries(input)) {
    if (value === undefined) continue;
    if (/token|secret|password|cookie|authorization|email/i.test(key)) {
      continue;
    }
    result[key] = value;
  }
  return result;
}

function normalizeBackend(raw: string | undefined): FeatureFlagBackend | undefined {
  const normalized = raw?.trim().toLowerCase();
  if (!normalized) return undefined;
  switch (normalized) {
    case "flagd":
    case "ofrep":
    case "cloudflare-flagship":
    case "guance-gfeature":
    case "fallback":
      return normalized;
    default:
      return undefined;
  }
}

function resolveFlagdEndpoint(
  env: Readonly<Record<string, string | undefined>>,
): string | undefined {
  const explicit = env.FLAGD_ENDPOINT?.trim();
  if (explicit) return explicit;
  const host = env.FLAGD_HOST?.trim();
  if (!host) return undefined;
  const port = env.FLAGD_PORT?.trim() || "8013";
  return host.startsWith("http://") || host.startsWith("https://")
    ? host
    : `http://${host}:${port}`;
}

export function resolveFeatureFlagBackend(
  env: Readonly<Record<string, string | undefined>> = process.env,
): FeatureFlagBackend {
  const explicit = normalizeBackend(env.FEATURE_FLAG_BACKEND);
  if (explicit) return explicit;
  if (env.GFEATURE_ENDPOINT?.trim()) return "guance-gfeature";
  if (env.OFREP_ENDPOINT?.trim()) return "ofrep";
  if (resolveFlagdEndpoint(env)) return "flagd";
  if (env.FLAGSHIP_ENDPOINT?.trim()) return "cloudflare-flagship";
  return "fallback";
}

/**
 * Reads multi-backend OpenFeature configuration from environment without
 * logging or returning secrets.
 */
export function loadGFeatureConfigFromEnv(
  env: Readonly<Record<string, string | undefined>> = process.env,
): FeatureFlagConfig {
  const backend = resolveFeatureFlagBackend(env);
  const endpoint = env.GFEATURE_ENDPOINT?.trim() || undefined;
  const clientToken = env.GFEATURE_CLIENT_TOKEN?.trim() || undefined;
  const environment = env.GFEATURE_ENVIRONMENT?.trim() || undefined;
  const project = env.GFEATURE_PROJECT?.trim() || undefined;
  const workspaceId = env.GFEATURE_WORKSPACE_ID?.trim() || undefined;
  const rawMode = env.GFEATURE_MODE?.trim().toLowerCase();
  const mode: GFeatureMode =
    rawMode === "remote_ofrep" ? "remote_ofrep" : "local_snapshot";
  const appVersion =
    env.APP_VERSION?.trim() || env.NEXT_PUBLIC_APP_VERSION?.trim() || undefined;

  const configured =
    backend === "guance-gfeature"
      ? Boolean(endpoint && clientToken && environment)
      : backend === "flagd"
        ? Boolean(resolveFlagdEndpoint(env))
        : backend === "ofrep"
          ? Boolean(env.OFREP_ENDPOINT?.trim())
          : backend === "cloudflare-flagship"
            ? Boolean(env.FLAGSHIP_ENDPOINT?.trim())
            : false;

  return {
    backend,
    endpoint,
    clientToken,
    environment,
    project,
    workspaceId,
    mode,
    appVersion,
    configured,
  };
}

export function getBackendReadinessList(
  env: Readonly<Record<string, string | undefined>> = process.env,
): FeatureFlagBackendReadiness[] {
  const activeBackend = resolveFeatureFlagBackend(env);
  const flagdEndpoint = resolveFlagdEndpoint(env);
  const ofrepEndpoint = env.OFREP_ENDPOINT?.trim();
  const flagshipEndpoint = env.FLAGSHIP_ENDPOINT?.trim();
  const gfeatureCfg = loadGFeatureConfigFromEnv({
    ...env,
    FEATURE_FLAG_BACKEND: "guance-gfeature",
  });

  return [
    {
      backend: "guance-gfeature",
      label: "Guance GFeature",
      description: "OpenFeature SDK / DataWay 快照与 OFREP 评估",
      configured: Boolean(
        gfeatureCfg.endpoint &&
          gfeatureCfg.clientToken &&
          gfeatureCfg.environment,
      ),
      active: activeBackend === "guance-gfeature",
      endpointHost: safeHost(gfeatureCfg.endpoint),
      mode: gfeatureCfg.mode,
    },
    {
      backend: "flagd",
      label: "flagd",
      description: "CNCF OpenFeature 本地/集群守护进程 (默认 :8013)",
      configured: Boolean(flagdEndpoint),
      active: activeBackend === "flagd",
      endpointHost: safeHost(flagdEndpoint),
      mode: "ofrep-http",
    },
    {
      backend: "ofrep",
      label: "OFREP",
      description: "标准 OpenFeature Remote Evaluation Protocol 服务端点",
      configured: Boolean(ofrepEndpoint),
      active: activeBackend === "ofrep",
      endpointHost: safeHost(ofrepEndpoint),
      mode: "remote_ofrep",
    },
    {
      backend: "cloudflare-flagship",
      label: "Cloudflare Flagship",
      description: "边缘 KV / Workers 兼容 OpenFeature 评估端点",
      configured: Boolean(flagshipEndpoint),
      active: activeBackend === "cloudflare-flagship",
      endpointHost: safeHost(flagshipEndpoint),
      mode: "edge-http",
    },
  ];
}

// Runtime overrides & observability hooks state (in-memory, instant rollback).
const runtimeOverrides = new Map<string, RuntimeOverride>();
let lastRefreshAt: string | null = null;
let totalEvaluations = 0;
let errorCount = 0;
let lastEvaluationAt: string | null = null;
const recentHookEvents: FeatureFlagHookEvent[] = [];
const MAX_RECENT_EVENTS = 20;

const defaultObservabilityHook: FeatureFlagHook = {
  name: "otel-observability-hook",
  after(event) {
    totalEvaluations += 1;
    lastEvaluationAt = new Date().toISOString();
    recentHookEvents.unshift(event);
    if (recentHookEvents.length > MAX_RECENT_EVENTS) {
      recentHookEvents.length = MAX_RECENT_EVENTS;
    }
  },
  error(event) {
    totalEvaluations += 1;
    errorCount += 1;
    lastEvaluationAt = new Date().toISOString();
    recentHookEvents.unshift(event);
    if (recentHookEvents.length > MAX_RECENT_EVENTS) {
      recentHookEvents.length = MAX_RECENT_EVENTS;
    }
  },
};

const registeredHooks: FeatureFlagHook[] = [defaultObservabilityHook];

export function registerFeatureFlagHook(hook: FeatureFlagHook): void {
  registeredHooks.push(hook);
}

export function getHooksTelemetry(): FeatureFlagHooksTelemetry {
  return {
    hooksCount: registeredHooks.length,
    totalEvaluations,
    errorCount,
    lastEvaluationAt,
    recent: [...recentHookEvents],
  };
}

export function resetFeatureFlagStateForTesting(): void {
  runtimeOverrides.clear();
  lastRefreshAt = null;
  totalEvaluations = 0;
  errorCount = 0;
  lastEvaluationAt = null;
  recentHookEvents.length = 0;
  registeredHooks.length = 0;
  registeredHooks.push(defaultObservabilityHook);
  customProviderOverride = null;
}

/**
 * Declarative fallback overrides for instant rollback without redeploys.
 * Reads `FEATURE_FLAG_OVERRIDES` (JSON object) or per-flag env vars.
 */
export function resolveDeclarativeFallback(
  flagKey: string,
  defaultValue: boolean,
  env: Readonly<Record<string, string | undefined>> = process.env,
): boolean {
  const rawJson = env.FEATURE_FLAG_OVERRIDES?.trim();
  if (rawJson) {
    try {
      const parsed = JSON.parse(rawJson) as Record<string, unknown>;
      if (typeof parsed[flagKey] === "boolean") {
        return parsed[flagKey];
      }
    } catch {
      // Ignore malformed override JSON and fall through to env / default.
    }
  }

  if (flagKey === "panel-ai-workspace-cloud-web") {
    const fromEnv =
      parseBooleanToken(env.GFEATURE_FLAG_PANEL_AI_WORKSPACE) ??
      parseBooleanToken(env.NEXT_PUBLIC_GFEATURE_PANEL_AI_WORKSPACE);
    if (fromEnv !== undefined) {
      return fromEnv;
    }
  }

  return defaultValue;
}

function resolveDeclarativeStringFallback(
  flagKey: string,
  defaultValue: string,
  env: Readonly<Record<string, string | undefined>> = process.env,
): string {
  const rawJson = env.FEATURE_FLAG_OVERRIDES?.trim();
  if (rawJson) {
    try {
      const parsed = JSON.parse(rawJson) as Record<string, unknown>;
      if (typeof parsed[flagKey] === "string" && parsed[flagKey].trim()) {
        return parsed[flagKey].trim();
      }
    } catch {
      // Ignore malformed override JSON and fall through to default.
    }
  }
  return defaultValue;
}

class FallbackFeatureFlagProvider implements FeatureFlagProvider {
  readonly name = "declarative-fallback";
  readonly mode = "fallback" as const;

  async getBooleanValue(
    flagKey: string,
    defaultValue: boolean,
  ): Promise<boolean> {
    return resolveDeclarativeFallback(flagKey, defaultValue);
  }

  async getStringValue(
    flagKey: string,
    defaultValue: string,
  ): Promise<string> {
    return resolveDeclarativeStringFallback(flagKey, defaultValue);
  }
}

class OfrepHttpProviderAdapter implements FeatureFlagProvider {
  readonly name: string;
  readonly mode: GFeatureMode;

  private readonly baseUrl: string;
  private readonly authToken?: string;

  constructor(options: {
    name: string;
    baseUrl: string;
    authToken?: string;
    mode?: GFeatureMode;
  }) {
    this.name = options.name;
    this.baseUrl = options.baseUrl.replace(/\/+$/, "");
    this.authToken = options.authToken;
    this.mode = options.mode ?? "remote_ofrep";
  }

  private async evaluateRemote(
    flagKey: string,
    context?: FeatureFlagContext,
  ): Promise<unknown> {
    const safeCtx = sanitizeFlagContext(context);
    const response = await fetch(
      `${this.baseUrl}/ofrep/v1/evaluate/flags/${encodeURIComponent(flagKey)}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(this.authToken
            ? { Authorization: `Bearer ${this.authToken}` }
            : {}),
        },
        body: JSON.stringify({ context: safeCtx }),
        cache: "no-store",
      },
    );
    if (!response.ok) {
      throw new Error(`ofrep_http_${response.status}`);
    }
    const payload = (await response.json()) as { value?: unknown };
    return payload.value;
  }

  async getBooleanValue(
    flagKey: string,
    defaultValue: boolean,
    context?: FeatureFlagContext,
  ): Promise<boolean> {
    const value = await this.evaluateRemote(flagKey, context);
    return typeof value === "boolean" ? value : defaultValue;
  }

  async getStringValue(
    flagKey: string,
    defaultValue: string,
    context?: FeatureFlagContext,
  ): Promise<string> {
    const value = await this.evaluateRemote(flagKey, context);
    return typeof value === "string" && value.trim()
      ? value.trim()
      : defaultValue;
  }
}

function resolveGFeatureTimeoutMs(
  env: Readonly<Record<string, string | undefined>>,
): number {
  const parsed = Number(env.FLAG_UPSTREAM_TIMEOUT_MS);
  if (Number.isFinite(parsed) && parsed > 0) {
    return parsed;
  }
  return DEFAULT_GFEATURE_TIMEOUT_MS;
}

function buildTrustedContextFromFeatureFlag(
  config: FeatureFlagConfig,
  context?: FeatureFlagContext,
): TrustedEvaluationContext {
  const safeCtx = sanitizeFlagContext(context);
  const targetingKey =
    typeof safeCtx.targetingKey === "string" && safeCtx.targetingKey.trim()
      ? safeCtx.targetingKey.trim()
      : "anonymous";
  const rawRole =
    typeof safeCtx.role === "string" ? safeCtx.role.trim().toLowerCase() : "";
  const role: TrustedRole =
    rawRole === "admin"
      ? "admin"
      : rawRole === "operator"
        ? "operator"
        : rawRole === "tenant" || rawRole === "user"
          ? "tenant"
          : "anonymous";
  const rawEnv = (config.environment || "prod").trim().toLowerCase();
  const environment: FlagEnvironment =
    rawEnv === "dev" || rawEnv === "staging" || rawEnv === "prod"
      ? rawEnv
      : "prod";
  const appVersion =
    typeof safeCtx.appVersion === "string"
      ? safeCtx.appVersion.trim()
      : typeof safeCtx["app.version"] === "string"
        ? safeCtx["app.version"].trim()
        : undefined;
  const platform =
    typeof safeCtx.platform === "string" ? safeCtx.platform.trim() : undefined;
  const locale =
    typeof safeCtx.locale === "string" ? safeCtx.locale.trim() : undefined;
  const deviceTier =
    typeof safeCtx.deviceTier === "string"
      ? safeCtx.deviceTier.trim()
      : undefined;
  const tenantId =
    typeof safeCtx.tenantId === "string" && safeCtx.tenantId.trim()
      ? safeCtx.tenantId.trim()
      : undefined;

  return {
    targetingKey,
    authenticated: targetingKey !== "anonymous" && role !== "anonymous",
    ...(targetingKey !== "anonymous" ? { userId: targetingKey } : {}),
    ...(tenantId ? { tenantId } : {}),
    role,
    isInternal: role === "admin" || role === "operator",
    environment,
    clientAttrs: {
      ...(appVersion ? { appVersion } : {}),
      ...(platform ? { platform } : {}),
      ...(locale ? { locale } : {}),
      ...(deviceTier ? { deviceTier } : {}),
    },
  };
}

class RemoteGFeatureProviderAdapter implements FeatureFlagProvider {
  readonly name = "guance-gfeature";
  readonly mode: GFeatureMode = "remote_ofrep";

  private readonly config: FeatureFlagConfig;
  private readonly adapter: GuanceAdapter;
  private readonly timeoutMs: number;

  constructor(config: FeatureFlagConfig, timeoutMs: number) {
    this.config = config;
    this.timeoutMs = timeoutMs;
    this.adapter = new GuanceAdapter({
      endpoint: config.endpoint,
      clientToken: config.clientToken,
      environment: config.environment,
      project: config.project,
    });
  }

  async getBooleanDetails(
    flagKey: string,
    defaultValue: boolean,
    context?: FeatureFlagContext,
  ): Promise<FeatureFlagDetailResult<boolean>> {
    const trustedCtx = buildTrustedContextFromFeatureFlag(this.config, context);
    const result = await this.adapter.evaluateFlag(
      flagKey,
      defaultValue,
      trustedCtx,
      AbortSignal.timeout(this.timeoutMs),
    );
    return {
      value: typeof result.value === "boolean" ? result.value : defaultValue,
      variant: result.variant,
      reason: result.reason,
    };
  }

  async getBooleanValue(
    flagKey: string,
    defaultValue: boolean,
    context?: FeatureFlagContext,
  ): Promise<boolean> {
    const details = await this.getBooleanDetails(flagKey, defaultValue, context);
    return details.value;
  }

  async getStringDetails(
    flagKey: string,
    defaultValue: string,
    context?: FeatureFlagContext,
  ): Promise<FeatureFlagDetailResult<string>> {
    const trustedCtx = buildTrustedContextFromFeatureFlag(this.config, context);
    const result = await this.adapter.evaluateFlag(
      flagKey,
      defaultValue,
      trustedCtx,
      AbortSignal.timeout(this.timeoutMs),
    );
    return {
      value:
        typeof result.value === "string" && result.value.trim()
          ? result.value.trim()
          : defaultValue,
      variant: result.variant,
      reason: result.reason,
    };
  }

  async getStringValue(
    flagKey: string,
    defaultValue: string,
    context?: FeatureFlagContext,
  ): Promise<string> {
    const details = await this.getStringDetails(flagKey, defaultValue, context);
    return details.value;
  }
}

let customProviderOverride: FeatureFlagProvider | null = null;

/** Allows tests or runtime bootstraps to register a custom OpenFeature provider. */
export function setFeatureFlagProviderForTesting(
  provider: FeatureFlagProvider | null,
): void {
  customProviderOverride = provider;
}

export function getActiveFeatureFlagProvider(
  env: Readonly<Record<string, string | undefined>> = process.env,
): FeatureFlagProvider {
  if (customProviderOverride) {
    return customProviderOverride;
  }
  const config = loadGFeatureConfigFromEnv(env);
  if (config.backend === "guance-gfeature" && config.configured) {
    return new RemoteGFeatureProviderAdapter(
      config,
      resolveGFeatureTimeoutMs(env),
    );
  }
  if (config.backend === "flagd") {
    const endpoint = resolveFlagdEndpoint(env);
    if (endpoint) {
      return new OfrepHttpProviderAdapter({ name: "flagd", baseUrl: endpoint });
    }
  }
  if (config.backend === "ofrep" && env.OFREP_ENDPOINT?.trim()) {
    return new OfrepHttpProviderAdapter({
      name: "ofrep",
      baseUrl: env.OFREP_ENDPOINT.trim(),
      authToken: env.OFREP_AUTH_TOKEN?.trim(),
    });
  }
  if (
    config.backend === "cloudflare-flagship" &&
    env.FLAGSHIP_ENDPOINT?.trim()
  ) {
    return new OfrepHttpProviderAdapter({
      name: "cloudflare-flagship",
      baseUrl: env.FLAGSHIP_ENDPOINT.trim(),
      authToken: env.FLAGSHIP_API_TOKEN?.trim(),
    });
  }
  return new FallbackFeatureFlagProvider();
}

export type FlagEvaluationResult = {
  value: boolean;
  provider: string;
  mode: GFeatureMode | "fallback";
  degraded: boolean;
};

function emitHook(
  type: "after" | "error",
  event: FeatureFlagHookEvent,
): void {
  for (const hook of registeredHooks) {
    try {
      hook[type]?.(event);
    } catch {
      // Observability hooks must never break flag evaluation.
    }
  }
}

/**
 * Evaluates a boolean flag through runtime overrides or the active
 * OpenFeature-compatible provider, emitting sanitized global hook telemetry and
 * failing safely to the declarative fallback on any error.
 */
export async function evaluateBooleanFlag(
  flagKey: string,
  defaultValue: boolean,
  context?: FeatureFlagContext,
  env: Readonly<Record<string, string | undefined>> = process.env,
): Promise<FlagEvaluationResult> {
  const startedAt = Date.now();
  const config = loadGFeatureConfigFromEnv(env);
  const safeContext = sanitizeFlagContext({
    edition: "cloud-web",
    ...(config.appVersion ? { "app.version": config.appVersion } : {}),
    ...context,
  });

  const override = runtimeOverrides.get(flagKey);
  if (override && typeof override.value === "boolean") {
    emitHook("after", {
      flagKey,
      backend: config.backend,
      variant: String(override.value),
      reason: "OVERRIDE",
      outcome: "ok",
      durationMs: Date.now() - startedAt,
      rumContext: safeContext,
    });
    return {
      value: override.value,
      provider: "admin-override",
      mode: "fallback",
      degraded: false,
    };
  }

  const provider = getActiveFeatureFlagProvider(env);
  for (const hook of registeredHooks) {
    try {
      hook.before?.(flagKey, safeContext);
    } catch {
      // Ignore hook errors.
    }
  }

  try {
    const details =
      typeof provider.getBooleanDetails === "function"
        ? await provider.getBooleanDetails(flagKey, defaultValue, safeContext)
        : {
            value: await provider.getBooleanValue(
              flagKey,
              defaultValue,
              safeContext,
            ),
          };
    const boolValue = Boolean(details.value);
    emitHook("after", {
      flagKey,
      backend: config.backend,
      variant: details.variant ?? String(boolValue),
      reason:
        details.reason ??
        (provider.mode === "fallback" ? "DEFAULT" : "TARGETING_MATCH"),
      outcome: "ok",
      durationMs: Date.now() - startedAt,
      rumContext: safeContext,
    });
    return {
      value: boolValue,
      provider: provider.name,
      mode: provider.mode,
      degraded: false,
    };
  } catch {
    const fallbackValue = resolveDeclarativeFallback(flagKey, defaultValue, env);
    emitHook("error", {
      flagKey,
      backend: config.backend,
      variant: String(fallbackValue),
      reason: "ERROR",
      outcome: "error",
      durationMs: Date.now() - startedAt,
      rumContext: safeContext,
    });
    return {
      value: fallbackValue,
      provider: "declarative-fallback",
      mode: "fallback",
      degraded: true,
    };
  }
}

export async function evaluateStringFlag(
  flagKey: string,
  defaultValue: string,
  context?: FeatureFlagContext,
  env: Readonly<Record<string, string | undefined>> = process.env,
): Promise<{
  value: string;
  provider: string;
  mode: GFeatureMode | "fallback";
  degraded: boolean;
}> {
  const startedAt = Date.now();
  const config = loadGFeatureConfigFromEnv(env);
  const safeContext = sanitizeFlagContext({
    edition: "cloud-web",
    ...(config.appVersion ? { "app.version": config.appVersion } : {}),
    ...context,
  });

  const override = runtimeOverrides.get(flagKey);
  if (override && typeof override.value === "string") {
    emitHook("after", {
      flagKey,
      backend: config.backend,
      variant: override.value,
      reason: "OVERRIDE",
      outcome: "ok",
      durationMs: Date.now() - startedAt,
      rumContext: safeContext,
    });
    return {
      value: override.value,
      provider: "admin-override",
      mode: "fallback",
      degraded: false,
    };
  }

  const provider = getActiveFeatureFlagProvider(env);
  try {
    const details =
      typeof provider.getStringDetails === "function"
        ? await provider.getStringDetails(flagKey, defaultValue, safeContext)
        : {
            value:
              typeof provider.getStringValue === "function"
                ? await provider.getStringValue(
                    flagKey,
                    defaultValue,
                    safeContext,
                  )
                : resolveDeclarativeStringFallback(flagKey, defaultValue, env),
          };
    emitHook("after", {
      flagKey,
      backend: config.backend,
      variant: details.variant ?? details.value,
      reason:
        details.reason ??
        (provider.mode === "fallback" ? "DEFAULT" : "TARGETING_MATCH"),
      outcome: "ok",
      durationMs: Date.now() - startedAt,
      rumContext: safeContext,
    });
    return {
      value: details.value,
      provider: provider.name,
      mode: provider.mode,
      degraded: false,
    };
  } catch {
    const fallbackValue = resolveDeclarativeStringFallback(
      flagKey,
      defaultValue,
      env,
    );
    emitHook("error", {
      flagKey,
      backend: config.backend,
      variant: fallbackValue,
      reason: "ERROR",
      outcome: "error",
      durationMs: Date.now() - startedAt,
      rumContext: safeContext,
    });
    return {
      value: fallbackValue,
      provider: "declarative-fallback",
      mode: "fallback",
      degraded: true,
    };
  }
}

export function setOverride(
  key: string,
  value: FeatureFlagValue,
  options?: { reason?: string; updatedBy?: string },
): RuntimeOverride {
  const entry: RuntimeOverride = {
    value,
    reason: options?.reason,
    updatedAt: new Date().toISOString(),
    updatedBy: options?.updatedBy,
  };
  runtimeOverrides.set(key, entry);
  return entry;
}

export function rollbackOverride(key?: string): { cleared: string[] } {
  if (key) {
    const existed = runtimeOverrides.delete(key);
    return { cleared: existed ? [key] : [] };
  }
  const cleared = [...runtimeOverrides.keys()];
  runtimeOverrides.clear();
  return { cleared };
}

export async function listFlags(
  context?: FeatureFlagContext,
  env: Readonly<Record<string, string | undefined>> = process.env,
): Promise<FeatureFlagStatusRow[]> {
  const rows: FeatureFlagStatusRow[] = [];
  for (const descriptor of FEATURE_FLAG_CATALOG) {
    const override = runtimeOverrides.get(descriptor.key);
    if (descriptor.valueType === "boolean") {
      const result = await evaluateBooleanFlag(
        descriptor.key,
        Boolean(descriptor.defaultValue),
        context,
        env,
      );
      const source: FeatureFlagSource = override
        ? "override"
        : result.mode === "fallback" || result.degraded
          ? "fallback"
          : "remote";
      rows.push({
        ...descriptor,
        effectiveValue: result.value,
        source,
        overrideReason: override?.reason,
        updatedAt: override?.updatedAt ?? lastRefreshAt ?? undefined,
        updatedBy: override?.updatedBy,
      });
    } else {
      const result = await evaluateStringFlag(
        descriptor.key,
        String(descriptor.defaultValue),
        context,
        env,
      );
      const source: FeatureFlagSource = override
        ? "override"
        : result.mode === "fallback" || result.degraded
          ? "fallback"
          : "remote";
      rows.push({
        ...descriptor,
        effectiveValue: result.value,
        source,
        overrideReason: override?.reason,
        updatedAt: override?.updatedAt ?? lastRefreshAt ?? undefined,
        updatedBy: override?.updatedBy,
      });
    }
  }
  return rows;
}

export async function refreshFlags(
  env: Readonly<Record<string, string | undefined>> = process.env,
): Promise<{
  backend: FeatureFlagBackend;
  refreshedAt: string;
  flagsCount: number;
  degraded: boolean;
}> {
  const config = loadGFeatureConfigFromEnv(env);
  const rows = await listFlags({ targetingKey: "admin-sync" }, env);
  lastRefreshAt = new Date().toISOString();
  return {
    backend: config.backend,
    refreshedAt: lastRefreshAt,
    flagsCount: rows.length,
    degraded:
      !config.configured ||
      rows.some((row) => row.source === "fallback" && config.configured),
  };
}
