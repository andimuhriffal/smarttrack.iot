/* eslint-disable react-hooks/set-state-in-effect -- fetch data saat mount / saat filter berubah adalah pola standar aplikasi ini; efek hanya memanggil fungsi async */
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Boxes, ClipboardCheck, Cpu, Inbox, ShieldAlert } from 'lucide-react'
import { dashboardService } from '../services/index.js'
import { usePolling } from '../hooks/usePolling.js'
import { formatDateTime } from '../lib/format.js'
import { displayUid } from '../lib/status.js'
import { ResultBadge } from '../components/ui/Badge.jsx'
import { ErrorState, Spinner } from '../components/ui/Table.jsx'

function StatCard({ icon: Icon, label, value, sub, tone, badge }) {
  const tones = {
    teal: 'bg-teal-400/10 text-teal-300 ring-teal-400/20',
    sky: 'bg-sky-400/10 text-sky-300 ring-sky-400/20',
    red: 'bg-red-400/10 text-red-300 ring-red-400/20',
    emerald: 'bg-emerald-400/10 text-emerald-300 ring-emerald-400/20',
  }
  return (
    <div className="card-lift rounded-2xl border border-white/[0.06] bg-card p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-medium text-slate-400">{label}</p>
        <span className={`rounded-xl p-2 ring-1 ring-inset ${tones[tone] || tones.teal}`}>
          <Icon className="h-[18px] w-[18px]" aria-hidden />
        </span>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2.5">
        <p className="text-[32px] font-bold leading-none tracking-tight text-slate-50">{value}</p>
        {badge}
      </div>
      {sub && <p className="mt-2.5 text-xs text-slate-500">{sub}</p>}
    </div>
  )
}

const FILTERS = [
  { key: 'semua', label: 'Semua' },
  { key: 'diizinkan', label: 'Diizinkan' },
  { key: 'ditolak', label: 'Ditolak' },
]

