export type PluginCategoryId =
  | "all"
  | "ui"
  | "model"
  | "subagent"
  | "observability"
  | "sync"
  | "ops";

export type SupportedRuntime = "DSH" | "GPT" | "Codex" | "AGY";

export type LocaleKey = "zh" | "en";

export interface DshPluginItem {
  id: string;
  name: string;
  shortName: string;
  version: string;
  category: Exclude<PluginCategoryId, "all">;
  runtimes: readonly SupportedRuntime[];
  repoUrl: string;
  tarballUrl: string;
  description: Record<LocaleKey, string>;
}

export interface InstallPreset {
  id: "cloud-web" | "desktop-sync" | "models-ops" | "all";
  label: Record<LocaleKey, string>;
  summary: Record<LocaleKey, string>;
  pluginIds: readonly string[];
}

export interface RuntimeCardCopy {
  id: "gpt" | "codex" | "agy";
  name: string;
  badge: string;
  logo: string;
  logoAlt: string;
  role: string;
  detail: string;
}

export interface DshPluginsLocaleCopy {
  seo: {
    title: string;
    description: string;
    imageAlt: string;
  };
  navigation: {
    label: string;
    brand: string;
    links: ReadonlyArray<{ label: string; href: string; external?: boolean }>;
    cta: { label: string; href: string };
    copyright: string;
  };
  hero: {
    eyebrow: string;
    headline: readonly [string, string];
    subtitle: string;
    primaryCta: string;
    secondaryCta: string;
    scopeNote: string;
    coverAlt: string;
    coverCaption: string;
  };
  runtimes: {
    eyebrow: string;
    title: string;
    lead: string;
    meta: ReadonlyArray<{ label: string; value: string }>;
    cards: readonly RuntimeCardCopy[];
  };
  catalog: {
    eyebrow: string;
    title: string;
    lead: string;
    searchPlaceholder: string;
    searchAriaLabel: string;
    clearSearch: string;
    emptyTitle: string;
    emptyDescription: string;
    aboutLabel: string;
    copyLabel: string;
    copiedLabel: string;
    installLabel: string;
    countLabel: string;
    categories: Record<PluginCategoryId, string>;
  };
  presets: {
    eyebrow: string;
    title: string;
    lead: string;
    copyAllLabel: string;
    copiedAllLabel: string;
  };
  companion: {
    eyebrow: string;
    title: string;
    description: string;
    primaryCta: { label: string; href: string };
    secondaryCta: { label: string; href: string };
    note: string;
  };
  footerLinks: ReadonlyArray<{ label: string; href: string; external?: boolean }>;
}

export const DSH_PLUGIN_COVER_IMAGE =
  "/marketing/ai-workspace/dsh-plugins-cover.jpg";

export const CATEGORY_ORDER: readonly PluginCategoryId[] = [
  "all",
  "ui",
  "model",
  "subagent",
  "observability",
  "sync",
  "ops",
];

