import { createFeatureFlag } from '@lib/featureFlags'
import { isUserCenterFeatureEnabled, resolveRuntimeEnvironment } from '@lib/featureToggles'

import { builtinExtensions } from './builtin'
import {
  buildSidebarSections,
  mergeSidebarSectionDefinitions,
  resolveSidebarFooterAction,
  resolveSidebarSections,
} from './sidebar'
import type {
  DashboardExtension,
  ExtensionRegistry,
  FeatureToggleBinding,
  RegisteredExtension,
  RegisteredRoute,
  RegisteredSidebarFooterAction,
  RegisteredSidebarItemContribution,
  SidebarResolutionContext,
} from './types'

const TRUTHY_ENV_VALUES = new Set(['1', 'true', 'yes', 'on', 'enable', 'enabled'])
const FALSY_ENV_VALUES = new Set(['0', 'false', 'no', 'off', 'disable', 'disabled'])

let registryCache: ExtensionRegistry | undefined

function readEnvOverride(envVar: string | undefined): boolean | undefined {
  if (!envVar || typeof process === 'undefined') {
    return undefined
  }
  const raw = (process.env as Record<string, string | undefined>)[envVar]
  if (raw === undefined) {
    return undefined
  }
  const normalized = raw.trim().toLowerCase()
  if (TRUTHY_ENV_VALUES.has(normalized)) {
    return true
  }
  if (FALSY_ENV_VALUES.has(normalized)) {
    return false
  }
  return undefined
}

export function evaluateFeatureToggle(
  binding: FeatureToggleBinding,
  fallbackEnvVar?: string,
): boolean {
  const override = readEnvOverride(binding.envVar ?? fallbackEnvVar)
  if (override !== undefined) {
    return override
  }
  return isUserCenterFeatureEnabled(
    binding.category,
    binding.feature,
    resolveRuntimeEnvironment(),
  )
}

function evaluateEnabledState(
  parentEnabled: boolean,
  featureFlag?: { envVar?: string; enabled: boolean },
  featureToggle?: FeatureToggleBinding,
): boolean {
  if (!parentEnabled) {
    return false
  }
  if (featureToggle) {
    return evaluateFeatureToggle(featureToggle, featureFlag?.envVar)
  }
  return featureFlag ? featureFlag.enabled : true
}

function instantiateExtension(definition: DashboardExtension): RegisteredExtension {
  const extensionFlag = definition.featureFlag ? createFeatureFlag(definition.featureFlag) : undefined
  const extensionEnabled = evaluateEnabledState(true, extensionFlag, definition.featureToggle)

  const registered: RegisteredExtension = {
    ...definition,
    featureFlag: extensionFlag,
    enabled: extensionEnabled,
    routes: [],
  }

  registered.routes = definition.routes.map((route) => {
    const routeFlag = route.featureFlag ? createFeatureFlag(route.featureFlag) : undefined
    const routeEnabled = evaluateEnabledState(extensionEnabled, routeFlag, route.featureToggle)

    const registeredRoute: RegisteredRoute = {
      ...route,
      extensionId: definition.id,
      extension: registered,
      enabled: routeEnabled,
      featureFlag: routeFlag,
    }

    return registeredRoute
  })

  return registered
}

function instantiateSidebarItems(
  extensions: readonly RegisteredExtension[],
): RegisteredSidebarItemContribution[] {
  const items: RegisteredSidebarItemContribution[] = []

  for (const extension of extensions) {
    for (const item of extension.sidebarItems ?? []) {
      const itemFlag = item.featureFlag ? createFeatureFlag(item.featureFlag) : undefined
      const enabled = evaluateEnabledState(extension.enabled, itemFlag, item.featureToggle)

      items.push({
        ...item,
        extensionId: extension.id,
        extensionEnabled: extension.enabled,
        enabled,
        featureFlag: itemFlag,
      })
    }
  }

  return items
}

function instantiateFooterActions(
  extensions: readonly RegisteredExtension[],
): RegisteredSidebarFooterAction[] {
  const actions: RegisteredSidebarFooterAction[] = []

  for (const extension of extensions) {
    for (const action of extension.sidebarFooterActions ?? []) {
      actions.push({
        ...action,
        extensionId: extension.id,
        extensionEnabled: extension.enabled,
      })
    }
  }

  return actions
}

export function createExtensionRegistry(
  definitions: readonly DashboardExtension[],
): ExtensionRegistry {
  const extensions = definitions.map(instantiateExtension)
  const routes = extensions.flatMap((extension) => extension.routes)
  const routeMap = new Map<string, RegisteredRoute>()

  for (const route of routes) {
    if (!routeMap.has(route.path)) {
      routeMap.set(route.path, route)
    }
  }

  const sidebarSections = mergeSidebarSectionDefinitions(
    extensions.flatMap((extension) => extension.sidebarSections ?? []),
  )
  const sidebarItems = instantiateSidebarItems(extensions)
  const footerActions = instantiateFooterActions(extensions)
  const sidebar = buildSidebarSections(routes, sidebarSections)

  const registry: ExtensionRegistry = {
    extensions,
    routes,
    sidebar,
    sidebarSections,
    sidebarItems,
    footerActions,
    getRoute: (path: string) => routeMap.get(path),
    resolveComponent: async (path: string) => {
      const route = routeMap.get(path)
      if (!route) {
        throw new Error(`No extension route registered for path: ${path}`)
      }
      if (!route.enabled) {
        throw new Error(`Extension route is disabled: ${path}`)
      }
      const loadedModule = await route.loader()
      return loadedModule.default
    },
    resolveSidebar: (context: SidebarResolutionContext) =>
      resolveSidebarSections(registry, context),
    resolveFooterAction: (context: SidebarResolutionContext) =>
      resolveSidebarFooterAction(registry, context),
  }

  return registry
}

export function getExtensionRegistry(): ExtensionRegistry {
  if (!registryCache) {
    registryCache = createExtensionRegistry(builtinExtensions)
  }
  return registryCache
}

export async function resolveExtensionRouteComponent(path: string) {
  const registry = getExtensionRegistry()
  return registry.resolveComponent(path)
}

export function resetExtensionRegistryCache() {
  registryCache = undefined
}
