// Optional same-origin OFREP inspector and local routing diagnostics.
const DISABLED_VALUES = new Set(["", "0", "false", "off", "no"]);
const ENABLED_VALUES = new Set(["1", "true", "on", "yes"]);

export type GuanceGFeatureConfig = {
  timeoutMs: number;
};

export type GuanceBypassConfig = {
  enabled: boolean;
  rum: null;
  gfeature: GuanceGFeatureConfig | null;
  fluxgateHeaderBypass: boolean;
};

export type GuanceBypassRuntimeSnapshot = {
  enabled: boolean;
  rumEnabled: boolean;
  rumTransport: "none";
  gfeatureEnabled: boolean;
  gfeatureMode: "remote_ofrep" | "none";
  fluxgateHeaderBypass: boolean;
  service: string | null;
  env: string | null;
  version: string | null;
  canaryLane: string | null;
};

export type GFeatureEvalSource =
  | "disabled"
  | "openfeature_bridge"
  | "remote_ofrep"
  | "fallback_error";

export type GFeatureEvalResult<T extends boolean | string | number> = {
  key: string;
  value: T;
  source: GFeatureEvalSource;
  variant?: string;
  reason?: string;
};

export type OpenFeatureLikeClient = {
  getBooleanValue?: (flagKey: string, defaultValue: boolean, context?: Record<string, unknown>) => boolean | Promise<boolean>;
  getStringValue?: (flagKey: string, defaultValue: string, context?: Record<string, unknown>) => string | Promise<string>;
  getNumberValue?: (flagKey: string, defaultValue: number, context?: Record<string, unknown>) => number | Promise<number>;
};

export type DatafluxRumGlobal = {
  onReady?: (cb: () => void) => void;
  init?: (config: Record<string, unknown>) => void;
  setGlobalContextProperty?: (key: string, value: unknown) => void;
  addAction?: (name: string, context?: Record<string, unknown>) => void;
};

export type EvaluateFlagOptions = {
  fetchImpl?: typeof fetch;
  openFeatureClient?: OpenFeatureLikeClient | null;
  rumClient?: DatafluxRumGlobal | null;
};

type EnvRecord = Record<string, string | undefined>;

function readEnv(env: EnvRecord, ...keys: string[]): string | undefined {
  for (const key of keys) {
    const raw = env[key];
    if (typeof raw === "string") {
      const trimmed = raw.trim();
      if (trimmed.length > 0) {
        return trimmed;
      }
    }
  }
  return undefined;
}

function isFlagEnabled(raw: string | undefined, fallback: boolean): boolean {
  if (raw === undefined) return fallback;
  const normalized = raw.trim().toLowerCase();
  if (DISABLED_VALUES.has(normalized)) return false;
  return ENABLED_VALUES.has(normalized) ? true : fallback;
}

function clampNumber(raw: string | undefined, fallback: number, min: number, max: number): number {
  if (raw === undefined) return fallback;
  const parsed = Number(raw.trim());
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

function sanitizeHttpUrl(raw: string | undefined): string | null {
  if (!raw) return null;
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol === "https:") {
      return parsed.toString().replace(/\/$/, "");
    }
    if (
      parsed.protocol === "http:" &&
      (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1")
    ) {
      return parsed.toString().replace(/\/$/, "");
    }
    return null;
  } catch {
    return null;
  }
}

export function resolveGuanceBypassConfig(
  env: EnvRecord = typeof process !== "undefined" ? process.env : {},
): GuanceBypassConfig {
  if (isFlagEnabled(readEnv(env, "NEXT_PUBLIC_ANALYTICS_DISABLED"), false)) {
    return { enabled: false, rum: null, gfeature: null, fluxgateHeaderBypass: false };
  }

  const bypassEnabled = isFlagEnabled(
    readEnv(env, "GUANCE_BYPASS_ENABLED", "NEXT_PUBLIC_GUANCE_BYPASS_ENABLED"),
    false,
  );
  if (!bypassEnabled) {
    return { enabled: false, rum: null, gfeature: null, fluxgateHeaderBypass: false };
  }

  const gfeatureEndpoint = sanitizeHttpUrl(
    readEnv(env, "GUANCE_GFEATURE_ENDPOINT", "NEXT_PUBLIC_GUANCE_GFEATURE_ENDPOINT"),
  );
  const gfeatureEnvironment = readEnv(
    env,
    "GUANCE_GFEATURE_ENVIRONMENT",
    "NEXT_PUBLIC_GUANCE_GFEATURE_ENVIRONMENT",
  );
  // Legacy settings only opt the inspector in. Never serialize a provider URL or credential.
  let gfeature: GuanceGFeatureConfig | null = null;
  if (isFlagEnabled(readEnv(env, "OFREP_INSPECTOR_ENABLED"), Boolean(gfeatureEndpoint && gfeatureEnvironment))) {
    gfeature = {
      timeoutMs: clampNumber(
        readEnv(env, "GUANCE_GFEATURE_TIMEOUT_MS", "NEXT_PUBLIC_GUANCE_GFEATURE_TIMEOUT_MS"),
        3000,
        500,
        10000,
      ),
    };
  }

  const fluxgateHeaderBypass = isFlagEnabled(
    readEnv(
      env,
      "GUANCE_FLUXGATE_HEADER_BYPASS_ENABLED",
      "NEXT_PUBLIC_GUANCE_FLUXGATE_HEADER_BYPASS_ENABLED",
    ),
    false,
  );

  const enabled = Boolean(gfeature || fluxgateHeaderBypass);
  return {
    enabled,
    rum: null,
    gfeature,
    fluxgateHeaderBypass: enabled && fluxgateHeaderBypass,
  };
}

