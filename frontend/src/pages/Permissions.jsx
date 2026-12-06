/* eslint-disable react-hooks/set-state-in-effect -- fetch data saat mount / saat filter berubah adalah pola standar aplikasi ini; efek hanya memanggil fungsi async */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Check, Plus, X } from 'lucide-react'
import toast from 'react-hot-toast'
import { useAuth } from '../context/AuthContext.jsx'
import { assetsService, permissionsService } from '../services/index.js'
import { apiErrorMessage } from '../services/api.js'
import { formatDateTime } from '../lib/format.js'
import { isPermissionActive } from '../lib/status.js'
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
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)

  const [approveTarget, setApproveTarget] = useState(null)
  const [rejectTarget, setRejectTarget] = useState(null)
  const [rejectReason, setRejectReason] = useState('')
  const [rejectError, setRejectError] = useState('')

  const assetMap = useMemo(() => {
    const map = new Map()
    assets.forEach((a) => map.set(a.id, a))
    return map
  }, [assets])

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [permRows, assetRows] = await Promise.all([
        permissionsService.listPermissions(),
        assetsService.listAssets({}),
      ])
      setRows(permRows)
      setAssets(assetRows)
    } catch (e) {
      setError(e)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  // Pemohon hanya melihat permohonannya sendiri; admin melihat semua.
  const visibleRows = useMemo(
    () => (isAdmin ? rows : rows.filter((p) => p.requested_by === user?.id)),
    [rows, isAdmin, user],
  )

  const submitForm = async (e) => {
    e.preventDefault()
    setFormError('')
    if (!form.asset_id) return setFormError('Pilih aset yang akan dibawa keluar.')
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
          <Button onClick={() => setFormOpen(true)}>
            <Plus className="h-4 w-4" /> Ajukan Izin
          </Button>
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
            action={<Button onClick={() => setFormOpen(true)}>Ajukan Izin</Button>}
          />
        </div>
      ) : (
        <TableShell>
          <thead>
            <tr className="border-b border-white/[0.06] text-left text-[11px] uppercase tracking-wider text-slate-500">
              <th className="px-4 py-3 font-medium">Aset</th>
              <th className="px-4 py-3 font-medium">Pemohon</th>
              <th className="px-4 py-3 font-medium">Alasan</th>
              <th className="px-4 py-3 font-medium">Masa Berlaku</th>
              <th className="px-4 py-3 font-medium">Status</th>
              {isAdmin && <th className="px-4 py-3 font-medium">Aksi</th>}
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
                  </td>
                  {isAdmin && (
                    <td className="whitespace-nowrap px-4 py-3">
                      {p.status === 'pending' ? (
                        <div className="flex items-center gap-1">
                          <Button variant="secondary" size="sm" onClick={() => setApproveTarget(p)} title="Setujui permohonan">
                            <Check className="h-4 w-4 text-emerald-400" /> Setujui
                          </Button>
                          <Button variant="secondary" size="sm" onClick={() => setRejectTarget(p)} title="Tolak permohonan">
                            <X className="h-4 w-4 text-red-400" /> Tolak
                          </Button>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">—</span>
                      )}
                    </td>
                  )}
                </tr>
              )
            })}
          </tbody>
        </TableShell>
      )}

      {/* Modal ajukan izin */}
      <Modal open={formOpen} onClose={() => setFormOpen(false)} title="Ajukan Izin Keluar Aset" wide>
        <form onSubmit={submitForm} className="space-y-4">
          <Field label="Aset" htmlFor="asset_id">
            <Select
              id="asset_id"
              value={form.asset_id}
              onChange={(e) => setForm({ ...form, asset_id: e.target.value })}
              required
            >
              <option value="">— Pilih aset —</option>
              {assets.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.asset_code} — {a.asset_name}
                </option>
              ))}
            </Select>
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
    </div>
  )
}
