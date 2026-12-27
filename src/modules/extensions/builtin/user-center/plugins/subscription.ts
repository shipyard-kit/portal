import {
  Activity,
  CreditCard,
  History,
  LayoutGrid,
  Package,
  ShieldAlert,
} from "lucide-react";

import type { UserCenterFeaturePlugin } from "./types";

export const SUBSCRIPTION_SECTION_EVENT = "xconnect:subscription-section-change";

export const subscriptionPlugin: UserCenterFeaturePlugin = {
  id: "user-center.subscription",
  routes: [
    {
      id: "subscription",
      path: "/panel/subscription",
      label: "Subscription",
      labels: {
        zh: "订阅计划",
        en: "Subscription",
      },
      description: "订阅方案与计费规则",
      icon: CreditCard,
      loader: () => import("../routes/subscription"),
      guard: { requireLogin: true },
      redirect: { unauthenticated: "/login" },
      sidebar: {
        section: "management",
        order: 21,
        subNav: {
          queryParam: "section",
          defaultKey: "overview",
          syncEvent: SUBSCRIPTION_SECTION_EVENT,
          hideWhenCollapsed: true,
          items: [
            {
              key: "overview",
              href: "/panel/subscription",
              icon: LayoutGrid,
              label: "My subscription",
              labels: { zh: "我的订阅", en: "My subscription" },
            },
            {
              key: "plans",
              href: "/panel/subscription?section=plans",
              icon: Package,
              label: "Choose a plan",
              labels: { zh: "选择套餐", en: "Choose a plan" },
            },
            {
              key: "usage",
              href: "/panel/subscription?section=usage",
              icon: Activity,
              label: "Usage detail",
              labels: { zh: "用量明细", en: "Usage detail" },
            },
            {
              key: "records",
              href: "/panel/subscription?section=records",
              icon: History,
              label: "Records",
              labels: { zh: "订阅记录", en: "Records" },
              matchParams: [{ param: "view", value: "records" }],
            },
            {
              key: "manage",
              href: "/panel/subscription?section=manage",
              icon: ShieldAlert,
              label: "Refunds & cancel",
              labels: { zh: "退款与取消", en: "Refunds & cancel" },
            },
          ],
        },
      },
      featureFlag: {
        id: "user-center.subscription",
        title: "订阅与计费",
        description: "启用订阅与计费配置页面。",
        envVar: "NEXT_PUBLIC_FEATURE_SUBSCRIPTION_MODULE",
        defaultEnabled: true,
      },
    },
  ],
  sidebarFooterActions: [
    {
      id: "footer-subscription",
      href: "/panel/subscription",
      label: "Subscription",
      labels: {
        zh: "订阅方案",
        en: "Subscription",
      },
      description: "Subscription",
      descriptions: {
        zh: "订阅方案",
        en: "Subscription",
      },
      icon: CreditCard,
      priority: 0,
      surfaceItemId: "subscription",
    },
  ],
};
