/* eslint-disable react-hooks/set-state-in-effect -- fetch data saat mount / saat filter berubah adalah pola standar aplikasi ini; efek hanya memanggil fungsi async */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link2, Pencil, Plus, Search, Trash2 } from 'lucide-react'
import toast from 'react-hot-toast'
import { assetsService } from '../services/index.js'
import { apiErrorMessage } from '../services/api.js'
import { displayUid } from '../lib/status.js'
import PageHeader from '../components/ui/PageHeader.jsx'
import Button from '../components/ui/Button.jsx'
import Modal, { ConfirmDialog } from '../components/ui/Modal.jsx'
import { Field, Select, TextInput } from '../components/ui/Form.jsx'
import { EmptyState, ErrorState, Pagination, Spinner, TableShell } from '../components/ui/Table.jsx'

const PAGE_SIZE = 8
const CATEGORIES = ['Laptop', 'Monitor', 'Proyektor', 'Printer', 'Lainnya']
const ASSET_STATUS_LABELS = {
  tersedia: 'Tersedia',
  keluar: 'Keluar',
  rusak: 'Rusak',
}

const emptyForm = { asset_code: '', asset_name: '', category: 'Laptop', rfid_uid: '', status: 'tersedia' }

export default function Assets() {
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [page, setPage] = useState(1)

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)

  const [linkOpen, setLinkOpen] = useState(false)
  const [linkTarget, setLinkTarget] = useState(null)
  const [linkUid, setLinkUid] = useState('')
  const [linkError, setLinkError] = useState('')
  const [linking, setLinking] = useState(false)

  const [deleteTarget, setDeleteTarget] = useState(null)

  const load = useCallback(async (q) => {
    setLoading(true)
    setError(null)
    try {
      const data = await assetsService.listAssets({ search: q })
      setRows(data)
    } catch (e) {
      setError(e)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 300)
    return () => clearTimeout(t)
  }, [search])

  useEffect(() => {
    setPage(1)
    load(debouncedSearch)
  }, [debouncedSearch, load])

  const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE))
  const pageRows = useMemo(
    () => rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    [rows, page],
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
      rfid_uid: asset.rfid_uid || '',
      status: asset.status,
    })
    setFormError('')
    setFormOpen(true)
  }

  const submitForm = async (e) => {
    e.preventDefault()
    setFormError('')
    setSaving(true)
    try {
      const payload = {
        asset_code: form.asset_code.trim(),
        asset_name: form.asset_name.trim(),
        category: form.category,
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

      <div className="mb-4 flex max-w-sm items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 focus-within:border-teal-600 focus-within:ring-2 focus-within:ring-teal-600/20">
        <Search className="h-4 w-4 shrink-0 text-slate-400" aria-hidden />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari kode, nama, kategori, atau UID..."
          aria-label="Cari aset"
          className="w-full text-sm outline-none placeholder:text-slate-400"
        />
      </div>

      {loading ? (
        <Spinner label="Memuat aset..." />
      ) : error ? (
        <ErrorState message={error.message} onRetry={() => load(debouncedSearch)} />
      ) : rows.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
          <EmptyState
            title="Tidak ada aset"
            description={search ? 'Tidak ada aset yang cocok dengan pencarian.' : 'Belum ada aset. Tambahkan aset pertama untuk mulai.'}
            action={<Button onClick={openAdd}>Tambah Aset</Button>}
          />
        </div>
      ) : (
        <>
          <TableShell>
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3 font-medium">Kode</th>
                <th className="px-4 py-3 font-medium">Nama Aset</th>
                <th className="px-4 py-3 font-medium">Kategori</th>
                <th className="px-4 py-3 font-medium">UID RFID</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {pageRows.map((asset) => (
                <tr key={asset.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50">
                  <td className="whitespace-nowrap px-4 py-3 font-medium text-slate-900">{asset.asset_code}</td>
                  <td className="px-4 py-3 text-slate-700">{asset.asset_name}</td>
                  <td className="px-4 py-3 text-slate-600">{asset.category}</td>
                  <td className="px-4 py-3">
                    {asset.rfid_uid ? (
                      <span className="font-mono text-xs text-slate-900">{displayUid(asset.rfid_uid)}</span>
                    ) : (
                      <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-xs text-zinc-600">Belum ditautkan</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                        asset.status === 'tersedia'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-zinc-200 text-zinc-600'
                      }`}
                    >
                      {ASSET_STATUS_LABELS[asset.status] || asset.status}
                    </span>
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
                        <Trash2 className="h-4 w-4 text-red-600" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </TableShell>
          <Pagination page={page} totalPages={totalPages} onPage={setPage} totalItems={rows.length} pageSize={PAGE_SIZE} />
        </>
      )}

      {/* Modal tambah / ubah aset */}
      <Modal open={formOpen} onClose={() => setFormOpen(false)} title={editing ? 'Ubah Aset' : 'Tambah Aset'}>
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
                <option value="tersedia">Tersedia</option>
                <option value="keluar">Keluar</option>
                <option value="rusak">Rusak</option>
              </Select>
            </Field>
          </div>
          <Field
            label="UID RFID (opsional)"
            htmlFor="rfid_uid"
            hint="Format heksadesimal, mis. 04:A3:2B:1C. Satu UID hanya untuk satu aset."
          >
            <TextInput
              id="rfid_uid"
              value={form.rfid_uid}
              onChange={(e) => setForm({ ...form, rfid_uid: e.target.value })}
              placeholder="04:A3:2B:1C"
            />
          </Field>
          {formError && (
            <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm font-medium text-red-700">
              {formError}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setFormOpen(false)}>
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
          <p className="text-sm text-slate-600">
            Tautkan UID ke aset <strong className="text-slate-900">{linkTarget?.asset_code}</strong> —{' '}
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
            <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm font-medium text-red-700">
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
