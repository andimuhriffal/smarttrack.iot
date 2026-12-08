import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import {
  Eye,
  EyeOff,
  Fingerprint,
  Loader2,
  Lock,
  Nfc,
  User,
} from 'lucide-react'
import toast from 'react-hot-toast'
import { useAuth } from '../context/AuthContext.jsx'
import { apiErrorMessage } from '../services/api.js'
import logo from '../assets/logo.png'

// Pola sirkuit dekoratif di latar (kanan + bawah), memudar ke kiri.
function CircuitBackground() {
  const traces = [
    'M1440 110 H1190 V250 H1050',
    'M1440 300 H1270 V175 H1130',
    'M1330 0 V150 H1190',
    'M1440 520 H1210 V645 H1090 V770',
    'M1110 900 V725 H1250 V605',
    'M1440 705 H1310 V825 H1160',
    'M905 900 V785 H1030',
    'M1440 425 H1350 V340',
    'M975 135 H1085 V240',
    'M855 825 H985 V900',
    'M1440 620 H1360 V540',
    'M1230 900 V800 H1350',
  ]
  return (
    <svg
      className="pointer-events-none absolute inset-y-0 right-0 h-full w-[72%] opacity-70 [mask-image:linear-gradient(to_left,black_55%,transparent)]"
      viewBox="0 0 1440 900"
      preserveAspectRatio="xMaxYMid slice"
      aria-hidden
    >
      <g fill="none" stroke="#29c2cf" strokeWidth="1.2" strokeOpacity="0.16">
        {traces.map((d) => (
          <path key={d} d={d} />
        ))}
      </g>
      <g fill="none" stroke="#29c2cf" strokeWidth="1.7" strokeOpacity="0.58">
        {traces.map((d, i) => (
          <path
            key={`flow-${i}`}
            d={d}
            className="login-circuit-trace"
            style={{ animationDelay: `${-(i % 6) * 0.7}s` }}
          />
        ))}
      </g>
    </svg>
  )
}

// Ilustrasi chip RFID dengan cincin gelombang bercahaya.
function RfidIllustration() {
  return (
    <div className="relative mt-14 flex h-96 w-96 items-center justify-center" aria-hidden>
      <div className="absolute h-80 w-80 rounded-full bg-teal-400/30 blur-3xl" />
      <span className="absolute h-96 w-96 rounded-full border-4 border-teal-300/45 bg-teal-400/[0.06]" />
      <span className="absolute h-80 w-80 rounded-full border-4 border-teal-300/55 bg-teal-400/[0.08]" />
      <span className="absolute h-64 w-64 rounded-full border-4 border-teal-300/65 bg-teal-400/[0.1]" />
      <span className="absolute h-48 w-48 rounded-full border-4 border-teal-300/70 bg-teal-400/[0.12]" />
      <span className="absolute h-56 w-56 rounded-full border-4 border-teal-300/90 shadow-[0_0_32px_rgba(45,212,191,0.45)] motion-safe:animate-ping motion-safe:[animation-duration:3.2s]" />
      <span className="absolute h-56 w-56 rounded-full border-4 border-teal-300/85 shadow-[0_0_32px_rgba(45,212,191,0.4)] motion-safe:animate-ping motion-safe:[animation-duration:3.2s] motion-safe:[animation-delay:1.6s]" />
      <div className="relative flex h-40 w-32 -rotate-12 flex-col items-center justify-center gap-2 rounded-[1.4rem] border border-teal-300/40 bg-gradient-to-br from-slate-800 to-slate-950 shadow-[0_24px_60px_rgba(45,212,191,0.28)]">
        <div className="pointer-events-none absolute inset-2.5 rounded-[1.1rem] border border-teal-300/25" />
        <span className="h-2.5 w-2.5 rounded-full bg-teal-300 shadow-[0_0_14px_rgba(45,212,191,0.95)]" />
        <Nfc className="h-9 w-9 text-teal-200" />
        <span className="text-base font-extrabold tracking-[0.35em] text-slate-50">RFID</span>
      </div>
    </div>
  )
}

