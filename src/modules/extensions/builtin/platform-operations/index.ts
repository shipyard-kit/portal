import {
  FileClock,
  GitBranch,
  LayoutDashboard,
  ServerCog,
  ShieldCheck,
} from "lucide-react";

import operationsContent from "@/data/content/operations.json";
import type { AccessRule } from "@lib/accessControl";

import type { DashboardExtension } from "../../types";

const operationsZh = operationsContent.zh.ui;
const operationsEn = operationsContent.en.ui;

export const platformOperationsAccessRule: AccessRule = {
  requireLogin: true,
  tenantScoped: true,
  roles: ["admin", "operator"],
  permissions: ["platform.ops.read"],
  groups: ["platform-ops", "platform-operations"],
};

export const platformOperationsExtension: DashboardExtension = {
  id: "builtin.platform-operations",
  meta: {
    title: "Platform Operations",
    description: "安全查看并驱动现有发布与基础设施 Workflow。",
    version: "0.1.0",
    author: "Cloud-Neutral",
    keywords: ["operations", "release", "vault", "github-actions", "xconnect"],
  },
  sidebarSections: [
    {
      id: "platform-operations",
      title: operationsEn.menuSection,
      labels: {
        zh: operationsZh.menuSection,
        en: operationsEn.menuSection,
      },
      order: 24,
    },
  ],
  routes: [
    {
      id: "platformOperations",
      path: "/panel/operations",
      label: operationsEn.menuOverview,
      labels: {
        zh: operationsZh.menuOverview,
        en: operationsEn.menuOverview,
      },
      description: "平台运行与操作总览",
      icon: LayoutDashboard,
      loader: () => import("./routes/overview"),
      guard: platformOperationsAccessRule,
      sidebar: {
        section: "platform-operations",
        order: 24,
        activeMatch: "exact",
      },
    },
    {
      id: "platformOperationsReleases",
      path: "/panel/operations/releases",
      label: operationsEn.menuReleases,
      labels: {
        zh: operationsZh.menuReleases,
        en: operationsEn.menuReleases,
      },
      description: "跨仓库 Tag 与环境发布",
      icon: GitBranch,
      loader: () => import("./routes/releases"),
      guard: platformOperationsAccessRule,
      sidebar: { section: "platform-operations", order: 25 },
    },
    {
      id: "platformOperationsEnvironments",
      path: "/panel/operations/environments",
      label: operationsEn.menuEnvironments,
      labels: {
        zh: operationsZh.menuEnvironments,
        en: operationsEn.menuEnvironments,
      },
      description: "Pages、SSR、Cloud Run 与 Hybrid",
      icon: ServerCog,
      loader: () => import("./routes/environments"),
      guard: platformOperationsAccessRule,
      sidebar: { section: "platform-operations", order: 26 },
    },
    {
      id: "platformOperationsAudit",
      path: "/panel/operations/audit",
      label: operationsEn.menuAudit,
      labels: {
        zh: operationsZh.menuAudit,
        en: operationsEn.menuAudit,
      },
      description: "审批、执行与审计时间线",
      icon: FileClock,
      loader: () => import("./routes/audit"),
      guard: platformOperationsAccessRule,
      sidebar: { section: "platform-operations", order: 27 },
    },
    {
      id: "platformOperationsVault",
      path: "/panel/operations/vault-access",
      label: operationsEn.menuVault,
      labels: {
        zh: operationsZh.menuVault,
        en: operationsEn.menuVault,
      },
      description: "角色声明、MFA 与访问边界",
      icon: ShieldCheck,
      loader: () => import("./routes/vault-access"),
      guard: platformOperationsAccessRule,
      sidebar: { section: "platform-operations", order: 28 },
    },
  ],
};
