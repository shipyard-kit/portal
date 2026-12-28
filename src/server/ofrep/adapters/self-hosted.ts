import { createHash } from "node:crypto";

import type {
  BackendHealth,
  BulkEvaluationResult,
  FlagBackendAdapter,
  FlagEvaluationResult,
  FlagRuleSet,
  FlagSchemaEntry,
  FlagValue,
  FlagValueType,
  OfrepSchemaBundle,
  RuleCondition,
  TrustedEvaluationContext,
} from "../types";

/**
 * Deterministic monotonic bucketing in [0, 100) with 0.01% precision:
 *   bucket = (uint32_be(SHA256(flagKey + ":" + targetingKey)[0..4]) % 10000) / 100
 */
export function computeBucket(flagKey: string, targetingKey: string): number {
  const digest = createHash("sha256")
    .update(`${flagKey}:${targetingKey}`, "utf8")
    .digest();
  return (digest.readUInt32BE(0) % 10000) / 100;
}

function readTrustedAttribute(
  ctx: TrustedEvaluationContext,
  attribute: string,
): string | number | boolean | undefined {
  switch (attribute) {
    case "targetingKey":
      return ctx.targetingKey;
    case "authenticated":
      return ctx.authenticated;
    case "userId":
      return ctx.userId;
    case "tenantId":
      return ctx.tenantId;
    case "role":
      return ctx.role;
    case "plan":
      return ctx.plan;
    case "isInternal":
      return ctx.isInternal;
    case "environment":
      return ctx.environment;
    case "appVersion":
      return ctx.clientAttrs.appVersion;
    case "platform":
      return ctx.clientAttrs.platform;
    case "locale":
      return ctx.clientAttrs.locale;
    case "deviceTier":
      return ctx.clientAttrs.deviceTier;
    default:
      return undefined;
  }
}

function matchesCondition(
  condition: RuleCondition,
  ctx: TrustedEvaluationContext,
): boolean {
  const actual = readTrustedAttribute(ctx, condition.attribute);
  if (actual === undefined) {
    return false;
  }
  if (condition.operator === "eq") {
    return actual === condition.value;
  }
  if (condition.operator === "in" && Array.isArray(condition.values)) {
    return condition.values.includes(actual);
  }
  return false;
}

function evaluateLocalRuleSet(
  flag: FlagSchemaEntry | undefined,
  key: string,
  defaultValue: FlagValue,
  ruleSet: FlagRuleSet | undefined,
  schemaRevision: string,
  ctx: TrustedEvaluationContext,
): FlagEvaluationResult {
  if (!ruleSet || !ruleSet.enabled) {
    return {
      key,
      value: defaultValue,
      variant: ruleSet?.defaultVariant,
      reason: "DISABLED",
      metadata: { flagSetRevision: schemaRevision },
    };
  }

  const bucket = computeBucket(key, ctx.targetingKey);

  for (const rule of ruleSet.rules) {
    const matched = rule.conditions.every((cond) => matchesCondition(cond, ctx));
    if (!matched) {
      continue;
    }
    if (bucket < rule.rolloutPercent) {
      const value = flag?.variants[rule.variant] ?? defaultValue;
      return {
        key,
        value,
        variant: rule.variant,
        reason: rule.conditions.length > 0 ? "TARGETING_MATCH" : "SPLIT",
        metadata: { flagSetRevision: schemaRevision },
      };
    }
  }

  const defaultVariantValue =
    flag?.variants[ruleSet.defaultVariant] ?? defaultValue;
  return {
    key,
    value: defaultVariantValue,
    variant: ruleSet.defaultVariant,
    reason: "DEFAULT",
    metadata: { flagSetRevision: schemaRevision },
  };
}

