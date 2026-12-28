import "server-only";

export type GFeatureMode = "local_snapshot" | "remote_ofrep";

export type FeatureFlagContext = {
  targetingKey?: string;
  tenantId?: string;
  role?: string;
  edition?: string;
  appVersion?: string;
  [key: string]: string | number | boolean | undefined;
};

export interface FeatureFlagProvider {
  readonly name: string;
  readonly mode: GFeatureMode | "fallback";
  getBooleanValue(
    flagKey: string,
    defaultValue: boolean,
    context?: FeatureFlagContext,
  ): Promise<boolean>;
}

export type FeatureFlagConfig = {
  endpoint?: string;
  clientToken?: string;
  environment?: string;
  project?: string;
  workspaceId?: string;
  mode: GFeatureMode;
  appVersion?: string;
  configured: boolean;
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

/**
 * Strips potentially sensitive fields (tokens, emails, secrets) before passing
 * evaluation context to any external OpenFeature/GFeature provider.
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

/**
 * Reads Guance GFeature configuration from environment without logging secrets.
 */
export function loadGFeatureConfigFromEnv(
  env: Readonly<Record<string, string | undefined>> = process.env,
): FeatureFlagConfig {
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

  return {
    endpoint,
    clientToken,
    environment,
    project,
    workspaceId,
    mode,
    appVersion,
    configured: Boolean(endpoint && clientToken && environment),
  };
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

class FallbackFeatureFlagProvider implements FeatureFlagProvider {
  readonly name = "declarative-fallback";
  readonly mode = "fallback" as const;

  async getBooleanValue(
    flagKey: string,
    defaultValue: boolean,
  ): Promise<boolean> {
    return resolveDeclarativeFallback(flagKey, defaultValue);
  }
}

type GFeatureDynamicModule = {
  GFeatureProvider: new (config: Record<string, unknown>) => {
    resolveBooleanEvaluation?(
      flagKey: string,
      defaultValue: boolean,
      context?: Record<string, unknown>,
    ): Promise<{ value: boolean }> | { value: boolean };
    getBooleanValue?(
      flagKey: string,
      defaultValue: boolean,
      context?: Record<string, unknown>,
    ): Promise<boolean>;
  };
  loadConfigFromEnv?: () => Record<string, unknown>;
};

class RemoteGFeatureProviderAdapter implements FeatureFlagProvider {
  readonly name = "guance-gfeature";
  readonly mode: GFeatureMode;

  private readonly config: FeatureFlagConfig;
  private inner: InstanceType<GFeatureDynamicModule["GFeatureProvider"]> | null =
    null;

  constructor(config: FeatureFlagConfig) {
    this.config = config;
    this.mode = config.mode;
  }

  private async getInner() {
    if (this.inner) return this.inner;
    const moduleName = "@cloudcare/gfeature-node";
    // Dynamic import keeps Portal buildable when the optional SDK is not installed.
    const mod = (await import(
      /* webpackIgnore: true */ moduleName
    )) as GFeatureDynamicModule;
    const sdkConfig =
      typeof mod.loadConfigFromEnv === "function"
        ? mod.loadConfigFromEnv()
        : {
            endpoint: this.config.endpoint,
            clientToken: this.config.clientToken,
            environment: this.config.environment,
            project: this.config.project,
            workspaceId: this.config.workspaceId,
            mode: this.config.mode,
          };
    this.inner = new mod.GFeatureProvider(sdkConfig);
    return this.inner;
  }

  async getBooleanValue(
    flagKey: string,
    defaultValue: boolean,
    context?: FeatureFlagContext,
  ): Promise<boolean> {
    const inner = await this.getInner();
    const safeCtx = sanitizeFlagContext(context);
    if (typeof inner.resolveBooleanEvaluation === "function") {
      const result = await inner.resolveBooleanEvaluation(
        flagKey,
        defaultValue,
        safeCtx,
      );
      return typeof result?.value === "boolean" ? result.value : defaultValue;
    }
    if (typeof inner.getBooleanValue === "function") {
      return Boolean(
        await inner.getBooleanValue(flagKey, defaultValue, safeCtx),
      );
    }
    return defaultValue;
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
  if (config.configured) {
    return new RemoteGFeatureProviderAdapter(config);
  }
  return new FallbackFeatureFlagProvider();
}

export type FlagEvaluationResult = {
  value: boolean;
  provider: string;
  mode: GFeatureMode | "fallback";
  degraded: boolean;
};

/**
 * Evaluates a boolean flag through the active OpenFeature-compatible provider,
 * failing safely to the declarative fallback on any error.
 */
export async function evaluateBooleanFlag(
  flagKey: string,
  defaultValue: boolean,
  context?: FeatureFlagContext,
  env: Readonly<Record<string, string | undefined>> = process.env,
): Promise<FlagEvaluationResult> {
  const provider = getActiveFeatureFlagProvider(env);
  const safeContext = sanitizeFlagContext({
    edition: "cloud-web",
    ...(loadGFeatureConfigFromEnv(env).appVersion
      ? { "app.version": loadGFeatureConfigFromEnv(env).appVersion }
      : {}),
    ...context,
  });

  try {
    const value = await provider.getBooleanValue(
      flagKey,
      defaultValue,
      safeContext,
    );
    return {
      value: Boolean(value),
      provider: provider.name,
      mode: provider.mode,
      degraded: false,
    };
  } catch {
    return {
      value: resolveDeclarativeFallback(flagKey, defaultValue, env),
      provider: "declarative-fallback",
      mode: "fallback",
      degraded: true,
    };
  }
}
