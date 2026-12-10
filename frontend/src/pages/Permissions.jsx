/* eslint-disable react-hooks/set-state-in-effect -- fetch data saat mount / saat filter berubah adalah pola standar aplikasi ini; efek hanya memanggil fungsi async */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Check, ClipboardCheck, Plus, Undo2, X } from 'lucide-react'
import toast from 'react-hot-toast'
import { useAuth } from '../context/AuthContext.jsx'
import { assetsService, permissionsService } from '../services/index.js'
import { apiErrorMessage } from '../services/api.js'
import { formatDateTime } from '../lib/format.js'
import { assetStatusMeta, isPermissionActive } from '../lib/status.js'
import PageHeader from '../components/ui/PageHeader.jsx'
import Button from '../components/ui/Button.jsx'
import Modal, { ConfirmDialog } from '../components/ui/Modal.jsx'
import { Field, Select, Textarea, TextInput } from '../components/ui/Form.jsx'
import { PermissionBadge } from '../components/ui/Badge.jsx'
import { EmptyState, ErrorState, Spinner, TableShell } from '../components/ui/Table.jsx'

export default function Permissions() {
  const { user, isAdmin } = useAuth()
  const [rows, setRows] = useState([])
  const [assets, setAssets] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const [formOpen, setFormOpen] = useState(false)
  const [form, setForm] = useState({ asset_id: '', reason: '', valid_from: '', valid_until: '' })
  const [assetQuery, setAssetQuery] = useState('')
  const [assetResults, setAssetResults] = useState([])
  const [assetSearching, setAssetSearching] = useState(false)
  const [selectedAsset, setSelectedAsset] = useState(null)
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)

  const [returnTarget, setReturnTarget] = useState(null)
  const [returnForm, setReturnForm] = useState({ condition: 'baik', damage_description: '' })
  const [returnError, setReturnError] = useState('')
  const [returning, setReturning] = useState(false)

  const [verifyTarget, setVerifyTarget] = useState(null)
  const [verifyForm, setVerifyForm] = useState({ result: 'baik', note: '' })
  const [verifyError, setVerifyError] = useState('')
  const [verifying, setVerifying] = useState(false)

  const [approveTarget, setApproveTarget] = useState(null)
  const [rejectTarget, setRejectTarget] = useState(null)
  const [rejectReason, setRejectReason] = useState('')
  const [rejectError, setRejectError] = useState('')

  const assetMap = useMemo(() => {
    const map = new Map()
    assets.forEach((a) => map.set(a.id, a))
    return map
  }, [assets])

  const load = useCallback(async (silent = false) => {
    if (!silent) {
      setLoading(true)
      setError(null)
    }
    try {
      const [permRows, assetRows] = await Promise.all([
        permissionsService.listPermissions(),
        assetsService.listAssets({}),
      ])
      setRows(permRows)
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

  // Polling 5 detik: status izin dan aset sinkron antara halaman
  // admin dan pemohon tanpa refresh manual.
  useEffect(() => {
    const id = setInterval(() => load(true), 5000)
    return () => clearInterval(id)
  }, [load])

  // Pemohon hanya melihat permohonannya sendiri; admin melihat semua.
  const visibleRows = useMemo(
    () => (isAdmin ? rows : rows.filter((p) => p.requested_by === user?.id)),
    [rows, isAdmin, user],
  )

  useEffect(() => {
    if (!formOpen || selectedAsset) return
    const q = assetQuery.trim()
    if (!q) {
      setAssetResults([])
      return
    }
    setAssetSearching(true)
    const t = setTimeout(async () => {
      try {
        const results = await assetsService.listAssets({ search: q })
        setAssetResults(results.slice(0, 8))
      } catch {
        setAssetResults([])
      } finally {
        setAssetSearching(false)
      }
    }, 300)
    return () => clearTimeout(t)
  }, [assetQuery, formOpen, selectedAsset])

  const pickAsset = (asset) => {
    setSelectedAsset(asset)
    setForm((f) => ({ ...f, asset_id: asset.id }))
    setAssetResults([])
  }

  const clearAsset = () => {
    setSelectedAsset(null)
    setAssetQuery('')
    setAssetResults([])
    setForm((f) => ({ ...f, asset_id: '' }))
  }

  const openForm = () => {
    clearAsset()
    setFormError('')
    setFormOpen(true)
  }

  const submitForm = async (e) => {
    e.preventDefault()
    setFormError('')
    if (!form.asset_id) return setFormError('Ketik kode aset lalu pilih asetnya dari hasil pencarian.')
    if (new Date(form.valid_until) <= new Date(form.valid_from)) {
      return setFormError('Tanggal selesai harus setelah tanggal mulai.')
    }
    setSaving(true)
    try {
      await permissionsService.createPermission({
        asset_id: form.asset_id,
        reason: form.reason.trim(),
        valid_from: form.valid_from,
        valid_until: form.valid_until,
        requested_by: user.id,
        requester_name: user.name,
      })
      toast.success('Permohonan izin berhasil diajukan. Menunggu persetujuan admin.')
      setFormOpen(false)
      setForm({ asset_id: '', reason: '', valid_from: '', valid_until: '' })
      clearAsset()
      load()
    } catch (err) {
      setFormError(apiErrorMessage(err, 'Gagal mengajukan izin.'))
    } finally {
      setSaving(false)
    }
  }

  const confirmApprove = async () => {
    try {
      await permissionsService.approvePermission(approveTarget.id, { approvedBy: user.id })
      toast.success('Permohonan disetujui.')
      load()
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Gagal menyetujui permohonan.'))
    }
  }

  const submitReject = async (e) => {
    e.preventDefault()
    setRejectError('')
    if (!rejectReason.trim()) return setRejectError('Alasan penolakan wajib diisi.')
    try {
      await permissionsService.rejectPermission(rejectTarget.id, { reason: rejectReason.trim() })
      toast.success('Permohonan ditolak.')
      setRejectTarget(null)
      setRejectReason('')
      load()
    } catch (err) {
      setRejectError(apiErrorMessage(err, 'Gagal menolak permohonan.'))
    }
  }

  const openReturn = (p) => {
    setReturnTarget(p)
    setReturnForm({ condition: 'baik', damage_description: '' })
    setReturnError('')
  }

  const submitReturn = async (e) => {
    e.preventDefault()
    setReturnError('')
    if (returnForm.condition === 'rusak' && !returnForm.damage_description.trim()) {
      return setReturnError('Deskripsi kerusakan wajib diisi bila kondisi rusak.')
    }
    setReturning(true)
    try {
      await permissionsService.returnAsset(returnTarget.id, {
        condition: returnForm.condition,
        damage_description: returnForm.damage_description.trim() || undefined,
      })
      toast.success('Pengembalian tercatat. Menunggu verifikasi admin.')
      setReturnTarget(null)
      load(true)
    } catch (err) {
      setReturnError(apiErrorMessage(err, 'Gagal mencatat pengembalian.'))
    } finally {
      setReturning(false)
    }
  }

  const openVerify = (p) => {
    setVerifyTarget(p)
    setVerifyForm({ result: p.return_condition || 'baik', note: '' })
    setVerifyError('')
  }

  const submitVerify = async (e) => {
    e.preventDefault()
    setVerifyError('')
    setVerifying(true)
    try {
      await permissionsService.verifyReturn(verifyTarget.id, {
        result: verifyForm.result,
        note: verifyForm.note.trim() || undefined,
      })
      toast.success(
        verifyForm.result === 'rusak'
          ? 'Verifikasi selesai. Aset berstatus rusak.'
          : 'Verifikasi selesai. Aset kembali tersedia.',
      )
      setVerifyTarget(null)
      load(true)
    } catch (err) {
      setVerifyError(apiErrorMessage(err, 'Gagal memverifikasi pengembalian.'))
    } finally {
      setVerifying(false)
    }
  }

  return (
    <div>
      <PageHeader
        title="Manajemen Izin"
        description={
          isAdmin
            ? 'Setujui atau tolak permohonan pengeluaran aset. Izin berlaku hanya jika disetujui dan masih dalam masa berlaku.'
            : 'Ajukan izin pengeluaran aset dan pantau status permohonan Anda.'
        }
        actions={
          !isAdmin && (
            <Button onClick={openForm}>
              <Plus className="h-4 w-4" /> Ajukan Izin
            </Button>
          )
        }
      />

      {loading ? (
        <Spinner label="Memuat permohonan..." />
      ) : error ? (
        <ErrorState message={error.message} onRetry={load} />
      ) : visibleRows.length === 0 ? (
        <div className="card-lift rounded-2xl border border-white/[0.06] bg-card">
          <EmptyState
            title="Belum ada permohonan"
            description={isAdmin ? 'Belum ada permohonan izin yang masuk.' : 'Anda belum mengajukan izin. Klik "Ajukan Izin" untuk membuat permohonan pertama.'}
            action={!isAdmin && <Button onClick={openForm}>Ajukan Izin</Button>}
          />
        </div>
      ) : (
        <TableShell>
          <thead>
            <tr className="border-b border-white/[0.06] text-left text-[11px] uppercase tracking-wider text-slate-500">
              <th className="px-4 py-3 font-medium">Aset</th>
              <th className="px-4 py-3 font-medium">Ruangan</th>
              <th className="px-4 py-3 font-medium">Pemohon</th>
              <th className="px-4 py-3 font-medium">Alasan</th>
              <th className="px-4 py-3 font-medium">Masa Berlaku</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Aksi</th>
            </tr>
          </thead>
          <tbody>
            {visibleRows.map((p) => {
              const asset = assetMap.get(p.asset_id)
              const active = isPermissionActive(p)
              return (
                <tr key={p.id} className="border-b border-white/[0.04] transition-colors last:border-0 hover:bg-white/[0.02]">
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-100">{asset?.asset_code || p.asset_id}</p>
                    <p className="text-xs text-slate-400">{asset?.asset_name || 'Aset tidak ditemukan'}</p>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-slate-300">{asset?.room || '—'}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-slate-300">{p.requester_name}</td>
                  <td className="max-w-[220px] px-4 py-3 text-slate-400">{p.reason}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-400">
                    {formatDateTime(p.valid_from)}
                    <br />s.d. {formatDateTime(p.valid_until)}
                    {p.status === 'disetujui' && (
                      <span className={`mt-1 block text-xs font-medium ${active ? 'text-emerald-400' : 'text-zinc-400'}`}>
                        {active ? '● Sedang berlaku' : '● Di luar masa berlaku'}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <PermissionBadge permission={p} />
                    {p.status === 'ditolak' && p.reject_reason && (
                      <p className="mt-1 max-w-[180px] text-xs text-red-400">Alasan: {p.reject_reason}</p>
                    )}
                    {p.returned_at && !p.verified_at && (
                      <p className="mt-1 max-w-[200px] text-xs text-yellow-300">
                        Dikembalikan {formatDateTime(p.returned_at)}, kondisi {p.return_condition}. Menunggu verifikasi admin.
                      </p>
                    )}
                    {p.verified_at && (
                      <p className="mt-1 max-w-[200px] text-xs text-slate-400">
                        Terverifikasi {formatDateTime(p.verified_at)}.
                        {p.verification_note ? ` Catatan: ${p.verification_note}` : ''}
                      </p>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    <div className="flex items-center gap-1">
                      {isAdmin && p.status === 'pending' && (
                        <>
                          <Button variant="secondary" size="sm" onClick={() => setApproveTarget(p)} title="Setujui permohonan">
                            <Check className="h-4 w-4 text-emerald-400" /> Setujui
                          </Button>
                          <Button variant="secondary" size="sm" onClick={() => setRejectTarget(p)} title="Tolak permohonan">
                            <X className="h-4 w-4 text-red-400" /> Tolak
                          </Button>
                        </>
                      )}
                      {p.status === 'disetujui' && !p.returned_at &&
                        (isAdmin || p.requested_by === user?.id) && (
                          <Button variant="secondary" size="sm" onClick={() => openReturn(p)} title="Kembalikan aset">
                            <Undo2 className="h-4 w-4 text-sky-400" /> Kembalikan
                          </Button>
                        )}
                      {isAdmin && p.returned_at && !p.verified_at && (
                        <Button variant="secondary" size="sm" onClick={() => openVerify(p)} title="Verifikasi pengembalian">
                          <ClipboardCheck className="h-4 w-4 text-yellow-400" /> Verifikasi
                        </Button>
                      )}
                      {!(isAdmin && p.status === 'pending') &&
                        !(p.status === 'disetujui' && !p.returned_at && (isAdmin || p.requested_by === user?.id)) &&
                        !(isAdmin && p.returned_at && !p.verified_at) && (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </TableShell>
      )}

      {/* Modal ajukan izin */}
      <Modal open={formOpen} onClose={() => setFormOpen(false)} title="Ajukan Izin Keluar Aset" wide>
        <form onSubmit={submitForm} className="space-y-4">
          <Field
            label="Kode Aset"
            htmlFor="asset_code_search"
            hint="Ketik kode aset, mis. LTP-001, lalu pilih dari hasil pencarian. Hanya aset tersedia yang bisa dipinjam."
          >
            {selectedAsset ? (
              <div className="flex items-center justify-between gap-3 rounded-xl border border-teal-400/40 bg-teal-400/[0.06] px-4 py-3">
                <div>
                  <p className="text-sm font-medium text-slate-100">
                    {selectedAsset.asset_code} — {selectedAsset.asset_name}
                  </p>
                  <p className="text-xs text-slate-400">
                    {selectedAsset.category}
                    {selectedAsset.room ? ` · ${selectedAsset.room}` : ''} ·{' '}
                    {assetStatusMeta(selectedAsset.status).label}
                  </p>
                </div>
                <Button type="button" variant="secondary" size="sm" onClick={clearAsset}>
                  Ganti
                </Button>
              </div>
            ) : (
              <div className="relative">
                <TextInput
                  id="asset_code_search"
                  value={assetQuery}
                  onChange={(e) => setAssetQuery(e.target.value)}
                  placeholder="Ketik kode aset, mis. LTP-001"
                  autoComplete="off"
                />
                {assetQuery.trim() && (
                  <div className="absolute inset-x-0 top-full z-10 mt-2 overflow-hidden rounded-xl border border-white/[0.1] bg-card shadow-2xl shadow-black/60">
                    {assetSearching ? (
                      <p className="px-4 py-3 text-sm text-slate-400">Mencari aset...</p>
                    ) : assetResults.length === 0 ? (
                      <p className="px-4 py-3 text-sm text-slate-400">
                        Tidak ada aset dengan kode mengandung "{assetQuery.trim()}".
                      </p>
                    ) : (
                      <ul className="nice-scroll max-h-64 overflow-y-auto">
                        {assetResults.map((a) => {
                          const available = a.status === 'tersedia'
                          return (
                            <li key={a.id}>
                              <button
                                type="button"
                                disabled={!available}
                                onClick={() => pickAsset(a)}
                                className={`flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors ${
                                  available
                                    ? 'hover:bg-white/[0.05]'
                                    : 'cursor-not-allowed opacity-50'
                                }`}
                              >
                                <span>
                                  <span className="block text-sm font-medium text-slate-100">
                                    {a.asset_code} — {a.asset_name}
                                  </span>
                                  <span className="block text-xs text-slate-400">
                                    {a.category}
                                    {a.room ? ` · ${a.room}` : ''}
                                  </span>
                                </span>
                                <span
                                  className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${assetStatusMeta(a.status).badge}`}
                                >
                                  {assetStatusMeta(a.status).label}
                                </span>
                              </button>
                            </li>
                          )
                        })}
                      </ul>
                    )}
                  </div>
                )}
              </div>
            )}
          </Field>
          <Field label="Alasan" htmlFor="reason">
            <Textarea
              id="reason"
              value={form.reason}
              onChange={(e) => setForm({ ...form, reason: e.target.value })}
              placeholder="mis. Service laptop ke vendor resmi"
              required
            />
          </Field>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Berlaku Mulai" htmlFor="valid_from">
              <TextInput
                id="valid_from"
                type="datetime-local"
                value={form.valid_from}
                onChange={(e) => setForm({ ...form, valid_from: e.target.value })}
                required
              />
            </Field>
            <Field
              label="Berlaku Sampai"
              htmlFor="valid_until"
              hint="Harus setelah tanggal mulai."
            >
              <TextInput
                id="valid_until"
                type="datetime-local"
                value={form.valid_until}
                onChange={(e) => setForm({ ...form, valid_until: e.target.value })}
                required
              />
            </Field>
          </div>
          {formError && (
            <p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm font-medium text-red-300">
              {formError}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setFormOpen(false)}>
              Batal
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Mengirim...' : 'Ajukan Permohonan'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={!!approveTarget}
        onClose={() => setApproveTarget(null)}
        onConfirm={confirmApprove}
        title="Setujui permohonan?"
        message={`Izin untuk ${assetMap.get(approveTarget?.asset_id)?.asset_code || ''} (${formatDateTime(
          approveTarget?.valid_from,
        )} s.d. ${formatDateTime(approveTarget?.valid_until)}) akan berlaku sesuai masa yang diajukan.`}
        confirmLabel="Ya, setujui"
      />

      {/* Modal tolak — alasan wajib */}
      <Modal open={!!rejectTarget} onClose={() => setRejectTarget(null)} title="Tolak Permohonan">
        <form onSubmit={submitReject} className="space-y-4">
          <p className="text-sm text-slate-400">
            Permohonan dari <strong className="text-slate-100">{rejectTarget?.requester_name}</strong> untuk aset{' '}
            <strong className="text-slate-100">{assetMap.get(rejectTarget?.asset_id)?.asset_code}</strong> akan
            ditolak.
          </p>
          <Field label="Alasan Penolakan (wajib)" htmlFor="reject_reason">
            <Textarea
              id="reject_reason"
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="mis. Jadwal bentrok dengan acara kantor"
              required
            />
          </Field>
          {rejectError && (
            <p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm font-medium text-red-300">
              {rejectError}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setRejectTarget(null)}>
              Batal
            </Button>
            <Button type="submit" variant="danger">
              Tolak Permohonan
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal pengembalian aset */}
      <Modal open={!!returnTarget} onClose={() => setReturnTarget(null)} title="Kembalikan Aset">
        <form onSubmit={submitReturn} className="space-y-4">
          <p className="text-sm text-slate-400">
            Aset <strong className="text-slate-100">{assetMap.get(returnTarget?.asset_id)?.asset_code}</strong> —{' '}
            {assetMap.get(returnTarget?.asset_id)?.asset_name} akan dikembalikan. Laporkan kondisi fisiknya,
            admin akan memverifikasi sebelum aset tersedia lagi.
          </p>
          <Field label="Kondisi Aset" htmlFor="return_condition">
            <Select
              id="return_condition"
              value={returnForm.condition}
              onChange={(e) => setReturnForm({ ...returnForm, condition: e.target.value })}
            >
              <option value="baik">Baik</option>
              <option value="rusak">Rusak</option>
            </Select>
          </Field>
          {returnForm.condition === 'rusak' && (
            <Field label="Deskripsi Kerusakan (wajib)" htmlFor="damage_description">
              <Textarea
                id="damage_description"
                value={returnForm.damage_description}
                onChange={(e) => setReturnForm({ ...returnForm, damage_description: e.target.value })}
                placeholder="mis. Layar retak di pojok kanan, keyboard tombol spasi macet"
                required
              />
            </Field>
          )}
          {returnError && (
            <p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm font-medium text-red-300">
              {returnError}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setReturnTarget(null)}>
              Batal
            </Button>
            <Button type="submit" disabled={returning}>
              {returning ? 'Mencatat...' : 'Kembalikan Aset'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal verifikasi pengembalian (admin) */}
      <Modal open={!!verifyTarget} onClose={() => setVerifyTarget(null)} title="Verifikasi Pengembalian">
        <form onSubmit={submitVerify} className="space-y-4">
          <div className="rounded-xl border border-white/[0.08] bg-white/[0.03] px-4 py-3 text-sm text-slate-300">
            <p>
              Aset <strong className="text-slate-100">{assetMap.get(verifyTarget?.asset_id)?.asset_code}</strong> dikembalikan
              oleh <strong className="text-slate-100">{verifyTarget?.requester_name}</strong>
              {verifyTarget?.returned_at ? ` pada ${formatDateTime(verifyTarget.returned_at)}` : ''}.
            </p>
            <p className="mt-1">
              Kondisi dilaporkan: <strong className="text-slate-100">{verifyTarget?.return_condition}</strong>
              {verifyTarget?.damage_description ? ` — ${verifyTarget.damage_description}` : ''}
            </p>
          </div>
          <Field label="Hasil Pemeriksaan Admin" htmlFor="verify_result">
            <Select
              id="verify_result"
              value={verifyForm.result}
              onChange={(e) => setVerifyForm({ ...verifyForm, result: e.target.value })}
            >
              <option value="baik">Baik — aset kembali tersedia</option>
              <option value="rusak">Rusak — aset masuk riwayat kerusakan</option>
            </Select>
          </Field>
          <Field label="Catatan (opsional)" htmlFor="verify_note">
            <Textarea
              id="verify_note"
              value={verifyForm.note}
              onChange={(e) => setVerifyForm({ ...verifyForm, note: e.target.value })}
              placeholder="mis. Sudah dicek, fungsi normal"
            />
          </Field>
          {verifyError && (
            <p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm font-medium text-red-300">
              {verifyError}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setVerifyTarget(null)}>
              Batal
            </Button>
            <Button type="submit" disabled={verifying}>
              {verifying ? 'Memverifikasi...' : 'Simpan Verifikasi'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
