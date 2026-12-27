import type { DashboardExtension } from "../../types";

import { accountsPlugin } from "./plugins/accounts";
import { opsPlugin } from "./plugins/ops";
import { preferencesPlugin } from "./plugins/preferences";
import { productivityPlugin } from "./plugins/productivity";
import { subscriptionPlugin } from "./plugins/subscription";
import type { UserCenterFeaturePlugin } from "./plugins/types";
import { workspacePlugin } from "./plugins/workspace";

export {
  accountsPlugin,
  opsPlugin,
  preferencesPlugin,
  productivityPlugin,
  subscriptionPlugin,
  workspacePlugin,
};
export { SUBSCRIPTION_SECTION_EVENT } from "./plugins/subscription";
export type { UserCenterFeaturePlugin } from "./plugins/types";

export const userCenterFeaturePlugins: readonly UserCenterFeaturePlugin[] = [
  workspacePlugin,
  productivityPlugin,
  subscriptionPlugin,
  accountsPlugin,
  preferencesPlugin,
  opsPlugin,
];

/**
 * Composed `portal.builtin.user_center` extension.
 * Individual sidebar domains are split into cohesive plugins under `./plugins/`
 * while preserving the 4-module capability projection contract in `capabilities.generated.ts`.
 */
export const userCenterExtension: DashboardExtension = {
  id: "builtin.user-center",
  meta: {
    title: "用户中心",
    description: "核心控制台能力，包括账户、管理与观测功能。",
    version: "1.0.0",
    author: "XWork Tech",
    keywords: ["dashboard", "accounts", "management"],
  },
  sidebarSections: userCenterFeaturePlugins.flatMap(
    (plugin) => plugin.sidebarSections ?? [],
  ),
  sidebarItems: userCenterFeaturePlugins.flatMap(
    (plugin) => plugin.sidebarItems ?? [],
  ),
  sidebarFooterActions: userCenterFeaturePlugins.flatMap(
    (plugin) => plugin.sidebarFooterActions ?? [],
  ),
  routes: userCenterFeaturePlugins.flatMap((plugin) => plugin.routes),
};
