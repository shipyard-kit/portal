import type {
  BackendHealth,
  BulkEvaluationResult,
  FlagBackendAdapter,
  FlagEvaluationResult,
  FlagValue,
  FlagValueType,
  TrustedEvaluationContext,
} from "../types";

export interface GuanceAdapterConfig {
  readonly endpoint?: string;
  readonly clientToken?: string;
  readonly environment?: string;
  readonly project?: string;
  readonly fetchImpl?: typeof fetch;
}

function buildGuanceQuery(environment: string, project?: string): string {
  const params = new URLSearchParams({
    environment,
    to_headless: "true",
  });
  if (project) {
    params.set("project", project);
  }
  return params.toString();
}

export function buildGuanceBulkUrl(
  endpoint: string,
  environment: string,
  project?: string,
): string {
  const base = endpoint.replace(/\/+$/, "");
  return `${base}/v1/gfeature/ofrep/v1/evaluate/flags?${buildGuanceQuery(environment, project)}`;
}

export function buildGuanceSingleUrl(
  endpoint: string,
  key: string,
  environment: string,
  project?: string,
): string {
  const base = endpoint.replace(/\/+$/, "");
  return `${base}/v1/gfeature/ofrep/v1/evaluate/flags/${encodeURIComponent(key)}?${buildGuanceQuery(environment, project)}`;
}

export function buildGuanceHealthUrl(
  endpoint: string,
  environment: string,
  project?: string,
): string {
  const base = endpoint.replace(/\/+$/, "");
  return `${base}/v1/gfeature/healthz?${buildGuanceQuery(environment, project)}`;
}

function buildSanitizedGuanceContext(
  ctx: TrustedEvaluationContext,
): Record<string, string | boolean> {
  return {
    targetingKey: ctx.targetingKey,
    authenticated: ctx.authenticated,
    role: ctx.role,
    isInternal: ctx.isInternal,
    environment: ctx.environment,
    ...(ctx.userId ? { userId: ctx.userId } : {}),
    ...(ctx.tenantId ? { tenantId: ctx.tenantId } : {}),
    ...(ctx.plan ? { plan: ctx.plan } : {}),
    ...(ctx.clientAttrs.appVersion
      ? { appVersion: ctx.clientAttrs.appVersion }
      : {}),
    ...(ctx.clientAttrs.platform ? { platform: ctx.clientAttrs.platform } : {}),
    ...(ctx.clientAttrs.locale ? { locale: ctx.clientAttrs.locale } : {}),
    ...(ctx.clientAttrs.deviceTier
      ? { deviceTier: ctx.clientAttrs.deviceTier }
      : {}),
  };
}

function matchesExpectedType(value: unknown, type: FlagValueType): value is FlagValue {
  switch (type) {
    case "boolean":
      return typeof value === "boolean";
    case "string":
      return typeof value === "string";
    case "number":
      return typeof value === "number" && Number.isFinite(value);
    case "object":
      return value !== null && typeof value === "object" && !Array.isArray(value);
  }
}

/**
 * Guance DataWay OFREP v1 adapter using native fetch (zero vendor APM SDKs).
 * Credentials are transmitted solely via the `x-token` header and never
 * included in errors, logs, or health messages.
 */
export class GuanceAdapter implements FlagBackendAdapter {
  readonly id = "guance" as const;

  private readonly endpoint?: string;
  private readonly clientToken?: string;
  private readonly environment?: string;
  private readonly project?: string;
  private readonly fetchImpl: typeof fetch;

  constructor(config: GuanceAdapterConfig) {
    this.endpoint = config.endpoint?.trim() || undefined;
    this.clientToken = config.clientToken?.trim() || undefined;
    this.environment = config.environment?.trim() || undefined;
    this.project = config.project?.trim() || undefined;
    this.fetchImpl = config.fetchImpl ?? fetch;
  }

  private assertConfigured(): {
    endpoint: string;
    clientToken: string;
    environment: string;
  } {
    if (!this.endpoint || !this.clientToken || !this.environment) {
      throw new Error("guance_not_configured");
    }
    return {
      endpoint: this.endpoint,
      clientToken: this.clientToken,
      environment: this.environment,
    };
  }

  private buildHeaders(clientToken: string): Record<string, string> {
    return {
      "Content-Type": "application/json",
      Accept: "application/json",
      "x-token": clientToken,
      "x-gfeature-sdk": "node",
    };
  }

