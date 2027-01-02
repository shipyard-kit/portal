import {
  ArrowLeftRight,
  Bug,
  Cpu,
  CreditCard,
  FileClock,
  Flag,
  KeyRound,
  LayoutDashboard,
  Package,
  Server,
  Settings,
  Settings2,
  ShieldCheck,
  UserCircle2,
} from "lucide-react";

import type { UserCenterFeaturePlugin } from "./types";

const OPS_SUB_MODULES = [
  {
    suffix: "billing/plans",
    zh: "套餐与订阅",
    en: "Plans & Subscriptions",
    icon: Package,
  },
  {
    suffix: "billing/ledger",
    zh: "账单与对账",
    en: "Billing & Ledger",
    icon: CreditCard,
  },
  {
    suffix: "audit",
    zh: "审计与系统",
    en: "Audit Logs",
    icon: FileClock,
  },
  {
    suffix: "system",
    zh: "系统管理",
    en: "System Management",
    icon: Settings2,
  },
  {
    suffix: "ai-bot-policy",
    zh: "AI Bot 与 SEO/GEO 策略",
    en: "AI Bot & SEO/GEO Policy",
    icon: ShieldCheck,
  },
  {
    suffix: "traffic-dispatch",
    zh: "流量调度",
    en: "Traffic Dispatch",
    icon: ArrowLeftRight,
  },
  {
    suffix: "tracing",
    zh: "链路调试",
    en: "Trace Debugging",
    icon: Bug,
  },
] as const;