export const DSH_PLUGINS: readonly DshPluginItem[] = [
  {
    id: "dsh-workbench-analytics",
    name: "shipyard-products/dsh-workbench-analytics",
    shortName: "dsh-workbench-analytics",
    version: "v0.2.1",
    category: "ui",
    runtimes: ["DSH", "GPT", "Codex", "AGY"],
    repoUrl: "https://github.com/shipyard-products/dsh-workbench-analytics",
    tarballUrl:
      "https://github.com/shipyard-products/dsh-workbench-analytics/releases/download/v0.2.1/ai-workspace-lab-dsh-workbench-analytics-0.2.1.tgz",
    description: {
      zh: "包含 KPI 概览、贡献热力图、负载趋势与待办看板的工作台分析仪表盘，支持中英文实时切换。",
      en: "Workbench analytics dashboard with KPI overview, contribution heatmap, workload trend, todos, and live zh/en switching.",
    },
  },
  {
    id: "xworkmate-ui",
    name: "shipyard-products/xworkmate-app#xworkmate-ui",
    shortName: "xworkmate-ui",
    version: "v1.2.0",
    category: "ui",
    runtimes: ["DSH", "GPT", "Codex", "AGY"],
    repoUrl:
      "https://github.com/shipyard-products/xworkmate-app/tree/main/dsh-distro/packages/xworkmate-ui",
    tarballUrl:
      "https://github.com/shipyard-products/xworkmate-app/releases/download/xworkmate-ui-v1.2.0/ai-workspace-lab-xworkmate-ui-1.2.0.tgz",
    description: {
      zh: "为 DSH 提供 XWorkmate 品牌化界面、布局与主屏体验。",
      en: "Provides the XWorkmate branded interface, layout, and home screen for DSH.",
    },
  },
  {
    id: "dsh-aistudio-cloud-provider",
    name: "shipyard-products/dsh-aistudio-cloud-provider",
    shortName: "dsh-aistudio-cloud-provider",
    version: "v0.1.1",
    category: "model",
    runtimes: ["DSH", "GPT", "AGY"],
    repoUrl: "https://github.com/shipyard-products/dsh-aistudio-cloud-provider",
    tarballUrl:
      "https://github.com/shipyard-products/dsh-aistudio-cloud-provider/releases/download/v0.1.1/ai-workspace-lab-dsh-aistudio-cloud-provider-0.1.1.tgz",
    description: {
      zh: "将 DSH 连接至 Google AI Studio Gemini 模型，支持矩阵账号与按账号配额管理。",
      en: "Connects DSH to Google AI Studio Gemini models with matrix accounts and per-account quota management.",
    },
  },
  {
    id: "dsh-nvidia-cloud-provider",
    name: "shipyard-products/dsh-nvidia-cloud-provider",
    shortName: "dsh-nvidia-cloud-provider",
    version: "v0.1.40",
    category: "model",
    runtimes: ["DSH", "GPT"],
    repoUrl: "https://github.com/shipyard-products/dsh-nvidia-cloud-provider",
    tarballUrl:
      "https://github.com/shipyard-products/dsh-nvidia-cloud-provider/releases/download/v0.1.40/ai-workspace-lab-dsh-nvidia-cloud-provider-0.1.40.tgz",
    description: {
      zh: "提供 NVIDIA NIM OpenAI/GPT 兼容云端模型接入，支持动态模型发现、工具调用与思考流。",
      en: "NVIDIA NIM OpenAI/GPT-compatible cloud provider with model discovery, tool calling, and reasoning streams.",
    },
  },
  {
    id: "dsh-subagent-acp",
    name: "shipyard-products/dsh-subagent-acp",
    shortName: "dsh-subagent-acp",
    version: "v0.1.1",
    category: "subagent",
    runtimes: ["DSH", "Codex", "GPT"],
    repoUrl: "https://github.com/shipyard-products/dsh-subagent-acp",
    tarballUrl:
      "https://github.com/shipyard-products/dsh-subagent-acp/releases/download/v0.1.1/ai-workspace-lab-dsh-subagent-acp-0.1.1.tgz",
    description: {
      zh: "外部 ACP 子代理插件，支持 Codex ACP 与隔离 git worktree 修复任务。",
      en: "External ACP subagent runner supporting Codex ACP and isolated git worktree repair workflows.",
    },
  },
  {
    id: "dsh-subagent-antigravity",
    name: "shipyard-products/dsh-subagent-antigravity",
    shortName: "dsh-subagent-antigravity",
    version: "v0.1.1",
    category: "subagent",
    runtimes: ["DSH", "AGY"],
    repoUrl: "https://github.com/shipyard-products/dsh-subagent-antigravity",
    tarballUrl:
      "https://github.com/shipyard-products/dsh-subagent-antigravity/releases/download/v0.1.1/ai-workspace-lab-dsh-subagent-antigravity-0.1.1.tgz",
    description: {
      zh: "通过官方 Antigravity CLI 无头模式运行一次性 AGY 子智能体。",
      en: "Runs one-shot Google Antigravity (AGY) subagents through the official Antigravity CLI headless mode.",
    },
  },
  {
    id: "dsh-connector-otel-prom",
    name: "shipyard-products/dsh-connector-otel-prom",
    shortName: "dsh-connector-otel-prom",
    version: "v0.1.1",
    category: "observability",
    runtimes: ["DSH", "GPT", "Codex", "AGY"],
    repoUrl: "https://github.com/shipyard-products/dsh-connector-otel-prom",
    tarballUrl:
      "https://github.com/shipyard-products/dsh-connector-otel-prom/releases/download/v0.1.1/ai-workspace-lab-dsh-connector-otel-prom-0.1.1.tgz",
    description: {
      zh: "对接 OTel、Prometheus、VictoriaMetrics、Loki 与 Alertmanager 的 Vault 托管只读可观测连接器。",
      en: "Read-only OTel, Prometheus, VictoriaMetrics, Loki, and Alertmanager connector with Vault KV v2 auth.",
    },
  },
  {
    id: "dsh-connector-owl",
    name: "shipyard-products/dsh-connector-owl",
    shortName: "dsh-connector-owl",
    version: "v0.1.1",
    category: "observability",
    runtimes: ["DSH", "GPT", "Codex", "AGY"],
    repoUrl: "https://github.com/shipyard-products/dsh-connector-owl",
    tarballUrl:
      "https://github.com/shipyard-products/dsh-connector-owl/releases/download/v0.1.1/ai-workspace-lab-dsh-connector-owl-0.1.1.tgz",
    description: {
      zh: "基于 Vault KV v2 凭据解析与 stdio MCP 服务的观测云 Owl 只读连接器。",
      en: "Read-only Guance Owl CLI connector with Vault KV v2 credential resolution and stdio MCP server.",
    },
  },
  {
    id: "dsh-connectors",
    name: "shipyard-products/dsh-connectors",
    shortName: "dsh-connectors",
    version: "v0.1.1",
    category: "observability",
    runtimes: ["DSH", "GPT", "Codex", "AGY"],
    repoUrl: "https://github.com/shipyard-products/dsh-connectors",
    tarballUrl:
      "https://github.com/shipyard-products/dsh-connectors/releases/download/v0.1.1/ai-workspace-lab-dsh-connectors-0.1.1.tgz",
    description: {
      zh: "带设置界面与 DSH 凭据存储集成的远程 MCP 与云端连接器中心插件。",
      en: "Remote MCP and cloud connector hub with Settings UI and DSH Credential Store integration.",
    },
  },
  {
    id: "dsh-bridge-connector",
    name: "shipyard-products/xworkmate-app#dsh-bridge-connector",
    shortName: "dsh-bridge-connector",
    version: "v0.1.0",
    category: "sync",
    runtimes: ["DSH", "Codex", "GPT"],
    repoUrl:
      "https://github.com/shipyard-products/xworkmate-app/tree/main/dsh-distro/packages/dsh-bridge-connector",
    tarballUrl:
      "https://github.com/shipyard-products/xworkmate-app/releases/download/dsh-bridge-connector-v0.1.0/ai-workspace-lab-dsh-bridge-connector-0.1.0.tgz",
    description: {
      zh: "通过统一 /acp/rpc 桥接与 XWorkmate 账号凭据，将 ACP 客户端连接至 XWorkmate。",
      en: "Connects ACP clients to XWorkmate via the unified /acp/rpc bridge and XWorkmate credentials.",
    },
  },
  {
    id: "dsh-cloud-handoff",
    name: "shipyard-products/xworkmate-app#dsh-cloud-handoff",
    shortName: "dsh-cloud-handoff",
    version: "v0.1.0",
    category: "sync",
    runtimes: ["DSH", "GPT", "Codex", "AGY"],
    repoUrl:
      "https://github.com/shipyard-products/xworkmate-app/tree/main/dsh-distro/packages/dsh-cloud-handoff",
    tarballUrl:
      "https://github.com/shipyard-products/xworkmate-app/releases/download/dsh-cloud-handoff-v0.1.0/ai-workspace-lab-dsh-cloud-handoff-0.1.0.tgz",
    description: {
      zh: "通过云端中继接力与增量恢复，在桌面端与 Cloud-Web 之间同步会话。",
      en: "Syncs sessions between Desktop and Cloud-Web via cloud-relay handoff and incremental resume.",
    },
  },
  {
    id: "dsh-env-sync",
    name: "shipyard-products/xworkmate-app#dsh-env-sync",
    shortName: "dsh-env-sync",
    version: "v0.1.0",
    category: "sync",
    runtimes: ["DSH", "GPT", "Codex", "AGY"],
    repoUrl:
      "https://github.com/shipyard-products/xworkmate-app/tree/main/dsh-distro/packages/dsh-env-sync",
    tarballUrl:
      "https://github.com/shipyard-products/xworkmate-app/releases/download/dsh-env-sync-v0.1.0/ai-workspace-lab-dsh-env-sync-0.1.0.tgz",
    description: {
      zh: "扫描环境清单、推送零密钥快照，并比对本地与 Cloud-Web 环境差异。",
      en: "Scans environment inventory, pushes zero-secret snapshots, and diffs local vs. Cloud-Web environments.",
    },
  },
  {
    id: "dsh-xconnect-one",
    name: "shipyard-products/xworkmate-app#dsh-xconnect-one",
    shortName: "dsh-xconnect-one",
    version: "v0.1.0",
    category: "sync",
    runtimes: ["DSH", "GPT", "Codex", "AGY"],
    repoUrl:
      "https://github.com/shipyard-products/xworkmate-app/tree/main/dsh-distro/packages/dsh-xconnect-one",
    tarballUrl:
      "https://github.com/shipyard-products/xworkmate-app/releases/download/dsh-xconnect-one-v0.1.0/ai-workspace-lab-dsh-xconnect-one-0.1.0.tgz",
    description: {
      zh: "内置 XConnect-One 零信任覆盖网络远程连接插件，安全打通跨端节点。",
      en: "Built-in XConnect-One zero-trust overlay remote connectivity plugin for DSH distributions.",
    },
  },
  {
    id: "dsh-sre-agent-loop",
    name: "shipyard-products/dsh-sre-agent-loop",
    shortName: "dsh-sre-agent-loop",
    version: "v0.1.1",
    category: "ops",
    runtimes: ["DSH", "GPT", "Codex", "AGY"],
    repoUrl: "https://github.com/shipyard-products/dsh-sre-agent-loop",
    tarballUrl:
      "https://github.com/shipyard-products/dsh-sre-agent-loop/releases/download/v0.1.1/ai-workspace-lab-dsh-sre-agent-loop-0.1.1.tgz",
    description: {
      zh: "支持 Alertmanager 与 Owl 接入、告警去重及 Markdown RCA 的四角色 SRE 闭环编排插件。",
      en: "Four-bot SRE closed-loop orchestrator with Alertmanager/Owl ingestion, deduplication, and Markdown RCA.",
    },
  },
  {
    id: "dsh-profile-backup-rollback-and-cloud-sync",
    name: "shipyard-products/dsh-profile-backup-rollback-and-cloud-sync",
    shortName: "dsh-profile-backup-rollback-and-cloud-sync",
    version: "v0.1.1",
    category: "ops",
    runtimes: ["DSH", "GPT", "Codex", "AGY"],
    repoUrl:
      "https://github.com/shipyard-products/dsh-profile-backup-rollback-and-cloud-sync",
    tarballUrl:
      "https://github.com/shipyard-products/dsh-profile-backup-rollback-and-cloud-sync/releases/download/v0.1.1/ai-workspace-lab-dsh-profile-backup-rollback-and-cloud-sync-0.1.1.tgz",
    description: {
      zh: "备份 DSH 配置档案、导出插件列表与版本、回滚状态并支持跨账号云同步。",
      en: "Backs up DSH profiles, exports plugin manifests, rolls back state, and syncs across accounts.",
    },
  },
  {
    id: "dsh-release-agent-loop",
    name: "shipyard-products/dsh-release-agent-loop",
    shortName: "dsh-release-agent-loop",
    version: "v0.1.1",
    category: "ops",
    runtimes: ["DSH", "Codex", "AGY"],
    repoUrl: "https://github.com/shipyard-products/dsh-release-agent-loop",
    tarballUrl:
      "https://github.com/shipyard-products/dsh-release-agent-loop/releases/download/v0.1.1/ai-workspace-lab-dsh-release-agent-loop-0.1.1.tgz",
    description: {
      zh: "编排跨 macOS、iOS、Android、Windows 与 Linux 的构建、测试与发布流程，并执行商店与分发校验。",
      en: "Orchestrates builds, tests, and releases across macOS, iOS, Android, Windows, and Linux with store checks.",
    },
  },
  {
    id: "dsh-release-orchestrator",
    name: "shipyard-products/dsh-release-orchestrator#dsh-plugin",
    shortName: "dsh-release-orchestrator#dsh-plugin",
    version: "v0.1.1",
    category: "ops",
    runtimes: ["DSH", "Codex", "AGY"],
    repoUrl:
      "https://github.com/shipyard-products/dsh-release-orchestrator/tree/main/packages/dsh-plugin",
    tarballUrl:
      "https://github.com/shipyard-products/dsh-release-orchestrator/releases/download/dsh-release-orchestrator-v0.1.1/ai-workspace-lab-dsh-release-orchestrator-0.1.1.tgz",
    description: {
      zh: "通过 Cordis 宿主与客户端插件编排跨五大平台的 DSH 插件发布流程。",
      en: "Orchestrates five-platform DSH plugin releases through a Cordis host and client plugin.",
    },
  },
];

