/**
 * XWorkmate Remote Desktop / DSH 0.4.0-rc.1 运行时治理纯模块（无 "use client"）。
 * 供 Server Route Handler、服务端探活客户端与 Admin UI 共同复用，避免 RSC 边界报错。
 * 插件清单严格对齐 `xworkmate-dsh-plugin-editions.yaml` 与 `distro.manifest.json` (v1.2.7 / DSH 0.4.0-rc.1)。
 */

type DshEdition = "desktop" | "cloud-web";
type PluginLayer = "default" | "distro" | "cloud-extension" | "connector";
type PluginMountState = "mounted" | "declared_metadata_pending_mount" | "excluded";

export interface DshPluginEntry {
  readonly name: string;
  readonly version: string;
  readonly source: string;
  readonly layer: PluginLayer;
  readonly editions: readonly DshEdition[];
  readonly mountState: PluginMountState;
  readonly repository?: string;
  readonly notes?: string;
  readonly excludedInCloudWebReason?: string;
}

export interface RuntimeProbeResult {
  readonly id: string;
  readonly label: string;
  readonly url: string;
  readonly ok: boolean;
  readonly statusCode: number | null;
  readonly latencyMs: number;
  readonly detail: string;
  readonly authEnforced?: boolean;
  readonly tokenLeakFree?: boolean;
  readonly accountsEnabled?: boolean;
  readonly fluxgateUpstream?: string | null;
  readonly fluxgateFallback?: string | null;
}

export interface GatewayWiringStatus {
  readonly configured: boolean;
  readonly healthy: boolean;
  readonly statusCode: number | null;
  readonly baseUrlHost: string | null;
  readonly error: string | null;
}

interface SystemdServiceSpec {
  readonly unit: string;
  readonly listen: string;
  readonly memoryMax: string;
  readonly role: string;
}

export interface RuntimeSnapshotResponse {
  readonly ok: boolean;
  readonly checkedAt: string;
  readonly hostUrl: string;
  readonly kernel: typeof DSH_KERNEL_BASELINE;
  readonly probes: readonly RuntimeProbeResult[];
  readonly gateway: GatewayWiringStatus;
  readonly compliance: {
    readonly noClaudeEnforced: boolean;
    readonly zeroLocalDiskPolicy: boolean;
    readonly nonAdminStdioBlocked: boolean;
    readonly desktopTokenLeakFree: boolean;
    readonly allEdgeProbesHealthy: boolean;
  };
  readonly storage: typeof JUICEFS_STORAGE_CONTRACT;
  readonly services: readonly SystemdServiceSpec[];
  readonly forbiddenServices: readonly string[];
  readonly pluginSummary: {
    readonly total: number;
    readonly cloudWebCount: number;
    readonly desktopCount: number;
    readonly desktopOnlyCount: number;
    readonly mountedCount: number;
    readonly pendingMountCount: number;
    readonly cloudExtensionCount: number;
    readonly connectorCount: number;
  };
}

export const DSH_KERNEL_BASELINE = {
  distroVersion: "1.2.7",
  dshVersion: "0.4.0-rc.1",
  cordisVersion: "~4.3.0",
  nodeVersion: "24.20.0",
  profileName: "xworkmate-distro",
  editionEnvVar: "XWORKMATE_RUNTIME_EDITION",
  activeEdition: "cloud-web",
  desktopBundleCount: 23,
  cloudWebBundleCount: 17,
  baseBundles: ["@deepseek-ai/dsh-base", "@deepseek-ai/dsh-web-app"] as readonly string[],
  hostDomain: "xworkmate-remote-desktop.svc.plus",
  cloudWebDisabledEntries: ["ui-cua", "cua-runtime"] as readonly string[],
  cloudWebExcludedBundles: [
    "@deepseek-ai/dsh-subagent-claude-code",
    "dsh-chat-import",
    "ds-harness-remote",
    "dsh-subagent-antigravity",
    "dsh-browser-use-bundle",
    "dsh-xconnect-one",
  ] as readonly string[],
  requiredFrameAncestors: [
    "'self'",
    "https://console.svc.plus",
    "https://xworkmate.svc.plus",
  ] as readonly string[],
} as const;