function buildFlagdContextPayload(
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

export class SelfHostedAdapter implements FlagBackendAdapter {
  readonly id = "selfhosted" as const;

  private readonly bundle: OfrepSchemaBundle;
  private readonly flagdOfrepUrl?: string;
  private readonly fetchImpl: typeof fetch;

  constructor(options: {
    bundle: OfrepSchemaBundle;
    flagdOfrepUrl?: string;
    fetchImpl?: typeof fetch;
  }) {
    this.bundle = options.bundle;
    const rawUrl = options.flagdOfrepUrl?.trim();
    this.flagdOfrepUrl = rawUrl ? rawUrl.replace(/\/+$/, "") : undefined;
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  async evaluateFlag(
    key: string,
    defaultValue: FlagValue,
    trustedContext: TrustedEvaluationContext,
    signal?: AbortSignal,
  ): Promise<FlagEvaluationResult> {
    if (this.flagdOfrepUrl) {
      const response = await this.fetchImpl(
        `${this.flagdOfrepUrl}/ofrep/v1/evaluate/flags/${encodeURIComponent(key)}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({
            context: buildFlagdContextPayload(trustedContext),
          }),
          signal,
          cache: "no-store",
        },
      );
      if (!response.ok) {
        throw new Error(`flagd_http_${response.status}`);
      }
      const data = (await response.json()) as {
        value?: FlagValue;
        variant?: string;
        reason?: FlagEvaluationResult["reason"];
        errorCode?: FlagEvaluationResult["errorCode"];
      };
      if (data.value === undefined) {
        throw new Error("flagd_invalid_response");
      }
      return {
        key,
        value: data.value,
        variant: data.variant,
        reason: data.reason ?? "DEFAULT",
        ...(data.errorCode ? { errorCode: data.errorCode } : {}),
        metadata: { flagSetRevision: this.bundle.schema.revision },
      };
    }

    const flag = this.bundle.flagsByKey.get(key);
    const ruleSet = this.bundle.rules.rules[key];
    return evaluateLocalRuleSet(
      flag,
      key,
      defaultValue,
      ruleSet,
      this.bundle.schema.revision,
      trustedContext,
    );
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
    if (this.flagdOfrepUrl) {
      const response = await this.fetchImpl(
        `${this.flagdOfrepUrl}/ofrep/v1/evaluate/flags`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({
            context: buildFlagdContextPayload(trustedContext),
          }),
          signal,
          cache: "no-store",
        },
      );
      if (!response.ok) {
        throw new Error(`flagd_http_${response.status}`);
      }
      const data = (await response.json()) as {
        flags?: Array<{
          key: string;
          value: FlagValue;
          variant?: string;
          reason?: FlagEvaluationResult["reason"];
        }>;
      };
      if (!Array.isArray(data.flags)) {
        throw new Error("flagd_invalid_bulk_response");
      }
      const byKey = new Map(data.flags.map((entry) => [entry.key, entry]));
      const allowed = publicSchemas.map((schemaEntry) => {
        const hit = byKey.get(schemaEntry.key);
        if (!hit) {
          return {
            key: schemaEntry.key,
            value: schemaEntry.defaultValue,
            reason: "DEFAULT" as const,
            metadata: { flagSetRevision: this.bundle.schema.revision },
          };
        }
        return {
          key: schemaEntry.key,
          value: hit.value,
          variant: hit.variant,
          reason: hit.reason ?? "DEFAULT",
          metadata: { flagSetRevision: this.bundle.schema.revision },
        };
      });
      return {
        flags: allowed,
        backendRevision: this.bundle.rules.revision,
      };
    }

    const flags = publicSchemas.map((schemaEntry) =>
      evaluateLocalRuleSet(
        this.bundle.flagsByKey.get(schemaEntry.key),
        schemaEntry.key,
        schemaEntry.defaultValue,
        this.bundle.rules.rules[schemaEntry.key],
        this.bundle.schema.revision,
        trustedContext,
      ),
    );
    return {
      flags,
      backendRevision: this.bundle.rules.revision,
    };
  }

  async healthCheck(signal?: AbortSignal): Promise<BackendHealth> {
    const startedAt = Date.now();
    if (!this.flagdOfrepUrl) {
      return {
        backend: this.id,
        healthy: true,
        latencyMs: Date.now() - startedAt,
        revision: this.bundle.rules.revision,
      };
    }
    try {
      const response = await this.fetchImpl(`${this.flagdOfrepUrl}/readyz`, {
        method: "GET",
        signal,
        cache: "no-store",
      });
      return {
        backend: this.id,
        healthy: response.ok,
        latencyMs: Date.now() - startedAt,
        revision: this.bundle.rules.revision,
        message: response.ok ? undefined : `flagd_http_${response.status}`,
      };
    } catch {
      return {
        backend: this.id,
        healthy: false,
        latencyMs: Date.now() - startedAt,
        message: "flagd_unreachable",
      };
    }
  }
}
