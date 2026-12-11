/* eslint-disable react-hooks/set-state-in-effect -- fetch data saat mount adalah pola standar aplikasi ini; efek hanya memanggil fungsi async */
import { useCallback, useEffect, useState } from 'react'
import { CheckCircle2 } from 'lucide-react'
import toast from 'react-hot-toast'
import { assetsService, damagesService } from '../services/index.js'
import { apiErrorMessage } from '../services/api.js'
import { formatDateTime } from '../lib/format.js'
import PageHeader from '../components/ui/PageHeader.jsx'
import Button from '../components/ui/Button.jsx'
import { EmptyState, ErrorState, Spinner, TableShell } from '../components/ui/Table.jsx'

export default function Damages() {
  const [rows, setRows] = useState([])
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
        description="Kerusakan aset yang terverifikasi saat pengembalian, beserta peminjam terakhir."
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
                <td className="whitespace-nowrap px-4 py-3">
                  {d.id ===
                    Math.max(
                      ...rows.filter((row) => row.asset_id === d.asset_id).map((row) => row.id),
                    ) &&
                  ['rusak', 'perbaiki', 'menunggu_verifikasi'].includes(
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

    </div>
  )
}
