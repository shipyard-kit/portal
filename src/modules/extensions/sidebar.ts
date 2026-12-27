import { isSidebarItemAllowed } from '@/config/surface-manifests'
import { resolveAccess } from '@lib/accessControl'

import type {
  ExtensionLanguage,
  ExtensionRegistry,
  LocalizedText,
  RegisteredRoute,
  RegisteredSidebarFooterAction,
  RegisteredSidebarItemContribution,
  ResolvedSidebarFooterAction,
  ResolvedSidebarItem,
  ResolvedSidebarSection,
  ResolvedSidebarSubNavConfig,
  RouteMatchStrategy,
  SidebarItem,
  SidebarResolutionContext,
  SidebarSection,
  SidebarSectionDefinition,
  SidebarSubNavConfig,
} from './types'

interface SortablePlacement {
  id?: string
  order?: number
  insertAfter?: string
  sortLabel: string
}

export function resolveLocalizedText(
  localized: LocalizedText | undefined,
  fallback: string,
  language: ExtensionLanguage,
): string {
  const candidate = localized?.[language]
  if (typeof candidate === 'string' && candidate.length > 0) {
    return candidate
  }
  return fallback
}

export function mergeSidebarSectionDefinitions(
  definitions: readonly SidebarSectionDefinition[],
): SidebarSectionDefinition[] {
  const merged = new Map<string, SidebarSectionDefinition>()

  for (const def of definitions) {
    const existing = merged.get(def.id)
    if (!existing) {
      merged.set(def.id, { ...def })
      continue
    }

    merged.set(def.id, {
      ...existing,
      ...def,
      title: def.title || existing.title,
      labels: def.labels ?? existing.labels,
      description: def.description ?? existing.description,
      descriptions: def.descriptions ?? existing.descriptions,
      order: def.order ?? existing.order,
      collapsible: def.collapsible ?? existing.collapsible,
      defaultExpanded: def.defaultExpanded ?? existing.defaultExpanded,
      icon: def.icon ?? existing.icon,
      ariaId: def.ariaId ?? existing.ariaId,
    })
  }

  return Array.from(merged.values())
}

function applyInsertAfterOrdering<T extends SortablePlacement>(items: T[]): T[] {
  const result = [...items].sort((a, b) => {
    const orderA = a.order ?? Number.MAX_SAFE_INTEGER
    const orderB = b.order ?? Number.MAX_SAFE_INTEGER
    if (orderA !== orderB) {
      return orderA - orderB
    }
    return a.sortLabel.localeCompare(b.sortLabel, 'zh-CN')
  })

  // Apply relative placement hints in bounded passes so chained insertAfter
  // declarations settle deterministically and cycles cannot loop forever.
  const pending = result.filter((item) => Boolean(item.insertAfter))
  const maxPasses = pending.length
  for (let pass = 0; pass < maxPasses; pass++) {
    let moved = false
    for (const item of pending) {
      const targetId = item.insertAfter
      if (!targetId || targetId === item.id) {
        continue
      }
      const currentIndex = result.indexOf(item)
      const targetIndex = result.findIndex((candidate) => candidate.id === targetId)
      if (currentIndex === -1 || targetIndex === -1 || currentIndex === targetIndex + 1) {
        continue
      }
      result.splice(currentIndex, 1)
      const nextTargetIndex = result.findIndex((candidate) => candidate.id === targetId)
      result.splice(nextTargetIndex + 1, 0, item)
      moved = true
    }
    if (!moved) {
      break
    }
  }

  return result
}

export function buildSidebarSections(
  routes: RegisteredRoute[],
  sectionDefinitions: readonly SidebarSectionDefinition[] = [],
): SidebarSection[] {
  const defMap = new Map(sectionDefinitions.map((def) => [def.id, def]))
  const sectionMap = new Map<string, SidebarSection>()

  for (const route of routes) {
    if (!route.sidebar || route.sidebar.hidden) {
      continue
    }

    const sectionId = route.sidebar.section
    let entry = sectionMap.get(sectionId)
    if (!entry) {
      const def = defMap.get(sectionId)
      entry = {
        id: sectionId,
        title: def?.title ?? sectionId,
        order: def?.order ?? route.sidebar.order,
        items: [],
      }
      sectionMap.set(sectionId, entry)
    }

    const item: SidebarItem = {
      route,
      disabled: !route.enabled,
    }
    entry.items.push(item)
  }

  const sortedSections = Array.from(sectionMap.values()).sort((a, b) => {
    const orderA = a.order ?? Number.MAX_SAFE_INTEGER
    const orderB = b.order ?? Number.MAX_SAFE_INTEGER
    if (orderA !== orderB) {
      return orderA - orderB
    }
    return a.title.localeCompare(b.title, 'zh-CN')
  })

  for (const section of sortedSections) {
    const ordered = applyInsertAfterOrdering(
      section.items.map((item) => ({
        item,
        id: item.route.id,
        order: item.route.sidebar?.order,
        insertAfter: item.route.sidebar?.insertAfter,
        sortLabel: item.route.label,
      })),
    )
    section.items = ordered.map((entry) => entry.item)
  }

  return sortedSections
}

