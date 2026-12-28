import 'server-only'

import type { IntegrationDefaults } from '@/lib/openclaw/types'

const VAULT_URL_KEYS = ['VAULT_SERVER_URL', 'VAULT_ADDR', 'vault_addr'] as const
const VAULT_NAMESPACE_KEYS = ['VAULT_NAMESPACE'] as const
const VAULT_TOKEN_KEYS = ['VAULT_TOKEN', 'VAULT_SERVER_ROOT_ACCESS_TOKEN'] as const
const EXTERNAL_SERVICES_KEYS = [
  'EXTERNAL_SERVICES',
  'NEXT_PUBLIC_EXTERNAL_SERVICES',
  'EXTERNAL_SERVICE',
  'NEXT_PUBLIC_EXTERNAL_SERVICE',
] as const

function readEnvValue(...keys: readonly string[]): string | undefined {
  for (const key of keys) {
    const value = process.env[key]
    if (typeof value !== 'string') {
      continue
    }

    const trimmed = value.trim()
    if (trimmed.length > 0) {
      return trimmed
    }
  }

  return undefined
}

function trimTrailingSlash(value: string): string {
  return value.endsWith('/') ? value.slice(0, -1) : value
}

function normalizeHttpUrl(value?: string): string {
  const raw = value?.trim() ?? ''
  if (raw.length === 0) {
    return ''
  }

  const prefixed = raw.includes('://') ? raw : `https://${raw}`

  try {
    return trimTrailingSlash(new URL(prefixed).toString())
  } catch {
    return trimTrailingSlash(prefixed)
  }
}

function parseServiceList(value?: string): string[] {
  const raw = value?.trim() ?? ''
  if (!raw) {
    return []
  }

  return raw
    .split(/[\n,;]+/)
    .map((item) => item.trim())
    .filter((item) => item.length > 0)
}

export function getConsoleIntegrationDefaults(): IntegrationDefaults {
  return {
    // Kept empty for accounts /api/xworkmate/profile contract compatibility;
    // OpenClaw gateway env configuration has been decommissioned.
    openclawUrl: '',
    openclawOrigin: '',
    openclawTokenConfigured: false,
    vaultUrl: normalizeHttpUrl(readEnvValue(...VAULT_URL_KEYS)),
    vaultNamespace: readEnvValue(...VAULT_NAMESPACE_KEYS) ?? '',
    vaultTokenConfigured: Boolean(readEnvValue(...VAULT_TOKEN_KEYS)),
    vaultSecretPath: '',
    vaultSecretKey: '',
    externalServices: parseServiceList(readEnvValue(...EXTERNAL_SERVICES_KEYS)),
  }
}

export function resolveVaultProbeConfig(overrides?: {
  vaultUrl?: string
  vaultToken?: string
}): { vaultUrl: string; vaultToken: string; tokenSource: 'env' | 'request' | 'none' } {
  const requestUrl = normalizeHttpUrl(overrides?.vaultUrl)
  const envUrl = normalizeHttpUrl(readEnvValue(...VAULT_URL_KEYS))
  const requestToken = overrides?.vaultToken?.trim() ?? ''
  const envToken = readEnvValue(...VAULT_TOKEN_KEYS) ?? ''

  return {
    vaultUrl: requestUrl || envUrl,
    vaultToken: requestToken || envToken,
    tokenSource: requestToken ? 'request' : envToken ? 'env' : 'none',
  }
}
