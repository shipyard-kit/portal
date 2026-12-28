// Shared integration defaults type.
// Note: `openclawUrl`, `openclawOrigin`, and `openclawTokenConfigured` are
// retained solely to match the live accounts.svc.plus `/api/xworkmate/profile`
// JSON contract (`internal/model/xworkmate_tenant.go`).
export type IntegrationDefaults = {
  openclawUrl: string
  openclawOrigin: string
  openclawTokenConfigured: boolean
  vaultUrl: string
  vaultNamespace: string
  vaultTokenConfigured: boolean
  vaultSecretPath: string
  vaultSecretKey: string
  externalServices?: string[]
}
