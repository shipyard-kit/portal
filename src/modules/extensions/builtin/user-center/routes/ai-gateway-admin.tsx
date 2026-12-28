"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Activity,
  Check,
  Copy,
  HardDrive,
  KeyRound,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";

import BoundaryLink from "@/components/common/BoundaryLink";
import {
  AI_GATEWAY_ALLOWED_MODELS,
  AI_GATEWAY_VAULT_PATHS,
  filterSpendLogs,
  formatUsd,
  validateCreateVirtualKeyPayload,
  type AiGatewayHealth,
  type SpendLogEntry,
  type TenantUserInfo,
} from "../lib/ai-gateway-admin";

interface OverviewResponse {
  ok: boolean;
  configured?: boolean;
  noClaudePolicy?: boolean;
  health?: AiGatewayHealth | null;
  healthError?: string | null;
  models?: string[];
  tenantInfo?: TenantUserInfo | null;
  spendLogs?: SpendLogEntry[];
  error?: string;
}

interface GeneratedKeyResult {
  key: string;
  key_name: string;
  key_hash: string;
  tenant_id: string;
  user_id: string;
  models: string[];
  max_budget?: number | null;
  daily_budget?: number | null;
}

export default function AiGatewayAdminRoute() {
  const [tenantFilter, setTenantFilter] = useState("demo-shared");
  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Key generation form state
  const [newTenantId, setNewTenantId] = useState("");
  const [newUserId, setNewUserId] = useState("");
  const [newAlias, setNewAlias] = useState("");
  const [selectedModels, setSelectedModels] = useState<string[]>([
    "gemini-3.5-flash-lite",
    "gemini-3.5-flash",
  ]);
  const [maxBudget, setMaxBudget] = useState("20");
  const [dailyBudget, setDailyBudget] = useState("2");
  const [rpmLimit, setRpmLimit] = useState("30");
  const [tpmLimit, setTpmLimit] = useState("60000");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [generatedKey, setGeneratedKey] = useState<GeneratedKeyResult | null>(null);
  const [copied, setCopied] = useState(false);

  // Spend logs & key management UI state
  const [logModelFilter, setLogModelFilter] = useState("");
  const [logWindowHours, setLogWindowHours] = useState<string>("all");
  const [keyActionError, setKeyActionError] = useState<string | null>(null);
  const [keyActionBusy, setKeyActionBusy] = useState<string | null>(null);
  const [editingKeyPrefix, setEditingKeyPrefix] = useState<string | null>(null);
  const [editMaxBudget, setEditMaxBudget] = useState("");
  const [editDailyBudget, setEditDailyBudget] = useState("");
  const [editRpmLimit, setEditRpmLimit] = useState("");
  const [editTpmLimit, setEditTpmLimit] = useState("");

  const loadOverview = useCallback(async (tenant: string) => {
    setLoading(true);
    setError(null);
    try {
      const qs = tenant.trim() ? `?tenant_id=${encodeURIComponent(tenant.trim())}` : "";
      const res = await fetch(`/api/ops/ai-gateway${qs}`, { cache: "no-store" });
      const data = (await res.json().catch(() => null)) as OverviewResponse | null;
      if (!data) {
        setError(`HTTP ${res.status}`);
        setOverview(null);
      } else {
        setOverview(data);
        if (!res.ok && data.error) {
          setError(data.error);
        }
      }
    } catch {
      setError("network_error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOverview(tenantFilter);
  }, [loadOverview, tenantFilter]);

  const toggleModel = (model: string) => {
    setSelectedModels((prev) =>
      prev.includes(model) ? prev.filter((m) => m !== model) : [...prev, model],
    );
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setGeneratedKey(null);
    const validated = validateCreateVirtualKeyPayload({
      tenant_id: newTenantId,
      user_id: newUserId || newTenantId,
      key_alias: newAlias || undefined,
      models: selectedModels,
      max_budget: maxBudget,
      daily_budget: dailyBudget,
      rpm_limit: rpmLimit,
      tpm_limit: tpmLimit,
    });
    if (!validated.ok || !validated.data) {
      setFormError(validated.error ?? "invalid_input");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/ops/ai-gateway", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({ action: "generate_key", ...validated.data }),
      });
      const json = (await res.json().catch(() => null)) as {
        ok?: boolean;
        data?: GeneratedKeyResult;
        error?: string;
      } | null;
      if (!res.ok || !json?.ok || !json.data) {
        setFormError(json?.error ?? `HTTP ${res.status}`);
      } else {
        setGeneratedKey(json.data);
        setTenantFilter(validated.data.tenant_id);
        void loadOverview(validated.data.tenant_id);
      }
    } catch {
      setFormError("network_error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopy = async (val: string) => {
    try {
      await navigator.clipboard.writeText(val);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const postKeyAction = async (payload: Record<string, unknown>, busyId: string) => {
    setKeyActionError(null);
    setKeyActionBusy(busyId);
    try {
      const res = await fetch("/api/ops/ai-gateway", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify(payload),
      });
      const json = (await res.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
      } | null;
      if (!res.ok || !json?.ok) {
        setKeyActionError(json?.error ?? `HTTP ${res.status}`);
        return false;
      }
      await loadOverview(tenantFilter);
      return true;
    } catch {
      setKeyActionError("network_error");
      return false;
    } finally {
      setKeyActionBusy(null);
    }
  };

  const handleToggleKey = async (keyPrefix: string, nextEnabled: boolean) => {
    await postKeyAction(
      { action: "update_key", key: keyPrefix, enabled: nextEnabled },
      keyPrefix,
    );
  };

  const handleSaveKeyQuota = async (keyPrefix: string) => {
    const ok = await postKeyAction(
      {
        action: "update_key",
        key: keyPrefix,
        ...(editMaxBudget.trim() ? { max_budget: Number(editMaxBudget) } : {}),
        ...(editDailyBudget.trim() ? { daily_budget: Number(editDailyBudget) } : {}),
        ...(editRpmLimit.trim() ? { rpm_limit: Number(editRpmLimit) } : {}),
        ...(editTpmLimit.trim() ? { tpm_limit: Number(editTpmLimit) } : {}),
      },
      keyPrefix,
    );
    if (ok) {
      setEditingKeyPrefix(null);
    }
  };

  const handleRevokeKey = async (keyPrefix: string) => {
    if (typeof window !== "undefined" && !window.confirm(`确认吊销虚拟 Key ${keyPrefix}？`)) {
      return;
    }
    await postKeyAction({ action: "delete_key", keys: [keyPrefix] }, keyPrefix);
  };

  const filteredSpendLogs = filterSpendLogs(overview?.spendLogs ?? [], {
    tenant: tenantFilter,
    model: logModelFilter,
    windowHours: logWindowHours === "all" ? null : Number(logWindowHours),
  });
  const liveModels = overview?.models ?? [];

  return (
    <div className="space-y-6" data-testid="ai-gateway-admin-page">
      <nav className="flex items-center gap-2 text-xs text-slate-500">
        <BoundaryLink href="/panel/ops" className="hover:text-slate-900">
          运营工作台
        </BoundaryLink>
        <span>/</span>
        <span className="font-medium text-slate-900">AI Gateway 多租户管理</span>
      </nav>

      {/* Header & Health */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold text-slate-900">
                AI Gateway（litellm-rs）运营控制台
              </h1>
              <span
                className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-medium text-rose-700"
                data-testid="no-claude-badge"
              >
                <ShieldAlert className="h-3.5 w-3.5" />
                No Claude 强制策略已生效
              </span>
            </div>
            <p className="mt-1 text-sm text-slate-600">
              集中管理上游模型池、多租户虚拟 Key（sk-xw-...）与预算/RPM/TPM 硬配额。真实上游 API Key 仅存 Vault 与网关服务端。
            </p>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={tenantFilter}
              onChange={(e) => setTenantFilter(e.target.value)}
              placeholder="按租户 ID 筛选"
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              data-testid="tenant-filter-input"
            />
            <button
              type="button"
              onClick={() => void loadOverview(tenantFilter)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
              刷新
            </button>
          </div>
        </div>

        <div className="mt-5 grid gap-4 md:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
              <Activity className="h-4 w-4 text-emerald-600" />
              网关健康状态
            </div>
            <p className="mt-2 text-lg font-semibold text-slate-900">
              {overview?.configured === false
                ? "未配置 BFF 环境变量"
                : overview?.health?.status === "healthy"
                  ? `Healthy (${overview.health.version})`
                  : error || "未知"}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              已启用上游池：{overview?.health?.upstreams ?? 0}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
              <HardDrive className="h-4 w-4 text-sky-600" />
              分布式工作目录存储
            </div>
            <p className="mt-2 text-lg font-semibold text-slate-900">
              JuiceFS + Cloudflare R2
            </p>
            <p className="mt-1 text-xs text-slate-500">
              /mnt/xworkmate/tenants/&lt;tenant_id&gt;/（RAM 缓存，不落本地盘）
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
              <ShieldCheck className="h-4 w-4 text-indigo-600" />
              当前筛选租户消耗
            </div>
            <p className="mt-2 text-lg font-semibold text-slate-900">
              {formatUsd(overview?.tenantInfo?.user_info?.spend)}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              今日：{formatUsd(overview?.tenantInfo?.user_info?.daily_spend)} / 总额度：
              {formatUsd(overview?.tenantInfo?.user_info?.max_budget)}
            </p>
          </div>
        </div>

        {/* Live /v1/models catalog */}
        <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-600">
              实时 /v1/models 发现目录（已过滤 Claude / Anthropic / Bedrock）
            </span>
            <span className="text-xs text-slate-500">
              {liveModels.length > 0 ? `${liveModels.length} 个可用模型` : "待网关连接"}
            </span>
          </div>
          {liveModels.length > 0 ? (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {liveModels.map((modelId) => (
                <span
                  key={modelId}
                  className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 font-mono text-xs text-slate-700"
                >
                  {modelId}
                </span>
              ))}
            </div>
          ) : null}
        </div>
      </section>

      {/* Virtual Key Generator */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-2">
          <KeyRound className="h-5 w-5 text-slate-700" />
          <h2 className="text-base font-semibold text-slate-900">
            签发租户虚拟 Key（仅 admin 可操作，Key 仅展示一次）
          </h2>
        </div>

        <form onSubmit={handleGenerate} className="mt-4 space-y-4">
          <div className="grid gap-4 md:grid-cols-3">
            <label className="block text-sm">
              <span className="font-medium text-slate-700">租户 ID（必填）</span>
              <input
                type="text"
                required
                value={newTenantId}
                onChange={(e) => setNewTenantId(e.target.value)}
                placeholder="tenant-acme"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5"
              />
            </label>
            <label className="block text-sm">
              <span className="font-medium text-slate-700">用户标识</span>
              <input
                type="text"
                value={newUserId}
                onChange={(e) => setNewUserId(e.target.value)}
                placeholder="alice@svc.plus"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5"
              />
            </label>
            <label className="block text-sm">
              <span className="font-medium text-slate-700">Key 别名</span>
              <input
                type="text"
                value={newAlias}
                onChange={(e) => setNewAlias(e.target.value)}
                placeholder="prod-web"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5"
              />
            </label>
          </div>

          <div className="grid gap-4 md:grid-cols-4">
            <label className="block text-sm">
              <span className="font-medium text-slate-700">总预算 (USD)</span>
              <input
                type="number"
                min="0"
                step="0.5"
                value={maxBudget}
                onChange={(e) => setMaxBudget(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5"
              />
            </label>
            <label className="block text-sm">
              <span className="font-medium text-slate-700">日预算 (USD)</span>
              <input
                type="number"
                min="0"
                step="0.5"
                value={dailyBudget}
                onChange={(e) => setDailyBudget(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5"
              />
            </label>
            <label className="block text-sm">
              <span className="font-medium text-slate-700">RPM 限流</span>
              <input
                type="number"
                min="0"
                value={rpmLimit}
                onChange={(e) => setRpmLimit(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5"
              />
            </label>
            <label className="block text-sm">
              <span className="font-medium text-slate-700">TPM 限流</span>
              <input
                type="number"
                min="0"
                value={tpmLimit}
                onChange={(e) => setTpmLimit(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5"
              />
            </label>
          </div>

          <div className="text-sm">
            <span className="font-medium text-slate-700">允许模型白名单（已强制排除 Claude / Anthropic）</span>
            <div className="mt-2 flex flex-wrap gap-2">
              {AI_GATEWAY_ALLOWED_MODELS.map((model) => {
                const active = selectedModels.includes(model);
                return (
                  <button
                    key={model}
                    type="button"
                    onClick={() => toggleModel(model)}
                    className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                      active
                        ? "border-slate-900 bg-slate-900 text-white"
                        : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    {model}
                  </button>
                );
              })}
            </div>
          </div>

          {formError ? (
            <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
              {formError}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={submitting}
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {submitting ? "签发中..." : "签发虚拟 Key"}
          </button>
        </form>

        {generatedKey ? (
          <div className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-4">
            <p className="text-xs font-semibold text-amber-900">
              新虚拟 Key 已生成（离开页面后不再展示明文，请立即妥善保存）
            </p>
            <div className="mt-2 flex items-center gap-2">
              <code className="flex-1 overflow-x-auto rounded bg-white px-3 py-2 text-xs text-slate-900">
                {generatedKey.key}
              </code>
              <button
                type="button"
                onClick={() => void handleCopy(generatedKey.key)}
                className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-white px-3 py-2 text-xs font-medium text-amber-900"
              >
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? "已复制" : "复制"}
              </button>
            </div>
          </div>
        ) : null}
      </section>

      {/* Tenant Keys & Spend Logs */}
      <section className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900">
            租户虚拟 Key 列表（{overview?.tenantInfo?.tenant_id ?? tenantFilter}）
          </h2>
          {keyActionError ? (
            <p className="mt-2 rounded-lg bg-rose-50 px-3 py-1.5 text-xs text-rose-700">
              操作失败：{keyActionError}
            </p>
          ) : null}
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-slate-500">
                <tr>
                  <th className="py-2 pr-3">前缀 / 别名</th>
                  <th className="py-2 pr-3">消耗 / 预算</th>
                  <th className="py-2 pr-3">状态</th>
                  <th className="py-2">管理操作</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(overview?.tenantInfo?.keys ?? []).map((k) => {
                  const isEditing = editingKeyPrefix === k.key_prefix;
                  const busy = keyActionBusy === k.key_prefix;
                  return (
                    <tr key={k.key_prefix + (k.key_alias ?? "")}>
                      <td className="py-2 pr-3 font-mono text-slate-800">
                        {k.key_prefix}
                        {k.key_alias ? <div className="font-sans text-slate-500">{k.key_alias}</div> : null}
                      </td>
                      <td className="py-2 pr-3 text-slate-700">
                        <div>
                          {formatUsd(k.spend)} / {formatUsd(k.max_budget)}
                        </div>
                        {isEditing ? (
                          <div className="mt-2 grid grid-cols-2 gap-1.5">
                            <input
                              type="number"
                              min="0"
                              step="0.5"
                              value={editMaxBudget}
                              onChange={(e) => setEditMaxBudget(e.target.value)}
                              placeholder="总预算"
                              className="rounded border border-slate-300 px-2 py-1 text-xs"
                            />
                            <input
                              type="number"
                              min="0"
                              step="0.5"
                              value={editDailyBudget}
                              onChange={(e) => setEditDailyBudget(e.target.value)}
                              placeholder="日预算"
                              className="rounded border border-slate-300 px-2 py-1 text-xs"
                            />
                            <input
                              type="number"
                              min="0"
                              value={editRpmLimit}
                              onChange={(e) => setEditRpmLimit(e.target.value)}
                              placeholder="RPM"
                              className="rounded border border-slate-300 px-2 py-1 text-xs"
                            />
                            <input
                              type="number"
                              min="0"
                              value={editTpmLimit}
                              onChange={(e) => setEditTpmLimit(e.target.value)}
                              placeholder="TPM"
                              className="rounded border border-slate-300 px-2 py-1 text-xs"
                            />
                          </div>
                        ) : null}
                      </td>
                      <td className="py-2 pr-3">
                        <span
                          className={`rounded-full px-2 py-0.5 font-medium ${
                            k.enabled ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {k.enabled ? "启用" : "禁用"}
                        </span>
                      </td>
                      <td className="py-2">
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleToggleKey(k.key_prefix, !k.enabled)}
                            className="rounded border border-slate-300 px-2 py-0.5 text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                          >
                            {k.enabled ? "停用" : "启用"}
                          </button>
                          {isEditing ? (
                            <>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void handleSaveKeyQuota(k.key_prefix)}
                                className="rounded bg-slate-900 px-2 py-0.5 text-white disabled:opacity-50"
                              >
                                保存
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingKeyPrefix(null)}
                                className="rounded border border-slate-300 px-2 py-0.5 text-slate-600"
                              >
                                取消
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => {
                                setEditingKeyPrefix(k.key_prefix);
                                setEditMaxBudget(k.max_budget != null ? String(k.max_budget) : "");
                                setEditDailyBudget(k.daily_budget != null ? String(k.daily_budget) : "");
                                setEditRpmLimit("");
                                setEditTpmLimit("");
                              }}
                              className="rounded border border-slate-300 px-2 py-0.5 text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                            >
                              调配额
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleRevokeKey(k.key_prefix)}
                            className="rounded border border-rose-200 bg-rose-50 px-2 py-0.5 text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                          >
                            吊销
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {(overview?.tenantInfo?.keys ?? []).length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-4 text-center text-slate-400">
                      暂无记录
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-900">近期消耗审计日志</h2>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={logModelFilter}
                onChange={(e) => setLogModelFilter(e.target.value)}
                placeholder="按模型筛选"
                className="w-32 rounded border border-slate-300 px-2 py-1 text-xs"
              />
              <select
                value={logWindowHours}
                onChange={(e) => setLogWindowHours(e.target.value)}
                className="rounded border border-slate-300 bg-white px-2 py-1 text-xs"
              >
                <option value="all">全部时间</option>
                <option value="1">近 1 小时</option>
                <option value="24">近 24 小时</option>
                <option value="168">近 7 天</option>
              </select>
            </div>
          </div>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-slate-500">
                <tr>
                  <th className="py-2 pr-3">租户 / 模型</th>
                  <th className="py-2 pr-3">Tokens</th>
                  <th className="py-2 pr-3">费用</th>
                  <th className="py-2">状态</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredSpendLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="py-2 pr-3">
                      <div className="font-medium text-slate-800">{log.tenant_id}</div>
                      <div className="text-slate-500">{log.model}</div>
                    </td>
                    <td className="py-2 pr-3 text-slate-700">{log.total_tokens}</td>
                    <td className="py-2 pr-3 text-slate-700">{formatUsd(log.cost_usd)}</td>
                    <td className="py-2 text-slate-700">
                      {log.status_code} ({log.latency_ms}ms)
                    </td>
                  </tr>
                ))}
                {filteredSpendLogs.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-4 text-center text-slate-400">
                      暂无审计记录
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Vault KV v2 Governance */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-base font-semibold text-slate-900">
          Vault KV v2 路径与三权分立策略（只读元数据索引）
        </h2>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 text-slate-500">
              <tr>
                <th className="py-2 pr-3">对象</th>
                <th className="py-2 pr-3">Vault 路径</th>
                <th className="py-2 pr-3">策略</th>
                <th className="py-2">说明</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {AI_GATEWAY_VAULT_PATHS.map((row) => (
                <tr key={row.path}>
                  <td className="py-2 pr-3 font-medium text-slate-800">{row.provider}</td>
                  <td className="py-2 pr-3 font-mono text-slate-700">{row.path}</td>
                  <td className="py-2 pr-3 text-slate-700">{row.policy}</td>
                  <td className="py-2 text-slate-500">{row.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
