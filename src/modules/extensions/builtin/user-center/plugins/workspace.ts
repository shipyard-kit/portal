import { Bot, ChartNoAxesCombined, ExternalLink, Globe, Home } from "lucide-react";

import { cloudHubCopy } from "@/lib/cloud-hub-copy";

import type { UserCenterFeaturePlugin } from "./types";

export const workspacePlugin: UserCenterFeaturePlugin = {
  id: "user-center.workspace",
  sidebarSections: [
    {
      id: "workspace",
      title: "Workspace",
      labels: {
        zh: "工作空间",
        en: "Workspace",
      },
      order: 0,
    },
  ],
  routes: [
    {
      id: "dashboard",
      path: "/panel",
      label: "Dashboard",
      labels: {
        zh: "总览",
        en: "Overview",
      },
      description: "专属于你的信息总览",
      icon: Home,
      loader: () => import("../routes/home"),
      match: "startsWith",
      guard: { requireLogin: true },
      redirect: { unauthenticated: "/login" },
      sidebar: {
        section: "workspace",
        order: 0,
        activeMatch: "exact",
      },
    },
    {
      id: "finops",
      path: "/panel/finops",
      label: "FinOps",
      labels: {
        zh: "FinOps",
        en: "FinOps",
      },
      description: "多云额度、成本归集与持续优化",
      icon: ChartNoAxesCombined,
      loader: () => import("../routes/finops"),
      guard: { requireLogin: true },
      redirect: { unauthenticated: "/login" },
      sidebar: { section: "workspace", order: 1 },
    },
    {
      id: "globalMesh",
      path: "/panel/cloud-hub",
      label: cloudHubCopy.zh.navTopology,
      labels: {
        zh: cloudHubCopy.zh.navTopology,
        en: cloudHubCopy.en.navTopology,
      },
      description: "全球多云互联与算力 PoP 拓扑",
      icon: Globe,
      loader: () => import("../routes/global-mesh"),
      guard: { requireLogin: true },
      redirect: { unauthenticated: "/login" },
      sidebar: { section: "workspace", order: 2 },
    },
    {
      id: "productsGlobalMesh",
      path: "/products/cloud-hub",
      label: cloudHubCopy.zh.navProduct,
      labels: {
        zh: cloudHubCopy.zh.navProduct,
        en: cloudHubCopy.en.navProduct,
      },
      description: "全球多云互联与算力 PoP 产品全景",
      icon: ExternalLink,
      loader: () => import("../routes/global-mesh"),
      sidebar: { section: "workspace", order: 3 },
    },
    {
      id: "panel-ai-workspace",
      path: "/panel/ai-workspace",
      label: "AI Workspace",
      labels: {
        zh: "AI Workspace",
        en: "AI Workspace",
      },
      description: "嵌入云端 DSH Workspace（支持 GFeature 灰度开关）",
      icon: Bot,
      loader: () => import("../routes/panel-ai-workspace"),
      match: "startsWith",
      guard: { requireLogin: true },
      redirect: { unauthenticated: "/login" },
      sidebar: { section: "workspace", order: 4 },
      featureFlag: {
        id: "panel_ai_workspace_cloud_web",
        title: "AI Workspace 云端工作台",
        description:
          "控制 /panel/ai-workspace 是否内嵌云端 DSH Workspace（关闭时回退到独立窗口启动卡片）。",
        envVar: "NEXT_PUBLIC_GFEATURE_PANEL_AI_WORKSPACE",
        defaultEnabled: false,
      },
    },
  ],
};
