"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  Cpu,
  ExternalLink,
  HardDrive,
  RefreshCw,
  Search,
  Server,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";

import BoundaryLink from "@/components/common/BoundaryLink";
import type { FluxgateHeaderObservation } from "@/lib/fluxgateHeaderBypass";
import type {
  GFeatureEvalResult,
  GuanceBypassRuntimeSnapshot,
} from "@/lib/guanceBypass";
import {
  DSH_BUILTIN_PLUGIN_MATRIX,
  DSH_KERNEL_BASELINE,
  FORBIDDEN_HOST_SERVICES,
  HOST_SECURITY_BASELINE,
  JUICEFS_STORAGE_CONTRACT,
  MCP_MANAGER_POLICY,
  REMOTE_DESKTOP_SYSTEMD_SERVICES,
  filterPluginMatrix,
  summarizePluginMatrix,
  type RuntimeSnapshotResponse,
} from "../lib/xworkmate-runtime-admin";

type PluginFilterKey = "all" | "cloud-web" | "desktop-only" | "cloud-extension";

const FILTER_OPTIONS: ReadonlyArray<{ key: PluginFilterKey; label: string }> = [
  { key: "all", label: "全部" },
  { key: "cloud-web", label: "cloud-web 启用" },
  { key: "desktop-only", label: "仅桌面端 / 云端排除" },
  { key: "cloud-extension", label: "云端扩展与连接器" },
];

