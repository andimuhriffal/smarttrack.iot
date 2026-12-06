/* eslint-disable react-hooks/set-state-in-effect -- fetch data saat mount adalah pola standar aplikasi ini; efek hanya memanggil fungsi async */
import { useEffect, useState } from 'react'
import { AlertTriangle, Database, Eraser, Trash2 } from 'lucide-react'
import toast from 'react-hot-toast'
import { dashboardService, logsService } from '../services/index.js'
import { apiErrorMessage } from '../services/api.js'
import PageHeader from '../components/ui/PageHeader.jsx'
import Button from '../components/ui/Button.jsx'
import Modal from '../components/ui/Modal.jsx'
import { ErrorState, Spinner } from '../components/ui/Table.jsx'

export default function Settings() {
  const [stats, setStats] = useState(null)
  const [summary, setSummary] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [confirmType, setConfirmType] = useState(null) // 'violations' | 'all' | null
  const [clearing, setClearing] = useState(false)

  const load = async (showLoading = true) => {
    if (showLoading) setLoading(true)
    setError(null)
    try {
      const [logStats, dash] = await Promise.all([
        logsService.getLogStats(),
        dashboardService.getSummary(),
      ])
      setStats(logStats)
      setSummary(dash)
    } catch (e) {
      setError(e)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  const clear = async () => {
    if (!confirmType) return
    setClearing(true)
    try {
      const result =
        confirmType === 'violations'
          ? await logsService.clearViolationLogs()
          : await logsService.clearAllLogs()
      const deleted = result?.deleted ?? 0
      toast.success(
        confirmType === 'violations'
          ? `${deleted} log pelanggaran berhasil dihapus.`
          : `${deleted} log kejadian berhasil dihapus.`
      )
      setConfirmType(null)
      load(false)
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Gagal menghapus log.'))
    } finally {
      setClearing(false)
    }
  }

  const violations = stats?.violations ?? 0
  const total = stats?.total ?? 0

  const summaryItems = summary
    ? [
        { label: 'Total Aset', value: summary.totalAssets ?? 0 },
        { label: 'Aset dengan RFID', value: summary.assetsWithRfid ?? 0 },
        { label: 'Izin Aktif', value: summary.activePermissions ?? 0 },
        { label: 'Izin Menunggu', value: summary.pendingPermissions ?? 0 },
        { label: 'Perangkat Online', value: `${summary.devicesOnline ?? 0} / ${summary.devicesTotal ?? 0}` },
        { label: 'Pelanggaran Hari Ini', value: summary.violationsToday ?? 0 },
      ]
    : []

  return (
    <div>
      <PageHeader
        title="Pengaturan"
        description="Kelola data dan log SmartTrack. Hanya admin yang bisa membuka halaman ini."
      />

      {loading ? (
        <Spinner label="Memuat pengaturan..." />
      ) : error ? (
        <ErrorState message={error.message} onRetry={load} />
      ) : (
        <div className="space-y-6">
          <section className="card-lift rounded-2xl border border-white/[0.06] bg-card p-5">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-100">
              <Database className="h-4 w-4 text-teal-400" /> Ringkasan Sistem
            </h2>
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {summaryItems.map((item) => (
                <div key={item.label} className="rounded-xl border border-white/[0.06] bg-ink px-4 py-3">
                  <p className="text-xs text-slate-400">{item.label}</p>
                  <p className="mt-1 text-xl font-bold text-slate-100">{item.value}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="card-lift rounded-2xl border border-white/[0.06] bg-card p-5">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-100">
              <Eraser className="h-4 w-4 text-teal-400" /> Pembersihan Log
            </h2>
            <p className="mt-2 text-sm text-slate-400">
              Hapus log kejadian dari database. Log yang dihapus tidak bisa dikembalikan.
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              <div className="rounded-xl border border-white/[0.06] bg-ink px-4 py-3">
                <p className="text-xs text-slate-400">Total log kejadian</p>
                <p className="mt-1 text-xl font-bold text-slate-100">{total}</p>
              </div>
              <div className="rounded-xl border border-white/[0.06] bg-ink px-4 py-3">
                <p className="text-xs text-slate-400">Log pelanggaran</p>
                <p className="mt-1 text-xl font-bold text-red-300">{violations}</p>
              </div>
            </div>
            <div className="mt-5 flex flex-wrap gap-2">
              <Button variant="danger" onClick={() => setConfirmType('violations')} disabled={violations === 0}>
                <Trash2 className="h-4 w-4" /> Hapus Log Pelanggaran
              </Button>
              <Button variant="danger" onClick={() => setConfirmType('all')} disabled={total === 0}>
                <Trash2 className="h-4 w-4" /> Hapus Semua Log
              </Button>
            </div>
            <p className="mt-3 flex items-start gap-1.5 text-xs text-amber-300/90">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              Menghapus log juga menghilangkan alarm yang berasal dari log tersebut di halaman Alarm dan Monitoring.
            </p>
          </section>
        </div>
      )}

      <Modal
        open={confirmType !== null}
        onClose={() => setConfirmType(null)}
        title={confirmType === 'violations' ? 'Hapus Log Pelanggaran?' : 'Hapus Semua Log?'}
      >
        <p className="text-sm text-slate-300">
          {confirmType === 'violations'
            ? `Hapus ${violations} log pelanggaran (hasil ditolak / tidak dikenal)? Log scan yang diizinkan tetap tersimpan.`
            : `Hapus semua ${total} log kejadian? Semua riwayat scan, termasuk yang diizinkan, akan hilang.`}
        </p>
        <p className="mt-2 text-sm font-medium text-red-300">Tindakan ini tidak bisa dibatalkan.</p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setConfirmType(null)}>
            Batal
          </Button>
          <Button variant="danger" onClick={clear} disabled={clearing}>
            {clearing ? 'Menghapus...' : 'Ya, Hapus'}
          </Button>
        </div>
      </Modal>
    </div>
  )
}
