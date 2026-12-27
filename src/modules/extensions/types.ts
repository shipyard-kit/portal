import type { ComponentType } from 'react'
import type { LucideIcon } from 'lucide-react'

import type { SurfaceManifest } from '@/config/surface-manifests'
import type { AccessRule } from '@lib/accessControl'
import type { FeatureFlag, FeatureFlagDefinition } from '@lib/featureFlags'
import type { SessionUser } from '@lib/userStore'

export type RouteMatchStrategy = 'exact' | 'startsWith'

export type ExtensionLanguage = 'zh' | 'en'

export interface LocalizedText {
  zh: string
  en: string
}

/**
 * Declarative binding to a toggle entry in feature-toggles.json.
 * The kernel resolves the optional env override first, then delegates to
 * isUserCenterFeatureEnabled(category, feature, runtimeEnv).
 */
export interface FeatureToggleBinding {
  /** Category key under userCenter.categories in feature-toggles.json */
  category: string
  /** Feature key within that category */
  feature: string
  /** Optional environment variable override ('1'|'true' enables, '0'|'false' disables) */
  envVar?: string
}

export interface ExtensionMeta {
  title: string
  description?: string
  version?: string
  author?: string
  keywords?: string[]
}

export interface ExtensionStoreRegistration {
  id: string
  register: () => Promise<void> | void
}

export interface SidebarSubNavParamMatch {
  param: string
  value: string
}

export interface SidebarSubNavItem {
  key: string
  href: string
  icon?: LucideIcon
  label: string
  labels?: LocalizedText
  /** Alternate query-parameter matches that resolve to this sub-nav key. */
  matchParams?: readonly SidebarSubNavParamMatch[]
}

export interface SidebarSubNavConfig {
  /** Query parameter carrying the active child key (defaults to 'section'). */
  queryParam?: string
  /** Default child key when no query parameter matches. */
  defaultKey: string
  /** Optional window event name dispatched when the active sub-section changes. */
  syncEvent?: string
  /** Hide nested sub-nav items when the sidebar shell is collapsed (defaults to true). */
  hideWhenCollapsed?: boolean
  items: readonly SidebarSubNavItem[]
}

export interface ExtensionMenuItem {
  section: string
  order?: number
  /** Optional sibling item ID inside the same section to place this item directly after. */
  insertAfter?: string
  badge?: string
  hidden?: boolean
  /** Sidebar active-state matching strategy (separate from route-guard `match`). */
  activeMatch?: RouteMatchStrategy
  /** Localized sidebar item label; falls back to `route.labels` then `route.label`. */
  labels?: LocalizedText
  /** Localized sidebar item tooltip/description; falls back to `route.descriptions` then `route.description`. */
  descriptions?: LocalizedText
  /** Optional nested sub-tree rendered beneath this sidebar item. */
  subNav?: SidebarSubNavConfig
}

/**
 * Declarative sidebar section metadata contributed by a plugin.
 * Controls section ordering, localized heading, and collapsible presentation
 * without hardcoding section IDs inside the sidebar shell.
 */
export interface SidebarSectionDefinition {
  id: string
  title: string
  labels?: LocalizedText
  description?: string
  descriptions?: LocalizedText
  order?: number
  collapsible?: boolean
  defaultExpanded?: boolean
  icon?: LucideIcon
  /** Optional stable DOM id for aria-controls on collapsible section toggles. */
  ariaId?: string
}

/**
 * Standalone sidebar item contribution for routes mounted outside the
 * capability-projected `routes[]` list (e.g., direct Next.js App Router pages).
 */
export interface SidebarItemContribution {
  id: string
  href: string
  label: string
  labels?: LocalizedText
  description?: string
  descriptions?: LocalizedText
  icon?: LucideIcon
  section: string
  order?: number
  insertAfter?: string
  badge?: string
  hidden?: boolean
  activeMatch?: RouteMatchStrategy
  /** Surface-manifest allowlist ID (defaults to `id`). */
  surfaceItemId?: string
  guard?: AccessRule
  featureFlag?: FeatureFlagDefinition
  featureToggle?: FeatureToggleBinding
  subNav?: SidebarSubNavConfig
}

/**
 * Declarative footer CTA action rendered in the sidebar footer slot.
 * The highest-priority action passing extension, surface-manifest, and RBAC
 * checks is selected by the kernel.
 */