export const opsPlugin: UserCenterFeaturePlugin = {
  id: "user-center.ops",
  sidebarSections: [
    {
      id: "admin",
      title: "Admin & Operations",
      labels: {
        zh: "运营与管理",
        en: "Admin & Operations",
      },
      order: 9,
    },
  ],
  routes: [
    {
      id: "agents",
      path: "/panel/agent",
      label: "Agent 分组",
      labels: {
        zh: "Agent 分组",
        en: "Agent Groups",
      },
      description: "按资源等级查看和管理边缘代理 Agent 分组与区域入口",
      icon: Server,
      loader: () => import("../routes/agent"),
      guard: { requireLogin: true, roles: ["admin", "operator"] },
      redirect: { unauthenticated: "/login", forbidden: "/panel" },
      sidebar: { section: "admin", order: 9 },
      featureFlag: {
        id: "user-center.agent",
        title: "Agent 分组",
        description: "启用管理员 Agent 分组与区域入口页面。",
        envVar: "NEXT_PUBLIC_FEATURE_AGENT_MODULE",
        defaultEnabled: true,
      },
    },
    {
      id: "management",
      path: "/panel/management",
      label: "Management",
      labels: {
        zh: "Management",
        en: "Management",
      },
      description: "集中化的权限矩阵与用户编排",
      icon: Settings,
      loader: () => import("../routes/management"),
      guard: {
        requireLogin: true,
        roles: ["admin", "operator"] as Array<"admin" | "operator">,
        permissions: [
          "admin.settings.read",
          "admin.users.metrics.read",
          "admin.users.list.read",
          "admin.agents.status.read",
          "admin.blacklist.read",
        ],
      },
      match: "startsWith",
      redirect: { unauthenticated: "/login", forbidden: "/panel" },
      sidebar: { section: "admin", order: 99 },
    },
    {
      id: "ops",
      path: "/panel/ops",
      label: "运营工作台",
      labels: {
        zh: "运营工作台",
        en: "Operations Workbench",
      },
      description: "经营状态与账号处置",
      icon: LayoutDashboard,
      loader: () => import("../routes/ops"),
      match: "startsWith",
      guard: {
        requireLogin: true,
        roles: ["admin", "operator"] as Array<"admin" | "operator">,
      },
      redirect: { unauthenticated: "/login", forbidden: "/panel" },
      sidebar: {
        section: "admin",
        order: 10,
        activeMatch: "exact",
      },
    },
    {
      id: "ops-accounts",
      path: "/panel/ops/accounts",
      label: "账号处置台",
      labels: {
        zh: "账号处置台",
        en: "Account Triage",
      },
      description: "检索账号并执行运营处置",
      icon: UserCircle2,
      loader: () => import("../routes/ops"),
      match: "startsWith",
      guard: {
        requireLogin: true,
        roles: ["admin", "operator"] as Array<"admin" | "operator">,
      },
      redirect: { unauthenticated: "/login", forbidden: "/panel" },
      sidebar: { section: "admin", order: 11 },
    },
    ...OPS_SUB_MODULES.map(({ suffix, zh, en, icon }, index) => ({
      id: `ops-${suffix.replace("/", "-")}`,
      path: `/panel/ops/${suffix}`,
      label: zh,
      labels: { zh, en },
      description:
        suffix === "tracing"
          ? "管理员内网临时链路调试（TTL 自动关闭）"
          : "运营工作台子模块",
      icon,
      loader: () => import("../routes/ops"),
      match: "startsWith" as const,
      guard: {
        requireLogin: true,
        roles:
          suffix === "tracing"
            ? (["admin"] as Array<"admin" | "operator">)
            : (["admin", "operator"] as Array<"admin" | "operator">),
      },
      redirect: { unauthenticated: "/login", forbidden: "/panel" },
      sidebar: { section: "admin", order: 12 + index },
    })),
    {
      id: "ops-ai-gateway",
      path: "/panel/ops/ai-gateway",
      label: "AI Gateway 管理",
      labels: {
        zh: "AI Gateway 管理",
        en: "AI Gateway Admin",
      },
      description: "集中管理 litellm-rs 上游池、多租户虚拟 Key 与硬配额（No Claude）",
      icon: KeyRound,
      loader: () => import("../routes/ai-gateway-admin"),
      match: "startsWith",
      guard: {
        requireLogin: true,
        roles: ["admin", "operator"] as Array<"admin" | "operator">,
      },
      redirect: { unauthenticated: "/login", forbidden: "/panel" },
      sidebar: { section: "admin", order: 19 },
    },
    {
      id: "ops-xworkmate-runtime",
      path: "/panel/ops/xworkmate-runtime",
      label: "XWorkmate 运行时",
      labels: {
        zh: "XWorkmate 运行时",
        en: "XWorkmate Runtime",
      },
      description: "治理 DSH 云端/桌面插件矩阵、Remote Desktop 节点健康、JuiceFS/R2 配额与 FluxGate 灰度旁路",
      icon: Cpu,
      loader: () => import("../routes/xworkmate-runtime-admin"),
      match: "startsWith",
      guard: {
        requireLogin: true,
        roles: ["admin", "operator"] as Array<"admin" | "operator">,
      },
      redirect: { unauthenticated: "/login", forbidden: "/panel" },
      sidebar: { section: "admin", order: 20 },
    },
    {
      id: "ops-feature-flags",
      path: "/panel/ops/feature-flags",
      label: "特性开关治理",
      labels: {
        zh: "特性开关治理",
        en: "Feature Flags",
      },
      description: "多后端 OpenFeature 特性开关控制台（flagd / OFREP / Cloudflare Flagship / Guance GFeature）",
      icon: Flag,
      loader: () => import("../routes/ops-feature-flags"),
      match: "startsWith",
      guard: {
        requireLogin: true,
        roles: ["admin", "operator"] as Array<"admin" | "operator">,
      },
      redirect: { unauthenticated: "/login", forbidden: "/panel" },
      sidebar: { section: "admin", order: 21 },
    },
  ],
  sidebarItems: [
    {
      id: "ops-zitadel-console",
      href: "https://iam.svc.plus/ui/console",
      label: "zitadel 管理页面",
      labels: {
        zh: "zitadel 管理页面",
        en: "zitadel 管理页面",
      },
      description: "打开 ZITADEL 身份与访问管理控制台",
      descriptions: {
        zh: "打开 ZITADEL 身份与访问管理控制台",
        en: "Open ZITADEL Identity & Access Management Console",
      },
      icon: ShieldCheck,
      section: "admin",
      order: 22,
      guard: {
        requireLogin: true,
        roles: ["admin", "operator"],
      },
    },
  ],
  sidebarFooterActions: [
    {
      id: "footer-account-triage",
      href: "/panel/ops/accounts",
      label: "Account Triage",
      labels: {
        zh: "账号处置台",
        en: "Account Triage",
      },
      description: "Account Triage",
      descriptions: {
        zh: "账号处置台",
        en: "Account Triage",
      },
      icon: UserCircle2,
      priority: 100,
      surfaceItemId: "ops-accounts",
      guard: {
        requireLogin: true,
        roles: ["admin", "operator"],
      },
    },
  ],
};
