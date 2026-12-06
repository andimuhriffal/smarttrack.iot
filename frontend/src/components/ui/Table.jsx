import { ChevronLeft, ChevronRight, Inbox, Loader2 } from 'lucide-react'
import Button from './Button.jsx'

export function Spinner({ label = 'Memuat...' }) {
  return (
    <div className="flex items-center justify-center gap-2 py-14 text-sm text-slate-400" role="status">
      <Loader2 className="h-5 w-5 animate-spin text-teal-400" aria-hidden />
      {label}
    </div>
  )
}

export function EmptyState({ title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center px-4 py-14 text-center">
      <div className="rounded-2xl bg-white/[0.04] p-3 ring-1 ring-inset ring-white/[0.06]">
        <Inbox className="h-6 w-6 text-slate-500" aria-hidden />
      </div>
      <h3 className="mt-4 text-sm font-semibold text-slate-100">{title}</h3>
      {description && <p className="mt-1 max-w-sm text-sm text-slate-500">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

export function ErrorState({ message, onRetry }) {
  return (
    <div className="rounded-2xl border border-red-500/25 bg-red-500/[0.07] px-5 py-4 text-sm text-red-300">
      <p className="font-medium">Gagal memuat data</p>
      <p className="mt-0.5 text-red-300/80">{message}</p>
      {onRetry && (
        <Button variant="secondary" size="sm" className="mt-3" onClick={onRetry}>
          Coba lagi
        </Button>
      )}
    </div>
  )
}

export function TableShell({ children }) {
  return (
    <div className="card-lift overflow-x-auto rounded-2xl border border-white/[0.06] bg-card">
      <table className="w-full min-w-[640px] border-collapse text-sm">{children}</table>
    </div>
  )
}

export function Pagination({ page, totalPages, onPage, totalItems, pageSize }) {
  if (totalPages <= 1) return null
  const start = (page - 1) * pageSize + 1
  const end = Math.min(page * pageSize, totalItems)
  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-sm text-slate-500">
      <span>
        Menampilkan {start}–{end} dari {totalItems} data
      </span>
      <div className="flex items-center gap-1">
        <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>
          <ChevronLeft className="h-4 w-4" /> Sebelumnya
        </Button>
        <span className="px-2 font-medium text-slate-200">
          {page} / {totalPages}
        </span>
        <Button variant="secondary" size="sm" disabled={page >= totalPages} onClick={() => onPage(page + 1)}>
          Berikutnya <ChevronRight className="h-4 w-4" />
        </Button>
      </div>
    </div>
  )
}
