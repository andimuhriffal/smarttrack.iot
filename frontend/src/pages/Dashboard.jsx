/* eslint-disable react-hooks/set-state-in-effect -- data timestamp mengikuti polling dashboard */
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  Boxes,
  ClipboardCheck,
  Cpu,
  Inbox,
  ShieldAlert,
} from 'lucide-react'
import { dashboardService } from '../services/index.js'
import { usePolling } from '../hooks/usePolling.js'
import { formatDateTime } from '../lib/format.js'
import { displayUid } from '../lib/status.js'
import { ResultBadge } from '../components/ui/Badge.jsx'
import { ErrorState, Spinner } from '../components/ui/Table.jsx'
import { useAuth } from '../context/AuthContext.jsx'

const OUTCOMES = [
  { key: 'diizinkan', label: 'Diizinkan', color: '#29C2CF' },
  { key: 'ditolak', label: 'Ditolak', color: '#80DCE2' },
  { key: 'tidak dikenal', label: 'Tidak dikenal', color: '#ef8354' },
  { key: 'koneksi gagal', label: 'Koneksi gagal', color: '#a8b4c5' },
]

function StatCard({ icon: Icon, label, value, sub, accent, delay }) {
  return (
    <article
      style={{ animationDelay: `${delay}ms` }}
      className="card-lift animate-rise rounded-xl border border-[#e1e6ef] bg-white p-5 opacity-0 shadow-[0_2px_5px_rgba(15,35,65,.03)]"
    >
      <div className="mb-5 flex items-center justify-between gap-3">
        <p className="text-xs font-semibold text-[#6d7973]">{label}</p>
        <span className="grid h-9 w-9 place-items-center rounded-lg text-[#2559ad]" style={{ backgroundColor: accent }}>
          <Icon className="h-[18px] w-[18px]" aria-hidden />
        </span>
      </div>
      <p className="text-[27px] font-bold leading-none tracking-[-.04em] text-[#172033]">{value}</p>
      <p className="mt-2 text-[11px] text-[#87928d]">{sub}</p>
    </article>
  )
}

function dayKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

