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

export default function Dashboard() {
  const { isAdmin } = useAuth()
  const { data, loading, error, refresh } = usePolling(() => dashboardService.getSummary(), 5000)
  const [updatedAt, setUpdatedAt] = useState(null)

  useEffect(() => {
    if (data) setUpdatedAt(new Date())
  }, [data])

  const recentLogs = useMemo(() => data?.recentLogs || [], [data])
  // Aktivitas pemindaian hanya menampilkan pelanggaran (ditolak);
  // pemindaian yang diizinkan tidak perlu dimonitor di dashboard.
  const filteredLogs = useMemo(
    () => recentLogs.filter((log) => log.result === 'ditolak'),
    [recentLogs],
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
    ? new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(updatedAt)
    : 'Menunggu data terbaru'
  const timeLabel = updatedAt
    ? new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit', timeZoneName: 'short' }).format(updatedAt)
    : ''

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

      <section className="animate-rise overflow-hidden rounded-xl border border-[#e1e6ef] bg-white opacity-0 shadow-[0_2px_5px_rgba(15,35,65,.025)] [animation-delay:580ms]">
        <div className="flex flex-col justify-between gap-4 border-b border-[#e7ebe9] p-5 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-sm font-bold text-[#172033]">Pelanggaran pemindaian terbaru</h2>
            <p className="mt-1 text-[10px] text-[#829089]">Hanya pemindaian yang ditolak (pelanggaran) yang ditampilkan</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Link to="/alarms" className="inline-flex items-center gap-1 text-xs font-bold text-[#2f6fed] hover:text-[#245fce]">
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
              Tidak ada pelanggaran pada log pemindaian terbaru.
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