export const MCP_MANAGER_POLICY = {
  allowNonAdminStdio: false,
  allowlistEnvVar: "XWORKMATE_MCP_ALLOWLIST",
  enforcement: "admin-allowlist-only",
} as const;

export const HOST_SECURITY_BASELINE = {
  publicTcpPorts: [22, 80, 443] as readonly number[],
  loopbackPorts: [3000, 4000, 8090, 8787] as readonly number[],
  ssoProvider: "https://accounts.svc.plus",
  frameAncestors: [
    "'self'",
    "https://console.svc.plus",
    "https://xworkmate.svc.plus",
  ] as readonly string[],
} as const;

export const DSH_BUILTIN_PLUGIN_MATRIX: readonly DshPluginEntry[] = [
  // 20 defaultPlugins (12 shared desktop + cloud-web, 8 desktop-only)
  {
    name: "dsh-xconnect-one",
    version: "workspace:*",
    source: "workspace",
    layer: "default",
    editions: ["desktop"],
    mountState: "excluded",
    excludedInCloudWebReason: "本地隧道客户端，云端容器不运行",
  },
  {
    name: "dsh-mobile-plugin",
    version: "workspace:*",
    source: "workspace",
    layer: "default",
    editions: ["desktop", "cloud-web"],
    mountState: "mounted",
  },
  {
    name: "dshmarket",
    version: "1.89.1",
    source: "npm",
    layer: "default",
    editions: ["desktop", "cloud-web"],
    mountState: "mounted",
  },
  {
    name: "dsh-connectors",
    version: "workspace:*",
    source: "workspace",
    layer: "default",
    editions: ["desktop", "cloud-web"],
    mountState: "mounted",
  },
  {
    name: "dsh-subagent-antigravity",
    version: "workspace:*",
    source: "workspace",
    layer: "default",
    editions: ["desktop"],
    mountState: "excluded",
    excludedInCloudWebReason: "依赖本机 Antigravity CLI",
  },
  {
    name: "@deepseek-ai/dsh-browser-use",
    version: "0.4.0-rc.1",
    source: "npm",
    layer: "default",
    editions: ["desktop"],
    mountState: "excluded",
    excludedInCloudWebReason: "由 dsh-browser-use-bundle 挂载，仅桌面端启用",
  },
  {
    name: "@deepseek-ai/dsh-experimental-browser-use-playwright-mcp",
    version: "0.4.0-rc.1",
    source: "npm",
    layer: "default",
    editions: ["desktop"],
    mountState: "excluded",
    excludedInCloudWebReason: "依赖本机 Playwright / Chromium",
  },
  {
    name: "@deepseek-ai/dsh-subagent-claude-code",
    version: "0.4.0-rc.1",
    source: "npm",
    layer: "default",
    editions: ["desktop"],
    mountState: "excluded",
    excludedInCloudWebReason: "No Claude 强制合规策略禁用",
  },
  {
    name: "@goodandready/dsh-ollama-cloud-provider",
    version: "0.1.46",
    source: "npm",
    layer: "default",
    editions: ["desktop", "cloud-web"],
    mountState: "mounted",
  },
  {
    name: "dsh-nvidia-cloud-provider",
    version: "workspace:*",
    source: "workspace",
    layer: "default",
    editions: ["desktop", "cloud-web"],
    mountState: "mounted",
  },
  {
    name: "dsh-aistudio-cloud-provider",
    version: "workspace:*",
    source: "workspace",
    layer: "default",
    editions: ["desktop", "cloud-web"],
    mountState: "mounted",
  },
  {
    name: "@linxin666/dsh-client-ui-task-board",
    version: "0.4.41",
    source: "npm",
    layer: "default",
    editions: ["desktop", "cloud-web"],
    mountState: "mounted",
  },
  {
    name: "@nanmicoder/dsh-agent-teams",
    version: "0.1.34",
    source: "npm",
    layer: "default",
    editions: ["desktop", "cloud-web"],
    mountState: "mounted",
  },
  {
    name: "ds-harness-remote",
    version: "0.6.12",
    source: "npm",
    layer: "default",
    editions: ["desktop"],
    mountState: "excluded",
    excludedInCloudWebReason: "桌面远程控制桥接，云端不启用",
  },
  {
    name: "dsh-better-sidebar",
    version: "0.36.0",
    source: "npm",
    layer: "default",
    editions: ["desktop", "cloud-web"],
    mountState: "mounted",
  },
  {
    name: "dsh-browser-use-bundle",
    version: "workspace:*",
    source: "workspace",
    layer: "default",
    editions: ["desktop"],
    mountState: "excluded",
    excludedInCloudWebReason: "本地浏览器自动化合集",
  },
  {
    name: "dsh-chat-import",
    version: "0.27.3",
    source: "npm",
    layer: "default",
    editions: ["desktop"],
    mountState: "excluded",
    excludedInCloudWebReason: "禁止读取宿主机 dotfiles 与本地会话文件",
  },
  {
    name: "dsh-deja",
    version: "0.26.3",
    source: "npm",
    layer: "default",
    editions: ["desktop", "cloud-web"],
    mountState: "mounted",
  },
  {
    name: "dsh-slack",
    version: "0.7.2",
    source: "npm",
    layer: "default",
    editions: ["desktop", "cloud-web"],
    mountState: "mounted",
  },
  {
    name: "dsh-profile-backup-rollback-and-cloud-sync",
    version: "workspace:*",
    source: "workspace",
    layer: "default",
    editions: ["desktop", "cloud-web"],
    mountState: "mounted",
  },

  // 4 distroPlugins
  {
    name: "dsh-xworkmate-account",
    version: "distro",
    source: "distro",
    layer: "distro",
    editions: ["desktop", "cloud-web"],
    mountState: "mounted",
    notes: "统一 accounts.svc.plus SSO 认证",
  },
  {
    name: "dsh-bridge-connector",
    version: "distro",
    source: "distro",
    layer: "distro",
    editions: ["desktop", "cloud-web"],
    mountState: "mounted",
    notes: "连接 xworkmate-bridge (/acp/rpc)",
  },
  {
    name: "dsh-profile-backup-rollback-and-cloud-sync",
    version: "distro",
    source: "distro",
    layer: "distro",
    editions: ["desktop", "cloud-web"],
    mountState: "mounted",
    notes: "Profile 备份回滚与云同步（与 defaultPlugins 去重）",
  },
  {
    name: "xworkmate-ui",
    version: "distro",
    source: "distro",
    layer: "distro",
    editions: ["desktop", "cloud-web"],
    mountState: "mounted",
    notes: "XWorkmate 统一工作台 UI 发行包",
  },

  // 5 cloudExtensions.plugins (shipyard-products/*)
  {
    name: "dsh-litellm-panel",
    version: "multi-tenant",
    source: "github",
    layer: "cloud-extension",
    editions: ["cloud-web"],
    mountState: "declared_metadata_pending_mount",
    repository: "https://github.com/shipyard-products/dsh-litellm-panel",
    notes: "集中 XWORKMATE_LLM_GATEWAY_URL + 租户虚拟 Key / 额度",
  },
  {
    name: "dsh-isolated-workspaces",
    version: "multi-tenant",
    source: "github",
    layer: "cloud-extension",
    editions: ["cloud-web"],
    mountState: "declared_metadata_pending_mount",
    repository: "https://github.com/shipyard-products/dsh-isolated-workspaces",
    notes: "/mnt/xworkmate/tenants/<tenant_id>/workspaces 防逃逸与配额守卫",
  },
  {
    name: "dsh-daily-backup",
    version: "multi-tenant",
    source: "github",
    layer: "cloud-extension",
    editions: ["cloud-web"],
    mountState: "declared_metadata_pending_mount",
    repository: "https://github.com/shipyard-products/dsh-daily-backup",
    notes: "按租户 R2/JuiceFS 备份前缀与单次大小守卫",
  },
  {
    name: "dsh-butler-memory",
    version: "multi-tenant",
    source: "github",
    layer: "cloud-extension",
    editions: ["cloud-web"],
    mountState: "declared_metadata_pending_mount",
    repository: "https://github.com/shipyard-products/dsh-butler-memory",
    notes: "MCP Bridge 透传 BUTLER_MEMORY_TENANT_ID / NAMESPACE",
  },
  {
    name: "dsh-mcp-manager",
    version: "multi-tenant",
    source: "github",
    layer: "cloud-extension",
    editions: ["cloud-web"],
    mountState: "declared_metadata_pending_mount",
    repository: "https://github.com/shipyard-products/dsh-mcp-manager",
    notes: "allowNonAdminStdio: false，集中 XWORKMATE_MCP_ALLOWLIST",
  },

  // 5 cloudExtensions.connectors
  {
    name: "owl",
    version: "builtin",
    source: "connector",
    layer: "connector",
    editions: ["cloud-web"],
    mountState: "declared_metadata_pending_mount",
    notes: "观测诊断连接器",
  },
  {
    name: "otel-prom",
    version: "builtin",
    source: "connector",
    layer: "connector",
    editions: ["cloud-web"],
    mountState: "declared_metadata_pending_mount",
    notes: "OTel / Prometheus 指标连接器",
  },
  {
    name: "workbench-analytics",
    version: "builtin",
    source: "connector",
    layer: "connector",
    editions: ["cloud-web"],
    mountState: "declared_metadata_pending_mount",
    notes: "工作台使用分析连接器",
  },
  {
    name: "sre-agent-loop",
    version: "builtin",
    source: "connector",
    layer: "connector",
    editions: ["cloud-web"],
    mountState: "declared_metadata_pending_mount",
    notes: "SRE 巡检自动化闭环连接器",
  },
  {
    name: "release-agent-loop",
    version: "builtin",
    source: "connector",
    layer: "connector",
    editions: ["cloud-web"],
    mountState: "declared_metadata_pending_mount",
    notes: "发布编排闭环连接器",
  },
];

