/**
 * Pure domain types, constants, and validators for the AI Gateway Admin Operator plugin.
 * No "use client" directive: safe to import from both Server Components / Route Handlers and Client UI.
 */

export const AI_GATEWAY_ALLOWED_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-3.5-flash",
  "gemini-3.8-flash",
  "gemini-3.1-pro-preview",
  "gpt-5",
  "gpt-4.1",
  "deepseek-chat",
  "deepseek-reasoner",
] as const;

export const AI_GATEWAY_VAULT_PATHS = [
  {
    provider: "litellm-rs (runtime)",
    path: "kv/prod/services/ai-gateway/runtime/litellm-rs",
    policy: "read (prod-litellm-rs-reader)",
    note: "Gateway master key & database URL (never exposed to browser or DSH tenants)",
  },
  {
    provider: "google-aistudio",
    path: "kv/prod/services/ai-gateway/providers/google-aistudio",
    policy: "read (prod-litellm-rs-reader)",
    note: "Active upstream pool for Gemini models",
  },
  {
    provider: "openai",
    path: "kv/prod/services/ai-gateway/providers/openai",
    policy: "read (prod-litellm-rs-reader)",
    note: "Pending key (pool disabled)",
  },
  {
    provider: "deepseek",
    path: "kv/prod/services/ai-gateway/providers/deepseek",
    policy: "read (prod-litellm-rs-reader)",
    note: "Pending key (pool disabled)",
  },
  {
    provider: "anthropic / aws-bedrock-claude",
    path: "kv/prod/services/ai-gateway/providers/{anthropic,aws-bedrock-claude}",
    policy: "deny (No Claude policy)",
    note: "Explicitly forbidden in Vault ACLs and rejected by this plugin",
  },
] as const;

const FORBIDDEN_MODEL_RE = /(?:^|[-_/:.])(claude|anthropic|bedrock)(?:$|[-_/:.0-9])/i;

export function isForbiddenClaudeModel(modelId: string): boolean {
  const normalized = modelId.trim().toLowerCase();
  if (!normalized) return false;
  return FORBIDDEN_MODEL_RE.test(normalized);
}

export interface CreateVirtualKeyInput {
  tenant_id: string;
  user_id: string;
  key_alias?: string;
  models: string[];
  max_budget?: number;
  daily_budget?: number;
  rpm_limit?: number;
  tpm_limit?: number;
}

export interface UpdateVirtualKeyInput {
  key: string;
  enabled?: boolean;
  models?: string[];
  max_budget?: number;
  daily_budget?: number;
  rpm_limit?: number;
  tpm_limit?: number;
}

export interface ValidationResult<T> {
  ok: boolean;
  data?: T;
  error?: string;
}

const TENANT_ID_RE = /^[a-z0-9][a-z0-9._-]{0,63}$/i;

function positiveOptionalNumber(raw: unknown): number | undefined | null {
  if (raw === undefined || raw === null || raw === "") return undefined;
  const num = Number(raw);
  if (!Number.isFinite(num) || num < 0) return null;
  return num;
}

export function validateCreateVirtualKeyPayload(
  raw: unknown,
): ValidationResult<CreateVirtualKeyInput> {
  if (!raw || typeof raw !== "object") {
    return { ok: false, error: "invalid_body" };
  }
  const obj = raw as Record<string, unknown>;
  const tenantId = typeof obj.tenant_id === "string" ? obj.tenant_id.trim() : "";
  if (!TENANT_ID_RE.test(tenantId)) {
    return { ok: false, error: "invalid_tenant_id" };
  }
  const userId =
    typeof obj.user_id === "string" && obj.user_id.trim().length > 0
      ? obj.user_id.trim()
      : tenantId;
  const keyAlias =
    typeof obj.key_alias === "string" && obj.key_alias.trim().length > 0
      ? obj.key_alias.trim().slice(0, 80)
      : undefined;

  const rawModels = Array.isArray(obj.models)
    ? obj.models.map((m) => String(m ?? "").trim()).filter(Boolean)
    : [];
  if (rawModels.length === 0) {
    return { ok: false, error: "models_required" };
  }
  for (const model of rawModels) {
    if (isForbiddenClaudeModel(model)) {
      return { ok: false, error: "claude_models_forbidden" };
    }
  }

  const maxBudget = positiveOptionalNumber(obj.max_budget);
  const dailyBudget = positiveOptionalNumber(obj.daily_budget);
  const rpmLimit = positiveOptionalNumber(obj.rpm_limit);
  const tpmLimit = positiveOptionalNumber(obj.tpm_limit);
  if (
    maxBudget === null ||
    dailyBudget === null ||
    rpmLimit === null ||
    tpmLimit === null
  ) {
    return { ok: false, error: "invalid_quota_value" };
  }

  return {
    ok: true,
    data: {
      tenant_id: tenantId,
      user_id: userId,
      key_alias: keyAlias,
      models: Array.from(new Set(rawModels)),
      ...(maxBudget !== undefined ? { max_budget: maxBudget } : {}),
      ...(dailyBudget !== undefined ? { daily_budget: dailyBudget } : {}),
      ...(rpmLimit !== undefined ? { rpm_limit: Math.floor(rpmLimit) } : {}),
      ...(tpmLimit !== undefined ? { tpm_limit: Math.floor(tpmLimit) } : {}),
    },
  };
}

