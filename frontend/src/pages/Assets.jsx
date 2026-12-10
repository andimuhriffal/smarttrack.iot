/* eslint-disable react-hooks/set-state-in-effect -- fetch data saat mount / saat filter berubah adalah pola standar aplikasi ini; efek hanya memanggil fungsi async */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Link2, Nfc, Pencil, Plus, Search, Trash2 } from 'lucide-react'
import toast from 'react-hot-toast'
import { assetsService, rfidService, roomsService } from '../services/index.js'
import { useAuth } from '../context/AuthContext.jsx'
import { ASSET_TRANSITIONS, assetStatusMeta } from '../lib/status.js'
import { AssetStatusBadge } from '../components/ui/Badge.jsx'
import { apiErrorMessage } from '../services/api.js'
import { displayUid } from '../lib/status.js'
import PageHeader from '../components/ui/PageHeader.jsx'
import Button from '../components/ui/Button.jsx'
import Modal, { ConfirmDialog } from '../components/ui/Modal.jsx'
import { Field, Select, TextInput } from '../components/ui/Form.jsx'
import { EmptyState, ErrorState, Pagination, Spinner, TableShell } from '../components/ui/Table.jsx'

const PAGE_SIZE = 8
const CATEGORIES = ['Laptop', 'Monitor', 'Proyektor', 'Printer', 'Lainnya']
const emptyForm = { asset_code: '', asset_name: '', category: 'Laptop', room: '', rfid_uid: '', status: 'tersedia' }