export function isSidebarItemActive(
  pathname: string,
  href: string,
  strategy: RouteMatchStrategy = 'startsWith',
): boolean {
  if (!pathname) {
    return false
  }
  const normalizedHref = href.split('?')[0]
  if (strategy === 'exact') {
    return pathname === normalizedHref
  }
  return pathname.startsWith(normalizedHref)
}

export function resolveSubNavActiveKey(
  subNav: Pick<SidebarSubNavConfig, 'queryParam' | 'defaultKey' | 'items'>,
  search: string,
): string {
  const params = new URLSearchParams(search)
  const queryParam = subNav.queryParam ?? 'section'
  const raw = params.get(queryParam)
  if (raw && subNav.items.some((item) => item.key === raw)) {
    return raw
  }

  for (const item of subNav.items) {
    if (!item.matchParams) {
      continue
    }
    for (const match of item.matchParams) {
      if (params.get(match.param) === match.value) {
        return item.key
      }
    }
  }

  return subNav.defaultKey
}

function resolveSubNavConfig(
  subNav: SidebarSubNavConfig | undefined,
  language: ExtensionLanguage,
): ResolvedSidebarSubNavConfig | undefined {
  if (!subNav || subNav.items.length === 0) {
    return undefined
  }
  return {
    queryParam: subNav.queryParam ?? 'section',
    defaultKey: subNav.defaultKey,
    syncEvent: subNav.syncEvent,
    hideWhenCollapsed: subNav.hideWhenCollapsed ?? true,
    items: subNav.items.map((item) => ({
      key: item.key,
      href: item.href,
      icon: item.icon,
      label: resolveLocalizedText(item.labels, item.label, language),
      matchParams: item.matchParams,
    })),
  }
}

function evaluateSidebarVisibility(
  context: SidebarResolutionContext,
  itemId: string | undefined,
  guard: RegisteredRoute['guard'],
  baseEnabled: boolean,
): { visible: boolean; disabled: boolean } {
  if (!isSidebarItemAllowed(context.surfaceManifest, itemId)) {
    return { visible: false, disabled: true }
  }

  const guardResult = guard ? resolveAccess(context.user, guard) : { allowed: true }
  const requiresRole = Boolean(guard?.roles?.length)
  if (requiresRole && !guardResult.allowed) {
    return { visible: false, disabled: true }
  }

  const disabledByGuard = !requiresRole && !guardResult.allowed
  return {
    visible: true,
    disabled: !baseEnabled || disabledByGuard,
  }
}

interface InternalSectionBucket {
  id: string
  fallbackOrder?: number
  items: Array<{
    resolved: ResolvedSidebarItem
    id?: string
    order?: number
    insertAfter?: string
    sortLabel: string
  }>
}