export default function Dashboard() {
  const { data, loading, error, refresh } = usePolling(() => dashboardService.getSummary(), 5000)
  const [updatedAt, setUpdatedAt] = useState(null)
  const [filter, setFilter] = useState('semua')

  useEffect(() => {
    if (data) setUpdatedAt(new Date())
  }, [data])

  const recentLogs = useMemo(() => data?.recentLogs || [], [data])
  const filteredLogs = useMemo(
    () => (filter === 'semua' ? recentLogs : recentLogs.filter((log) => log.result === filter)),
    [recentLogs, filter],
  )

  if (loading && !data) return <Spinner label="Memuat dashboard..." />
  if (error && !data) return <ErrorState message={error.message} onRetry={refresh} />

  const summary = data || {
    totalAssets: 0,
    assetsWithRfid: 0,
    activePermissions: 0,
    pendingPermissions: 0,
    violationsToday: 0,
    devicesOnline: 0,
    devicesTotal: 0,
    recentLogs: [],
  }

  const dateLabel = updatedAt
    ? new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }).format(updatedAt)
    : null

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight text-slate-50 sm:text-2xl">Dashboard</h1>
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-slate-400">
            Ringkasan keamanan aset dan kejadian pemindaian terbaru.
          </p>
        </div>
        <span className="inline-flex items-center gap-2 rounded-full border border-white/[0.06] bg-card px-3.5 py-1.5 text-xs font-medium text-slate-400">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
          </span>
          Pembaruan Real-time{dateLabel ? ` • ${dateLabel}` : ''}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          icon={Boxes}
          label="Jumlah Aset"
          value={summary.totalAssets}
          sub={`${summary.assetsWithRfid} aset sudah tertaut RFID`}
          tone="teal"
        />
        <StatCard
          icon={ClipboardCheck}
          label="Izin Aktif"
          value={summary.activePermissions}
          sub={`${summary.pendingPermissions} permohonan menunggu persetujuan`}
          tone="sky"
        />
        <StatCard
          icon={ShieldAlert}
          label="Pelanggaran Hari Ini"
          value={summary.violationsToday}
          sub="Ditolak + tidak dikenal"
          tone="red"
          badge={
            summary.violationsToday > 0 ? (
              <span className="rounded-md bg-red-500/15 px-2 py-0.5 text-[11px] font-semibold text-red-300 ring-1 ring-inset ring-red-500/25">
                Perlu Tinjauan
              </span>
            ) : null
          }
        />
        <StatCard
          icon={Cpu}
          label="Perangkat Online"
          value={
            <>
              {summary.devicesOnline}
              <span className="text-xl font-semibold text-slate-500">/{summary.devicesTotal}</span>
            </>
          }
          sub="Reader di pintu masuk/keluar"
          tone="emerald"
        />
      </div>

      <section className="card-lift mt-6 overflow-hidden rounded-2xl border border-white/[0.06] bg-card">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <h2 className="text-[15px] font-semibold text-slate-100">Kejadian Pemindaian Terbaru</h2>
            <span className="rounded-md bg-white/[0.05] px-2 py-0.5 text-[11px] font-medium text-slate-400 ring-1 ring-inset ring-white/[0.06]">
              {recentLogs.length} log
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex rounded-xl bg-white/[0.04] p-1 ring-1 ring-inset ring-white/[0.05]" role="tablist" aria-label="Filter hasil pemindaian">
              {FILTERS.map((f) => (
                <button
                  key={f.key}
                  type="button"
                  role="tab"
                  aria-selected={filter === f.key}
                  onClick={() => setFilter(f.key)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-all duration-200 ${
                    filter === f.key
                      ? 'bg-white/[0.09] text-white shadow-sm'
                      : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <Link
              to="/monitoring"
              className="inline-flex items-center gap-1 text-sm font-medium text-teal-400 transition-colors hover:text-teal-300"
            >
              Lihat semua <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>
        </div>

        {filteredLogs.length === 0 ? (
          <div className="flex flex-col items-center justify-center border-t border-white/[0.06] px-4 py-14 text-center">
            <div className="rounded-2xl bg-white/[0.04] p-3 ring-1 ring-inset ring-white/[0.06]">
              <Inbox className="h-6 w-6 text-slate-500" aria-hidden />
            </div>
            <h3 className="mt-4 text-sm font-semibold text-slate-100">Belum ada kejadian</h3>
            <p className="mt-1 max-w-sm text-sm text-slate-500">
              {filter === 'semua'
                ? 'Belum ada data pemindaian dari perangkat RFID.'
                : 'Tidak ada kejadian dengan hasil tersebut pada data terbaru.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-sm">
              <thead>
                <tr className="border-y border-white/[0.06] text-left text-[11px] uppercase tracking-wider text-slate-500">
                  <th className="px-5 py-3 font-medium">Waktu</th>
                  <th className="px-5 py-3 font-medium">UID / Aset</th>
                  <th className="px-5 py-3 font-medium">Perangkat</th>
                  <th className="px-5 py-3 text-right font-medium">Hasil</th>
                </tr>
              </thead>
              <tbody>
                {filteredLogs.map((log) => (
                  <tr
                    key={log.id}
                    className="border-b border-white/[0.04] transition-colors last:border-0 hover:bg-white/[0.02]"
                  >
                    <td className="whitespace-nowrap px-5 py-3.5 text-slate-400">{formatDateTime(log.scanned_at)}</td>
                    <td className="px-5 py-3.5">
                      <p className="font-mono text-xs font-medium text-slate-100">{displayUid(log.rfid_uid)}</p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {log.asset ? `${log.asset.asset_code} — ${log.asset.asset_name}` : 'Tag tidak dikenal'}
                      </p>
                    </td>
                    <td className="px-5 py-3.5 text-slate-400">
                      {log.device ? (
                        <>
                          <span className="font-mono text-xs text-slate-300">{log.device.device_code}</span>{' '}
                          <span className="text-slate-500">({log.device.location})</span>
                        </>
                      ) : (
                        '-'
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <ResultBadge result={log.result} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
