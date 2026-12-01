import { AlertTriangle } from 'lucide-react'
import { permissionDisplayStatus, permissionMeta, resultMeta } from '../../lib/status.js'

export function ResultBadge({ result }) {
  const meta = resultMeta(result)
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${meta.badge}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} aria-hidden />
      {meta.label}
      {result === 'tidak dikenal' && <AlertTriangle className="h-3 w-3" aria-hidden />}
    </span>
  )
}

export function PermissionBadge({ permission }) {
  const status = permissionDisplayStatus(permission)
  const meta = permissionMeta(status)
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${meta.badge}`}
    >
      {meta.label}
    </span>
  )
}

export function RoleBadge({ role }) {
  const map = {
    admin: 'bg-teal-100 text-teal-800 ring-teal-200',
    pemohon: 'bg-sky-100 text-sky-800 ring-sky-200',
  }
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${
        map[role] || 'bg-zinc-100 text-zinc-700 ring-zinc-200'
      }`}
    >
      {role === 'admin' ? 'Admin' : 'Pemohon'}
    </span>
  )
}
