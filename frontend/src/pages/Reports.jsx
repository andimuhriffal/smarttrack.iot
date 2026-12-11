/* eslint-disable react-hooks/set-state-in-effect -- fetch data saat mount / saat filter berubah adalah pola standar aplikasi ini; efek hanya memanggil fungsi async */
import { useCallback, useEffect, useMemo, useState } from 'react'
import Papa from 'papaparse'
import { Download } from 'lucide-react'
import toast from 'react-hot-toast'
import { reportsService } from '../services/index.js'
import { formatDateTime } from '../lib/format.js'
import { displayUid } from '../lib/status.js'
import PageHeader from '../components/ui/PageHeader.jsx'
import Button from '../components/ui/Button.jsx'
import { Field, Select, TextInput } from '../components/ui/Form.jsx'
import { ResultBadge } from '../components/ui/Badge.jsx'
import { EmptyState, ErrorState, Pagination, Spinner, TableShell } from '../components/ui/Table.jsx'

const PAGE_SIZE = 10
const RESULT_OPTIONS = [
  { value: '', label: 'Semua hasil' },
  { value: 'diizinkan', label: 'Diizinkan' },
  { value: 'ditolak', label: 'Ditolak' },
  { value: 'koneksi gagal', label: 'Koneksi Gagal' },
]

function toISODate(dateStr, endOfDay) {
  if (!dateStr) return undefined
  return endOfDay ? `${dateStr}T23:59:59` : `${dateStr}T00:00:00`
}

function exportCsv(rows, filename) {
  const flat = rows.map((l) => ({
    Waktu: formatDateTime(l.scanned_at),
    UID: displayUid(l.rfid_uid),
    Kode_Aset: l.asset?.asset_code || '',
    Nama_Aset: l.asset?.asset_name || 'Tidak dikenal',
    Perangkat: l.device ? `${l.device.device_code} (${l.device.location})` : '',
    Hasil: l.result,
    Alasan: l.reason || '',
    Ditangani: l.handled ? 'Ya' : 'Tidak',
  }))
  const csv = Papa.unparse(flat)
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

export default function Reports() {
  const [tab, setTab] = useState('violations')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [result, setResult] = useState('')
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [page, setPage] = useState(1)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const filters = {
        from: toISODate(from, false),
        to: toISODate(to, true),
        result: result || undefined,
      }
      const data =
        tab === 'violations'
          ? await reportsService.getViolations(filters)
          : await reportsService.getActivity(filters)
      setRows(data)
    } catch (e) {
      setError(e)
    } finally {
      setLoading(false)
    }
  }, [tab, from, to, result])

  useEffect(() => {
    setPage(1)
    load()
  }, [load])

  const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE))
  const pageRows = useMemo(() => rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE), [rows, page])

  const handleExport = () => {
    if (rows.length === 0) {
      toast.error('Tidak ada data untuk diekspor.')
      return
    }
    const stamp = new Date().toISOString().slice(0, 10)
    exportCsv(rows, tab === 'violations' ? `laporan-pelanggaran-${stamp}.csv` : `riwayat-aktivitas-${stamp}.csv`)
    toast.success(`Berhasil mengekspor ${rows.length} baris ke CSV.`)
  }

  const tabs = [
    {
      key: 'violations',
      label: 'Laporan Pelanggaran',
      active: 'bg-red-500 text-white shadow-sm shadow-red-500/30',
      idle: 'text-red-600 hover:bg-red-500/10',
    },
    {
      key: 'activity',
      label: 'Riwayat Aktivitas',
      active: 'bg-teal-600 text-white shadow-sm shadow-teal-600/30',
      idle: 'text-teal-700 hover:bg-teal-500/10',
    },
  ]

  return (
    <div>
      <PageHeader
        title="Laporan"
        description="Laporan pelanggaran dan riwayat aktivitas pemindaian. Filter berdasarkan tanggal dan hasil, lalu ekspor ke CSV."
        actions={
          <Button onClick={handleExport} disabled={rows.length === 0}>
            <Download className="h-4 w-4" /> Ekspor CSV
          </Button>
        }
      />

      <div className="mb-4 flex gap-1 rounded-xl bg-white p-1 ring-1 ring-inset ring-slate-200 sm:w-fit">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`rounded-lg px-4 py-2 text-sm font-medium transition-all duration-200 ${
              tab === t.key ? t.active : t.idle
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div className="w-44">
          <Field label="Dari tanggal" htmlFor="from">
            <TextInput id="from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </Field>
        </div>
        <div className="w-44">
          <Field label="Sampai tanggal" htmlFor="to">
            <TextInput id="to" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          </Field>
        </div>
        <div className="w-48">
          <Field label="Hasil" htmlFor="result">
            <Select id="result" value={result} onChange={(e) => setResult(e.target.value)}>
              {RESULT_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        {(from || to || result) && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setFrom('')
              setTo('')
              setResult('')
            }}
          >
            Hapus filter
          </Button>
        )}
      </div>

      {loading ? (
        <Spinner label="Memuat laporan..." />
      ) : error ? (
        <ErrorState message={error.message} onRetry={load} />
      ) : rows.length === 0 ? (
        <div className="card-lift rounded-2xl border border-white/[0.06] bg-card">
          <EmptyState
            title="Tidak ada data"
            description="Tidak ada catatan yang cocok dengan filter. Ubah rentang tanggal atau hasil."
          />
        </div>
      ) : (
        <>
          <TableShell>
            <thead>
              <tr className="border-b border-white/[0.06] text-left text-[11px] uppercase tracking-wider text-slate-500">
                <th className="px-4 py-3 font-medium">Waktu</th>
                <th className="px-4 py-3 font-medium">UID / Aset</th>
                <th className="px-4 py-3 font-medium">Perangkat</th>
                <th className="px-4 py-3 font-medium">Hasil</th>
                <th className="px-4 py-3 font-medium">Ditangani</th>
              </tr>
            </thead>
            <tbody>
              {pageRows.map((log) => (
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
                  <td className="px-4 py-3 text-slate-400">{log.handled ? 'Ya' : 'Belum'}</td>
                </tr>
              ))}
            </tbody>
          </TableShell>
          <Pagination page={page} totalPages={totalPages} onPage={setPage} totalItems={rows.length} pageSize={PAGE_SIZE} />
        </>
      )}
    </div>
  )
}
