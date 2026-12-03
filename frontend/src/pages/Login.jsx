import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import {
  Eye,
  EyeOff,
  Fingerprint,
  Loader2,
  Lock,
  Mail,
  Nfc,
} from 'lucide-react'
import toast from 'react-hot-toast'
import { useAuth } from '../context/AuthContext.jsx'
import { apiErrorMessage } from '../services/api.js'

export default function Login() {
  const { login, isAuthenticated } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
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

  return (
    <div className="relative min-h-screen overflow-hidden bg-slate-950 text-slate-100">
      {/* Cahaya lembut di latar */}
      <div className="pointer-events-none absolute -top-32 left-1/4 h-96 w-96 rounded-full bg-teal-500/10 blur-3xl" aria-hidden />

      <div className="relative mx-auto grid min-h-screen w-full max-w-6xl lg:grid-cols-[1.05fr_1fr]">
        {/* Panel kiri: branding + radar RFID (desktop) */}
        <section className="hidden flex-col justify-between p-10 lg:flex">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-500 text-slate-950">
              <Nfc className="h-6 w-6" aria-hidden />
            </span>
            <div>
              <p className="text-lg font-bold tracking-tight">SmartTrack</p>
              <p className="text-xs font-medium uppercase tracking-[0.18em] text-teal-300/90">
                RFID Asset Security
              </p>
            </div>
          </div>

          <div>
            <h1 className="max-w-md text-4xl font-bold leading-tight tracking-tight">
              Gerbang aset terpantau real-time.
            </h1>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-slate-400">
              Setiap aset yang melewati gerbang terbaca lewat RFID dan tercatat otomatis.
            </p>

            {/* Radar RFID — tenang: hanya sapuan yang berputar pelan */}
            <div className="relative mx-auto mt-12 flex h-60 w-60 items-center justify-center">
              <span className="absolute inset-0 rounded-full border border-slate-800" aria-hidden />
              <span className="absolute inset-10 rounded-full border border-slate-800" aria-hidden />
              <span
                className="animate-radar-sweep absolute inset-0 rounded-full bg-[conic-gradient(from_0deg,rgba(45,212,191,0.22),transparent_70deg)]"
                aria-hidden
              />
              <span className="relative flex h-20 w-20 items-center justify-center rounded-2xl border border-teal-400/30 bg-slate-900">
                <Nfc className="h-10 w-10 text-teal-300" aria-hidden />
              </span>
            </div>
          </div>

          <p className="text-xs text-slate-500">ESP32 · MFRC522 · Express · MySQL</p>
        </section>

        {/* Panel kanan: form masuk */}
        <section className="flex items-center justify-center px-4 py-10 sm:px-8">
          <div className="w-full max-w-md">
            {/* Brand ringkas (mobile) */}
            <div className="mb-8 flex flex-col items-center text-center lg:hidden">
              <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-teal-500 text-slate-950">
                <Nfc className="h-6 w-6" aria-hidden />
              </span>
              <p className="mt-3 text-xl font-bold tracking-tight">SmartTrack</p>
              <p className="text-xs font-medium uppercase tracking-[0.18em] text-teal-300/90">
                RFID Asset Security
              </p>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 shadow-2xl shadow-black/40 backdrop-blur sm:p-8">
              <h2 className="text-2xl font-bold tracking-tight">Selamat datang kembali</h2>
              <p className="mt-1 text-sm text-slate-400">
                Masuk untuk membuka dashboard.
              </p>

              <form onSubmit={submit} className="mt-6 space-y-4">
                <div>
                  <label htmlFor="email" className="mb-1.5 block text-sm font-medium text-slate-300">
                    Email
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" aria-hidden />
                    <input
                      id="email"
                      type="email"
                      autoComplete="email"
                      placeholder="nama@smarttrack.id"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                      className="w-full rounded-lg border border-slate-700 bg-slate-900 py-2.5 pl-10 pr-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-teal-400 focus:outline-none focus:ring-2 focus:ring-teal-400/30"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="password" className="mb-1.5 block text-sm font-medium text-slate-300">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" aria-hidden />
                    <input
                      id="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      placeholder="••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      className="w-full rounded-lg border border-slate-700 bg-slate-900 py-2.5 pl-10 pr-10 text-sm text-slate-100 placeholder:text-slate-500 focus:border-teal-400 focus:outline-none focus:ring-2 focus:ring-teal-400/30"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                      className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-200"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" aria-hidden /> : <Eye className="h-4 w-4" aria-hidden />}
                    </button>
                  </div>
                </div>

                {error && (
                  <p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm font-medium text-red-300">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={busy}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-teal-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-teal-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-300 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {busy ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Memeriksa...
                    </>
                  ) : (
                    <>
                      <Fingerprint className="h-4 w-4" aria-hidden /> Masuk ke Dashboard
                    </>
                  )}
                </button>
              </form>
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}
