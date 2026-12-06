/* eslint-disable react-hooks/set-state-in-effect -- fetch data saat mount adalah pola standar aplikasi ini; efek hanya memanggil fungsi async */
import { useEffect, useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import toast from 'react-hot-toast'
import { usersService } from '../services/index.js'
import { apiErrorMessage } from '../services/api.js'
import { formatDateTime } from '../lib/format.js'
import PageHeader from '../components/ui/PageHeader.jsx'
import Button from '../components/ui/Button.jsx'
import Modal from '../components/ui/Modal.jsx'
import { Field, Select, TextInput } from '../components/ui/Form.jsx'
import { RoleBadge } from '../components/ui/Badge.jsx'
import { EmptyState, ErrorState, Spinner, TableShell } from '../components/ui/Table.jsx'

export default function Users() {
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [formOpen, setFormOpen] = useState(false)
  const [username, setUsername] = useState('')
  const [name, setName] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState('user')
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)
  const [deletingId, setDeletingId] = useState(null)

  const load = async (showLoading = true) => {
    if (showLoading) setLoading(true)
    setError(null)
    try {
      setRows(await usersService.listUsers())
    } catch (e) {
      setError(e)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  const resetForm = () => {
    setUsername('')
    setName('')
    setPassword('')
    setRole('user')
    setFormError('')
  }

  const submit = async (e) => {
    e.preventDefault()
    setFormError('')
    setSaving(true)
    try {
      await usersService.createUser({
        name: name.trim(),
        username: username.trim(),
        password,
        role,
      })
      toast.success(`User ${username.trim()} berhasil ditambahkan.`)
      setFormOpen(false)
      resetForm()
      load()
    } catch (err) {
      setFormError(apiErrorMessage(err, 'Gagal menambahkan user.'))
    } finally {
      setSaving(false)
    }
  }

  const remove = async (user) => {
    if (!window.confirm(`Hapus user ${user.username} (${user.name})?`)) return
    setDeletingId(user.id)
    try {
      await usersService.deleteUser(user.id)
      toast.success(`User ${user.username} dihapus.`)
      load(false)
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Gagal menghapus user.'))
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <div>
      <PageHeader
        title="Manajemen User"
        description="Akun yang bisa masuk ke SmartTrack. Login memakai username, bukan email."
        actions={
          <Button
            onClick={() => {
              resetForm()
              setFormOpen(true)
            }}
          >
            <Plus className="h-4 w-4" /> Tambah User
          </Button>
        }
      />

      {loading ? (
        <Spinner label="Memuat user..." />
      ) : error ? (
        <ErrorState message={error.message} onRetry={load} />
      ) : rows.length === 0 ? (
        <div className="card-lift rounded-2xl border border-white/[0.06] bg-card">
          <EmptyState title="Belum ada user" description="Tambahkan user pertama untuk memberi akses." />
        </div>
      ) : (
        <TableShell>
          <thead>
            <tr className="border-b border-white/[0.06] text-left text-[11px] uppercase tracking-wider text-slate-500">
              <th className="px-4 py-3 font-medium">Username</th>
              <th className="px-4 py-3 font-medium">Nama</th>
              <th className="px-4 py-3 font-medium">Peran</th>
              <th className="px-4 py-3 font-medium">Dibuat</th>
              <th className="px-4 py-3 font-medium">Aksi</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((user) => (
              <tr key={user.id} className="border-b border-white/[0.04] transition-colors last:border-0 hover:bg-white/[0.02]">
                <td className="whitespace-nowrap px-4 py-3 font-medium text-slate-100">{user.username}</td>
                <td className="px-4 py-3 text-slate-300">{user.name}</td>
                <td className="px-4 py-3">
                  <RoleBadge role={user.role === 'user' ? 'pemohon' : user.role} />
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-slate-400">
                  {user.created_at ? formatDateTime(user.created_at) : '-'}
                </td>
                <td className="whitespace-nowrap px-4 py-3">
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() => remove(user)}
                    disabled={deletingId === user.id}
                  >
                    <Trash2 className="h-4 w-4" /> Hapus
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </TableShell>
      )}

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title="Tambah User">
        <form onSubmit={submit} className="space-y-4">
          <Field label="Username" htmlFor="username" hint="Dipakai untuk login. Huruf, angka, titik, dan strip saja.">
            <TextInput
              id="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="mis. tiara"
              required
            />
          </Field>
          <Field label="Nama" htmlFor="name">
            <TextInput
              id="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="mis. Tiara"
              required
            />
          </Field>
          <Field label="Password" htmlFor="password">
            <TextInput
              id="password"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimal 6 karakter"
              required
            />
          </Field>
          <Field label="Peran" htmlFor="role">
            <Select id="role" value={role} onChange={(e) => setRole(e.target.value)}>
              <option value="user">Pemohon</option>
              <option value="admin">Admin</option>
            </Select>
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
              {saving ? 'Menambahkan...' : 'Tambah User'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