  async evaluateFlag(
    key: string,
    defaultValue: FlagValue,
    trustedContext: TrustedEvaluationContext,
    signal?: AbortSignal,
  ): Promise<FlagEvaluationResult> {
    const cfg = this.assertConfigured();
    const url = buildGuanceSingleUrl(
      cfg.endpoint,
      key,
      cfg.environment,
      this.project,
    );
    const response = await this.fetchImpl(url, {
      method: "POST",
      headers: this.buildHeaders(cfg.clientToken),
      body: JSON.stringify({
        context: buildSanitizedGuanceContext(trustedContext),
      }),
      signal,
      cache: "no-store",
    });
    if (!response.ok) {
      throw new Error(`guance_http_${response.status}`);
    }
    const payload = (await response.json()) as {
      key?: string;
      value?: unknown;
      variant?: string;
      reason?: FlagEvaluationResult["reason"];
      errorCode?: FlagEvaluationResult["errorCode"];
      metadata?: Record<string, string | number | boolean>;
    };
    if (payload.value === undefined) {
      throw new Error("guance_invalid_response");
    }
    const valueType: FlagValueType =
      typeof defaultValue === "boolean"
        ? "boolean"
        : typeof defaultValue === "number"
          ? "number"
          : typeof defaultValue === "string"
            ? "string"
            : "object";
    if (!matchesExpectedType(payload.value, valueType)) {
      return {
        key,
        value: defaultValue,
        reason: "ERROR",
        errorCode: "TYPE_MISMATCH",
      };
    }
    return {
      key,
      value: payload.value,
      variant: payload.variant,
      reason: payload.reason ?? "DEFAULT",
      ...(payload.errorCode ? { errorCode: payload.errorCode } : {}),
      ...(payload.metadata ? { metadata: payload.metadata } : {}),
    };
  }

  async evaluateAllPublicFlags(
    publicSchemas: ReadonlyArray<{
      key: string;
      type: FlagValueType;
      defaultValue: FlagValue;
    }>,
    trustedContext: TrustedEvaluationContext,
    signal?: AbortSignal,
  ): Promise<BulkEvaluationResult> {
    const cfg = this.assertConfigured();
    const url = buildGuanceBulkUrl(cfg.endpoint, cfg.environment, this.project);
    const response = await this.fetchImpl(url, {
      method: "POST",
      headers: this.buildHeaders(cfg.clientToken),
      body: JSON.stringify({
        context: buildSanitizedGuanceContext(trustedContext),
      }),
      signal,
      cache: "no-store",
    });
    if (!response.ok) {
      throw new Error(`guance_http_${response.status}`);
    }
    const payload = (await response.json()) as {
      flags?: Array<{
        key?: string;
        value?: unknown;
        variant?: string;
        reason?: FlagEvaluationResult["reason"];
        errorCode?: FlagEvaluationResult["errorCode"];
        metadata?: Record<string, string | number | boolean>;
      }>;
    };
    if (!Array.isArray(payload.flags)) {
      throw new Error("guance_invalid_bulk_response");
    }

    const byKey = new Map<string, (typeof payload.flags)[number]>();
    for (const item of payload.flags) {
      if (item && typeof item.key === "string") {
        byKey.set(item.key, item);
      }
    }

    const flags: FlagEvaluationResult[] = publicSchemas.map((schemaEntry) => {
      const hit = byKey.get(schemaEntry.key);
      if (!hit || hit.value === undefined) {
        return {
          key: schemaEntry.key,
          value: schemaEntry.defaultValue,
          reason: "DEFAULT",
        };
      }
      if (!matchesExpectedType(hit.value, schemaEntry.type)) {
        return {
          key: schemaEntry.key,
          value: schemaEntry.defaultValue,
          reason: "ERROR",
          errorCode: "TYPE_MISMATCH",
        };
      }
      return {
        key: schemaEntry.key,
        value: hit.value,
        variant: hit.variant,
        reason: hit.reason ?? "DEFAULT",
        ...(hit.errorCode ? { errorCode: hit.errorCode } : {}),
        ...(hit.metadata ? { metadata: hit.metadata } : {}),
      };
    });

    return { flags };
  }

  async healthCheck(signal?: AbortSignal): Promise<BackendHealth> {
    const startedAt = Date.now();
    if (!this.endpoint || !this.clientToken || !this.environment) {
      return {
        backend: this.id,
        healthy: false,
        latencyMs: Date.now() - startedAt,
        message: "guance_not_configured",
      };
    }
    try {
      const response = await this.fetchImpl(
        buildGuanceHealthUrl(this.endpoint, this.environment, this.project),
        {
          method: "GET",
          headers: {
            Accept: "application/json",
            "x-token": this.clientToken,
            "x-gfeature-sdk": "node",
          },
          signal,
          cache: "no-store",
        },
      );
      return {
        backend: this.id,
        healthy: response.ok,
        latencyMs: Date.now() - startedAt,
        message: response.ok ? undefined : `guance_http_${response.status}`,
      };
    } catch {
      return {
        backend: this.id,
        healthy: false,
        latencyMs: Date.now() - startedAt,
        message: "guance_unreachable",
      };
    }
  }
}

export function createGuanceAdapterFromEnv(
  env: Readonly<Record<string, string | undefined>> = process.env,
  fetchImpl?: typeof fetch,
): GuanceAdapter {
  return new GuanceAdapter({
    endpoint: env.GFEATURE_ENDPOINT,
    clientToken: env.GFEATURE_CLIENT_TOKEN,
    environment: env.GFEATURE_ENVIRONMENT,
    project: env.GFEATURE_PROJECT,
    fetchImpl,
  });
}