export default function XWorkmateRuntimeAdminRoute() {
  const [snapshot, setSnapshot] = useState<RuntimeSnapshotResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [pluginFilter, setPluginFilter] = useState<PluginFilterKey>("all");
  const [pluginQuery, setPluginQuery] = useState("");

  // FluxGate × RUM/GFeature sidecar state (client-side fail-open inspection)
  const [bypassStatus, setBypassStatus] = useState<GuanceBypassRuntimeSnapshot | null>(null);
  const [fluxgateObservations, setFluxgateObservations] = useState<
    readonly FluxgateHeaderObservation[]
  >([]);
  const [flagKey, setFlagKey] = useState("fluxgate_hybrid_canary");
  const [flagEvalLoading, setFlagEvalLoading] = useState(false);
  const [flagResult, setFlagResult] = useState<GFeatureEvalResult<boolean> | null>(null);

  const refreshBypassSnapshot = useCallback(() => {
    if (typeof window === "undefined") return;
    const bridge = window.__SHIPYARD_GUANCE_BYPASS__;
    setBypassStatus(bridge?.status ?? null);
    setFluxgateObservations(bridge?.getFluxgateObservations?.() ?? []);
  }, []);

  const loadSnapshot = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/ops/xworkmate-runtime", { cache: "no-store" });
      const data = (await res.json().catch(() => null)) as
        | (RuntimeSnapshotResponse & { error?: string })
        | null;
      if (!res.ok || !data) {
        setError(data?.error ?? `HTTP ${res.status}`);
        setSnapshot(null);
      } else {
        setSnapshot(data);
      }
    } catch {
      setError("network_error");
    } finally {
      setLoading(false);
      refreshBypassSnapshot();
    }
  }, [refreshBypassSnapshot]);

  useEffect(() => {
    void loadSnapshot();
  }, [loadSnapshot]);

  const handleEvaluateFlag = async (e: React.FormEvent) => {
    e.preventDefault();
    const key = flagKey.trim();
    if (!key) return;
    setFlagEvalLoading(true);
    try {
      const bridge =
        typeof window !== "undefined" ? window.__SHIPYARD_GUANCE_BYPASS__ : undefined;
      if (!bridge) {
        setFlagResult({
          key,
          value: false,
          source: "disabled",
          reason: "BYPASS_NOT_ENABLED",
        });
      } else {
        const res = await bridge.evaluateFlag<boolean>(key, false, {
          surface: "admin_ops_xworkmate_runtime",
        });
        setFlagResult(res);
      }
    } catch {
      setFlagResult({
        key,
        value: false,
        source: "fallback_error",
        reason: "EVAL_EXCEPTION",
      });
    } finally {
      setFlagEvalLoading(false);
      refreshBypassSnapshot();
    }
  };

  const pluginSummary = snapshot?.pluginSummary ?? summarizePluginMatrix(DSH_BUILTIN_PLUGIN_MATRIX);
  const filteredPlugins = useMemo(
    () => filterPluginMatrix(DSH_BUILTIN_PLUGIN_MATRIX, pluginFilter, pluginQuery),
    [pluginFilter, pluginQuery],
  );
  const kernel = snapshot?.kernel ?? DSH_KERNEL_BASELINE;
  const storage = snapshot?.storage ?? JUICEFS_STORAGE_CONTRACT;
  const services = snapshot?.services ?? REMOTE_DESKTOP_SYSTEMD_SERVICES;
  const forbiddenServices = snapshot?.forbiddenServices ?? FORBIDDEN_HOST_SERVICES;

  return (
    <div className="space-y-6 p-6">
      {/* Header Banner */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Cpu className="h-5 w-5 text-indigo-600" />
              <h1 className="text-xl font-bold text-slate-900">
                XWorkmate 运行时与插件治理
              </h1>
              <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700">
                DSH {kernel.dshVersion}
              </span>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                Distro v{kernel.distroVersion}
              </span>
            </div>
            <p className="text-sm text-slate-600">
              {kernel.editionEnvVar}=<code className="rounded bg-slate-100 px-1 font-mono text-xs">{kernel.activeEdition}</code>
              {" · "}核心 bundle：<strong>{kernel.cloudWebBundleCount}</strong> 个已启用（桌面端 {kernel.desktopBundleCount} 个 / 排除 {kernel.cloudWebExcludedBundles.length} 个 / 禁用条目 {kernel.cloudWebDisabledEntries.join(", ")}）
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
                <ShieldCheck className="h-3.5 w-3.5" />
                No Claude 已生效
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
                <HardDrive className="h-3.5 w-3.5" />
                JuiceFS 零落盘
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
                <ShieldCheck className="h-3.5 w-3.5" />
                Non-Admin stdio 已禁用
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void loadSnapshot()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
              刷新探针
            </button>
            <BoundaryLink
              href="/panel/ops/ai-gateway"
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-sm font-medium text-white hover:bg-slate-800"
            >
              AI Gateway 管理
            </BoundaryLink>
            <a
              href={`https://${kernel.hostDomain}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              打开远程桌面
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
        {error ? (
          <div className="mt-4 flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
            <ShieldAlert className="h-4 w-4 shrink-0" />
            探针请求异常：{error}
          </div>
        ) : null}
      </div>

      {/* Live Node Health Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-5">
        {(snapshot?.probes ?? []).map((probe) => (
          <div
            key={probe.id}
            className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-500">{probe.label}</span>
              <span
                className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                  probe.ok
                    ? "bg-emerald-50 text-emerald-700"
                    : "bg-rose-50 text-rose-700"
                }`}
              >
                {probe.ok ? "健康" : "异常"}
              </span>
            </div>
            <div className="mt-2 text-lg font-semibold text-slate-900">
              {probe.statusCode !== null ? `HTTP ${probe.statusCode}` : "不可达"}
            </div>
            <div className="mt-1 text-xs text-slate-600">{probe.detail}</div>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span>{probe.latencyMs}ms</span>
              {probe.fluxgateUpstream ? (
                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-700">
                  {probe.fluxgateUpstream}
                </span>
              ) : null}
              {probe.tokenLeakFree === false ? (
                <span className="rounded bg-rose-100 px-1.5 py-0.5 font-medium text-rose-700">
                  TOKEN 泄露风险
                </span>
              ) : null}
            </div>
          </div>
        ))}

        {/* litellm-rs Wiring Card */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500">litellm-rs 网关接线</span>
            <span
              className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                snapshot?.gateway.configured && snapshot.gateway.healthy
                  ? "bg-emerald-50 text-emerald-700"
                  : snapshot?.gateway.configured
                    ? "bg-amber-50 text-amber-700"
                    : "bg-slate-100 text-slate-700"
              }`}
            >
              {snapshot?.gateway.configured && snapshot.gateway.healthy
                ? "已接线"
                : snapshot?.gateway.configured
                  ? "异常"
                  : "未配置"}
            </span>
          </div>
          <div className="mt-2 text-lg font-semibold text-slate-900">
            {snapshot?.gateway.configured
              ? snapshot.gateway.statusCode !== null
                ? `HTTP ${snapshot.gateway.statusCode}`
                : "待响应"
              : "待注入 Secret"}
          </div>
          <div className="mt-1 text-xs text-slate-600">
            {snapshot?.gateway.configured
              ? snapshot.gateway.baseUrlHost ?? "已配置"
              : "需注入 LITELLM_RS_BASE_URL 与 LITELLM_RS_MASTER_KEY"}
          </div>
        </div>
      </div>

      {/* FluxGate × RUM/GFeature Sidecar Panel */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Activity className="h-5 w-5 text-indigo-600" />
              <h2 className="text-base font-semibold text-slate-900">
                FluxGate × RUM/GFeature 灰度旁路验证
              </h2>
            </div>
            <p className="text-xs text-slate-600">
              默认关闭、fail-open。仅读取 <code className="rounded bg-slate-100 px-1">X-Fluxgate-Upstream</code> 与 <code className="rounded bg-slate-100 px-1">X-Fluxgate-Fallback</code>，将 Flag 变体 × FluxGate 上游 × 用户体感关联到观测云看板。
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span
              className={`rounded-full px-2.5 py-0.5 font-medium ${
                bypassStatus?.enabled
                  ? "bg-emerald-50 text-emerald-700"
                  : "bg-slate-100 text-slate-700"
              }`}
            >
              Bypass: {bypassStatus?.enabled ? "已开启" : "关闭"}
            </span>
            <span
              className={`rounded-full px-2.5 py-0.5 font-medium ${
                bypassStatus?.fluxgateHeaderBypass
                  ? "bg-emerald-50 text-emerald-700"
                  : "bg-slate-100 text-slate-700"
              }`}
            >
              Header 旁路: {bypassStatus?.fluxgateHeaderBypass ? "已开启" : "关闭"}
            </span>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-medium text-slate-700">
              RUM: {bypassStatus?.rumEnabled ? bypassStatus.rumTransport : "none"}
            </span>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-medium text-slate-700">
              GFeature: {bypassStatus?.gfeatureEnabled ? bypassStatus.gfeatureMode : "none"}
            </span>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
          <form
            onSubmit={handleEvaluateFlag}
            className="rounded-lg border border-slate-200 bg-slate-50 p-4"
          >
            <div className="text-sm font-medium text-slate-900">
              Fail-Open Feature Flag 评估验证
            </div>
            <div className="mt-2 flex gap-2">
              <input
                type="text"
                value={flagKey}
                onChange={(e) => setFlagKey(e.target.value)}
                placeholder="输入 Flag Key，例如 fluxgate_hybrid_canary"
                className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={flagEvalLoading}
                className="rounded-lg bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                {flagEvalLoading ? "评估中..." : "评估 Flag"}
              </button>
            </div>
            {flagResult ? (
              <div className="mt-3 rounded border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700">
                key=<strong>{flagResult.key}</strong> · value=
                <strong>{String(flagResult.value)}</strong> · source=
                <code className="rounded bg-slate-100 px-1">{flagResult.source}</code>
                {flagResult.variant ? ` · variant=${flagResult.variant}` : ""}
                {flagResult.reason ? ` · reason=${flagResult.reason}` : ""}
              </div>
            ) : (
              <div className="mt-3 text-xs text-slate-500">
                点击评估后将调用 window.__SHIPYARD_GUANCE_BYPASS__.evaluateFlag()（未开启时安全回退默认值）。
              </div>
            )}
          </form>

          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-slate-900">
                近期响应头观测缓存（最多 20 条）
              </span>
              <button
                type="button"
                onClick={refreshBypassSnapshot}
                className="text-xs font-medium text-indigo-600 hover:text-indigo-700"
              >
                刷新缓存
              </button>
            </div>
            {fluxgateObservations.length === 0 ? (
              <div className="mt-2 text-xs text-slate-500">
                暂无观测记录（需启用 GUANCE_BYPASS_ENABLED=1 与 GUANCE_FLUXGATE_HEADER_BYPASS_ENABLED=1，且经由 FluxGate hybrid_proxy 返回响应头）。
              </div>
            ) : (
              <div className="mt-2 max-h-40 overflow-auto rounded border border-slate-200 bg-white">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
                    <tr>
                      <th className="px-2 py-1.5">路由</th>
                      <th className="px-2 py-1.5">Upstream</th>
                      <th className="px-2 py-1.5">Fallback</th>
                      <th className="px-2 py-1.5">状态</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {fluxgateObservations.map((obs, idx) => (
                      <tr key={`${obs.observedAt}-${idx}`}>
                        <td className="px-2 py-1.5 font-mono text-slate-800">{obs.routePath}</td>
                        <td className="px-2 py-1.5 text-slate-700">{obs.upstream}</td>
                        <td className="px-2 py-1.5 text-slate-600">{obs.fallback}</td>
                        <td className="px-2 py-1.5 text-slate-700">{obs.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Plugin Matrix */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              DSH 内置插件矩阵（cloud-web vs desktop）
            </h2>
            <p className="mt-0.5 text-xs text-slate-600">
              总计 {pluginSummary.total} 项：已挂载 {pluginSummary.mountedCount} · 待挂载 {pluginSummary.pendingMountCount} · cloud-web {pluginSummary.cloudWebCount} · desktop {pluginSummary.desktopCount}（仅桌面端 {pluginSummary.desktopOnlyCount}）· 云端扩展 {pluginSummary.cloudExtensionCount} · 连接器 {pluginSummary.connectorCount}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              MCP 策略：<code className="rounded bg-slate-100 px-1">allowNonAdminStdio={String(MCP_MANAGER_POLICY.allowNonAdminStdio)}</code> · 白名单变量 <code className="rounded bg-slate-100 px-1">{MCP_MANAGER_POLICY.allowlistEnvVar}</code>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {FILTER_OPTIONS.map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setPluginFilter(opt.key)}
                className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                  pluginFilter === opt.key
                    ? "bg-slate-900 text-white"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="relative mt-4 max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={pluginQuery}
            onChange={(e) => setPluginQuery(e.target.value)}
            placeholder="搜索插件名或说明..."
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead className="border-b border-slate-200 text-xs text-slate-500">
              <tr>
                <th className="py-2 pr-4">插件名称</th>
                <th className="py-2 pr-4">层级</th>
                <th className="py-2 pr-4">挂载状态</th>
                <th className="py-2 pr-4">版本</th>
                <th className="py-2 pr-4">desktop</th>
                <th className="py-2 pr-4">cloud-web</th>
                <th className="py-2">说明 / 云端排除原因</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filteredPlugins.map((entry) => (
                <tr key={`${entry.layer}-${entry.name}`}>
                  <td className="py-2.5 pr-4 font-mono font-medium text-slate-900">
                    {entry.name}
                  </td>
                  <td className="py-2.5 pr-4">
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-slate-700">
                      {entry.layer}
                    </span>
                  </td>
                  <td className="py-2.5 pr-4">
                    <span
                      className={`rounded-full px-2 py-0.5 font-medium ${
                        entry.mountState === "mounted"
                          ? "bg-emerald-50 text-emerald-700"
                          : entry.mountState === "declared_metadata_pending_mount"
                            ? "bg-amber-50 text-amber-700"
                            : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {entry.mountState}
                    </span>
                  </td>
                  <td className="py-2.5 pr-4 text-slate-600">{entry.version}</td>
                  <td className="py-2.5 pr-4">
                    {entry.editions.includes("desktop") ? (
                      <span className="font-medium text-emerald-700">启用</span>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </td>
                  <td className="py-2.5 pr-4">
                    {entry.editions.includes("cloud-web") ? (
                      <span className="font-medium text-emerald-700">启用</span>
                    ) : (
                      <span className="font-medium text-amber-700">已排除</span>
                    )}
                  </td>
                  <td className="py-2.5 text-slate-600">
                    {entry.excludedInCloudWebReason ?? entry.notes ?? "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* JuiceFS Storage & systemd Services */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center gap-2">
            <HardDrive className="h-5 w-5 text-indigo-600" />
            <h2 className="text-base font-semibold text-slate-900">
              JuiceFS + Cloudflare R2 零落盘契约
            </h2>
          </div>
          <dl className="mt-4 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
            <div className="rounded-lg bg-slate-50 p-3">
              <dt className="text-slate-500">挂载路径</dt>
              <dd className="mt-1 font-mono font-medium text-slate-900">{storage.mountPath}</dd>
            </div>
            <div className="rounded-lg bg-slate-50 p-3">
              <dt className="text-slate-500">对象存储</dt>
              <dd className="mt-1 font-medium text-slate-900">{storage.objectStore}</dd>
            </div>
            <div className="rounded-lg bg-slate-50 p-3">
              <dt className="text-slate-500">纯内存缓存</dt>
              <dd className="mt-1 font-mono text-slate-900">
                {storage.cacheDir} ({storage.cacheSizeMiB} MiB)
              </dd>
            </div>
            <div className="rounded-lg bg-slate-50 p-3">
              <dt className="text-slate-500">元数据备份周期</dt>
              <dd className="mt-1 font-medium text-slate-900">{storage.backupMetaInterval}</dd>
            </div>
            <div className="rounded-lg bg-slate-50 p-3 sm:col-span-2">
              <dt className="text-slate-500">租户隔离根目录与默认配额</dt>
              <dd className="mt-1 font-mono text-slate-900">{storage.tenantRootTemplate}</dd>
              <dd className="mt-1 text-slate-600">
                本地默认工作区重定向：<code className="rounded bg-white px-1">{storage.localSsdRedirectPath}</code> · 单租户默认：最多 {storage.defaultTenantQuota.maxWorkspaces} 个工作区 ·{" "}
                {storage.defaultTenantQuota.maxStorageMiB} MiB · 单次备份上限{" "}
                {storage.defaultTenantQuota.maxBackupMiBPerRun} MiB
              </dd>
            </div>
            <div className="rounded-lg bg-slate-50 p-3 sm:col-span-2">
              <dt className="text-slate-500">安全隔离与 SSO 基线</dt>
              <dd className="mt-1 text-slate-700">
                公网 TCP 仅开放：<strong>{HOST_SECURITY_BASELINE.publicTcpPorts.join(" / ")}</strong> · 回环端口：{HOST_SECURITY_BASELINE.loopbackPorts.join(" / ")} · SSO：{HOST_SECURITY_BASELINE.ssoProvider}
              </dd>
              <dd className="mt-1 font-mono text-slate-600">
                frame-ancestors: {HOST_SECURITY_BASELINE.frameAncestors.join(" ")}
              </dd>
            </div>
          </dl>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center gap-2">
            <Server className="h-5 w-5 text-indigo-600" />
            <h2 className="text-base font-semibold text-slate-900">
              主机 systemd 服务基线（7 启用 / 5 禁用）
            </h2>
          </div>
          <div className="mt-4 space-y-2 text-xs">
            {services.map((svc) => (
              <div
                key={svc.unit}
                className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2"
              >
                <span className="font-mono font-medium text-slate-900">{svc.unit}</span>
                <span className="text-slate-500">{svc.listen}</span>
                <span className="rounded bg-white px-1.5 py-0.5 text-slate-600">{svc.memoryMax}</span>
                <span className="hidden text-slate-600 sm:inline">{svc.role}</span>
              </div>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-1.5 text-xs">
            <span className="font-medium text-slate-600">严禁安装：</span>
            {forbiddenServices.map((name) => (
              <span
                key={name}
                className="rounded-full bg-rose-50 px-2 py-0.5 font-mono text-rose-700"
              >
                {name}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