export const JUICEFS_STORAGE_CONTRACT = {
  mountPath: "/mnt/xworkmate",
  localSsdRedirectPath: "/mnt/xworkmate/",
  tenantRootTemplate: "/mnt/xworkmate/tenants/<tenant_id>/workspaces",
  cacheDir: "/dev/shm/jfs-cache",
  cacheSizeMiB: 256,
  cacheMode: "RAM tmpfs only (zero local SSD persistence)",
  backupMetaInterval: "10m",
  objectStore: "Cloudflare R2 (xworkmate-workspaces)",
  defaultTenantQuota: {
    maxWorkspaces: 5,
    maxStorageMiB: 2048,
    maxBackupMiBPerRun: 512,
  },
} as const;

export const REMOTE_DESKTOP_SYSTEMD_SERVICES: readonly SystemdServiceSpec[] = [
  { unit: "fluxgate.service", listen: ":80 / :443", memoryMax: "512M", role: "Fluxgate v0.2.2 TLS 终结与路由分流" },
  { unit: "xworkmate-web.service", listen: "127.0.0.1:3000", memoryMax: "1800M", role: "DSH 0.4.0-rc.1 Web（v1.2.7）" },
  { unit: "xworkmate-bridge.service", listen: "127.0.0.1:8787", memoryMax: "256M", role: "统一 /acp/rpc 桥接" },
  { unit: "xworkmate-remote-desktop.service", listen: "127.0.0.1:8090", memoryMax: "768M", role: "AI Desktop 控制面" },
  { unit: "xworkmate-xvfb.service", listen: "DISPLAY=:1", memoryMax: "128M", role: "虚拟显示服务" },
  { unit: "xworkmate-juicefs.service", listen: "/mnt/xworkmate", memoryMax: "384M", role: "JuiceFS v1.4.2 → Cloudflare R2" },
  { unit: "litellm-rs.service", listen: "127.0.0.1:4000", memoryMax: "256M", role: "纯 Rust 无 UI 多租户 AI 网关" },
];