export interface SidebarFooterAction {
  id: string
  href: string
  label: string
  labels?: LocalizedText
  description?: string
  descriptions?: LocalizedText
  icon?: LucideIcon
  /** Higher priority wins; ties break deterministically by `id`. */
  priority?: number
  /** Optional surface-manifest allowlist ID checked via `isSidebarItemAllowed`. */
  surfaceItemId?: string
  guard?: AccessRule
}

export interface ExtensionRoute {
  id?: string
  path: string
  label: string
  labels?: LocalizedText
  description?: string
  descriptions?: LocalizedText
  icon?: LucideIcon
  loader: () => Promise<{ default: ComponentType<any> }>
  match?: RouteMatchStrategy
  guard?: AccessRule
  sidebar?: ExtensionMenuItem
  featureFlag?: FeatureFlagDefinition
  featureToggle?: FeatureToggleBinding
  redirect?: {
    unauthenticated?: string
    forbidden?: string
  }
}

export interface DashboardExtension {
  id: string
  meta: ExtensionMeta
  routes: ExtensionRoute[]
  /** Optional capability identifiers associated with this plugin. */
  capabilities?: readonly string[]
  stores?: ExtensionStoreRegistration[]
  featureFlag?: FeatureFlagDefinition
  featureToggle?: FeatureToggleBinding
  /** Declarative sidebar section definitions owned/contributed by this plugin. */
  sidebarSections?: readonly SidebarSectionDefinition[]
  /** Declarative standalone sidebar items contributed by this plugin. */
  sidebarItems?: readonly SidebarItemContribution[]
  /** Declarative sidebar footer CTA actions contributed by this plugin. */
  sidebarFooterActions?: readonly SidebarFooterAction[]
}

export interface RegisteredRoute extends ExtensionRoute {
  extensionId: string
  extension: RegisteredExtension
  enabled: boolean
  featureFlag?: FeatureFlag
}

export interface RegisteredSidebarItemContribution extends SidebarItemContribution {
  extensionId: string
  extensionEnabled: boolean
  enabled: boolean
  featureFlag?: FeatureFlag
}

export interface RegisteredSidebarFooterAction extends SidebarFooterAction {
  extensionId: string
  extensionEnabled: boolean
}

export interface RegisteredExtension extends DashboardExtension {
  enabled: boolean
  featureFlag?: FeatureFlag
  routes: RegisteredRoute[]
}

export interface SidebarItem {
  route: RegisteredRoute
  disabled: boolean
}

export interface SidebarSection {
  id: string
  title: string
  order?: number
  items: SidebarItem[]
}

export interface SidebarResolutionContext {
  user: SessionUser
  surfaceManifest: SurfaceManifest
  language: ExtensionLanguage
}

export interface ResolvedSidebarSubNavItem {
  key: string
  href: string
  icon?: LucideIcon
  label: string
  matchParams?: readonly SidebarSubNavParamMatch[]
}

export interface ResolvedSidebarSubNavConfig {
  queryParam: string
  defaultKey: string
  syncEvent?: string
  hideWhenCollapsed: boolean
  items: ResolvedSidebarSubNavItem[]
}

export interface ResolvedSidebarItem {
  id?: string
  href: string
  label: string
  description: string
  icon?: LucideIcon
  badge?: string
  disabled: boolean
  activeMatch: RouteMatchStrategy
  subNav?: ResolvedSidebarSubNavConfig
}

export interface ResolvedSidebarSection {
  id: string
  label: string
  description: string
  order?: number
  collapsible: boolean
  defaultExpanded: boolean
  icon?: LucideIcon
  ariaId: string
  items: ResolvedSidebarItem[]
}

export interface ResolvedSidebarFooterAction {
  id: string
  href: string
  label: string
  description: string
  icon?: LucideIcon
}

export interface ExtensionRegistry {
  extensions: RegisteredExtension[]
  routes: RegisteredRoute[]
  sidebar: SidebarSection[]
  sidebarSections: SidebarSectionDefinition[]
  sidebarItems: RegisteredSidebarItemContribution[]
  footerActions: RegisteredSidebarFooterAction[]
  getRoute: (path: string) => RegisteredRoute | undefined
  resolveComponent: (path: string) => Promise<ComponentType<any>>
  resolveSidebar: (context: SidebarResolutionContext) => ResolvedSidebarSection[]
  resolveFooterAction: (
    context: SidebarResolutionContext,
  ) => ResolvedSidebarFooterAction | null
}
