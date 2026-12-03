/* eslint-disable react-hooks/set-state-in-effect -- fetch data saat mount / saat filter berubah adalah pola standar aplikasi ini; efek hanya memanggil fungsi async */
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Boxes, ClipboardCheck, Cpu, Inbox, ShieldAlert } from 'lucide-react'
import { dashboardService } from '../services/index.js'
import { usePolling } from '../hooks/usePolling.js'
import { formatDateTime } from '../lib/format.js'
import { displayUid } from '../lib/status.js'
import { ResultBadge } from '../components/ui/Badge.jsx'
import { ErrorState, Spinner } from '../components/ui/Table.jsx'

function StatCard({ icon: Icon, label, value, sub, tone }) {
  const tones = {
    teal: 'bg-teal-500/10 text-teal-300',
    sky: 'bg-sky-500/10 text-sky-300',
    red: 'bg-red-500/10 text-red-300',
    emerald: 'bg-emerald-500/10 text-emerald-300',
  }
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-slate-400">{label}</p>
        <span className={`rounded-lg p-2 ${tones[tone] || tones.teal}`}>
          <Icon className="h-5 w-5" aria-hidden />
        </span>
      </div>
      <p className="mt-2 text-3xl font-bold text-slate-100">{value}</p>
      {sub && <p className="mt-1 text-xs text-slate-500">{sub}</p>}
    </div>
  )
}

export default function Dashboard() {
  const { data, loading, error, refresh } = usePolling(() => dashboardService.getSummary(), 5000)
  const [updatedAt, setUpdatedAt] = useState(null)

  useEffect(() => {
    if (data) setUpdatedAt(new Date())
  }, [data])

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

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-100 sm:text-2xl">Dashboard</h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-400">
            Ringkasan keamanan aset dan kejadian pemindaian terbaru.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={Boxes} label="Jumlah Aset" value={summary.totalAssets} sub={`${summary.assetsWithRfid} aset sudah tertaut RFID`} tone="teal" />
        <StatCard icon={ClipboardCheck} label="Izin Aktif" value={summary.activePermissions} sub={`${summary.pendingPermissions} permohonan menunggu persetujuan`} tone="sky" />
        <StatCard icon={ShieldAlert} label="Pelanggaran Hari Ini" value={summary.violationsToday} sub="Ditolak + tidak dikenal" tone="red" />
        <StatCard icon={Cpu} label="Perangkat Online" value={`${summary.devicesOnline}/${summary.devicesTotal}`} sub="Reader di pintu masuk/keluar" tone="emerald" />
      </div>

      <div className="mt-6">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-100">Kejadian Pemindaian Terbaru</h2>
          <Link to="/monitoring" className="text-sm font-medium text-teal-400 hover:text-teal-300">
            Lihat semua →
          </Link>
        </div>
        {summary.recentLogs.length === 0 ? (
          <div className="rounded-xl border border-slate-800 bg-slate-900">
            <div className="flex flex-col items-center justify-center px-4 py-12 text-center">
              <div className="rounded-full bg-slate-800 p-3">
                <Inbox className="h-6 w-6 text-slate-400" aria-hidden />
              </div>
              <h3 className="mt-3 text-sm font-semibold text-slate-100">Belum ada kejadian</h3>
              <p className="mt-1 max-w-sm text-sm text-slate-400">
                Belum ada data pemindaian dari perangkat RFID.
              </p>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-900">
            <table className="w-full min-w-[640px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-800 text-left text-xs uppercase tracking-wide text-slate-500">
                  <th className="px-4 py-3 font-medium">Waktu</th>
                  <th className="px-4 py-3 font-medium">UID / Aset</th>
                  <th className="px-4 py-3 font-medium">Perangkat</th>
                  <th className="px-4 py-3 font-medium">Hasil</th>
                </tr>
              </thead>
              <tbody>
                {summary.recentLogs.map((log) => (
                  <tr key={log.id} className="border-b border-slate-800 last:border-0 hover:bg-slate-800/60">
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
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
