import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { logsService } from '../services/index.js'
import { usePolling } from '../hooks/usePolling.js'
import { formatDateTime } from '../lib/format.js'
import { displayUid, SCAN_RESULTS } from '../lib/status.js'
import PageHeader from '../components/ui/PageHeader.jsx'
import { ResultBadge } from '../components/ui/Badge.jsx'
import { Field, Select, TextInput } from '../components/ui/Form.jsx'
import { EmptyState, ErrorState, Spinner, TableShell } from '../components/ui/Table.jsx'

export default function Monitoring() {
  const [searchParams] = useSearchParams()
  const [resultFilter, setResultFilter] = useState('')
  const [search, setSearch] = useState(() => searchParams.get('q') || '')

  // Sinkronkan kata kunci dari pencarian global di topbar (?q=...).
  useEffect(() => {
    const q = searchParams.get('q')
    if (q !== null) setSearch(q)
  }, [searchParams])

  const fetcher = useCallback(
    () => logsService.listLogs({ result: resultFilter || undefined, search: search || undefined, limit: 50 }),
    [resultFilter, search],
  )
  const { data, loading, error, refresh } = usePolling(fetcher, 5000, [resultFilter, search])

  const rows = useMemo(() => data || [], [data])

  return (
    <div>
      <PageHeader
        title="Monitoring"
        description="Feed kejadian pemindaian di semua pintu. Diperbarui otomatis tiap 5 detik."
        actions={
          <span className="flex items-center gap-2 text-xs text-slate-400">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
            </span>
            Live
          </span>
        }
      />

      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div className="w-full sm:w-64">
          <Field label="Filter hasil" htmlFor="result_filter">
            <Select id="result_filter" value={resultFilter} onChange={(e) => setResultFilter(e.target.value)}>
              <option value="">Semua hasil</option>
              {SCAN_RESULTS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <div className="w-full sm:w-72">
          <Field label="Cari UID / aset" htmlFor="search">
            <TextInput
              id="search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="mis. 04:A3 atau AST-LTP-001"
            />
          </Field>
        </div>
      </div>

      {loading && !data ? (
        <Spinner label="Memuat kejadian..." />
      ) : error && !data ? (
        <ErrorState message={error.message} onRetry={refresh} />
      ) : rows.length === 0 ? (
        <div className="card-lift rounded-2xl border border-white/[0.06] bg-card">
          <EmptyState
            title="Tidak ada kejadian"
            description="Belum ada data pemindaian yang cocok dengan filter."
          />
        </div>
      ) : (
        <TableShell>
          <thead>
            <tr className="border-b border-white/[0.06] text-left text-[11px] uppercase tracking-wider text-slate-500">
              <th className="px-4 py-3 font-medium">Waktu</th>
              <th className="px-4 py-3 font-medium">UID / Aset</th>
              <th className="px-4 py-3 font-medium">Perangkat</th>
              <th className="px-4 py-3 font-medium">Hasil</th>
              <th className="px-4 py-3 font-medium">Keterangan</th>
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
                    : log.result === 'tidak dikenal'
                      ? 'UID belum terdaftar di aset mana pun'
                      : log.result === 'koneksi gagal'
                        ? 'Perangkat gagal menghubungi backend'
                        : 'Izin masih berlaku'}
                </td>
              </tr>
            ))}
          </tbody>
        </TableShell>
      )}
    </div>
  )
}
