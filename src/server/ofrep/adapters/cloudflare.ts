import type {
  BackendHealth,
  BulkEvaluationResult,
  FlagBackendAdapter,
  FlagEvaluationResult,
  FlagValue,
  FlagValueType,
  TrustedEvaluationContext,
} from "../types";

export interface CloudflareFlagshipAdapterConfig {
  readonly endpoint?: string;
  readonly serverToken?: string;
  readonly fetchImpl?: typeof fetch;
}

/**
 * Optional HTTP skeleton for Cloudflare Flagship when running on the Node.js
 * origin gateway. Fails cleanly when unconfigured so the static router applies
 * schema defaultValue fail-safe without leaking tokens.
 */
export class CloudflareFlagshipAdapter implements FlagBackendAdapter {
  readonly id = "cloudflare" as const;

  private readonly endpoint?: string;
  private readonly serverToken?: string;
  private readonly fetchImpl: typeof fetch;

  constructor(config: CloudflareFlagshipAdapterConfig) {
    const raw = config.endpoint?.trim();
    this.endpoint = raw ? raw.replace(/\/+$/, "") : undefined;
    this.serverToken = config.serverToken?.trim() || undefined;
    this.fetchImpl = config.fetchImpl ?? fetch;
  }

  private assertConfigured(): { endpoint: string; serverToken: string } {
    if (!this.endpoint || !this.serverToken) {
      throw new Error("cloudflare_flagship_not_configured");
    }
    return { endpoint: this.endpoint, serverToken: this.serverToken };
  }

  async evaluateFlag(
    key: string,
    defaultValue: FlagValue,
    trustedContext: TrustedEvaluationContext,
    signal?: AbortSignal,
  ): Promise<FlagEvaluationResult> {
    const cfg = this.assertConfigured();
    const response = await this.fetchImpl(
      `${cfg.endpoint}/ofrep/v1/evaluate/flags/${encodeURIComponent(key)}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          Authorization: `Bearer ${cfg.serverToken}`,
        },
        body: JSON.stringify({
          context: {
            targetingKey: trustedContext.targetingKey,
            authenticated: trustedContext.authenticated,
            role: trustedContext.role,
            isInternal: trustedContext.isInternal,
            environment: trustedContext.environment,
            ...trustedContext.clientAttrs,
          },
        }),
        signal,
        cache: "no-store",
      },
    );
    if (!response.ok) {
      throw new Error(`cloudflare_flagship_http_${response.status}`);
    }
    const payload = (await response.json()) as {
      value?: FlagValue;
      variant?: string;
      reason?: FlagEvaluationResult["reason"];
      errorCode?: FlagEvaluationResult["errorCode"];
    };
    if (payload.value === undefined) {
      return { key, value: defaultValue, reason: "DEFAULT" };
    }
    return {
      key,
      value: payload.value,
      variant: payload.variant,
      reason: payload.reason ?? "DEFAULT",
      ...(payload.errorCode ? { errorCode: payload.errorCode } : {}),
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
    const response = await this.fetchImpl(
      `${cfg.endpoint}/ofrep/v1/evaluate/flags`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          Authorization: `Bearer ${cfg.serverToken}`,
        },
        body: JSON.stringify({
          context: {
            targetingKey: trustedContext.targetingKey,
            authenticated: trustedContext.authenticated,
            role: trustedContext.role,
            isInternal: trustedContext.isInternal,
            environment: trustedContext.environment,
            ...trustedContext.clientAttrs,
          },
        }),
        signal,
        cache: "no-store",
      },
    );
    if (!response.ok) {
      throw new Error(`cloudflare_flagship_http_${response.status}`);
    }
    const payload = (await response.json()) as {
      flags?: Array<{
        key?: string;
        value?: FlagValue;
        variant?: string;
        reason?: FlagEvaluationResult["reason"];
      }>;
    };
    if (!Array.isArray(payload.flags)) {
      throw new Error("cloudflare_flagship_invalid_bulk_response");
    }
    const byKey = new Map<string, (typeof payload.flags)[number]>();
    for (const item of payload.flags) {
      if (item && typeof item.key === "string") {
        byKey.set(item.key, item);
      }
    }
    return {
      flags: publicSchemas.map((schemaEntry) => {
        const hit = byKey.get(schemaEntry.key);
        if (!hit || hit.value === undefined) {
          return {
            key: schemaEntry.key,
            value: schemaEntry.defaultValue,
            reason: "DEFAULT" as const,
          };
        }
        return {
          key: schemaEntry.key,
          value: hit.value,
          variant: hit.variant,
          reason: hit.reason ?? "DEFAULT",
        };
      }),
    };
  }

  async healthCheck(signal?: AbortSignal): Promise<BackendHealth> {
    const startedAt = Date.now();
    if (!this.endpoint || !this.serverToken) {
      return {
        backend: this.id,
        healthy: false,
        latencyMs: Date.now() - startedAt,
        message: "cloudflare_flagship_not_configured",
      };
    }
    try {
      const response = await this.fetchImpl(`${this.endpoint}/healthz`, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${this.serverToken}`,
        },
        signal,
        cache: "no-store",
      });
      return {
        backend: this.id,
        healthy: response.ok,
        latencyMs: Date.now() - startedAt,
        message: response.ok
          ? undefined
          : `cloudflare_flagship_http_${response.status}`,
      };
    } catch {
      return {
        backend: this.id,
        healthy: false,
        latencyMs: Date.now() - startedAt,
        message: "cloudflare_flagship_unreachable",
      };
    }
  }
}

export function createCloudflareFlagshipAdapterFromEnv(
  env: Readonly<Record<string, string | undefined>> = process.env,
  fetchImpl?: typeof fetch,
): CloudflareFlagshipAdapter {
  return new CloudflareFlagshipAdapter({
    endpoint: env.FLAGSHIP_ENDPOINT,
    serverToken: env.FLAGSHIP_SERVER_TOKEN,
    fetchImpl,
  });
}