export default function Dashboard() {
  const { isAdmin } = useAuth()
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

  const trend = useMemo(() => {
    const now = new Date()
    const days = Array.from({ length: 7 }, (_, index) => {
      const date = new Date(now)
      date.setDate(now.getDate() - (6 - index))
      return { key: dayKey(date), label: new Intl.DateTimeFormat('id-ID', { weekday: 'short' }).format(date), count: 0 }
    })
    const dayCounts = new Map(days.map((day) => [day.key, day]))
    recentLogs.forEach((log) => {
      const date = new Date(log.scanned_at)
      const day = Number.isNaN(date.getTime()) ? null : dayCounts.get(dayKey(date))
      if (day) day.count += 1
    })
    const max = Math.max(1, ...days.map((day) => day.count))
    const points = days.map((day, index) => ({
      ...day,
      x: 8 + (index * 684) / (days.length - 1),
      y: 154 - (day.count / max) * 125,
    }))
    const line = points.map((point, index) => `${index === 0 ? 'M' : 'L'}${point.x},${point.y}`).join(' ')
    return {
      days,
      points,
      line,
      area: `${line} L${points[points.length - 1].x},170 L${points[0].x},170 Z`,
      total: days.reduce((sum, day) => sum + day.count, 0),
    }
  }, [recentLogs])

  const outcomeSummary = useMemo(() => {
    const counts = OUTCOMES.map((outcome) => ({
      ...outcome,
      count: recentLogs.filter((log) => log.result === outcome.key).length,
    }))
    const total = counts.reduce((sum, outcome) => sum + outcome.count, 0)
    let position = 0
    const segments = counts.map((outcome) => {
      const start = position
      position += total ? (outcome.count / total) * 100 : 0
      return `${outcome.color} ${start}% ${position}%`
    })
    return {
      counts,
      total,
      background: total ? `conic-gradient(${segments.join(', ')})` : 'conic-gradient(#e8edf4 0% 100%)',
    }
  }, [recentLogs])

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
    ? new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(updatedAt)
    : 'Menunggu data terbaru'
  const timeLabel = updatedAt
    ? new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit', timeZoneName: 'short' }).format(updatedAt)
    : ''

  const filters = [
    { key: 'semua', label: 'Semua' },
    { key: 'diizinkan', label: 'Diizinkan' },
    { key: 'ditolak', label: 'Ditolak' },
  ]

  return (
    <div className="text-[#172033]">
      <section className="animate-rise mb-7 flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <p className="mb-2 text-[10px] font-bold uppercase tracking-[.16em] text-[#64748b]">Operasional / Ringkasan aset</p>
          <h1 className="text-2xl font-bold tracking-[-.035em] text-[#14213d] md:text-[29px]">Dashboard Manajemen Aset</h1>
          <p className="mt-1 text-xs text-[#6c778c]">
            {dateLabel}{timeLabel ? ` · Pembaruan data terakhir pukul ${timeLabel}` : ''}
          </p>
        </div>
        {!isAdmin && (
          <Link
            to="/permissions"
            className="inline-flex h-9 items-center gap-2 self-start rounded-xl border border-[#d8dfdb] bg-white px-3 text-[11px] font-semibold text-[#52615a] transition hover:border-[#aebbb4] md:self-auto"
          >
            <ClipboardCheck className="h-4 w-4" aria-hidden /> Ajukan peminjaman
          </Link>
        )}
      </section>

      <section className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Ringkasan aset">
        <StatCard
          icon={Boxes}
          label="Aset terdaftar"
          value={summary.totalAssets.toLocaleString('id-ID')}
          sub={`${summary.assetsWithRfid.toLocaleString('id-ID')} aset sudah tertaut RFID`}
          accent="#e8f0ff"
          delay={80}
        />
        <StatCard
          icon={ClipboardCheck}
          label="Izin aktif"
          value={summary.activePermissions.toLocaleString('id-ID')}
          sub={`${summary.pendingPermissions.toLocaleString('id-ID')} permohonan menunggu`}
          accent="#e9f3ff"
          delay={170}
        />
        <StatCard
          icon={Cpu}
          label="Perangkat online"
          value={`${summary.devicesOnline.toLocaleString('id-ID')} / ${summary.devicesTotal.toLocaleString('id-ID')}`}
          sub="Reader RFID terhubung"
          accent="#e9f3ff"
          delay={260}
        />
        <StatCard
          icon={ShieldAlert}
          label="Pelanggaran hari ini"
          value={summary.violationsToday.toLocaleString('id-ID')}
          sub={summary.violationsToday > 0 ? 'Perlu ditinjau oleh admin' : 'Tidak ada pelanggaran baru'}
          accent="#ffeaea"
          delay={350}
        />
      </section>

      <section className="mb-6 grid gap-4 xl:grid-cols-[1.65fr_1fr]">
        <article className="card-lift animate-rise rounded-xl border border-[#e1e6ef] bg-white p-5 opacity-0 shadow-[0_2px_5px_rgba(15,35,65,.025)] [animation-delay:400ms] md:p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-[#172033]">Tren pemindaian RFID</h2>
              <p className="mt-1 text-[10px] text-[#829089]">Aktivitas harian dari log terbaru yang diterima</p>
            </div>
            <span className="rounded-lg border border-[#dce2df] bg-white px-3 py-2 text-[10px] font-semibold text-[#53625b]">7 hari</span>
          </div>
          <div className="mt-6 flex items-end gap-3">
            <span className="text-2xl font-bold tracking-[-.04em] text-[#172033]">{trend.total} kejadian</span>
            <span className="mb-1 text-[9px] text-[#87928d]">berdasarkan log yang dimuat</span>
          </div>
          <div className="relative mt-5 h-[185px] overflow-hidden">
            <div className="absolute inset-0 flex flex-col justify-between" aria-hidden>
              {[1, 2, 3, 4].map((line) => <div key={line} className="border-t border-dashed border-[#e7ebe9]" />)}
            </div>
            <svg className="absolute inset-0 h-full w-full" viewBox="0 0 700 180" preserveAspectRatio="none" role="img" aria-label="Grafik jumlah pemindaian selama tujuh hari">
              <defs>
                <linearGradient id="scan-area" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#29C2CF" stopOpacity=".24" />
                  <stop offset="100%" stopColor="#29C2CF" stopOpacity="0" />
                </linearGradient>
              </defs>
              {trend.total > 0 && (
                <>
                  <path d={trend.area} fill="url(#scan-area)" />
                  <path d={trend.line} fill="none" stroke="#29C2CF" strokeWidth="3" vectorEffect="non-scaling-stroke" />
                  {trend.points.map((point) => point.count > 0 && (
                    <circle key={point.key} cx={point.x} cy={point.y} r="4" fill="white" stroke="#29C2CF" strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
                  ))}
                </>
              )}
            </svg>
            {trend.total === 0 && (
              <div className="absolute inset-0 grid place-items-center text-xs text-[#87928d]">Belum ada data pemindaian pada periode ini.</div>
            )}
          </div>
          <div className="mt-2 flex justify-between text-[9px] font-medium capitalize text-[#929c97]">
            {trend.days.map((day) => <span key={day.key}>{day.label}</span>)}
          </div>
        </article>

        <article className="card-lift animate-rise rounded-xl border border-[#e1e6ef] bg-white p-5 opacity-0 shadow-[0_2px_5px_rgba(15,35,65,.025)] [animation-delay:500ms] md:p-6">
          <div>
            <h2 className="text-sm font-bold text-[#172033]">Status pemindaian</h2>
            <p className="mt-1 text-[10px] text-[#829089]">Komposisi hasil dari log terbaru</p>
          </div>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-6">
            <div
              className="relative grid h-36 w-36 shrink-0 place-items-center rounded-full"
              style={{ background: outcomeSummary.background }}
              role="img"
              aria-label={`Total ${outcomeSummary.total} log pemindaian`}
            >
              <div className="grid h-[88px] w-[88px] place-items-center rounded-full bg-white text-center">
                <div>
                  <p className="text-xl font-bold text-[#172033]">{outcomeSummary.total}</p>
                  <p className="text-[9px] text-[#87928d]">Log terbaru</p>
                </div>
              </div>
            </div>
            <div className="space-y-3">
              {outcomeSummary.counts.map((outcome) => (
                <div key={outcome.key} className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: outcome.color }} />
                  <div>
                    <p className="whitespace-nowrap text-[10px] font-semibold text-[#344054]">{outcome.label}</p>
                    <p className="text-[9px] text-[#8b9590]">
                      {outcome.count} ({outcomeSummary.total ? Math.round((outcome.count / outcomeSummary.total) * 100) : 0}%)
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="mt-5 grid grid-cols-2 gap-2">
            <div className="rounded-xl bg-[#f4f7f5] p-3">
              <p className="text-[9px] text-[#7b8881]">Izin aktif</p>
              <p className="mt-1 text-xs font-bold text-[#172033]">{summary.activePermissions.toLocaleString('id-ID')}</p>
            </div>
            <div className="rounded-xl bg-[#f4f7f5] p-3">
              <p className="text-[9px] text-[#7b8881]">Perangkat online</p>
              <p className="mt-1 text-xs font-bold text-[#172033]">{summary.devicesOnline.toLocaleString('id-ID')}</p>
            </div>
          </div>
        </article>
      </section>

      <section className="animate-rise overflow-hidden rounded-xl border border-[#e1e6ef] bg-white opacity-0 shadow-[0_2px_5px_rgba(15,35,65,.025)] [animation-delay:580ms]">
        <div className="flex flex-col justify-between gap-4 border-b border-[#e7ebe9] p-5 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-sm font-bold text-[#172033]">Aktivitas pemindaian terbaru</h2>
            <p className="mt-1 text-[10px] text-[#829089]">Pantau aset, perangkat, dan hasil pemeriksaan RFID</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex rounded-xl bg-[#f2f4f7] p-1" role="tablist" aria-label="Filter hasil pemindaian">
              {filters.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  role="tab"
                  aria-selected={filter === item.key}
                  onClick={() => setFilter(item.key)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                    filter === item.key ? 'bg-white text-[#172033] shadow-sm' : 'text-[#68758a] hover:text-[#172033]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <Link to="/monitoring" className="inline-flex items-center gap-1 text-xs font-bold text-[#2f6fed] hover:text-[#245fce]">
              Lihat semua <ArrowRight className="h-3.5 w-3.5" aria-hidden />
            </Link>
          </div>
        </div>

        {filteredLogs.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-4 py-12 text-center">
            <div className="rounded-2xl bg-[#f1f5f9] p-3">
              <Inbox className="h-6 w-6 text-[#8793a7]" aria-hidden />
            </div>
            <h3 className="mt-4 text-sm font-semibold text-[#172033]">Belum ada kejadian</h3>
            <p className="mt-1 max-w-sm text-sm text-[#68758a]">
              {filter === 'semua'
                ? 'Belum ada data pemindaian dari perangkat RFID.'
                : 'Tidak ada kejadian dengan hasil tersebut pada log terbaru.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] border-collapse text-sm">
              <thead>
                <tr className="bg-[#fafbfc] text-left text-[10px] uppercase tracking-[.09em] text-[#8a948f]">
                  <th className="px-5 py-3 font-semibold">Waktu</th>
                  <th className="px-5 py-3 font-semibold">UID / Aset</th>
                  <th className="px-5 py-3 font-semibold">Perangkat</th>
                  <th className="px-5 py-3 text-right font-semibold">Hasil</th>
                </tr>
              </thead>
              <tbody>
                {filteredLogs.map((log) => (
                  <tr key={log.id} className="border-t border-[#edf0ee] transition hover:bg-[#f8fafc]">
                    <td className="whitespace-nowrap px-5 py-3.5 text-xs text-[#68758a]">{formatDateTime(log.scanned_at)}</td>
                    <td className="px-5 py-3.5">
                      <p className="font-mono text-xs font-semibold text-[#243247]">{displayUid(log.rfid_uid)}</p>
                      <p className="mt-0.5 text-[10px] text-[#7b879a]">
                        {log.asset ? `${log.asset.asset_code} — ${log.asset.asset_name}` : 'Tag tidak dikenal'}
                      </p>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-[#68758a]">
                      {log.device ? (
                        <>
                          <span className="font-mono font-semibold text-[#45546b]">{log.device.device_code}</span>{' '}
                          <span className="text-[#8793a7]">({log.device.location})</span>
                        </>
                      ) : '—'}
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
