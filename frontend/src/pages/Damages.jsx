/* eslint-disable react-hooks/set-state-in-effect -- fetch data saat mount adalah pola standar aplikasi ini; efek hanya memanggil fungsi async */
import { useCallback, useEffect, useState } from 'react'
import { CheckCircle2, ClipboardCheck, RefreshCcw, Wrench } from 'lucide-react'
import toast from 'react-hot-toast'
import { assetsService, damagesService } from '../services/index.js'
import { apiErrorMessage } from '../services/api.js'
import { formatDateTime } from '../lib/format.js'
import PageHeader from '../components/ui/PageHeader.jsx'
import Button from '../components/ui/Button.jsx'
import Modal from '../components/ui/Modal.jsx'
import { Field, Textarea } from '../components/ui/Form.jsx'
import { EmptyState, ErrorState, Spinner, TableShell } from '../components/ui/Table.jsx'

export default function Damages() {
  const [rows, setRows] = useState([])
  const [inspectTarget, setInspectTarget] = useState(null)
  const [decision, setDecision] = useState('perbaikan')
  const [inspectNote, setInspectNote] = useState('')
  const [inspectError, setInspectError] = useState('')
  const [inspecting, setInspecting] = useState(false)
  const [assets, setAssets] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)


  const load = useCallback(async (silent = false) => {
    if (!silent) {
      setLoading(true)
      setError(null)
    }
    try {
      const [damageRows, assetRows] = await Promise.all([
        damagesService.listDamages(),
        assetsService.listAssets({}),
      ])
      setRows(damageRows)
      setAssets(assetRows)
    } catch (e) {
      if (!silent) setError(e)
    } finally {
      if (!silent) setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  // Polling 5 detik: riwayat kerusakan sinkron tanpa refresh manual.
  useEffect(() => {
    const id = setInterval(() => load(true), 5000)
    return () => clearInterval(id)
  }, [load])

  const openInspect = (damage) => {
    setInspectTarget(damage)
    setDecision('perbaikan')
    setInspectNote('')
    setInspectError('')
  }

  const submitInspect = async (e) => {
    e.preventDefault()
    setInspectError('')
    setInspecting(true)
    try {
      await damagesService.inspectDamage(inspectTarget.id, {
        decision,
        note: inspectNote.trim(),
      })
      toast.success(
        decision === 'perbaikan'
          ? `Aset ${inspectTarget.asset_code} masuk perbaikan.`
          : `Aset ${inspectTarget.asset_code} diganti unit baru dan kembali tersedia.`,
      )
      setInspectTarget(null)
      load(true)
    } catch (err) {
      setInspectError(apiErrorMessage(err, 'Gagal mencatat hasil pemeriksaan.'))
    } finally {
      setInspecting(false)
    }
  }

  // Perbaikan selesai: status aset rusak/perbaiki -> tersedia.
  const repairDone = async (damage) => {
    try {
      await damagesService.repairDoneDamage(damage.id)
      toast.success(`Perbaikan ${damage.asset_code} selesai. Aset kembali tersedia.`)
      load(true)
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Gagal menyelesaikan perbaikan.'))
    }
  }

  return (
    <div>
      <PageHeader
        title="Riwayat Kerusakan"
        description="Kerusakan aset yang terverifikasi saat pengembalian, beserta peminjam terakhir dari riwayat peminjaman dan hasil pemeriksaan admin."
      />

      {loading ? (
        <Spinner label="Memuat riwayat kerusakan..." />
      ) : error ? (
        <ErrorState message={error.message} onRetry={() => load()} />
      ) : rows.length === 0 ? (
        <div className="card-lift rounded-2xl border border-white/[0.06] bg-card">
          <EmptyState
            title="Belum ada laporan kerusakan"
            description="Kerusakan yang terverifikasi saat pengembalian aset akan tercatat di sini."
          />
        </div>
      ) : (
        <TableShell>
          <thead>
            <tr className="border-b border-white/[0.06] text-left text-[11px] uppercase tracking-wider text-slate-500">
              <th className="px-4 py-3 font-medium">Aset</th>
              <th className="px-4 py-3 font-medium">Peminjam Terakhir</th>
              <th className="px-4 py-3 font-medium">Kondisi</th>
              <th className="px-4 py-3 font-medium">Deskripsi Kerusakan</th>
              <th className="px-4 py-3 font-medium">Laporan</th>
              <th className="px-4 py-3 font-medium">Hasil Pemeriksaan</th>
              <th className="px-4 py-3 font-medium">Aksi</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((d) => (
              <tr key={d.id} className="border-b border-white/[0.04] transition-colors last:border-0 hover:bg-white/[0.02]">
                <td className="px-4 py-3">
                  <p className="font-medium text-slate-100">{d.asset_code}</p>
                  <p className="text-xs text-slate-400">{d.asset_name}</p>
                </td>
                <td className="px-4 py-3 text-slate-300">
                  {d.borrower_name || d.reported_by_name || '—'}
                  {d.borrowed_at && (
                    <p className="text-xs text-slate-500">
                      Pinjam {formatDateTime(d.borrowed_at)}
                      {d.returned_at ? ` · Kembali ${formatDateTime(d.returned_at)}` : ''}
                    </p>
                  )}
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-slate-400">
                  {d.condition_before || '—'} → {d.condition_after || '—'}
                </td>
                <td className="max-w-[220px] px-4 py-3 text-slate-400">{d.damage_description || '—'}</td>
                <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-400">
                  {formatDateTime(d.reported_at)}
                  <p className="mt-0.5 capitalize text-slate-500">{d.status}</p>
                </td>
                <td className="max-w-[220px] px-4 py-3 text-slate-400">
                  {d.inspection_result ? (
                    <>
                      {d.inspection_result}
                      {d.inspected_by_name && (
                        <p className="text-xs text-slate-500">oleh {d.inspected_by_name}</p>
                      )}
                    </>
                  ) : (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => openInspect(d)}
                      title="Periksa kerusakan dan tentukan tindak lanjut"
                    >
                      <ClipboardCheck className="h-4 w-4 text-yellow-400" /> Periksa
                    </Button>
                  )}
                </td>
                <td className="whitespace-nowrap px-4 py-3">
                  {['rusak', 'perbaiki', 'menunggu_verifikasi'].includes(
                    assets.find((a) => a.id === d.asset_id)?.status,
                  ) ? (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => repairDone(d)}
                      title="Perbaikan selesai, aset kembali tersedia"
                    >
                      <CheckCircle2 className="h-4 w-4 text-emerald-400" /> Perbaikan Selesai
                    </Button>
                  ) : (
                    <span className="text-xs text-slate-400">—</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </TableShell>
      )}

      {/* Modal pemeriksaan: pilih Perbaikan atau Ganti Unit */}
      <Modal open={!!inspectTarget} onClose={() => setInspectTarget(null)} title="Pemeriksaan Kerusakan">
        <form onSubmit={submitInspect} className="space-y-4">
          <div className="rounded-xl border border-white/[0.08] bg-white/[0.03] px-4 py-3 text-sm text-slate-300">
            <p>
              Aset <strong className="text-slate-100">{inspectTarget?.asset_code}</strong> — {inspectTarget?.asset_name}
            </p>
            <p className="mt-1">
              Peminjam terakhir:{' '}
              <strong className="text-slate-100">
                {inspectTarget?.borrower_name || inspectTarget?.reported_by_name || '—'}
              </strong>
            </p>
            <p className="mt-1">Deskripsi: {inspectTarget?.damage_description || '—'}</p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setDecision('perbaikan')}
              className={`rounded-xl border px-4 py-3 text-left transition-colors ${
                decision === 'perbaikan'
                  ? 'border-violet-400/60 bg-violet-400/10'
                  : 'border-white/[0.08] bg-white/[0.02] hover:bg-white/[0.05]'
              }`}
            >
              <Wrench className="h-5 w-5 text-violet-400" />
              <p className="mt-2 text-sm font-semibold text-slate-100">Perbaikan</p>
              <p className="mt-0.5 text-xs text-slate-400">
                Aset masuk status Perbaikan sampai perbaikan selesai.
              </p>
            </button>
            <button
              type="button"
              onClick={() => setDecision('ganti_unit')}
              className={`rounded-xl border px-4 py-3 text-left transition-colors ${
                decision === 'ganti_unit'
                  ? 'border-teal-400/60 bg-teal-400/10'
                  : 'border-white/[0.08] bg-white/[0.02] hover:bg-white/[0.05]'
              }`}
            >
              <RefreshCcw className="h-5 w-5 text-teal-400" />
              <p className="mt-2 text-sm font-semibold text-slate-100">Ganti Unit</p>
              <p className="mt-0.5 text-xs text-slate-400">
                Unit diganti baru, aset langsung kembali Tersedia.
              </p>
            </button>
          </div>

          <Field label="Catatan (opsional)" htmlFor="inspect_note">
            <Textarea
              id="inspect_note"
              value={inspectNote}
              onChange={(e) => setInspectNote(e.target.value)}
              placeholder="mis. Retak layar, ganti panel di service center"
            />
          </Field>

          {inspectError && (
            <p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm font-medium text-red-300">
              {inspectError}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setInspectTarget(null)}>
              Batal
            </Button>
            <Button type="submit" disabled={inspecting}>
              {inspecting ? 'Menyimpan...' : 'Simpan Pemeriksaan'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
