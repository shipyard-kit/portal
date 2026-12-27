import { Cpu, PlugZap } from "lucide-react";

import type { UserCenterFeaturePlugin } from "./types";

export const productivityPlugin: UserCenterFeaturePlugin = {
  id: "user-center.productivity",
  sidebarSections: [
    {
      id: "productivity",
      title: "Productivity Tools",
      labels: {
        zh: "生产力工具",
        en: "Productivity Tools",
      },
      order: 11,
    },
  ],
  routes: [
    {
      id: "apis",
      path: "/panel/connector",
      label: "连接器",
      labels: {
        zh: "接口集成",
        en: "APIs",
      },
      description: "管理外部服务与自建 AI Workspace 连接",
      icon: PlugZap,
      loader: () => import("../routes/connector"),
      guard: { requireLogin: true },
      redirect: { unauthenticated: "/login" },
      sidebar: { section: "productivity", order: 11 },
      featureFlag: {
        id: "user-center.api",
        title: "连接器",
        description: "启用连接器中心页面。",
        envVar: "NEXT_PUBLIC_FEATURE_API_MODULE",
        defaultEnabled: true,
      },
    },
    {
      id: "ai-aggregator",
      path: "/panel/ai-aggregator",
      label: "AI Aggregator",
      labels: {
        zh: "AI Aggregator",
        en: "AI Aggregator",
      },
      description: "多模型算力汇聚与 API 网关调度控制台",
      icon: Cpu,
      loader: () => import("../routes/ai-aggregator"),
      guard: { requireLogin: true },
      redirect: { unauthenticated: "/login" },
      sidebar: { section: "productivity", order: 12 },
      featureFlag: {
        id: "user-center.ai_aggregator",
        title: "AI Aggregator 控制台",
        description: "启用 AI Aggregator 调度控制台页面。",
        envVar: "NEXT_PUBLIC_FEATURE_AI_AGGREGATOR",
        defaultEnabled: false,
      },
      featureToggle: {
        category: "xconnect",
        feature: "ai_aggregator",
        envVar: "NEXT_PUBLIC_FEATURE_AI_AGGREGATOR",
      },
    },
  ],
};
