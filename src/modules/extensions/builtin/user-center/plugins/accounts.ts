import { Shield, User, UsersRound } from "lucide-react";

import type { UserCenterFeaturePlugin } from "./types";

export const accountsPlugin: UserCenterFeaturePlugin = {
  id: "user-center.accounts",
  sidebarSections: [
    {
      id: "management",
      title: "Accounts & Access",
      labels: {
        zh: "账户与权限",
        en: "Accounts & Access",
      },
      order: 21,
    },
  ],
  routes: [
    {
      id: "accounts",
      path: "/panel/account",
      label: "Accounts",
      labels: {
        zh: "账户中心",
        en: "Accounts",
      },
      description: "目录与多因素设置",
      icon: User,
      loader: () => import("../routes/account"),
      guard: { requireLogin: true },
      redirect: { unauthenticated: "/login" },
      sidebar: { section: "management", order: 20, hidden: true },
    },
    {
      id: "team",
      path: "/panel/team",
      label: "Team management",
      labels: {
        zh: "Team management",
        en: "Team management",
      },
      description: "Dedicated team resources and members",
      icon: UsersRound,
      loader: () => import("../routes/team"),
      guard: { requireLogin: true },
      redirect: { unauthenticated: "/login" },
      sidebar: { section: "management", order: 22 },
    },
    {
      id: "ldp",
      path: "/panel/ldp",
      label: "LDP",
      labels: {
        zh: "身份平面",
        en: "LDP",
      },
      description: "低时延身份平面",
      icon: Shield,
      loader: () => import("../routes/ldp"),
      guard: { requireLogin: true },
      redirect: { unauthenticated: "/login" },
      sidebar: { section: "management", order: 23 },
      featureFlag: {
        id: "user-center.ldp",
        title: "LDP 管理",
        description: "启用低时延身份平面管理模块。",
        envVar: "NEXT_PUBLIC_FEATURE_LDP_MODULE",
        defaultEnabled: false,
      },
    },
  ],
};
