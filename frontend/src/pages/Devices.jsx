/* eslint-disable react-hooks/set-state-in-effect -- fetch data saat mount / saat filter berubah adalah pola standar aplikasi ini; efek hanya memanggil fungsi async */
import { useEffect, useState } from 'react'
import { Check, Copy, KeyRound, Plus } from 'lucide-react'
import toast from 'react-hot-toast'
import { devicesService } from '../services/index.js'
import { apiErrorMessage } from '../services/api.js'
import { formatDateTime } from '../lib/format.js'
import PageHeader from '../components/ui/PageHeader.jsx'
import Button from '../components/ui/Button.jsx'
import Modal from '../components/ui/Modal.jsx'
import { Field, TextInput } from '../components/ui/Form.jsx'
import { EmptyState, ErrorState, Spinner, TableShell } from '../components/ui/Table.jsx'

export default function Devices() {
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [formOpen, setFormOpen] = useState(false)
  const [code, setCode] = useState('')
  const [location, setLocation] = useState('')
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)
  const [newKey, setNewKey] = useState(null) // { device, apiKey } — hanya hidup sampai modal ditutup
  const [copied, setCopied] = useState(false)

  const load = async (showLoading = true) => {
    if (showLoading) setLoading(true)
    setError(null)
    try {
      setRows(await devicesService.listDevices())
    } catch (e) {
      setError(e)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
    // Perbarui status perangkat tiap 5 detik supaya alat yang mati
    // langsung tampil Offline tanpa perlu refresh halaman.
    const id = setInterval(() => load(false), 5000)
    return () => clearInterval(id)
  }, [])

  const submit = async (e) => {
    e.preventDefault()
    setFormError('')
    setSaving(true)
    try {
      const result = await devicesService.createDevice({ device_code: code.trim(), location: location.trim() })
      setNewKey(result)
      setFormOpen(false)
      setCode('')
      setLocation('')
      load()
    } catch (err) {
      setFormError(apiErrorMessage(err, 'Gagal mendaftarkan perangkat.'))
    } finally {
      setSaving(false)
    }
  }

  const copyKey = async () => {
    try {
      await navigator.clipboard.writeText(newKey.apiKey)
      setCopied(true)
      toast.success('API key disalin.')
      setTimeout(() => setCopied(false), 2000)
    } catch {
      toast.error('Gagal menyalin — salin manual dari kolom di bawah.')
    }
  }

  // Menutup modal API key berarti key tidak bisa dilihat lagi.
  const closeKeyModal = () => {
    setNewKey(null)
    setCopied(false)
  }

  return (
    <div>
      <PageHeader
        title="Manajemen Perangkat"
        description="Reader RFID di pintu. API key perangkat hanya ditampilkan sekali saat perangkat dibuat."
        actions={
          <Button onClick={() => setFormOpen(true)}>
            <Plus className="h-4 w-4" /> Daftarkan Perangkat
          </Button>
        }
      />

      {loading ? (
        <Spinner label="Memuat perangkat..." />
      ) : error ? (
        <ErrorState message={error.message} onRetry={load} />
      ) : rows.length === 0 ? (
        <div className="card-lift rounded-2xl border border-white/[0.06] bg-card">
          <EmptyState title="Belum ada perangkat" description="Daftarkan reader pertama (mis. Pintu Utama) untuk mulai." />
        </div>
      ) : (
        <TableShell>
          <thead>
            <tr className="border-b border-white/[0.06] text-left text-[11px] uppercase tracking-wider text-slate-500">
              <th className="px-4 py-3 font-medium">Kode</th>
              <th className="px-4 py-3 font-medium">Lokasi</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Terakhir Terlihat</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((device) => (
              <tr key={device.id} className="border-b border-white/[0.04] transition-colors last:border-0 hover:bg-white/[0.02]">
                <td className="whitespace-nowrap px-4 py-3 font-medium text-slate-100">{device.device_code}</td>
                <td className="px-4 py-3 text-slate-300">{device.location}</td>
                <td className="px-4 py-3">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${
                      device.device_status === 'online'
                        ? 'bg-emerald-500/15 text-emerald-300 ring-emerald-500/30'
                        : 'bg-zinc-500/20 text-zinc-300 ring-zinc-500/30'
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${device.device_status === 'online' ? 'bg-emerald-500' : 'bg-zinc-400'}`}
                    />
                    {device.device_status === 'online' ? 'Online' : 'Offline'}
                  </span>
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-slate-400">
                  {device.last_seen ? formatDateTime(device.last_seen) : 'Belum pernah'}
                </td>
              </tr>
            ))}
          </tbody>
        </TableShell>
      )}

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title="Daftarkan Perangkat">
        <form onSubmit={submit} className="space-y-4">
          <Field label="Kode Perangkat" htmlFor="device_code">
            <TextInput
              id="device_code"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="mis. DEV-GATE-03"
              required
            />
          </Field>
          <Field label="Lokasi" htmlFor="location" hint="Nama pintu / lokasi reader, mis. Pintu Samping.">
            <TextInput
              id="location"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="mis. Pintu Samping"
              required
            />
          </Field>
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
              {saving ? 'Mendaftarkan...' : 'Daftarkan'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* API key — tampil SEKALI saja */}
      <Modal open={!!newKey} onClose={closeKeyModal} title="Perangkat berhasil didaftarkan">
        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-lg bg-amber-500/10 px-4 py-3 text-sm text-amber-300 ring-1 ring-inset ring-amber-500/30">
            <KeyRound className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            <p>
              <strong>Simpan API key ini sekarang.</strong> Key hanya ditampilkan sekali dan tidak bisa
              dilihat lagi setelah jendela ini ditutup. Perangkat memakai key ini di header{' '}
              <code className="rounded bg-amber-500/15 px-1 font-mono text-xs">X-Device-Key</code>.
            </p>
          </div>
          <div>
            <p className="text-sm font-medium text-slate-300">
              Perangkat: <span className="font-semibold text-slate-100">{newKey?.device.device_code}</span> (
              {newKey?.device.location})
            </p>
            <div className="mt-2 flex items-center gap-2">
              <code className="flex-1 break-all rounded-xl border border-white/[0.08] bg-ink px-3 py-2 font-mono text-xs text-slate-100">
                {newKey?.apiKey}
              </code>
              <Button variant="secondary" size="sm" onClick={copyKey}>
                {copied ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
                {copied ? 'Disalin' : 'Salin'}
              </Button>
            </div>
          </div>
          <div className="flex justify-end">
            <Button onClick={closeKeyModal}>Saya sudah menyalinnya</Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
