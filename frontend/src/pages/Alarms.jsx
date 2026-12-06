import { useCallback, useMemo, useState } from 'react'
import { CheckCheck } from 'lucide-react'
import toast from 'react-hot-toast'
import { logsService } from '../services/index.js'
import { usePolling } from '../hooks/usePolling.js'
import { apiErrorMessage } from '../services/api.js'
import { formatDateTime } from '../lib/format.js'
import { displayUid } from '../lib/status.js'
import PageHeader from '../components/ui/PageHeader.jsx'
import Button from '../components/ui/Button.jsx'
import { ResultBadge } from '../components/ui/Badge.jsx'
import { EmptyState, ErrorState, Spinner, TableShell } from '../components/ui/Table.jsx'

const VIOLATIONS = ['ditolak', 'tidak dikenal']

function AlarmTable({ title, rows, onHandle, emptyText }) {
  if (rows.length === 0) {
    return (
      <div className="card-lift rounded-2xl border border-white/[0.06] bg-card">
        <EmptyState title={title} description={emptyText} />
      </div>
    )
  }
  return (
    <TableShell>
      <thead>
        <tr className="border-b border-white/[0.06] text-left text-[11px] uppercase tracking-wider text-slate-500">
          <th className="px-4 py-3 font-medium">Waktu</th>
          <th className="px-4 py-3 font-medium">UID / Aset</th>
          <th className="px-4 py-3 font-medium">Perangkat</th>
          <th className="px-4 py-3 font-medium">Hasil</th>
          <th className="px-4 py-3 font-medium">Keterangan</th>
          {onHandle && <th className="px-4 py-3 font-medium">Aksi</th>}
        </tr>
      </thead>
      <tbody>
        {rows.map((log) => (
          <tr key={log.id} className="border-b border-white/[0.04] transition-colors last:border-0 hover:bg-white/[0.02]">
            <td className="whitespace-nowrap px-4 py-3 text-slate-400">{formatDateTime(log.scanned_at)}</td>
            <td className="px-4 py-3">
              <p className="font-mono text-xs text-slate-100">{displayUid(log.rfid_uid)}</p>
              <p className="text-xs text-slate-400">
                {log.asset ? `${log.asset.asset_code} — ${log.asset.asset_name}` : 'Tag tidak dikenal'}
              </p>
            </td>
            <td className="px-4 py-3 text-slate-400">
              {log.device ? `${log.device.device_code} (${log.device.location})` : '-'}
            </td>
            <td className="px-4 py-3">
              <ResultBadge result={log.result} />
            </td>
            <td className="px-4 py-3 text-xs text-slate-400">
              {log.result === 'ditolak'
                ? log.reason === 'izin_kedaluwarsa'
                  ? 'Izin sudah kedaluwarsa'
                  : 'Tidak ada izin yang berlaku'
                : 'UID belum terdaftar di aset mana pun'}
            </td>
            {onHandle && (
              <td className="px-4 py-3">
                <Button variant="secondary" size="sm" onClick={() => onHandle(log)}>
                  <CheckCheck className="h-4 w-4 text-emerald-400" /> Tandai Ditangani
                </Button>
              </td>
            )}
          </tr>
        ))}
      </tbody>
    </TableShell>
  )
}

export default function Alarms() {
  const fetcher = useCallback(() => logsService.listLogs({ limit: 100 }), [])
  const { data, loading, error, refresh } = usePolling(fetcher, 5000)
  const [busyId, setBusyId] = useState(null)

  const violations = useMemo(
    () => (data || []).filter((l) => VIOLATIONS.includes(l.result)),
    [data],
  )
  const open = useMemo(() => violations.filter((l) => !l.handled), [violations])
  const handled = useMemo(() => violations.filter((l) => l.handled), [violations])

  const handle = async (log) => {
    setBusyId(log.id)
    try {
      await logsService.markHandled(log.id)
      toast.success('Alarm ditandai sudah ditangani.')
      refresh()
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Gagal menandai alarm.'))
    } finally {
      setBusyId(null)
    }
  }

  if (loading && !data) return <Spinner label="Memuat alarm..." />
  if (error && !data) return <ErrorState message={error.message} onRetry={refresh} />

  return (
    <div>
      <PageHeader
        title="Manajemen Alarm"
        description="Pelanggaran (ditolak + tidak dikenal) yang perlu ditindaklanjuti. Tandai sudah ditangani setelah dicek ke lapangan."
        actions={
          <span className="rounded-full bg-red-500/15 px-3 py-1 text-sm font-semibold text-red-300">
            {open.length} belum ditangani
          </span>
        }
      />

      <h2 className="mb-3 text-base font-semibold text-slate-100">Belum Ditangani ({open.length})</h2>
      <div className={busyId ? 'pointer-events-none opacity-60' : ''}>
        <AlarmTable
          title="Tidak ada alarm terbuka"
          rows={open}
          onHandle={handle}
          emptyText="Semua pelanggaran sudah ditangani. Alarm baru akan muncul di sini saat ada pemindaian ditolak atau tidak dikenal."
        />
      </div>

      <h2 className="mb-3 mt-8 text-base font-semibold text-slate-100">Sudah Ditangani ({handled.length})</h2>
      <AlarmTable
        title="Belum ada alarm yang ditangani"
        rows={handled}
        emptyText="Alarm yang sudah ditandai ditangani akan tampil di sini."
      />
    </div>
  )
}