export const INSTALL_PRESETS: readonly InstallPreset[] = [
  {
    id: "cloud-web",
    label: {
      zh: "Cloud-Web 核心 (4)",
      en: "Cloud-Web Core (4)",
    },
    summary: {
      zh: "工作台分析 + Owl / OTel 只读可观测 + Codex ACP 子代理。",
      en: "Workbench analytics, Owl/OTel read-only observability, and Codex ACP subagent.",
    },
    pluginIds: [
      "dsh-workbench-analytics",
      "dsh-connector-owl",
      "dsh-connector-otel-prom",
      "dsh-subagent-acp",
    ],
  },
  {
    id: "desktop-sync",
    label: {
      zh: "桌面端与多端同步 (5)",
      en: "Desktop & Sync (5)",
    },
    summary: {
      zh: "品牌化界面、跨端会话接力、零密钥环境比对、ACP 桥接与 XConnect-One。",
      en: "Branded UI, session handoff, zero-secret env diffing, ACP bridge, and XConnect-One.",
    },
    pluginIds: [
      "xworkmate-ui",
      "dsh-cloud-handoff",
      "dsh-env-sync",
      "dsh-bridge-connector",
      "dsh-xconnect-one",
    ],
  },
  {
    id: "models-ops",
    label: {
      zh: "模型 + SRE + 发布编排 (8)",
      en: "Models + SRE + Release (8)",
    },
    summary: {
      zh: "AI Studio / NVIDIA NIM 模型网关、AGY 子智能体、连接器中心、SRE 闭环、档案备份与五平台发布。",
      en: "AI Studio & NVIDIA NIM gateways, AGY subagent, connector hub, SRE loop, profile backup, and five-platform release.",
    },
    pluginIds: [
      "dsh-aistudio-cloud-provider",
      "dsh-nvidia-cloud-provider",
      "dsh-subagent-antigravity",
      "dsh-connectors",
      "dsh-sre-agent-loop",
      "dsh-profile-backup-rollback-and-cloud-sync",
      "dsh-release-agent-loop",
      "dsh-release-orchestrator",
    ],
  },
  {
    id: "all",
    label: {
      zh: "全部 17 插件",
      en: "All 17 Plugins",
    },
    summary: {
      zh: "一次装齐 shipyard-products 在 awesome-dsh-plugin 上架的全部 17 个扩展包。",
      en: "Install all 17 shipyard-products extensions listed on awesome-dsh-plugin in one script.",
    },
    pluginIds: DSH_PLUGINS.map((plugin) => plugin.id),
  },
];