export function toSanitizedBypassSnapshot(config: GuanceBypassConfig): GuanceBypassRuntimeSnapshot {
  return {
    enabled: config.enabled,
    rumEnabled: false,
    rumTransport: "none",
    gfeatureEnabled: Boolean(config.gfeature),
    gfeatureMode: config.gfeature ? "remote_ofrep" : "none",
    fluxgateHeaderBypass: config.enabled && config.fluxgateHeaderBypass,
    service: null,
    env: null,
    version: null,
    canaryLane: null,
  };
}

function emitFlagAction(
  rumClient: DatafluxRumGlobal | null,
  flagKey: string,
  value: unknown,
  source: GFeatureEvalSource,
  variant?: string,
  reason?: string,
): void {
  try {
    rumClient?.addAction?.("gfeature_flag_evaluation", {
      flag_key: flagKey,
      gfeature_flag_key: flagKey,
      gfeature_outcome: source === "fallback_error" ? "error" : "success",
      value,
      source,
      ...(variant ? { variant } : {}),
      ...(reason ? { reason } : {}),
    });
  } catch {
    // Observability must never interrupt product flows.
  }
}

export async function evaluateGuanceFeatureFlag<T extends boolean | string | number>(
  config: GuanceBypassConfig,
  flagKey: string,
  defaultValue: T,
  evalContext: Record<string, unknown> = {},
  options: EvaluateFlagOptions = {},
): Promise<GFeatureEvalResult<T>> {
  if (!config.enabled || !config.gfeature) {
    return {
      key: flagKey,
      value: defaultValue,
      source: "disabled",
      reason: "BYPASS_DISABLED",
    };
  }

  const rumClient = options.rumClient ?? null;
  const bridge = options.openFeatureClient;
  if (bridge) {
    try {
      let resolved: unknown;
      if (typeof defaultValue === "boolean" && typeof bridge.getBooleanValue === "function") {
        resolved = await bridge.getBooleanValue(flagKey, defaultValue, evalContext);
      } else if (typeof defaultValue === "string" && typeof bridge.getStringValue === "function") {
        resolved = await bridge.getStringValue(flagKey, defaultValue, evalContext);
      } else if (typeof defaultValue === "number" && typeof bridge.getNumberValue === "function") {
        resolved = await bridge.getNumberValue(flagKey, defaultValue, evalContext);
      }

      if (typeof resolved === typeof defaultValue) {
        emitFlagAction(rumClient, flagKey, resolved, "openfeature_bridge", undefined, "OPENFEATURE_BRIDGE");
        return {
          key: flagKey,
          value: resolved as T,
          source: "openfeature_bridge",
          reason: "OPENFEATURE_BRIDGE",
        };
      }
    } catch {
      // Fail open to OFREP or default value.
    }
  }

  const fetchImpl = options.fetchImpl ?? globalThis.fetch;
  if (typeof fetchImpl !== "function") {
    return {
      key: flagKey,
      value: defaultValue,
      source: "fallback_error",
      reason: "FETCH_UNAVAILABLE",
    };
  }

  if (!/^[A-Za-z0-9][A-Za-z0-9._:-]*$/.test(flagKey)) {
    return { key: flagKey, value: defaultValue, source: "fallback_error", reason: "INVALID_KEY" };
  }
  const url = "/ofrep/v1/evaluate/flags/" + encodeURIComponent(flagKey);
  const context = Object.fromEntries(
    ["platform", "appVersion", "locale", "deviceTier"]
      .filter((key) => typeof evalContext[key] === "string")
      .map((key) => [key, evalContext[key]]),
  );
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), config.gfeature.timeoutMs);

  try {
    const res = await fetchImpl(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      redirect: "error",
      cache: "no-store",
      body: JSON.stringify({ context }),
      signal: controller.signal,
    });

    if (!res.ok) {
      emitFlagAction(rumClient, flagKey, defaultValue, "fallback_error", undefined, `HTTP_${res.status}`);
      return {
        key: flagKey,
        value: defaultValue,
        source: "fallback_error",
        reason: `HTTP_${res.status}`,
      };
    }

    const body = (await res.json()) as {
      value?: unknown;
      variant?: unknown;
      reason?: unknown;
    };

    if (body?.reason === "ERROR" || (body && "errorCode" in body)) {
      emitFlagAction(rumClient, flagKey, defaultValue, "fallback_error", undefined, "OFREP_ERROR");
      return { key: flagKey, value: defaultValue, source: "fallback_error", reason: "OFREP_ERROR" };
    }
    if (typeof body?.value !== typeof defaultValue) {
      emitFlagAction(rumClient, flagKey, defaultValue, "fallback_error", undefined, "TYPE_MISMATCH");
      return {
        key: flagKey,
        value: defaultValue,
        source: "fallback_error",
        reason: "TYPE_MISMATCH",
      };
    }

    const variant = typeof body.variant === "string" ? body.variant : undefined;
    const reason = typeof body.reason === "string" ? body.reason : "REMOTE_OFREP";
    emitFlagAction(rumClient, flagKey, body.value, "remote_ofrep", variant, reason);

    return {
      key: flagKey,
      value: body.value as T,
      source: "remote_ofrep",
      variant,
      reason,
    };
  } catch (error) {
    const reason =
      error instanceof Error && error.name === "AbortError" ? "TIMEOUT" : "NETWORK_ERROR";
    emitFlagAction(rumClient, flagKey, defaultValue, "fallback_error", undefined, reason);
    return {
      key: flagKey,
      value: defaultValue,
      source: "fallback_error",
      reason,
    };
  } finally {
    clearTimeout(timer);
  }
}
