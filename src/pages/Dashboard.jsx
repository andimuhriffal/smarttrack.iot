/* eslint-disable react-hooks/set-state-in-effect -- fetch data saat mount / saat filter berubah adalah pola standar aplikasi ini; efek hanya memanggil fungsi async */
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Boxes, ClipboardCheck, Cpu, ShieldAlert } from 'lucide-react'
import { dashboardService } from '../services/index.js'
import { usePolling } from '../hooks/usePolling.js'
import { formatDateTime } from '../lib/format.js'
import { displayUid } from '../lib/status.js'
import PageHeader from '../components/ui/PageHeader.jsx'
import { ResultBadge } from '../components/ui/Badge.jsx'
import { EmptyState, ErrorState, Spinner, TableShell } from '../components/ui/Table.jsx'

function StatCard({ icon: Icon, label, value, sub, tone }) {
  const tones = {
    teal: 'bg-teal-100 text-teal-700',
    sky: 'bg-sky-100 text-sky-700',
    red: 'bg-red-100 text-red-700',
    emerald: 'bg-emerald-100 text-emerald-700',
  }
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-slate-500">{label}</p>
        <span className={`rounded-lg p-2 ${tones[tone] || tones.teal}`}>
          <Icon className="h-5 w-5" aria-hidden />
        </span>
      </div>
      <p className="mt-2 text-3xl font-bold text-slate-900">{value}</p>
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
      <PageHeader
        title="Dashboard"
        description="Ringkasan keamanan aset dan kejadian pemindaian terbaru."
        actions={
          <span className="flex items-center gap-2 text-xs text-slate-500">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
            </span>
            Diperbarui otomatis tiap 5 detik
            {updatedAt && <span>· terakhir {updatedAt.toLocaleTimeString('id-ID')}</span>}
          </span>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={Boxes} label="Jumlah Aset" value={summary.totalAssets} sub={`${summary.assetsWithRfid} aset sudah tertaut RFID`} tone="teal" />
        <StatCard icon={ClipboardCheck} label="Izin Aktif" value={summary.activePermissions} sub={`${summary.pendingPermissions} permohonan menunggu persetujuan`} tone="sky" />
        <StatCard icon={ShieldAlert} label="Pelanggaran Hari Ini" value={summary.violationsToday} sub="Ditolak + tidak dikenal" tone="red" />
        <StatCard icon={Cpu} label="Perangkat Online" value={`${summary.devicesOnline}/${summary.devicesTotal}`} sub="Reader di pintu masuk/keluar" tone="emerald" />
      </div>

      <div className="mt-6">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">Kejadian Pemindaian Terbaru</h2>
          <Link to="/monitoring" className="text-sm font-medium text-teal-700 hover:text-teal-800">
            Lihat semua →
          </Link>
        </div>
        {summary.recentLogs.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
            <EmptyState title="Belum ada kejadian" description="Belum ada pemindaian yang tercatat. Coba Simulator RFID untuk membuat kejadian demo." />
          </div>
        ) : (
          <TableShell>
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3 font-medium">Waktu</th>
                <th className="px-4 py-3 font-medium">UID / Aset</th>
                <th className="px-4 py-3 font-medium">Perangkat</th>
                <th className="px-4 py-3 font-medium">Hasil</th>
              </tr>
            </thead>
            <tbody>
              {summary.recentLogs.map((log) => (
                <tr key={log.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50">
                  <td className="whitespace-nowrap px-4 py-3 text-slate-600">{formatDateTime(log.scanned_at)}</td>
                  <td className="px-4 py-3">
                    <p className="font-mono text-xs text-slate-900">{displayUid(log.rfid_uid)}</p>
                    <p className="text-xs text-slate-500">
                      {log.asset ? `${log.asset.asset_code} — ${log.asset.asset_name}` : 'Tag tidak dikenal'}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    {log.device ? `${log.device.device_code} (${log.device.location})` : '-'}
                  </td>
                  <td className="px-4 py-3">
                    <ResultBadge result={log.result} />
                  </td>
                </tr>
              ))}
            </tbody>
          </TableShell>
        )}
      </div>
    </div>
  )
}