export function formatInstallCommand(plugin: DshPluginItem): string {
  return `dsh plugin add ${plugin.tarballUrl}`;
}

export function formatPresetScript(presetId: InstallPreset["id"]): string {
  const preset =
    INSTALL_PRESETS.find((item) => item.id === presetId) ?? INSTALL_PRESETS[0];
  const byId = new Map(DSH_PLUGINS.map((plugin) => [plugin.id, plugin]));
  return preset.pluginIds
    .map((id) => byId.get(id))
    .filter((plugin): plugin is DshPluginItem => Boolean(plugin))
    .map((plugin) => formatInstallCommand(plugin))
    .join("\n");
}

export function getCategoryCount(category: PluginCategoryId): number {
  if (category === "all") return DSH_PLUGINS.length;
  return DSH_PLUGINS.filter((plugin) => plugin.category === category).length;
}

export const dshPluginsLanding: Record<LocaleKey, DshPluginsLocaleCopy> = {
  zh: {
    seo: {
      title: "AI Workspace — DSH 插件生态（17 个已上架扩展 · GPT / Codex / AGY）",
      description:
        "面向 DeepSeek Harness (DSH 0.4.0-rc.1) 的 17 个开源扩展插件清单，已上架 awesome-dsh-plugin，专注支持 GPT、Codex 与 AGY（Antigravity）运行环境。",
      imageAlt:
        "AI Workspace DSH 插件生态封面：17 个已上架 awesome-dsh-plugin 的扩展包与一行安装命令",
    },
    navigation: {
      label: "DSH 插件生态导航",
      brand: "DSH Plugins",
      links: [
        { label: "支持范围", href: "#runtimes" },
        { label: "17 个插件", href: "#catalog" },
        { label: "一键安装", href: "#presets" },
        { label: "XWorkmate 客户端", href: "/products/xworkmate" },
        {
          label: "商店目录",
          href: "https://awesome-dsh-plugin.com",
          external: true,
        },
      ],
      cta: {
        label: "GitHub 组织",
        href: "https://github.com/shipyard-products",
      },
      copyright: "© 2026 XWork Technologies LLC. All rights reserved.",
    },
    hero: {
      eyebrow: "DSH 0.4.0-RC.1 · AWESOME-DSH-PLUGIN STOREFRONT",
      headline: ["DSH 插件扩展生态，", "专为 GPT · Codex · AGY 构建。"],
      subtitle:
        "XWorkmate 负责宿主客户端体验，本页专注 17 个已上架的开源 DSH 插件：模型接入、子代理、可观测连接器、多端同步与发布编排，一行命令即可安装。",
      primaryCta: "浏览 17 个插件",
      secondaryCta: "查看场景安装脚本",
      scopeNote:
        "运行范围仅限 GPT · Codex · AGY（Antigravity）· DSH 0.4.0-rc.1",
      coverAlt:
        "AI Workspace DSH 插件生态封面：17 个已上架 awesome-dsh-plugin 的模块化扩展包",
      coverCaption:
        "2026.12.31 首批 17 个插件已收录至 awesome-dsh-plugin · 全部提供 Release .tgz 预构建包",
    },
    runtimes: {
      eyebrow: "VERIFIED COMPATIBILITY",
      title: "仅面向三种核心智能体运行时验证",
      lead: "避免泛化适配带来的行为漂移，所有 17 个插件按真实工程链路针对 GPT、Codex 与 AGY（Antigravity）收敛验证。",
      meta: [
        { label: "宿主版本", value: "DSH 0.4.0-rc.1" },
        { label: "GitHub 组织", value: "shipyard-products" },
        { label: "npm Scope", value: "@ai-workspace-lab" },
        { label: "分发格式", value: "Release .tgz 预构建包" },
      ],
      cards: [
        {
          id: "gpt",
          name: "GPT",
          badge: "Model & API",
          logo: "/marketing/ai-logos/openai.svg",
          logoAlt: "GPT logo",
          role: "OpenAI / 兼容推理网关",
          detail:
            "覆盖标准工具调用、思考流与配额管理，驱动工作台分析、只读连接器与 SRE 告警研判。",
        },
        {
          id: "codex",
          name: "Codex",
          badge: "ACP Worker",
          logo: "/marketing/ai-logos/codex-color.svg",
          logoAlt: "Codex logo",
          role: "代码执行与 Worktree 修复",
          detail:
            "通过 ACP 协议挂载隔离 git worktree，承担缺陷定位、补丁修复、构建回归与发布校验。",
        },
        {
          id: "agy",
          name: "AGY (Antigravity)",
          badge: "CLI Subagent",
          logo: "/marketing/ai-logos/gemini-color.svg",
          logoAlt: "AGY Antigravity logo",
          role: "无头子智能体编排",
          detail:
            "对接官方 Antigravity CLI 无头模式，适合一次性深度任务、多平台发布编排与环境比对。",
        },
      ],
    },
    catalog: {
      eyebrow: "PLUGIN DIRECTORY",
      title: "全部 17 个已上架插件",
      lead: "每个插件均直链 shipyard-products 仓库 About 主页，并提供可直接复制的 dsh plugin add 安装命令。",
      searchPlaceholder: "搜索插件名、描述或运行时（如 Codex / AGY / Owl）…",
      searchAriaLabel: "搜索 DSH 插件",
      clearSearch: "清空筛选",
      emptyTitle: "未找到匹配的插件",
      emptyDescription: "尝试更换关键词，或切换回「全部」分类浏览完整清单。",
      aboutLabel: "GitHub About",
      copyLabel: "复制命令",
      copiedLabel: "已复制",
      installLabel: "安装命令",
      countLabel: "个插件",
      categories: {
        all: "全部",
        ui: "工作台与界面",
        model: "云端模型",
        subagent: "子智能体",
        observability: "可观测连接器",
        sync: "多端同步",
        ops: "SRE 与发布",
      },
    },
    presets: {
      eyebrow: "BATCH INSTALL",
      title: "按场景一键复制安装脚本",
      lead: "无需逐个查找仓库地址，直接按 Cloud-Web 核心、桌面同步或发布运维组合复制执行。",
      copyAllLabel: "复制整组命令",
      copiedAllLabel: "已复制整组",
    },
    companion: {
      eyebrow: "HOST CLIENT & STORE",
      title: "需要桌面端与云端宿主体验？",
      description:
        "插件运行在 DSH 与 XWorkmate 宿主之上。关于六端客户端、协作架构与安装包下载，请前往 XWorkmate 产品页。",
      primaryCta: {
        label: "前往 XWorkmate 客户端",
        href: "/products/xworkmate",
      },
      secondaryCta: {
        label: "访问 awesome-dsh-plugin",
        href: "https://awesome-dsh-plugin.com",
      },
      note: "全部 17 个插件均为开源仓库，Issue 与 PR 统一在 github.com/shipyard-products 维护。",
    },
    footerLinks: [
      { label: "XWorkmate 客户端", href: "/products/xworkmate" },
      {
        label: "awesome-dsh-plugin",
        href: "https://awesome-dsh-plugin.com",
        external: true,
      },
      {
        label: "shipyard-products",
        href: "https://github.com/shipyard-products",
        external: true,
      },
    ],
  },
  en: {
    seo: {
      title:
        "AI Workspace — DSH Plugin Ecosystem (17 Listed Extensions · GPT / Codex / AGY)",
      description:
        "Catalog of 17 open-source DeepSeek Harness (DSH 0.4.0-rc.1) plugins listed on awesome-dsh-plugin, verified exclusively for GPT, Codex, and AGY (Antigravity).",
      imageAlt:
        "AI Workspace DSH plugin ecosystem cover showcasing 17 extensions listed on awesome-dsh-plugin",
    },
    navigation: {
      label: "DSH Plugin Ecosystem Navigation",
      brand: "DSH Plugins",
      links: [
        { label: "Runtimes", href: "#runtimes" },
        { label: "17 Plugins", href: "#catalog" },
        { label: "Batch Install", href: "#presets" },
        { label: "XWorkmate Client", href: "/products/xworkmate" },
        {
          label: "Storefront",
          href: "https://awesome-dsh-plugin.com",
          external: true,
        },
      ],
      cta: {
        label: "GitHub Org",
        href: "https://github.com/shipyard-products",
      },
      copyright: "© 2026 XWork Technologies LLC. All rights reserved.",
    },
    hero: {
      eyebrow: "DSH 0.4.0-RC.1 · AWESOME-DSH-PLUGIN STOREFRONT",
      headline: ["DSH Plugin Ecosystem,", "Built for GPT · Codex · AGY."],
      subtitle:
        "XWorkmate delivers the host client experience; this page catalogs the 17 published DSH plugins—model providers, subagents, observability connectors, sync bridges, and release orchestration—installable in one command.",
      primaryCta: "Browse 17 Plugins",
      secondaryCta: "Jump to Batch Scripts",
      scopeNote:
        "Supported scope: GPT · Codex · AGY (Antigravity) · DSH 0.4.0-rc.1 only",
      coverAlt:
        "AI Workspace DSH plugin ecosystem cover with 17 modular extensions",
      coverCaption:
        "17 plugins published to awesome-dsh-plugin on 2026.12.31 · Prebuilt Release .tgz tarballs",
    },
    runtimes: {
      eyebrow: "VERIFIED COMPATIBILITY",
      title: "Verified exclusively for three core runtimes",
      lead: "Every plugin is scoped and tested against real GPT, Codex, and AGY (Antigravity) workflows rather than generic cross-model promises.",
      meta: [
        { label: "Host Target", value: "DSH 0.4.0-rc.1" },
        { label: "GitHub Org", value: "shipyard-products" },
        { label: "npm Scope", value: "@ai-workspace-lab" },
        { label: "Distribution", value: "Prebuilt Release .tgz" },
      ],
      cards: [
        {
          id: "gpt",
          name: "GPT",
          badge: "Model & API",
          logo: "/marketing/ai-logos/openai.svg",
          logoAlt: "GPT logo",
          role: "OpenAI & compatible gateways",
          detail:
            "Covers tool calling, reasoning streams, and quota tracking for analytics, read-only connectors, and SRE triage.",
        },
        {
          id: "codex",
          name: "Codex",
          badge: "ACP Worker",
          logo: "/marketing/ai-logos/codex-color.svg",
          logoAlt: "Codex logo",
          role: "Coding & isolated worktrees",
          detail:
            "Connects over ACP with isolated git worktrees for fault diagnosis, patch delivery, regression tests, and release checks.",
        },
        {
          id: "agy",
          name: "AGY (Antigravity)",
          badge: "CLI Subagent",
          logo: "/marketing/ai-logos/gemini-color.svg",
          logoAlt: "AGY Antigravity logo",
          role: "Headless subagent runs",
          detail:
            "Integrates with the official Antigravity CLI headless mode for one-shot deep tasks, multi-platform releases, and env diffing.",
        },
      ],
    },
    catalog: {
      eyebrow: "PLUGIN DIRECTORY",
      title: "All 17 published plugins",
      lead: "Each card links directly to its shipyard-products GitHub About page with a one-click dsh plugin add install command.",
      searchPlaceholder: "Filter by name, description, or runtime (Codex / AGY / Owl)…",
      searchAriaLabel: "Search DSH plugins",
      clearSearch: "Clear filter",
      emptyTitle: "No matching plugins found",
      emptyDescription:
        "Try a different keyword or switch back to the All category.",
      aboutLabel: "GitHub About",
      copyLabel: "Copy",
      copiedLabel: "Copied",
      installLabel: "Install command",
      countLabel: "plugins",
      categories: {
        all: "All",
        ui: "Workbench & UI",
        model: "Model Providers",
        subagent: "Subagents",
        observability: "Observability",
        sync: "Sync & Remote",
        ops: "SRE & Release",
      },
    },
    presets: {
      eyebrow: "BATCH INSTALL",
      title: "Copy scenario install scripts",
      lead: "Pick a curated bundle for Cloud-Web core, desktop sync, or model/SRE/release workflows and copy the full script.",
      copyAllLabel: "Copy Script",
      copiedAllLabel: "Script Copied",
    },
    companion: {
      eyebrow: "HOST CLIENT & STORE",
      title: "Looking for the desktop & cloud host client?",
      description:
        "These extensions run on DSH and XWorkmate. Visit the XWorkmate product page for the 6-platform app, collaboration architecture, and downloads.",
      primaryCta: {
        label: "Open XWorkmate Client",
        href: "/products/xworkmate",
      },
      secondaryCta: {
        label: "Visit awesome-dsh-plugin",
        href: "https://awesome-dsh-plugin.com",
      },
      note: "All 17 repositories are open source—issues and pull requests live under github.com/shipyard-products.",
    },
    footerLinks: [
      { label: "XWorkmate Client", href: "/products/xworkmate" },
      {
        label: "awesome-dsh-plugin",
        href: "https://awesome-dsh-plugin.com",
        external: true,
      },
      {
        label: "shipyard-products",
        href: "https://github.com/shipyard-products",
        external: true,
      },
    ],
  },
};
