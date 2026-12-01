import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { ShieldCheck } from 'lucide-react'
import toast from 'react-hot-toast'
import { useAuth } from '../context/AuthContext.jsx'
import { apiErrorMessage } from '../services/api.js'
import Button from '../components/ui/Button.jsx'
import { Field, TextInput } from '../components/ui/Form.jsx'

const DEMO_ACCOUNTS = [
  { role: 'Admin', name: 'Andi Pratama', email: 'admin@smarttrack.id', password: 'admin123' },
  { role: 'Pemohon', name: 'Budi Santoso', email: 'pemohon@smarttrack.id', password: 'pemohon123' },
]

export default function Login() {
  const { login, isAuthenticated } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  if (isAuthenticated) return <Navigate to="/dashboard" replace />

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      const user = await login(email.trim(), password)
      toast.success(`Selamat datang, ${user.name}.`)
      navigate('/dashboard', { replace: true })
    } catch (err) {
      setError(apiErrorMessage(err, 'Email atau password salah.'))
    } finally {
      setBusy(false)
    }
  }

  const fillDemo = (account) => {
    setEmail(account.email)
    setPassword(account.password)
    setError('')
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100 px-4 py-8">
      <div className="w-full max-w-md">
        <div className="mb-6 flex flex-col items-center text-center">
          <span className="rounded-xl bg-teal-700 p-3 text-white">
            <ShieldCheck className="h-7 w-7" aria-hidden />
          </span>
          <h1 className="mt-4 text-2xl font-bold text-slate-900">SmartTrack</h1>
          <p className="mt-1 text-sm text-slate-500">Dashboard Keamanan Aset Berbasis RFID</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">Masuk</h2>
          <p className="mt-0.5 text-sm text-slate-500">Masuk dengan akun demo di bawah ini.</p>

          <form onSubmit={submit} className="mt-5 space-y-4">
            <Field label="Email" htmlFor="email">
              <TextInput
                id="email"
                type="email"
                autoComplete="email"
                placeholder="nama@smarttrack.id"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </Field>
            <Field label="Password" htmlFor="password">
              <TextInput
                id="password"
                type="password"
                autoComplete="current-password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </Field>
            {error && (
              <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm font-medium text-red-700">
                {error}
              </p>
            )}
            <Button type="submit" className="w-full" disabled={busy}>
              {busy ? 'Memeriksa...' : 'Masuk'}
            </Button>
          </form>

          <div className="mt-6 border-t border-slate-200 pt-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Akun demo</p>
            <div className="mt-2 space-y-2">
              {DEMO_ACCOUNTS.map((account) => (
                <button
                  key={account.email}
                  type="button"
                  onClick={() => fillDemo(account)}
                  className="flex w-full items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-left text-sm transition-colors hover:border-teal-600 hover:bg-teal-50"
                >
                  <span>
                    <span className="font-semibold text-slate-900">{account.role}</span>
                    <span className="text-slate-500"> — {account.name}</span>
                    <span className="block font-mono text-xs text-slate-500">
                      {account.email} / {account.password}
                    </span>
                  </span>
                  <span className="shrink-0 text-xs font-medium text-teal-700">Isi otomatis</span>
                </button>
              ))}
            </div>
            <p className="mt-3 text-xs text-slate-400">
              Mode demo memakai token palsu dan data mock di memori (tanpa backend).
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
