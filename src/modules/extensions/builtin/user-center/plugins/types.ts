import type {
  ExtensionRoute,
  SidebarFooterAction,
  SidebarItemContribution,
  SidebarSectionDefinition,
} from "../../../types";

/**
 * Internal feature-plugin slice composed into `userCenterExtension`.
 * Keeps each left-sidebar domain decoupled while preserving the
 * `portal.builtin.user_center` capability projection contract.
 */
export interface UserCenterFeaturePlugin {
  id: string;
  routes: readonly ExtensionRoute[];
  sidebarSections?: readonly SidebarSectionDefinition[];
  sidebarItems?: readonly SidebarItemContribution[];
  sidebarFooterActions?: readonly SidebarFooterAction[];
}
