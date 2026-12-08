import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  AlertTriangle,
  BellRing,
  Boxes,
  ClipboardCheck,
  Cpu,
  DoorOpen,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  Radar,
  Search,
  Settings,
  ShieldCheck,
  User,
  Users,
  X,
} from 'lucide-react'
import toast from 'react-hot-toast'
import { useAuth } from '../context/AuthContext.jsx'
import { dashboardService } from '../services/index.js'
import logo from '../assets/logo.png'

const NAV_GROUPS = [
  {
    label: 'Utama',
    items: [
      { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ['admin', 'pemohon'] },
      { to: '/assets', label: 'Manajemen Aset', icon: Boxes, roles: ['admin'] },
      { to: '/devices', label: 'Perangkat', icon: Cpu, roles: ['admin'] },
      { to: '/permissions', label: 'Manajemen Izin', icon: ClipboardCheck, roles: ['admin', 'pemohon'] },
    ],
  },
  {
    label: 'Ruangan',
    items: [
      {
        to: '/rooms',
        label: 'Ruangan',
        adminLabel: 'Manajemen Ruangan',
        userLabel: 'Ruangan & Permintaan',
        icon: DoorOpen,
        roles: ['admin', 'pemohon'],
      },
    ],
  },
  {
    label: 'Operasional',
    items: [
      { to: '/monitoring', label: 'Monitoring', icon: Radar, roles: ['admin', 'pemohon'] },
      { to: '/alarms', label: 'Alarm', icon: BellRing, roles: ['admin'], badge: 'alarms' },
      { to: '/reports', label: 'Laporan', icon: FileText, roles: ['admin'] },
      { to: '/damages', label: 'Riwayat Kerusakan', icon: AlertTriangle, roles: ['admin'] },
    ],
  },
  {
    label: 'Sistem',
    items: [
      { to: '/users', label: 'Manajemen User', icon: Users, roles: ['admin'] },
      { to: '/settings', label: 'Pengaturan', icon: Settings, roles: ['admin'] },
    ],
  },
]

const ALL_ITEMS = NAV_GROUPS.flatMap((g) => g.items)

function SidebarContent({ onNavigate, alarmCount }) {
  const { user } = useAuth()
  const groups = NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => item.roles.includes(user?.role)),
  })).filter((group) => group.items.length > 0)

  return (
    <div className="flex h-full flex-col border-r border-white/[0.06] bg-panel text-slate-200">
      <div className="px-5 pb-2 pt-6">
        <img src={logo} alt="SmartTrack - Keamanan Aset RFID" className="h-12 w-auto" />
      </div>
      <nav className="nice-scroll flex-1 overflow-y-auto px-3 pb-4" aria-label="Menu utama">
        {groups.map((group) => (
          <div key={group.label} className="mt-5 first:mt-3">
            <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">
              {group.label}
            </p>
            {group.items.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={onNavigate}
                className={({ isActive }) =>
                  `mb-0.5 flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200 ${
                    isActive
                      ? 'bg-teal-400/10 text-teal-300 ring-1 ring-inset ring-teal-400/20'
                      : 'text-slate-400 hover:bg-white/[0.04] hover:text-slate-100'
                  }`
                }
              >
                <item.icon className="h-[18px] w-[18px] shrink-0" aria-hidden />
                <span className="flex-1">{user?.role === 'admin' ? item.adminLabel || item.label : item.userLabel || item.label}</span>
                {item.badge === 'alarms' && alarmCount > 0 && (
                  <span className="rounded-md bg-red-500/15 px-1.5 py-0.5 text-[11px] font-semibold text-red-300 ring-1 ring-inset ring-red-500/25">
                    {alarmCount}
                  </span>
                )}
              </NavLink>
            ))}
          </div>
        ))}
      </nav>
      <div className="px-4 pb-5 pt-2">
        <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-3.5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-slate-200">Prototipe pelatihan</p>
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
            </span>
          </div>
          <p className="mt-0.5 text-[11px] text-slate-500">Terhubung ke backend API</p>
        </div>
      </div>
    </div>
  )
}

