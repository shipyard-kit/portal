"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  CheckCircle2,
  Flag,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
} from "lucide-react";

import BoundaryLink from "@/components/common/BoundaryLink";
import {
  formatFlagValue,
  summarizeFlagSource,
  type FeatureFlagBackend,
  type FeatureFlagBackendReadiness,
  type FeatureFlagStatusRow,
  type FeatureFlagValue,
} from "../lib/feature-flags-admin";

type HooksTelemetry = {
  hooksCount: number;
  totalEvaluations: number;
  errorCount: number;
  lastEvaluationAt: string | null;
};

type VaultSummary = {
  endpoint: string;
  workspaceId: string;
  paths: readonly string[];
  roles: readonly string[];
  otelTemporality: string;
  otelApiVersion: string;
};

type OpsFeatureFlagsPayload = {
  ok: boolean;
  activeBackend?: FeatureFlagBackend;
  provider?: {
    backend: FeatureFlagBackend;
    configured: boolean;
    mode: string;
    environment: string | null;
    workspaceId: string;
  };
  backends?: FeatureFlagBackendReadiness[];
  vaultSummary?: VaultSummary;
  hooksTelemetry?: HooksTelemetry;
  flags?: FeatureFlagStatusRow[];
  error?: string;
};

export default function OpsFeatureFlagsRoute() {
  const [data, setData] = useState<OpsFeatureFlagsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [reason, setReason] = useState("");

  const loadStatus = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/ops/feature-flags", {
        credentials: "include",
        cache: "no-store",
        headers: { Accept: "application/json" },
      });
      const payload = (await response
        .json()
        .catch(() => null)) as OpsFeatureFlagsPayload | null;
      if (!response.ok || !payload?.ok) {
        setError(payload?.error ?? `HTTP ${response.status}`);
        setData(payload);
        return;
      }
      setData(payload);
    } catch {
      setError("network_error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  const mutate = useCallback(
    async (
      busyId: string,
      body: Record<string, unknown>,
      successMessage: string,
    ) => {
      setBusyKey(busyId);
      setError(null);
      setNotice(null);
      try {
        const response = await fetch("/api/ops/feature-flags", {
          method: "POST",
          credentials: "include",
          cache: "no-store",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        const payload = (await response.json().catch(() => null)) as {
          ok?: boolean;
          error?: string;
          flags?: FeatureFlagStatusRow[];
        } | null;
        if (!response.ok || !payload?.ok) {
          setError(payload?.error ?? `HTTP ${response.status}`);
          return;
        }
        if (Array.isArray(payload.flags)) {
          setData((prev) =>
            prev ? { ...prev, flags: payload.flags } : prev,
          );
        }
        setNotice(successMessage);
        if (body.action === "sync") {
          await loadStatus();
        }
      } catch {
        setError("network_error");
      } finally {
        setBusyKey(null);
      }
    },
    [loadStatus],
  );

  const handleToggle = (flag: FeatureFlagStatusRow, nextValue: FeatureFlagValue) => {
    void mutate(
      flag.key,
      {
        action: "set_override",
        key: flag.key,
        value: nextValue,
        reason: reason.trim() || undefined,
      },
      `已更新 ${flag.key} -> ${formatFlagValue(nextValue)}`,
    );
  };

  return (
    <div className="space-y-6" data-testid="ops-feature-flags-page">
      <nav className="flex items-center gap-2 text-xs text-slate-500 dark:text-text-muted">
        <BoundaryLink href="/panel/ops" className="hover:text-slate-900 dark:hover:text-text">
          运营工作台
        </BoundaryLink>
        <span>/</span>
        <span className="font-medium text-slate-900 dark:text-text">特性开关治理</span>
      </nav>

      <header className="flex flex-wrap items-start justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 dark:border-surface-border dark:bg-surface">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <SlidersHorizontal className="h-5 w-5 text-slate-700 dark:text-text" aria-hidden="true" />
            <h1 className="text-lg font-semibold text-slate-900 dark:text-text">
              OpenFeature 多后端特性开关控制台
            </h1>
            <span
              data-testid="active-backend-badge"
              className="rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700 dark:border-surface-border dark:bg-surface-muted dark:text-text"
            >
              FEATURE_FLAG_BACKEND: {data?.activeBackend ?? "fallback"}
            </span>
          </div>
          <p className="text-sm text-slate-600 dark:text-text-muted">
            统一管理可插拔评估后端、全局观测 Hooks、Vault KV v2 契约与一键回滚。
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="flags-sync-button"
            disabled={busyKey !== null || loading}
            onClick={() => void mutate("sync", { action: "sync" }, "已完成快照刷新")}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 dark:border-surface-border dark:bg-surface dark:text-text"
          >
            <RefreshCw className={`h-4 w-4 ${busyKey === "sync" ? "animate-spin" : ""}`} aria-hidden="true" />
            <span>刷新快照</span>
          </button>
          <button
            type="button"
            data-testid="flags-rollback-all-button"
            disabled={busyKey !== null || loading}
            onClick={() => void mutate("rollback-all", { action: "rollback" }, "已回滚全部运行时覆盖")}
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-sm font-medium text-amber-800 transition hover:bg-amber-100 disabled:opacity-50"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>一键回滚</span>
          </button>
        </div>
      </header>

      {error ? (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          操作失败：{error}
        </div>
      ) : null}
      {notice ? (
        <div role="status" className="inline-flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm text-emerald-700">
          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          <span>{notice}</span>
        </div>
      ) : null}

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4" aria-label="评估后端就绪状态">
        {(data?.backends ?? []).map((item) => (
          <article
            key={item.backend}
            data-testid={`backend-card-${item.backend}`}
            className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-white p-4 dark:border-surface-border dark:bg-surface"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-text">
                {item.label}
              </h2>
              <span
                className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                  item.active
                    ? "bg-emerald-100 text-emerald-800"
                    : item.configured
                      ? "bg-blue-100 text-blue-800"
                      : "bg-slate-100 text-slate-600"
                }`}
              >
                {item.active ? "当前激活" : item.configured ? "已配置" : "未配置"}
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-text-muted">{item.description}</p>
            <p className="mt-auto text-xs text-slate-500 dark:text-text-muted">
              {item.endpointHost ? `端点：${item.endpointHost}` : "使用声明式回退默认值"}
            </p>
          </article>
        ))}
      </section>

      <section className="rounded-xl border border-slate-200 bg-white dark:border-surface-border dark:bg-surface">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5 dark:border-surface-border">
          <div className="flex items-center gap-2">
            <Flag className="h-4 w-4 text-slate-600 dark:text-text-muted" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-text">
              开关列表与运行时覆盖
            </h2>
          </div>
          <input
            type="text"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="变更原因（可选，禁止包含邮箱或密钥）"
            aria-label="变更原因"
            className="w-full max-w-sm rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-900 outline-none focus:border-slate-400 dark:border-surface-border dark:bg-surface-muted dark:text-text"
          />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600 dark:border-surface-border dark:bg-surface-muted dark:text-text-muted">
              <tr>
                <th className="px-5 py-3">Flag Key</th>
                <th className="px-4 py-3">当前值</th>
                <th className="px-4 py-3">来源</th>
                <th className="px-4 py-3">说明</th>
                <th className="px-5 py-3 text-right">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-surface-border">
              {(data?.flags ?? []).map((flag) => (
                <tr key={flag.key} data-testid={`flag-row-${flag.key}`}>
                  <td className="px-5 py-3.5 font-mono text-xs text-slate-900 dark:text-text">
                    {flag.key}
                  </td>
                  <td className="px-4 py-3.5">
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-800 dark:bg-surface-muted dark:text-text">
                      {formatFlagValue(flag.effectiveValue)}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 text-xs text-slate-600 dark:text-text-muted">
                    {summarizeFlagSource(flag.source)}
                  </td>
                  <td className="px-4 py-3.5 text-xs text-slate-600 dark:text-text-muted">
                    {flag.description}
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <div className="inline-flex items-center gap-2">
                      {flag.valueType === "boolean" ? (
                        <button
                          type="button"
                          data-testid={`toggle-${flag.key}`}
                          disabled={busyKey !== null}
                          onClick={() => handleToggle(flag, !flag.effectiveValue)}
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-800 transition hover:bg-slate-50 disabled:opacity-50 dark:border-surface-border dark:bg-surface dark:text-text"
                        >
                          {flag.effectiveValue ? "关闭" : "开启"}
                        </button>
                      ) : (
                        <select
                          aria-label={`选择 ${flag.key} 值`}
                          value={String(flag.effectiveValue)}
                          disabled={busyKey !== null}
                          onChange={(event) => handleToggle(flag, event.target.value)}
                          className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs text-slate-800 dark:border-surface-border dark:bg-surface dark:text-text"
                        >
                          {(flag.allowedValues ?? []).map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      )}
                      {flag.source === "override" ? (
                        <button
                          type="button"
                          data-testid={`rollback-${flag.key}`}
                          disabled={busyKey !== null}
                          onClick={() =>
                            void mutate(
                              `rollback-${flag.key}`,
                              { action: "rollback", key: flag.key },
                              `已回滚 ${flag.key}`,
                            )
                          }
                          className="rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800 hover:bg-amber-100 disabled:opacity-50"
                        >
                          回滚
                        </button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 dark:border-surface-border dark:bg-surface">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-slate-600 dark:text-text-muted" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-text">
              Vault KV v2 治理摘要
            </h2>
          </div>
          <dl className="grid gap-2 text-xs text-slate-600 dark:text-text-muted">
            <div className="flex justify-between gap-4">
              <dt>Guance DataWay</dt>
              <dd className="font-mono text-slate-900 dark:text-text">
                {data?.vaultSummary?.endpoint ?? "https://cn6-openway.guance.com"}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt>Workspace ID</dt>
              <dd className="font-mono text-slate-900 dark:text-text">
                {data?.vaultSummary?.workspaceId ?? "-"}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt>OTel Temporality</dt>
              <dd className="font-mono text-slate-900 dark:text-text">
                {data?.vaultSummary?.otelTemporality ?? "delta"} (@opentelemetry/api {data?.vaultSummary?.otelApiVersion ?? "1.9.1"})
              </dd>
            </div>
          </dl>
          <ul className="space-y-1 text-xs font-mono text-slate-500 dark:text-text-muted">
            {(data?.vaultSummary?.paths ?? []).map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </section>

        <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 dark:border-surface-border dark:bg-surface">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-slate-600 dark:text-text-muted" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-text">
              全局 Hooks 观测摘要（零 PII）
            </h2>
          </div>
          <dl className="grid grid-cols-3 gap-3 text-center">
            <div className="rounded-lg bg-slate-50 p-3 dark:bg-surface-muted">
              <dt className="text-xs text-slate-500 dark:text-text-muted">Hooks</dt>
              <dd className="text-base font-semibold text-slate-900 dark:text-text">
                {data?.hooksTelemetry?.hooksCount ?? 0}
              </dd>
            </div>
            <div className="rounded-lg bg-slate-50 p-3 dark:bg-surface-muted">
              <dt className="text-xs text-slate-500 dark:text-text-muted">评估次数</dt>
              <dd className="text-base font-semibold text-slate-900 dark:text-text">
                {data?.hooksTelemetry?.totalEvaluations ?? 0}
              </dd>
            </div>
            <div className="rounded-lg bg-slate-50 p-3 dark:bg-surface-muted">
              <dt className="text-xs text-slate-500 dark:text-text-muted">回退错误</dt>
              <dd className="text-base font-semibold text-slate-900 dark:text-text">
                {data?.hooksTelemetry?.errorCount ?? 0}
              </dd>
            </div>
          </dl>
        </section>
      </div>
    </div>
  );
}
