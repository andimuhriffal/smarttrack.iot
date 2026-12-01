/* eslint-disable react-hooks/set-state-in-effect -- fetch data saat mount / saat filter berubah adalah pola standar aplikasi ini; efek hanya memanggil fungsi async */
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { assetsService, logsService } from '../services/index.js'
import { formatDateTime } from '../lib/format.js'
import { displayUid } from '../lib/status.js'
import PageHeader from '../components/ui/PageHeader.jsx'
import { EmptyState, ErrorState, Spinner, TableShell } from '../components/ui/Table.jsx'

export default function Rfid() {
  const [assets, setAssets] = useState([])
  const [unknownLogs, setUnknownLogs] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const load = async () => {
    setLoading(true)
    setError(null)
    try {
      const [assetRows, logRows] = await Promise.all([
        assetsService.listAssets({}),
        logsService.listLogs({ result: 'tidak dikenal', limit: 50 }),
      ])
      setAssets(assetRows)
      setUnknownLogs(logRows)
    } catch (e) {
      setError(e)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  const linked = useMemo(() => assets.filter((a) => a.rfid_uid), [assets])
  const unlinked = useMemo(() => assets.filter((a) => !a.rfid_uid), [assets])

  // UID tidak dikenal yang berbeda, beserta jumlah kemunculan + terakhir terlihat.
  const unknownUids = useMemo(() => {
    const map = new Map()
    for (const log of unknownLogs) {
      const key = log.rfid_uid
      const cur = map.get(key) || { uid: key, count: 0, lastSeen: log.scanned_at, device: log.device }
      cur.count += 1
      if (new Date(log.scanned_at) > new Date(cur.lastSeen)) {
        cur.lastSeen = log.scanned_at
        cur.device = log.device
      }
      map.set(key, cur)
    }
    return [...map.values()].sort((a, b) => new Date(b.lastSeen) - new Date(a.lastSeen))
  }, [unknownLogs])

  if (loading) return <Spinner label="Memuat data RFID..." />
  if (error) return <ErrorState message={error.message} onRetry={load} />

  return (
    <div>
      <PageHeader
        title="Manajemen RFID"
        description="Daftar tag RFID yang terdaftar dan tertaut ke aset, serta UID tidak dikenal yang pernah terdeteksi."
      />

      <h2 className="mb-3 text-base font-semibold text-slate-900">
        Tag Terdaftar ({linked.length})
      </h2>
      {linked.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
          <EmptyState title="Belum ada tag terdaftar" description="Tautkan UID RFID ke aset dari halaman Manajemen Aset." />
        </div>
      ) : (
        <TableShell>
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
              <th className="px-4 py-3 font-medium">UID</th>
              <th className="px-4 py-3 font-medium">Kode Aset</th>
              <th className="px-4 py-3 font-medium">Nama Aset</th>
              <th className="px-4 py-3 font-medium">Kategori</th>
              <th className="px-4 py-3 font-medium">Status</th>
            </tr>
          </thead>
          <tbody>
            {linked.map((asset) => (
              <tr key={asset.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50">
                <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-medium text-slate-900">
                  {displayUid(asset.rfid_uid)}
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-slate-700">{asset.asset_code}</td>
                <td className="px-4 py-3 text-slate-700">{asset.asset_name}</td>
                <td className="px-4 py-3 text-slate-600">{asset.category}</td>
                <td className="px-4 py-3">
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-800">
                    Tertaut
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </TableShell>
      )}

      {unlinked.length > 0 && (
        <div className="mt-6">
          <h2 className="mb-3 text-base font-semibold text-slate-900">
            Aset Belum Tertaut UID ({unlinked.length})
          </h2>
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
            Aset berikut belum punya tag RFID. Tautkan UID dari{' '}
            <Link to="/assets" className="font-medium underline">
              Manajemen Aset
            </Link>{' '}
            agar bisa terdeteksi di pintu.
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {unlinked.map((asset) => (
              <span
                key={asset.id}
                className="rounded-full bg-white px-3 py-1 text-xs font-medium text-slate-700 ring-1 ring-inset ring-slate-300"
              >
                {asset.asset_code} — {asset.asset_name}
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="mt-8">
        <h2 className="mb-3 text-base font-semibold text-slate-900">
          UID Tidak Dikenal ({unknownUids.length})
        </h2>
        <p className="-mt-1 mb-3 text-sm text-slate-500">
          Tag yang terdeteksi di reader tapi belum terdaftar di aset mana pun.
        </p>
        {unknownUids.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
            <EmptyState title="Tidak ada UID tidak dikenal" description="Semua UID yang terdeteksi sudah terdaftar." />
          </div>
        ) : (
          <TableShell>
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3 font-medium">UID</th>
                <th className="px-4 py-3 font-medium">Terakhir Terdeteksi</th>
                <th className="px-4 py-3 font-medium">Perangkat</th>
                <th className="px-4 py-3 font-medium">Jumlah Deteksi</th>
              </tr>
            </thead>
            <tbody>
              {unknownUids.map((row) => (
                <tr key={row.uid} className="border-b border-slate-100 last:border-0 hover:bg-slate-50">
                  <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-medium text-orange-800">
                    {displayUid(row.uid)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-slate-600">{formatDateTime(row.lastSeen)}</td>
                  <td className="px-4 py-3 text-slate-600">
                    {row.device ? `${row.device.device_code} (${row.device.location})` : '-'}
                  </td>
                  <td className="px-4 py-3 text-slate-700">{row.count} kali</td>
                </tr>
              ))}
            </tbody>
          </TableShell>
        )}
      </div>
    </div>
  )
}