export const FORBIDDEN_HOST_SERVICES: readonly string[] = [
  "caddy",
  "mausbot",
  "openclaw",
  "docker",
  "containerd",
];

export function summarizePluginMatrix(entries: readonly DshPluginEntry[]) {
  const cloudWebCount = entries.filter((e) => e.editions.includes("cloud-web")).length;
  const desktopCount = entries.filter((e) => e.editions.includes("desktop")).length;
  const desktopOnlyCount = entries.filter(
    (e) => e.editions.includes("desktop") && !e.editions.includes("cloud-web"),
  ).length;
  const mountedCount = entries.filter((e) => e.mountState === "mounted").length;
  const pendingMountCount = entries.filter(
    (e) => e.mountState === "declared_metadata_pending_mount",
  ).length;
  const cloudExtensionCount = entries.filter((e) => e.layer === "cloud-extension").length;
  const connectorCount = entries.filter((e) => e.layer === "connector").length;

  return {
    total: entries.length,
    cloudWebCount,
    desktopCount,
    desktopOnlyCount,
    mountedCount,
    pendingMountCount,
    cloudExtensionCount,
    connectorCount,
  };
}

export function filterPluginMatrix(
  entries: readonly DshPluginEntry[],
  filter: "all" | "cloud-web" | "desktop-only" | "cloud-extension",
  query: string,
): DshPluginEntry[] {
  const q = query.trim().toLowerCase();
  return entries.filter((entry) => {
    if (filter === "cloud-web" && !entry.editions.includes("cloud-web")) {
      return false;
    }
    if (
      filter === "desktop-only" &&
      !(entry.editions.includes("desktop") && !entry.editions.includes("cloud-web"))
    ) {
      return false;
    }
    if (
      filter === "cloud-extension" &&
      entry.layer !== "cloud-extension" &&
      entry.layer !== "connector"
    ) {
      return false;
    }
    if (!q) {
      return true;
    }
    return (
      entry.name.toLowerCase().includes(q) ||
      (entry.notes?.toLowerCase().includes(q) ?? false) ||
      (entry.excludedInCloudWebReason?.toLowerCase().includes(q) ?? false)
    );
  });
}

export function evaluateRuntimeCompliance(probes: readonly RuntimeProbeResult[]) {
  const claudeInCloudWeb = DSH_BUILTIN_PLUGIN_MATRIX.some(
    (entry) =>
      entry.name === "@deepseek-ai/dsh-subagent-claude-code" &&
      entry.editions.includes("cloud-web"),
  );
  const authStatusProbe = probes.find((p) => p.id === "ai-desktop-auth");
  const desktopTokenLeakFree = authStatusProbe ? authStatusProbe.tokenLeakFree !== false : true;
  const allEdgeProbesHealthy = probes.length > 0 && probes.every((p) => p.ok);

  return {
    noClaudeEnforced: !claudeInCloudWeb,
    zeroLocalDiskPolicy:
      JUICEFS_STORAGE_CONTRACT.cacheDir.startsWith("/dev/shm/") &&
      JUICEFS_STORAGE_CONTRACT.localSsdRedirectPath.startsWith("/mnt/xworkmate"),
    nonAdminStdioBlocked: !MCP_MANAGER_POLICY.allowNonAdminStdio,
    desktopTokenLeakFree,
    allEdgeProbesHealthy,
  };
}
