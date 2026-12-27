import Card from '../components/Card'

const UPCOMING_MODULES = [
  { id: 'users', label: 'Users' },
  { id: 'services', label: 'Services' },
  { id: 'config', label: 'Configuration' },
  { id: 'status', label: 'Status' },
  { id: 'consent', label: 'Login & Consent' },
] as const

export default function UserCenterLdpRoute() {
  return (
    <div className="space-y-4">
      <Card>
        <h1 className="text-2xl font-semibold text-gray-900">LDP Management</h1>
        <p className="mt-2 text-sm text-gray-600">Explore low-latency directory plane modules.</p>
        <ul className="mt-4 grid gap-2 sm:grid-cols-2">
          {UPCOMING_MODULES.map((mod) => (
            <li key={mod.id}>
              <div className="flex items-center justify-between rounded-xl border border-gray-200 px-4 py-3 text-sm font-medium text-gray-700">
                <span>{mod.label}</span>
                <span className="text-xs text-gray-400">Coming soon</span>
              </div>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  )
}
