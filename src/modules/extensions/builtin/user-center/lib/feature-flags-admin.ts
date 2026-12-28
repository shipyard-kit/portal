// Pure domain module for OpenFeature multi-backend feature-flag administration.
// Contains NO "use client", NO Next.js server imports, and NO secret values.

export type FeatureFlagBackend =
  | "fallback"
  | "flagd"
  | "ofrep"
  | "cloudflare-flagship"
  | "guance-gfeature";

export type FeatureFlagValueType = "boolean" | "string";
export type FeatureFlagValue = boolean | string;
export type FeatureFlagSource = "override" | "remote" | "fallback";

export interface FeatureFlagDescriptor {
  key: string;
  label: string;
  description: string;
  valueType: FeatureFlagValueType;
  defaultValue: FeatureFlagValue;
  allowedValues?: readonly string[];
  targetRoles: readonly string[];
}

export interface FeatureFlagStatusRow extends FeatureFlagDescriptor {
  effectiveValue: FeatureFlagValue;
  source: FeatureFlagSource;
  overrideReason?: string;
  updatedAt?: string;
  updatedBy?: string;
}

export interface FeatureFlagBackendReadiness {
  backend: Exclude<FeatureFlagBackend, "fallback">;
  label: string;
  description: string;
  configured: boolean;
  active: boolean;
  endpointHost?: string;
  mode?: string;
}

export const FEATURE_FLAG_BACKENDS: readonly FeatureFlagBackend[] = [
  "fallback",
  "flagd",
  "ofrep",
  "cloudflare-flagship",
  "guance-gfeature",
] as const;

export const FEATURE_FLAG_CATALOG: readonly FeatureFlagDescriptor[] = [
  {
    key: "panel-ai-workspace-cloud-web",
    label: "控制台内嵌 AI Workspace",
    description:
      "控制 /panel/ai-workspace 是否自动跳转至云端 DSH Workspace；关闭时回退到独立窗口启动卡片。",
    valueType: "boolean",
    defaultValue: false,
    targetRoles: ["admin", "operator", "tenant"],
  },
  {
    key: "xworkmate-web-canary-cohort",
    label: "XWorkmate Web 灰度泳道",
    description:
      "控制云端 Web 流量进入 stable (:3000) 或 canary (:3001) 泳道。",
    valueType: "string",
    defaultValue: "stable",
    allowedValues: ["stable", "canary"],
    targetRoles: ["admin", "operator"],
  },
] as const;

export const FEATURE_FLAG_VAULT_SUMMARY = {
  endpoint: "https://cn6-openway.guance.com",
  workspaceId: "wksp_8270856bbed0450ca7aac1c6e9d9b1ca",
  paths: [
    "kv/prod/services/feature-flags/runtime/gfeature",
    "kv/prod/services/feature-flags/backends/flagd",
    "kv/prod/services/feature-flags/backends/ofrep",
    "kv/prod/services/feature-flags/backends/cloudflare-flagship",
    "kv/prod/services/feature-flags/admin/control-api",
    "kv/prod/services/feature-flags/flags/panel-ai-workspace-cloud-web",
    "kv/prod/services/feature-flags/flags/xworkmate-web-canary-cohort",
  ],
  roles: [
    "prod-feature-flags-reader",
    "prod-feature-flags-admin",
    "prod-feature-flags-auditor",
  ],
  otelTemporality: "delta",
  otelApiVersion: "1.9.1",
} as const;

const FLAG_KEY_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const PII_OR_SECRET_PATTERNS: readonly RegExp[] = [
  /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i,
  /\bsk-[A-Za-z0-9_-]{8,}\b/,
  /\bBearer\s+\S+/i,
  /\b(?:token|secret|password|apikey|api_key|cookie)\s*[:=]\s*\S+/i,
  /\b(?:\+?86[-\s]?)?1[3-9]\d{9}\b/,
  /\b\d{3}-\d{2}-\d{4}\b/,
];

export function isValidHyphenatedFlagKey(key: string): boolean {
  return FLAG_KEY_RE.test(key);
}

export function findCatalogFlag(key: string): FeatureFlagDescriptor | undefined {
  return FEATURE_FLAG_CATALOG.find((item) => item.key === key);
}

export function reasonContainsSensitiveData(reason: string): boolean {
  return PII_OR_SECRET_PATTERNS.some((pattern) => pattern.test(reason));
}

export type ValidationResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string };

export function validateSetOverrideInput(input: unknown): ValidationResult<{
  key: string;
  value: FeatureFlagValue;
  reason?: string;
}> {
  if (!input || typeof input !== "object") {
    return { ok: false, error: "invalid_body" };
  }
  const raw = input as Record<string, unknown>;
  const key = typeof raw.key === "string" ? raw.key.trim() : "";
  if (!key || !isValidHyphenatedFlagKey(key)) {
    return { ok: false, error: "invalid_flag_key" };
  }
  const descriptor = findCatalogFlag(key);
  if (!descriptor) {
    return { ok: false, error: "unknown_flag_key" };
  }

  let value: FeatureFlagValue;
  if (descriptor.valueType === "boolean") {
    if (typeof raw.value !== "boolean") {
      return { ok: false, error: "invalid_boolean_value" };
    }
    value = raw.value;
  } else {
    if (typeof raw.value !== "string") {
      return { ok: false, error: "invalid_string_value" };
    }
    const trimmedValue = raw.value.trim();
    if (!trimmedValue) {
      return { ok: false, error: "invalid_string_value" };
    }
    if (
      descriptor.allowedValues &&
      !descriptor.allowedValues.includes(trimmedValue)
    ) {
      return { ok: false, error: "value_not_allowed" };
    }
    value = trimmedValue;
  }

  let reason: string | undefined;
  if (raw.reason !== undefined && raw.reason !== null) {
    if (typeof raw.reason !== "string") {
      return { ok: false, error: "invalid_reason" };
    }
    const trimmedReason = raw.reason.trim();
    if (trimmedReason.length > 240) {
      return { ok: false, error: "reason_too_long" };
    }
    if (trimmedReason && reasonContainsSensitiveData(trimmedReason)) {
      return { ok: false, error: "reason_contains_sensitive_data" };
    }
    reason = trimmedReason || undefined;
  }

  return { ok: true, data: { key, value, reason } };
}

export function formatFlagValue(value: FeatureFlagValue): string {
  if (typeof value === "boolean") {
    return value ? "ON" : "OFF";
  }
  return value;
}

export function summarizeFlagSource(source: FeatureFlagSource): string {
  switch (source) {
    case "override":
      return "运行时覆盖";
    case "remote":
      return "远端下发";
    case "fallback":
      return "声明式默认";
  }
}
