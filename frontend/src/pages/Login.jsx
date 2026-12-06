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
  const nodes = [
    [1190, 110], [1050, 250], [1270, 300], [1130, 175], [1330, 150],
    [1210, 520], [1090, 645], [1250, 725], [1310, 705], [1160, 825],
    [1030, 785], [1350, 425], [1085, 135], [985, 825], [1360, 620],
    [1230, 800], [1190, 250], [1270, 175], [1090, 770], [905, 785],
  ]
  const stars = [
    [1010, 90], [1150, 330], [1300, 90], [1400, 220], [1080, 430],
    [1240, 470], [1380, 780], [1180, 870], [960, 660], [1420, 860],
    [1120, 60], [1290, 560], [1040, 840], [1360, 150], [1210, 210],
  ]
  return (
    <svg
      className="pointer-events-none absolute inset-y-0 right-0 h-full w-[72%] opacity-70 [mask-image:linear-gradient(to_left,black_55%,transparent)]"
      viewBox="0 0 1440 900"
      preserveAspectRatio="xMaxYMid slice"
      aria-hidden
    >
      <g fill="none" stroke="#2dd4bf" strokeWidth="1.2" strokeOpacity="0.22">
        {traces.map((d) => (
          <path key={d} d={d} />
        ))}
      </g>
      <g fill="#2dd4bf">
        {nodes.map(([cx, cy], i) => (
          <circle key={`n-${i}`} cx={cx} cy={cy} r="3.2" fillOpacity="0.5" />
        ))}
        {stars.map(([cx, cy], i) => (
          <circle key={`s-${i}`} cx={cx} cy={cy} r="1.8" fillOpacity="0.65" />
        ))}
      </g>
      <g fill="none" stroke="#2dd4bf" strokeOpacity="0.45">
        <circle cx="1190" cy="250" r="7" />
        <circle cx="1250" cy="605" r="7" />
        <circle cx="1085" cy="240" r="6" />
      </g>
    </svg>
  )
}

// Ilustrasi chip RFID dengan cincin gelombang bercahaya.
function RfidIllustration() {
  return (
    <div className="relative mt-14 flex h-80 w-80 items-center justify-center" aria-hidden>
      <div className="absolute h-72 w-72 rounded-full bg-teal-400/15 blur-3xl" />
      <span className="absolute h-80 w-80 rounded-full border border-teal-300/15 bg-teal-400/[0.03]" />
      <span className="absolute h-64 w-64 rounded-full border border-teal-300/20 bg-teal-400/[0.04]" />
      <span className="absolute h-48 w-48 rounded-full border border-teal-300/25 bg-teal-400/[0.05]" />
      <span className="absolute h-36 w-36 rounded-full border border-teal-300/30 bg-teal-400/[0.07]" />
      <span className="absolute h-40 w-40 rounded-full border border-teal-300/40 motion-safe:animate-ping motion-safe:[animation-duration:3.5s]" />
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
    <div className="relative min-h-screen overflow-hidden bg-[#04070f] text-slate-100">
      {/* Latar: pola sirkuit + cahaya lembut */}
      <CircuitBackground />
      <div className="pointer-events-none absolute -left-40 top-1/3 h-[28rem] w-[28rem] rounded-full bg-teal-500/10 blur-3xl" aria-hidden />
      <div className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-cyan-500/10 blur-3xl" aria-hidden />

      {/* Logo pojok kiri atas */}
      <header className="absolute left-0 top-0 z-10 p-6 lg:p-10">
        <img src={logo} alt="SmartTrack - Keamanan Aset RFID" className="h-12 w-auto lg:h-14" />
      </header>

      <div className="relative mx-auto grid min-h-screen w-full max-w-7xl lg:grid-cols-2">
        {/* Kiri: judul + ilustrasi RFID (desktop) */}
        <section className="hidden flex-col justify-center px-10 lg:flex">
          <h1 className="max-w-lg text-5xl font-bold leading-[1.12] tracking-tight">
            Pantau lebih cerdas. Kelola lebih efisien.
          </h1>
          <p className="mt-4 max-w-md text-base leading-relaxed text-slate-400">
            Setiap aset yang melewati gerbang terbaca lewat RFID dan tercatat otomatis.
          </p>
          <RfidIllustration />
        </section>

        {/* Kanan: kartu login kaca */}
        <section className="flex items-center justify-center px-4 pb-12 pt-28 sm:px-8 lg:py-10">
          <div className="w-full max-w-md rounded-3xl border border-white/10 bg-white/[0.04] p-7 shadow-2xl shadow-black/50 backdrop-blur-xl sm:p-9">
            <h2 className="text-2xl font-bold tracking-tight">Selamat datang kembali</h2>
            <p className="mt-1.5 text-sm text-slate-400">
              Masuk untuk membuka dashboard.
            </p>

            <form onSubmit={submit} className="mt-8 space-y-5">
              <div>
                <label htmlFor="username" className="mb-2 block text-sm font-medium text-slate-200">
                  Username
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" aria-hidden />
                  <input
                    id="username"
                    type="text"
                    autoComplete="username"
                    placeholder="mis. admin"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    required
                    className="w-full rounded-xl border border-white/10 bg-slate-950/60 py-3 pl-11 pr-3.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-teal-400/60 focus:outline-none focus:ring-2 focus:ring-teal-400/25"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="password" className="mb-2 block text-sm font-medium text-slate-200">
                  Password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" aria-hidden />
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    className="w-full rounded-xl border border-white/10 bg-slate-950/60 py-3 pl-11 pr-11 text-sm text-slate-100 placeholder:text-slate-500 focus:border-teal-400/60 focus:outline-none focus:ring-2 focus:ring-teal-400/25"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-slate-400 hover:bg-white/10 hover:text-slate-200"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" aria-hidden /> : <Eye className="h-4 w-4" aria-hidden />}
                  </button>
                </div>
              </div>

              {error && (
                <p role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-sm font-medium text-red-300">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={busy}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-teal-300 to-cyan-500 px-4 py-3.5 text-sm font-semibold text-slate-950 shadow-lg shadow-teal-500/20 transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-300 disabled:cursor-not-allowed disabled:opacity-60"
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
