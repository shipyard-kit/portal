export type FlagValue = boolean | string | number | Record<string, unknown>;

export type FlagValueType = "boolean" | "string" | "number" | "object";

export type FlagExposure = "public" | "internal";

export type EvaluationReason =
  | "STATIC"
  | "DEFAULT"
  | "TARGETING_MATCH"
  | "SPLIT"
  | "DISABLED"
  | "CACHED"
  | "ERROR";

export type OfrepErrorCode =
  | "FLAG_NOT_FOUND"
  | "TYPE_MISMATCH"
  | "INVALID_CONTEXT"
  | "PROVIDER_NOT_READY"
  | "GENERAL";

export type BackendId = "selfhosted" | "cloudflare" | "guance";

export type TrustedRole = "admin" | "operator" | "tenant" | "anonymous";

export type FlagEnvironment = "dev" | "staging" | "prod";

export interface OfrepClientAttrs {
  readonly appVersion?: string;
  readonly platform?: string;
  readonly locale?: string;
  readonly deviceTier?: string;
}

/** Server-verified evaluation context; client input cannot forge identity fields. */
export interface TrustedEvaluationContext {
  readonly targetingKey: string;
  readonly authenticated: boolean;
  readonly userId?: string;
  readonly tenantId?: string;
  readonly role: TrustedRole;
  readonly plan?: string;
  readonly isInternal: boolean;
  readonly environment: FlagEnvironment;
  readonly clientAttrs: OfrepClientAttrs;
}

export interface FlagEvaluationResult<T extends FlagValue = FlagValue> {
  readonly key: string;
  readonly value: T;
  readonly variant?: string;
  readonly reason: EvaluationReason;
  readonly errorCode?: OfrepErrorCode;
  readonly metadata?: Readonly<Record<string, string | number | boolean>>;
}

export interface BulkEvaluationResult {
  readonly flags: readonly FlagEvaluationResult[];
  readonly backendRevision?: string;
}

export interface BackendHealth {
  readonly backend: BackendId;
  readonly healthy: boolean;
  readonly latencyMs: number;
  readonly revision?: string;
  readonly message?: string;
}

export interface FlagSchemaEntry {
  readonly key: string;
  readonly type: FlagValueType;
  readonly defaultValue: FlagValue;
  readonly exposure: FlagExposure;
  readonly owner: string;
  readonly expiresAt: string;
  readonly description?: string;
  readonly variants: Readonly<Record<string, FlagValue>>;
}

export interface OfrepRoutingConfig {
  readonly defaultBackend: BackendId;
  readonly upstreamTimeoutMs: number;
  readonly prefixOverrides: Readonly<Record<string, BackendId>>;
}

export interface OfrepSchemaFile {
  readonly schemaVersion: 1;
  readonly revision: string;
  readonly routing: OfrepRoutingConfig;
  readonly clientContextAllowlist: readonly string[];
  readonly flags: readonly FlagSchemaEntry[];
}

export interface RuleCondition {
  readonly attribute: string;
  readonly operator: "eq" | "in";
  readonly value?: string | number | boolean;
  readonly values?: readonly (string | number | boolean)[];
}

export interface TargetingRule {
  readonly name: string;
  readonly conditions: readonly RuleCondition[];
  readonly variant: string;
  readonly rolloutPercent: number;
}

export interface FlagRuleSet {
  readonly enabled: boolean;
  readonly defaultVariant: string;
  readonly rules: readonly TargetingRule[];
}

export interface OfrepRulesFile {
  readonly schemaVersion: 1;
  readonly revision: string;
  readonly rules: Readonly<Record<string, FlagRuleSet>>;
}

export interface OfrepSchemaBundle {
  readonly schema: OfrepSchemaFile;
  readonly rules: OfrepRulesFile;
  readonly flagsByKey: ReadonlyMap<string, FlagSchemaEntry>;
  readonly publicFlags: readonly FlagSchemaEntry[];
}

export interface FlagBackendAdapter {
  readonly id: BackendId;

  evaluateFlag(
    key: string,
    defaultValue: FlagValue,
    trustedContext: TrustedEvaluationContext,
    signal?: AbortSignal,
  ): Promise<FlagEvaluationResult>;

  evaluateAllPublicFlags(
    publicSchemas: ReadonlyArray<{
      key: string;
      type: FlagValueType;
      defaultValue: FlagValue;
    }>,
    trustedContext: TrustedEvaluationContext,
    signal?: AbortSignal,
  ): Promise<BulkEvaluationResult>;

  healthCheck(signal?: AbortSignal): Promise<BackendHealth>;
}