export default function Layout() {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [alarmCount, setAlarmCount] = useState(0)
  const [query, setQuery] = useState('')
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  // Badge alarm = pelanggaran hari ini (admin saja), diperbarui berkala.
  useEffect(() => {
    if (user?.role !== 'admin') return undefined
    let alive = true
    const fetchCount = async () => {
      try {
        const summary = await dashboardService.getSummary()
        if (alive) setAlarmCount(summary?.violationsToday ?? 0)
      } catch {
        // Diamkan: badge bukan fitur kritis.
      }
    }
    fetchCount()
    const id = setInterval(fetchCount, 15000)
    return () => {
      alive = false
      clearInterval(id)
    }
  }, [user?.role])

  const handleLogout = async () => {
    await logout()
    toast.success('Anda sudah keluar.')
    navigate('/login', { replace: true })
  }

  const handleSearch = (e) => {
    e.preventDefault()
    const q = query.trim()
    navigate(q ? `/monitoring?q=${encodeURIComponent(q)}` : '/monitoring')
  }

  const isAdmin = user?.role === 'admin'
  const pageItem = ALL_ITEMS.find((item) => item.to === location.pathname)
  const currentPage = pageItem
    ? isAdmin ? pageItem.adminLabel || pageItem.label : pageItem.userLabel || pageItem.label
    : 'Dashboard'

  return (
    <div className="flex h-screen overflow-hidden bg-ink">
      {/* Sidebar desktop */}
      <aside className="hidden w-64 shrink-0 lg:block">
        <SidebarContent alarmCount={alarmCount} />
      </aside>

      {/* Sidebar mobile (overlay) */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setSidebarOpen(false)} aria-hidden />
          <aside className="absolute inset-y-0 left-0 w-64">
            <SidebarContent onNavigate={() => setSidebarOpen(false)} alarmCount={alarmCount} />
          </aside>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Tutup menu"
            className="absolute right-3 top-3 rounded-xl border border-white/[0.08] bg-card p-2 text-slate-200 shadow-lg"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 shrink-0 items-center gap-3 border-b border-white/[0.06] bg-panel/80 px-4 backdrop-blur sm:px-6">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            aria-label="Buka menu"
            className="rounded-xl p-2 text-slate-400 transition-colors hover:bg-white/[0.05] hover:text-white lg:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>

          <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm">
            <span className="hidden text-slate-500 sm:inline">SmartTrack</span>
            <span className="hidden text-slate-600 sm:inline" aria-hidden>/</span>
            <span className="font-semibold text-slate-100">{currentPage}</span>
          </nav>

          <div className="ml-auto flex items-center gap-2 sm:gap-3">
            <form onSubmit={handleSearch} className="relative hidden md:block" role="search">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" aria-hidden />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari UID atau nama aset..."
                aria-label="Cari UID atau nama aset"
                className="w-56 rounded-xl border border-white/[0.08] bg-ink py-2 pl-9 pr-3 text-sm text-slate-100 placeholder:text-slate-500 transition-all focus:w-72 focus:border-teal-400/50 focus:outline-none focus:ring-2 focus:ring-teal-400/20 xl:w-64"
              />
            </form>

            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ring-1 ring-inset ${
                isAdmin
                  ? 'bg-teal-400/10 text-teal-300 ring-teal-400/25'
                  : 'bg-sky-400/10 text-sky-300 ring-sky-400/25'
              }`}
              title={user?.name || ''}
            >
              {isAdmin ? <ShieldCheck className="h-3.5 w-3.5" aria-hidden /> : <User className="h-3.5 w-3.5" aria-hidden />}
              <span className="max-w-[120px] truncate">{user?.name || (isAdmin ? 'Admin' : 'Pemohon')}</span>
            </span>

            <button
              type="button"
              onClick={handleLogout}
              title="Keluar"
              className="inline-flex items-center gap-1.5 rounded-xl px-2.5 py-2 text-sm font-medium text-slate-400 transition-colors hover:bg-white/[0.05] hover:text-white"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden md:inline">Keluar</span>
            </button>
          </div>
        </header>

        <main className="nice-scroll flex-1 overflow-y-auto">
          <div key={location.pathname} className="fade-up mx-auto w-full max-w-[1440px] p-4 sm:p-6 lg:p-8">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}