export function validateUpdateVirtualKeyPayload(
  raw: unknown,
): ValidationResult<UpdateVirtualKeyInput> {
  if (!raw || typeof raw !== "object") {
    return { ok: false, error: "invalid_body" };
  }
  const obj = raw as Record<string, unknown>;
  const key = typeof obj.key === "string" ? obj.key.trim() : "";
  if (!key) {
    return { ok: false, error: "key_required" };
  }
  const hasModels = Array.isArray(obj.models);
  const rawModels = hasModels
    ? (obj.models as unknown[]).map((m) => String(m ?? "").trim()).filter(Boolean)
    : [];
  for (const model of rawModels) {
    if (isForbiddenClaudeModel(model)) {
      return { ok: false, error: "claude_models_forbidden" };
    }
  }
  const enabled = typeof obj.enabled === "boolean" ? obj.enabled : undefined;
  const maxBudget = positiveOptionalNumber(obj.max_budget);
  const dailyBudget = positiveOptionalNumber(obj.daily_budget);
  const rpmLimit = positiveOptionalNumber(obj.rpm_limit);
  const tpmLimit = positiveOptionalNumber(obj.tpm_limit);
  if (
    maxBudget === null ||
    dailyBudget === null ||
    rpmLimit === null ||
    tpmLimit === null
  ) {
    return { ok: false, error: "invalid_quota_value" };
  }
  return {
    ok: true,
    data: {
      key,
      ...(enabled !== undefined ? { enabled } : {}),
      ...(hasModels && rawModels.length > 0 ? { models: Array.from(new Set(rawModels)) } : {}),
      ...(maxBudget !== undefined ? { max_budget: maxBudget } : {}),
      ...(dailyBudget !== undefined ? { daily_budget: dailyBudget } : {}),
      ...(rpmLimit !== undefined ? { rpm_limit: Math.floor(rpmLimit) } : {}),
      ...(tpmLimit !== undefined ? { tpm_limit: Math.floor(tpmLimit) } : {}),
    },
  };
}

export interface AiGatewayHealth {
  status: string;
  service: string;
  version: string;
  upstreams: number;
}

export interface VirtualKeySummary {
  key_prefix: string;
  key_alias?: string | null;
  models: string[];
  spend: number;
  max_budget?: number | null;
  daily_budget?: number | null;
  enabled: boolean;
}

export interface TenantUserInfo {
  user_id: string;
  tenant_id: string;
  user_info: {
    spend: number;
    daily_spend: number;
    max_budget?: number | null;
  };
  keys: VirtualKeySummary[];
}

export interface SpendLogEntry {
  id: string;
  request_id: string;
  tenant_id: string;
  user_id: string;
  model: string;
  upstream_id: string;
  prompt_tokens: number;
  completion_tokens: number;
  total_tokens: number;
  cost_usd: number;
  status_code: number;
  latency_ms: number;
  created_at: string;
}

export function formatUsd(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || !Number.isFinite(amount)) {
    return "—";
  }
  if (amount === 0) return "$0.00";
  if (amount < 0.01) return `$${amount.toFixed(6)}`;
  return `$${amount.toFixed(2)}`;
}

export function filterAllowedModels(models: readonly string[]): string[] {
  const seen = new Set<string>();
  for (const raw of models) {
    const trimmed = raw.trim();
    if (!trimmed || isForbiddenClaudeModel(trimmed)) continue;
    seen.add(trimmed);
  }
  return Array.from(seen).sort((a, b) => a.localeCompare(b));
}

export function filterSpendLogs(
  logs: readonly SpendLogEntry[],
  filters: {
    tenant?: string;
    model?: string;
    windowHours?: number | null;
    nowMs?: number;
  },
): SpendLogEntry[] {
  const tenantQ = filters.tenant?.trim().toLowerCase() ?? "";
  const modelQ = filters.model?.trim().toLowerCase() ?? "";
  const hasWindow =
    typeof filters.windowHours === "number" &&
    Number.isFinite(filters.windowHours) &&
    filters.windowHours > 0;
  const cutoffMs = hasWindow
    ? (filters.nowMs ?? Date.now()) - filters.windowHours! * 3600 * 1000
    : null;

  return logs.filter((log) => {
    if (tenantQ && !log.tenant_id.toLowerCase().includes(tenantQ)) {
      return false;
    }
    if (modelQ && !log.model.toLowerCase().includes(modelQ)) {
      return false;
    }
    if (cutoffMs !== null) {
      const ts = Date.parse(log.created_at);
      if (!Number.isFinite(ts) || ts < cutoffMs) {
        return false;
      }
    }
    return true;
  });
}