export default function Assets() {
  const { isAdmin } = useAuth()
  const [rows, setRows] = useState([])
  const [roomOptions, setRoomOptions] = useState([])
  const [roomOptionsLoading, setRoomOptionsLoading] = useState(true)
  const [roomOptionsError, setRoomOptionsError] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [searchParams] = useSearchParams()
  const [search, setSearch] = useState(() => searchParams.get('q') || '')
  const [roomFilter, setRoomFilter] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [page, setPage] = useState(1)

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)

  // Scan kartu (isi UID dari reader)
  const [scanning, setScanning] = useState(false)
  const [scanMsg, setScanMsg] = useState('')
  const scanTimerRef = useRef(null)
  const scanSeenRef = useRef('')
  const scanStopAtRef = useRef(0)

  const [linkOpen, setLinkOpen] = useState(false)
  const [linkTarget, setLinkTarget] = useState(null)
  const [linkUid, setLinkUid] = useState('')
  const [linkError, setLinkError] = useState('')
  const [linking, setLinking] = useState(false)

  const [deleteTarget, setDeleteTarget] = useState(null)

  useEffect(() => {
    let active = true
    roomsService.listRooms()
      .then((data) => {
        if (active) setRoomOptions(data)
      })
      .catch((err) => {
        if (active) setRoomOptionsError(apiErrorMessage(err, 'Gagal memuat daftar ruangan.'))
      })
      .finally(() => {
        if (active) setRoomOptionsLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const load = useCallback(async (q, silent = false) => {
    if (!silent) {
      setLoading(true)
      setError(null)
    }
    try {
      const data = await assetsService.listAssets({ search: q })
      setRows(data)
    } catch (e) {
      if (!silent) setError(e)
    } finally {
      if (!silent) setLoading(false)
    }
  }, [])

  // Polling 5 detik: status aset sinkron antara halaman admin dan
  // pemohon tanpa refresh manual.
  useEffect(() => {
    const id = setInterval(() => load(debouncedSearch, true), 5000)
    return () => clearInterval(id)
  }, [load, debouncedSearch])

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 300)
    return () => clearTimeout(t)
  }, [search])

  useEffect(() => {
    setPage(1)
    load(debouncedSearch)
  }, [debouncedSearch, load])

  const rooms = useMemo(
    () => [...new Set(rows.map((a) => a.room).filter(Boolean))].sort(),
    [rows],
  )
  const filteredRows = useMemo(
    () => (roomFilter ? rows.filter((a) => a.room === roomFilter) : rows),
    [rows, roomFilter],
  )
  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE))
  const pageRows = useMemo(
    () => filteredRows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    [filteredRows, page],
  )

  const openAdd = () => {
    setEditing(null)
    setForm(emptyForm)
    setFormError('')
    setFormOpen(true)
  }

  const openEdit = (asset) => {
    setEditing(asset)
    setForm({
      asset_code: asset.asset_code,
      asset_name: asset.asset_name,
      category: asset.category,
      room: asset.room || '',
      rfid_uid: asset.rfid_uid || '',
      status: asset.status,
    })
    setFormError('')
    setFormOpen(true)
  }

  const stopScan = () => {
    if (scanTimerRef.current) {
      clearInterval(scanTimerRef.current)
      scanTimerRef.current = null
    }
    setScanning(false)
  }

  const closeForm = () => {
    stopScan()
    setFormOpen(false)
  }

  // Mulai sesi scan 60 detik, lalu polling UID terakhir tiap 1 detik.
  // UID baru langsung terisi ke form; kartu yang sudah terdaftar ditolak
  // dengan pesan (sesi tetap berjalan supaya bisa coba kartu lain).
  const startScan = async () => {
    setScanMsg('')
    try {
      await rfidService.startScanSession()
    } catch (err) {
      setScanMsg(apiErrorMessage(err, 'Gagal memulai sesi scan kartu.'))
      return
    }
    scanSeenRef.current = ''
    scanStopAtRef.current = Date.now() + 60000
    setScanning(true)
    scanTimerRef.current = setInterval(async () => {
      if (Date.now() > scanStopAtRef.current) {
        stopScan()
        setScanMsg('Waktu scan habis (60 detik). Tekan "Scan Kartu" untuk mencoba lagi.')
        return
      }
      try {
        const latest = await rfidService.getLatestScan()
        if (!latest?.rfid_uid || latest.rfid_uid === scanSeenRef.current) return
        scanSeenRef.current = latest.rfid_uid
        if (latest.isNew) {
          setForm((f) => ({ ...f, rfid_uid: displayUid(latest.rfid_uid) }))
          toast.success('Kartu terbaca, UID sudah terisi.')
          stopScan()
        } else {
          toast.error('Kartu sudah terdaftar di aset lain. Coba kartu lain.')
        }
      } catch {
        // Abaikan galat polling sesaat; interval berikutnya mencoba lagi.
      }
    }, 1000)
  }

  // Bersihkan interval kalau komponen dilepas saat sedang scan.
  useEffect(() => {
    return () => {
      if (scanTimerRef.current) clearInterval(scanTimerRef.current)
    }
  }, [])

  const submitForm = async (e) => {
    e.preventDefault()
    setFormError('')
    setSaving(true)
    try {
      const payload = {
        asset_code: form.asset_code.trim(),
        asset_name: form.asset_name.trim(),
        category: form.category,
        room: form.room.trim() || null,
        rfid_uid: form.rfid_uid.trim() || null,
        status: form.status,
      }
      if (editing) {
        await assetsService.updateAsset(editing.id, payload)
        toast.success('Aset berhasil diubah.')
      } else {
        await assetsService.createAsset(payload)
        toast.success('Aset berhasil ditambahkan.')
      }
      stopScan()
      setFormOpen(false)
      load(debouncedSearch)
    } catch (err) {
      setFormError(apiErrorMessage(err, 'Gagal menyimpan aset.'))
    } finally {
      setSaving(false)
    }
  }

  const openLink = (asset) => {
    setLinkTarget(asset)
    setLinkUid(asset.rfid_uid || '')
    setLinkError('')
    setLinkOpen(true)
  }

  const submitLink = async (e) => {
    e.preventDefault()
    setLinkError('')
    setLinking(true)
    try {
      await assetsService.linkRfid(linkTarget.id, linkUid.trim())
      toast.success(`UID berhasil ditautkan ke ${linkTarget.asset_code}.`)
      setLinkOpen(false)
      load(debouncedSearch)
    } catch (err) {
      setLinkError(apiErrorMessage(err, 'Gagal menautkan UID.'))
    } finally {
      setLinking(false)
    }
  }

  const confirmDelete = async () => {
    try {
      await assetsService.deleteAsset(deleteTarget.id)
      toast.success(`Aset ${deleteTarget.asset_code} dihapus.`)
      load(debouncedSearch)
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Gagal menghapus aset.'))
    }
  }

  return (
    <div>
      <PageHeader
        title="Manajemen Aset"
        description="Daftar aset perusahaan beserta UID RFID yang tertaut. Satu UID hanya untuk satu aset."
        actions={
          <Button onClick={openAdd}>
            <Plus className="h-4 w-4" /> Tambah Aset
          </Button>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="flex w-full max-w-sm items-center gap-2 rounded-xl border border-white/[0.08] bg-card px-3.5 py-2.5 transition-colors focus-within:border-teal-400/50 focus-within:ring-2 focus-within:ring-teal-400/20">
          <Search className="h-4 w-4 shrink-0 text-slate-400" aria-hidden />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari kode, nama, kategori, ruangan, atau UID..."
            aria-label="Cari aset"
            className="w-full bg-transparent text-sm text-slate-100 outline-none placeholder:text-slate-500"
          />
        </div>
        <select
          value={roomFilter}
          onChange={(e) => {
            setRoomFilter(e.target.value)
            setPage(1)
          }}
          aria-label="Filter ruangan"
          className="rounded-xl border border-white/[0.08] bg-card px-3.5 py-2.5 text-sm text-slate-100 outline-none transition-colors focus:border-teal-400/50 focus:ring-2 focus:ring-teal-400/20"
        >
          <option value="">Semua Ruangan</option>
          {rooms.map((room) => (
            <option key={room} value={room}>
              {room}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <Spinner label="Memuat aset..." />
      ) : error ? (
        <ErrorState message={error.message} onRetry={() => load(debouncedSearch)} />
      ) : filteredRows.length === 0 ? (
        <div className="card-lift rounded-2xl border border-white/[0.06] bg-card">
          <EmptyState
            title="Tidak ada aset"
            description={search || roomFilter ? 'Tidak ada aset yang cocok dengan pencarian atau ruangan.' : 'Belum ada aset. Tambahkan aset pertama untuk mulai.'}
            action={<Button onClick={openAdd}>Tambah Aset</Button>}
          />
        </div>
      ) : (
        <>
          <TableShell>
            <thead>
              <tr className="border-b border-white/[0.06] text-left text-[11px] uppercase tracking-wider text-slate-500">
                <th className="px-4 py-3 font-medium">Kode</th>
                <th className="px-4 py-3 font-medium">Nama Aset</th>
                <th className="px-4 py-3 font-medium">Kategori</th>
                <th className="px-4 py-3 font-medium">Ruangan</th>
                <th className="px-4 py-3 font-medium">UID RFID</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {pageRows.map((asset) => (
                <tr key={asset.id} className="border-b border-white/[0.04] transition-colors last:border-0 hover:bg-white/[0.02]">
                  <td className="whitespace-nowrap px-4 py-3 font-medium text-slate-100">{asset.asset_code}</td>
                  <td className="px-4 py-3 text-slate-300">{asset.asset_name}</td>
                  <td className="px-4 py-3 text-slate-400">{asset.category}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-slate-300">{asset.room || '—'}</td>
                  <td className="px-4 py-3">
                    {asset.rfid_uid ? (
                      <span className="font-mono text-xs text-slate-100">{displayUid(asset.rfid_uid)}</span>
                    ) : (
                      <span className="rounded-full bg-zinc-500/15 px-2 py-0.5 text-xs text-zinc-300">Belum ditautkan</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <AssetStatusBadge status={asset.status} />
                    {asset.condition && (
                      <p className="mt-1 text-xs text-slate-500">Kondisi: {asset.condition}</p>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    <div className="flex items-center gap-1">
                      <Button variant="ghost" size="sm" onClick={() => openEdit(asset)} title="Ubah aset">
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => openLink(asset)} title="Tautkan UID RFID">
                        <Link2 className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => setDeleteTarget(asset)} title="Hapus aset">
                        <Trash2 className="h-4 w-4 text-red-400" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </TableShell>
          <Pagination page={page} totalPages={totalPages} onPage={setPage} totalItems={filteredRows.length} pageSize={PAGE_SIZE} />
        </>
      )}


      {/* Modal tambah / ubah aset */}
      <Modal open={formOpen} onClose={closeForm} title={editing ? 'Ubah Aset' : 'Tambah Aset'}>
        <form onSubmit={submitForm} className="space-y-4">
          <Field label="Kode Aset" htmlFor="asset_code">
            <TextInput
              id="asset_code"
              value={form.asset_code}
              onChange={(e) => setForm({ ...form, asset_code: e.target.value })}
              placeholder="mis. AST-LTP-005"
              required
            />
          </Field>
          <Field label="Nama Aset" htmlFor="asset_name">
            <TextInput
              id="asset_name"
              value={form.asset_name}
              onChange={(e) => setForm({ ...form, asset_name: e.target.value })}
              placeholder="mis. Laptop Dell Latitude 5430"
              required
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Kategori" htmlFor="category">
              <Select id="category" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Status" htmlFor="status">
              <Select id="status" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                {(editing
                  ? [editing.status, ...(ASSET_TRANSITIONS[editing.status] || [])]
                  : ['tersedia', 'rusak']
                ).map((st) => (
                  <option key={st} value={st}>
                    {assetStatusMeta(st).label}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <Field label="Ruangan" htmlFor="room" hint="Ruangan kantor tempat aset berada.">
            <Select
              id="room"
              value={form.room}
              onChange={(e) => setForm({ ...form, room: e.target.value })}
            >
              <option value="">— Pilih ruangan —</option>
              {roomOptionsLoading && <option value="" disabled>Memuat daftar ruangan...</option>}
              {[...new Set([...roomOptions.map((room) => room.room_name), ...(form.room ? [form.room] : [])])].map((room) => (
                <option key={room} value={room}>
                  {room}
                </option>
              ))}
            </Select>
            {roomOptionsError && <p role="alert" className="mt-1 text-xs text-red-400">{roomOptionsError}</p>}
          </Field>
          <Field
            label="UID RFID"
            htmlFor="rfid_uid"
            hint="Format heksadesimal, mis. 04:A3:2B:1C. Satu UID hanya untuk satu aset. Atau tekan Scan Kartu lalu tempelkan kartu ke reader."
          >
            <div className="flex items-center gap-2">
              <TextInput
                id="rfid_uid"
                value={form.rfid_uid}
                onChange={(e) => setForm({ ...form, rfid_uid: e.target.value })}
                placeholder="04:A3:2B:1C"
              />
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={scanning ? stopScan : startScan}
                disabled={saving}
                title={scanning ? 'Batalkan scan kartu' : 'Tempelkan kartu ke reader untuk mengisi UID'}
              >
                <Nfc className="h-4 w-4" />
                {scanning ? 'Batal' : 'Scan Kartu'}
              </Button>
            </div>
            {scanning && (
              <p className="mt-2 flex items-center gap-2 text-xs text-teal-300">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-teal-400 opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-teal-400" />
                </span>
                Menunggu kartu... tempelkan kartu ke reader.
              </p>
            )}
            {scanMsg && !scanning && <p className="mt-1 text-xs text-slate-400">{scanMsg}</p>}
          </Field>
          {formError && (
            <p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm font-medium text-red-300">
              {formError}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={closeForm}>
              Batal
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Menyimpan...' : editing ? 'Simpan Perubahan' : 'Tambah Aset'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal tautkan UID */}
      <Modal open={linkOpen} onClose={() => setLinkOpen(false)} title="Tautkan UID RFID">
        <form onSubmit={submitLink} className="space-y-4">
          <p className="text-sm text-slate-400">
            Tautkan UID ke aset <strong className="text-slate-100">{linkTarget?.asset_code}</strong> —{' '}
            {linkTarget?.asset_name}. UID lama (jika ada) akan diganti.
          </p>
          <Field label="UID RFID" htmlFor="link_uid" hint="Format heksadesimal, mis. 04:A3:2B:1C.">
            <TextInput
              id="link_uid"
              value={linkUid}
              onChange={(e) => setLinkUid(e.target.value)}
              placeholder="04:A3:2B:1C"
              required
            />
          </Field>
          {linkError && (
            <p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm font-medium text-red-300">
              {linkError}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setLinkOpen(false)}>
              Batal
            </Button>
            <Button type="submit" disabled={linking}>
              {linking ? 'Menautkan...' : 'Tautkan UID'}
            </Button>
          </div>
        </form>
      </Modal>


      <ConfirmDialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
        title="Hapus aset?"
        message={`Aset ${deleteTarget?.asset_code} — ${deleteTarget?.asset_name} akan dihapus. Riwayat log yang sudah tercatat tidak ikut terhapus.`}
        confirmLabel="Ya, hapus"
        danger
      />
    </div>
  )
}