export function resolveSidebarSections(
  registry: Pick<ExtensionRegistry, 'routes' | 'sidebarSections' | 'sidebarItems'>,
  context: SidebarResolutionContext,
): ResolvedSidebarSection[] {
  const defMap = new Map(registry.sidebarSections.map((def) => [def.id, def]))
  const buckets = new Map<string, InternalSectionBucket>()

  const getBucket = (sectionId: string, fallbackOrder?: number): InternalSectionBucket => {
    let bucket = buckets.get(sectionId)
    if (!bucket) {
      bucket = { id: sectionId, fallbackOrder, items: [] }
      buckets.set(sectionId, bucket)
    }
    return bucket
  }

  for (const route of registry.routes) {
    if (!route.sidebar || route.sidebar.hidden) {
      continue
    }
    const visibility = evaluateSidebarVisibility(
      context,
      route.id,
      route.guard,
      route.enabled,
    )
    if (!visibility.visible) {
      continue
    }

    const label = resolveLocalizedText(
      route.sidebar.labels ?? route.labels,
      route.label,
      context.language,
    )
    const description = resolveLocalizedText(
      route.sidebar.descriptions ?? route.descriptions,
      route.description ?? '',
      context.language,
    )

    const resolvedItem: ResolvedSidebarItem = {
      id: route.id,
      href: route.path,
      label,
      description,
      icon: route.icon,
      badge: route.sidebar.badge,
      disabled: visibility.disabled,
      activeMatch: route.sidebar.activeMatch ?? 'startsWith',
      subNav: resolveSubNavConfig(route.sidebar.subNav, context.language),
    }

    getBucket(route.sidebar.section, route.sidebar.order).items.push({
      resolved: resolvedItem,
      id: route.id,
      order: route.sidebar.order,
      insertAfter: route.sidebar.insertAfter,
      sortLabel: label,
    })
  }

  for (const contribution of registry.sidebarItems as RegisteredSidebarItemContribution[]) {
    if (contribution.hidden) {
      continue
    }
    const visibility = evaluateSidebarVisibility(
      context,
      contribution.surfaceItemId ?? contribution.id,
      contribution.guard,
      contribution.enabled,
    )
    if (!visibility.visible) {
      continue
    }

    const label = resolveLocalizedText(
      contribution.labels,
      contribution.label,
      context.language,
    )
    const description = resolveLocalizedText(
      contribution.descriptions,
      contribution.description ?? '',
      context.language,
    )

    const resolvedItem: ResolvedSidebarItem = {
      id: contribution.id,
      href: contribution.href,
      label,
      description,
      icon: contribution.icon,
      badge: contribution.badge,
      disabled: visibility.disabled,
      activeMatch: contribution.activeMatch ?? 'startsWith',
      subNav: resolveSubNavConfig(contribution.subNav, context.language),
    }

    getBucket(contribution.section, contribution.order).items.push({
      resolved: resolvedItem,
      id: contribution.id,
      order: contribution.order,
      insertAfter: contribution.insertAfter,
      sortLabel: label,
    })
  }

  const sections: ResolvedSidebarSection[] = []
  for (const bucket of buckets.values()) {
    if (bucket.items.length === 0) {
      continue
    }
    const def = defMap.get(bucket.id)
    const orderedItems = applyInsertAfterOrdering(bucket.items).map((entry) => entry.resolved)
    const label = resolveLocalizedText(def?.labels, def?.title ?? bucket.id, context.language)
    const description = resolveLocalizedText(
      def?.descriptions,
      def?.description ?? '',
      context.language,
    )

    sections.push({
      id: bucket.id,
      label,
      description,
      order: def?.order ?? bucket.fallbackOrder,
      collapsible: Boolean(def?.collapsible),
      defaultExpanded: Boolean(def?.defaultExpanded),
      icon: def?.icon,
      ariaId: def?.ariaId ?? `panel-section-${bucket.id}`,
      items: orderedItems,
    })
  }

  sections.sort((a, b) => {
    const orderA = a.order ?? Number.MAX_SAFE_INTEGER
    const orderB = b.order ?? Number.MAX_SAFE_INTEGER
    if (orderA !== orderB) {
      return orderA - orderB
    }
    return a.label.localeCompare(b.label, 'zh-CN')
  })

  return sections
}

export function resolveSidebarFooterAction(
  registry: Pick<ExtensionRegistry, 'footerActions'>,
  context: SidebarResolutionContext,
): ResolvedSidebarFooterAction | null {
  const candidates = (registry.footerActions as RegisteredSidebarFooterAction[])
    .filter((action) => {
      if (!action.extensionEnabled) {
        return false
      }
      if (
        action.surfaceItemId !== undefined &&
        !isSidebarItemAllowed(context.surfaceManifest, action.surfaceItemId)
      ) {
        return false
      }
      if (action.guard && !resolveAccess(context.user, action.guard).allowed) {
        return false
      }
      return true
    })
    .sort((a, b) => {
      const priorityDiff = (b.priority ?? 0) - (a.priority ?? 0)
      if (priorityDiff !== 0) {
        return priorityDiff
      }
      return a.id.localeCompare(b.id)
    })

  const selected = candidates[0]
  if (!selected) {
    return null
  }

  return {
    id: selected.id,
    href: selected.href,
    label: resolveLocalizedText(selected.labels, selected.label, context.language),
    description: resolveLocalizedText(
      selected.descriptions,
      selected.description ?? '',
      context.language,
    ),
    icon: selected.icon,
  }
}
