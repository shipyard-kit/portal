import { Network, Server } from "lucide-react";

import type { DashboardExtension } from "../../types";

export const xconnectZeroExtension: DashboardExtension = {
  id: "builtin.xconnect-zero",
  meta: {
    title: "XConnect Zero",
    description: "Zero Trust 私有网络的中心控面。",
    version: "0.1.0",
    author: "Cloud-Neutral",
    keywords: ["xconnect", "zero", "overlay", "vpn"],
  },
  sidebarItems: [
    {
      id: "gateway",
      href: "/panel/gateway",
      label: "Gateway 分组",
      labels: {
        zh: "Gateway 分组",
        en: "Gateway Groups",
      },
      description: "查看与管理 XConnect Gateway 网关节点分组",
      descriptions: {
        zh: "查看与管理 XConnect Gateway 网关节点分组",
        en: "Inspect and manage XConnect Gateway groups",
      },
      icon: Server,
      section: "admin",
      order: 9.5,
      insertAfter: "agents",
      guard: {
        requireLogin: true,
        roles: ["admin", "operator"],
      },
    },
  ],
  routes: [
    {
      id: "xconnectZero",
      path: "/panel/xconnect-zero",
      label: "XConnect Zero",
      labels: {
        zh: "XConnect Zero",
        en: "XConnect Zero",
      },
      description: "管理 Zero 控面与私有网络",
      icon: Network,
      loader: () => import("./routes/overview"),
      guard: {
        requireLogin: true,
        roles: ["admin", "operator", "user"],
        permissions: ["xconnect.zero.read"],
      },
      redirect: { unauthenticated: "/login", forbidden: "/panel" },
      sidebar: { section: "management", order: 23 },
      featureFlag: {
        id: "builtin.xconnect-zero",
        title: "XConnect Zero 控面",
        description: "启用 XConnect Zero WebUI。",
        envVar: "NEXT_PUBLIC_FEATURE_XCONNECT_ZERO_MODULE",
        defaultEnabled: true,
      },
    },
  ],
};