export default function Login() {
  const { login, isAuthenticated } = useAuth()
  const navigate = useNavigate()
  const [username, setUsername] = useState('')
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
      const user = await login(username.trim(), password)
      toast.success(`Selamat datang, ${user.name}.`)
      navigate('/dashboard', { replace: true })
    } catch (err) {
      setError(apiErrorMessage(err, 'Username atau password salah.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#e5e7eb] text-[#172033]">
      {/* Latar: pola sirkuit + cahaya lembut */}
      <CircuitBackground />
      <div className="pointer-events-none absolute -left-40 top-1/3 h-[28rem] w-[28rem] rounded-full bg-[#29c2cf]/10 blur-3xl" aria-hidden />
      <div className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-[#29c2cf]/[0.08] blur-3xl" aria-hidden />

      {/* Logo pojok kiri atas */}
      <header className="absolute left-0 top-0 z-10 p-6 lg:p-10">
        <div className="rounded-xl bg-[#0b1f3a] px-3 py-2 shadow-sm">
          <img src={logo} alt="SmartTrack - Keamanan Aset RFID" className="h-10 w-auto lg:h-12" />
        </div>
      </header>

      <div className="relative mx-auto grid min-h-screen w-full max-w-7xl lg:grid-cols-2">
        {/* Kiri: judul + ilustrasi RFID (desktop) */}
        <section className="hidden flex-col justify-center px-10 lg:flex">
          <h1 className="max-w-lg text-5xl font-bold leading-[1.12] tracking-tight text-[#14213d]">
            Pantau lebih cerdas. Kelola lebih efisien.
          </h1>
          <p className="mt-4 max-w-md text-base leading-relaxed text-[#64748b]">
            Setiap aset yang melewati gerbang terbaca lewat RFID dan tercatat otomatis.
          </p>
          <RfidIllustration />
        </section>

        {/* Kanan: kartu login kaca */}
        <section className="flex items-center justify-center px-4 pb-12 pt-28 sm:px-8 lg:py-10">
          <div className="w-full max-w-md rounded-3xl border border-white/70 bg-white/30 p-7 shadow-[0_24px_70px_rgba(15,35,65,.14)] backdrop-blur-xl sm:p-9">
            <h2 className="text-2xl font-bold tracking-tight text-[#172033]">Selamat datang kembali</h2>
            <p className="mt-1.5 text-sm text-[#526176]">
              Masuk untuk membuka dashboard.
            </p>

            <form onSubmit={submit} className="mt-8 space-y-5">
              <div>
                <label htmlFor="username" className="mb-2 block text-sm font-medium text-[#304058]">
                  Username
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#74839a]" aria-hidden />
                  <input
                    id="username"
                    type="text"
                    autoComplete="username"
                    placeholder="mis. admin"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    required
                    className="w-full rounded-xl border border-slate-300/70 bg-white/40 py-3 pl-11 pr-3.5 text-sm text-[#243247] placeholder:text-[#77859a] transition focus:border-[#29c2cf] focus:bg-white/60 focus:outline-none focus:ring-4 focus:ring-[#29c2cf]/20"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="password" className="mb-2 block text-sm font-medium text-[#304058]">
                  Password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#74839a]" aria-hidden />
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    className="w-full rounded-xl border border-slate-300/70 bg-white/40 py-3 pl-11 pr-11 text-sm text-[#243247] placeholder:text-[#77859a] transition focus:border-[#29c2cf] focus:bg-white/60 focus:outline-none focus:ring-4 focus:ring-[#29c2cf]/20"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-[#68758a] hover:bg-slate-200/50 hover:text-[#172033]"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" aria-hidden /> : <Eye className="h-4 w-4" aria-hidden />}
                  </button>
                </div>
              </div>

              {error && (
                <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-700">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={busy}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#36d7c3] to-[#238fc2] px-4 py-3.5 text-sm font-semibold text-[#06252b] shadow-lg shadow-cyan-500/25 transition hover:brightness-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#29c2cf] disabled:cursor-not-allowed disabled:opacity-60"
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
        </section>
      </div>
    </div>
  )
}
