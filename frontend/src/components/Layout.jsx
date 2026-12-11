import { useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  AlertTriangle,
  BellRing,
  Boxes,
  CalendarDays,
  ChevronDown,
  ClipboardCheck,
  Cpu,
  DoorOpen,
  Lock,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  Settings,
  ShieldCheck,
  User,
  Users,
  X,
} from 'lucide-react'
import toast from 'react-hot-toast'
import { useAuth } from '../context/AuthContext.jsx'
import { dashboardService, logsService } from '../services/index.js'
import { formatDateTime } from '../lib/format.js'
import logo from '../assets/logo.png'

const NAV_GROUPS = [
  {
    label: 'Utama',
    items: [
      { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ['admin', 'pemohon'] },
      { to: '/assets', label: 'Manajemen Aset', icon: Boxes, roles: ['admin'] },
      { to: '/devices', label: 'Perangkat', icon: Cpu, roles: ['admin'] },
      { to: '/permissions', label: 'Manajemen Izin', adminLabel: 'Manajemen Izin', userLabel: 'Ajukan Izin Peminjaman', icon: ClipboardCheck, roles: ['admin', 'pemohon'] },
    ],
  },
  {
    label: 'Ruangan',
    items: [
      {
        to: '/rooms',
        label: 'Ruangan',
        userLabel: 'Ruangan',
        icon: DoorOpen,
        roles: ['pemohon'],
      },
      {
        label: 'Ruangan',
        icon: DoorOpen,
        roles: ['admin'],
        children: [
          { to: '/rooms', label: 'Manajemen Ruangan', icon: DoorOpen },
          { to: '/rooms-bersama', label: 'Ruangan Bersama', icon: DoorOpen },
          { to: '/rooms-khusus', label: 'Ruangan Khusus', icon: Lock },
        ],
      },
      {
        to: '/room-requests',
        label: 'Permintaan Ruangan',
        adminLabel: 'Permintaan Ruangan',
        userLabel: 'Permintaan Saya',
        icon: CalendarDays,
        roles: ['admin', 'pemohon'],
      },
    ],
  },
  {
    label: 'Operasional',
    items: [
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

const ALL_ITEMS = NAV_GROUPS.flatMap((g) => g.items.flatMap((item) => item.children || [item]))

function SidebarContent({ onNavigate, alarmCount }) {
  const { user } = useAuth()
  const location = useLocation()
  const [roomsOpen, setRoomsOpen] = useState(() => location.pathname.startsWith('/rooms'))
  const groups = NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => item.roles.includes(user?.role)),
  })).filter((group) => group.items.length > 0)

  return (
    <div className="flex h-full flex-col border-r border-white/10 bg-[#0b1f3a] text-white">
      <div className="px-5 pb-2 pt-6">
        <img src={logo} alt="SmartTrack - Keamanan Aset RFID" className="h-12 w-auto" />
      </div>
      <nav className="nice-scroll flex-1 overflow-y-auto px-3 pb-4" aria-label="Menu utama">
        {groups.map((group) => (
          <div key={group.label} className="mt-5 first:mt-3">
            <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-white/40">
              {group.label}
            </p>
            {group.items.map((item) => item.children ? (
              <div key={item.label}>
                <button
                  type="button"
                  onClick={() => setRoomsOpen((open) => !open)}
                  aria-expanded={roomsOpen}
                  className={`mb-0.5 flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200 ${
                    location.pathname.startsWith('/rooms')
                      ? 'bg-white/10 text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,.05)]'
                      : 'text-white/60 hover:bg-white/[0.06] hover:text-white'
                  }`}
                >
                  <item.icon className="h-[18px] w-[18px] shrink-0" aria-hidden />
                  <span className="flex-1 text-left">{item.label}</span>
                  <ChevronDown className={`h-4 w-4 shrink-0 transition-transform duration-200 ${roomsOpen ? 'rotate-180' : ''}`} aria-hidden />
                </button>
                {roomsOpen && (
                  <div className="mb-2 ml-3 space-y-0.5 rounded-xl bg-black/20 p-1.5 ring-1 ring-inset ring-white/[0.04]">
                    {item.children.map((child) => (
                      <NavLink
                        key={child.to}
                        to={child.to}
                        end
                        onClick={onNavigate}
                        className={({ isActive }) =>
                          `flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium transition-all duration-200 ${
                            isActive
                              ? 'bg-teal-400/15 text-teal-200 shadow-[inset_2px_0_0_0_rgba(45,212,191,.8)]'
                              : 'text-white/55 hover:translate-x-0.5 hover:bg-white/[0.05] hover:text-white'
                          }`
                        }
                      >
                        <child.icon className="h-4 w-4 shrink-0" aria-hidden />
                        <span className="flex-1">{child.label}</span>
                      </NavLink>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={onNavigate}
                className={({ isActive }) =>
                  `mb-0.5 flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200 ${
                    isActive
                      ? 'bg-white/10 text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,.05)]'
                      : 'text-white/60 hover:bg-white/[0.06] hover:text-white'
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
    </div>
  )
}

export default function Layout() {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [alarmCount, setAlarmCount] = useState(0)
  const [notifOpen, setNotifOpen] = useState(false)
  const [notifications, setNotifications] = useState([])
  const [notifClearedAt, setNotifClearedAt] = useState(
    () => Number(localStorage.getItem('smarttrack-notif-cleared-at')) || 0,
  )
  const notifRef = useRef(null)
  const notifSeenRef = useRef(null)
  const audioCtxRef = useRef(null)
  const [query, setQuery] = useState('')
  const searchInputRef = useRef(null)
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  useEffect(() => {
    const handleShortcut = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        searchInputRef.current?.focus()
      }
    }
    window.addEventListener('keydown', handleShortcut)
    return () => window.removeEventListener('keydown', handleShortcut)
  }, [])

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

  // Bunyi notifikasi: nada lembut dua ketukan (sintesis WebAudio,
  // mirip pesan masuk tapi khas SmartTrack). Browser hanya mengizinkan
  // audio setelah pengguna berinteraksi, jadi konteks dibuka saat klik.
  const playNotificationSound = () => {
    try {
      if (!audioCtxRef.current) {
        audioCtxRef.current = new (window.AudioContext || window.webkitAudioContext)()
      }
      const ctx = audioCtxRef.current
      if (ctx.state === 'suspended') ctx.resume()
      const notes = [
        { freq: 1318.5, at: 0 },
        { freq: 1760, at: 0.12 },
      ]
      notes.forEach(({ freq, at }) => {
        const osc = ctx.createOscillator()
        const gain = ctx.createGain()
        osc.type = 'sine'
        osc.frequency.value = freq
        const start = ctx.currentTime + at
        gain.gain.setValueAtTime(0, start)
        gain.gain.linearRampToValueAtTime(0.18, start + 0.015)
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.45)
        osc.connect(gain).connect(ctx.destination)
        osc.start(start)
        osc.stop(start + 0.5)
      })
    } catch {
      // Diamkan: bunyi bukan fitur kritis.
    }
  }

  // Notifikasi gabungan: peminjaman, ruangan, kerusakan, alarm.
  useEffect(() => {
    if (user?.role !== 'admin') return undefined
    let alive = true
    const fetchNotifications = async () => {
      try {
        const rows = await logsService.listNotifications()
        if (!alive) return
        const ids = new Set(rows.map((row) => row.id))
        if (
          notifSeenRef.current &&
          rows.some(
            (row) =>
              !notifSeenRef.current.has(row.id) &&
              ['peminjaman', 'alarm'].includes(row.type),
          )
        ) {
          playNotificationSound()
        }
        notifSeenRef.current = ids
        setNotifications(rows)
      } catch {
        // Diamkan: notifikasi bukan fitur kritis.
      }
    }
    fetchNotifications()
    const id = setInterval(fetchNotifications, 15000)
    return () => {
      alive = false
      clearInterval(id)
    }
  }, [user?.role])

  useEffect(() => {
    if (!notifOpen) return undefined
    const onPointerDown = (event) => {
      if (notifRef.current && !notifRef.current.contains(event.target)) setNotifOpen(false)
    }
    document.addEventListener('mousedown', onPointerDown)
    return () => document.removeEventListener('mousedown', onPointerDown)
  }, [notifOpen])

  const handleLogout = async () => {
    await logout()
    toast.success('Anda sudah keluar.')
    navigate('/login', { replace: true })
  }

  const handleSearch = (e) => {
    e.preventDefault()
    const q = query.trim()
    navigate(q ? `/assets?q=${encodeURIComponent(q)}` : '/assets')
  }

  const isAdmin = user?.role === 'admin'
  const visibleNotifications = notifications.filter(
    (item) => new Date(item.at).getTime() > notifClearedAt,
  )
  const pageItem = ALL_ITEMS.find((item) => item.to === location.pathname)
  const currentPage = pageItem
    ? isAdmin ? pageItem.adminLabel || pageItem.label : pageItem.userLabel || pageItem.label
    : 'Dashboard'

  return (
    <div className="flex h-screen overflow-hidden bg-[#f4f6f9] text-[#172033]">
      {/* Sidebar desktop */}
      <aside className="hidden w-[248px] shrink-0 lg:block">
        <SidebarContent alarmCount={alarmCount} />
      </aside>

      {/* Sidebar mobile (overlay) */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setSidebarOpen(false)} aria-hidden />
          <aside className="absolute inset-y-0 left-0 w-[248px]">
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
        <header className="relative z-50 flex h-[68px] shrink-0 items-center gap-3 border-b border-[#e1e6ef] bg-white/95 px-4 backdrop-blur-xl sm:px-6">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            aria-label="Buka menu"
            className="rounded-xl p-2 text-[#64748b] transition-colors hover:bg-[#f1f5f9] hover:text-[#14213d] lg:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>

          <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm">
            <span className="hidden text-[#7b879a] sm:inline">SmartTrack</span>
            <span className="hidden text-[#c2cbd8] sm:inline" aria-hidden>/</span>
            <span className="font-semibold text-[#172033]">{currentPage}</span>
          </nav>

          <div className="ml-auto flex items-center gap-2 sm:gap-3">
            <form onSubmit={handleSearch} className="relative hidden w-full max-w-[360px] md:block" role="search">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8390a4]" aria-hidden />
              <input
                ref={searchInputRef}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari kode aset, peminjam, atau lokasi..."
                aria-label="Cari kode aset, peminjam, atau lokasi"
                className="h-10 w-full rounded-lg border border-[#dce2ea] bg-[#f8f9fb] py-2 pl-10 pr-14 text-xs text-[#243247] placeholder:text-[#8994a5] transition-all focus:border-[#6a9cf5] focus:bg-white focus:outline-none focus:ring-4 focus:ring-blue-500/10"
              />
              <kbd className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 rounded-md border border-[#dfe4e1] bg-[#f6f7f6] px-1.5 py-0.5 text-[9px] text-[#829089]">⌘ K</kbd>
            </form>

            {isAdmin && (
            <div ref={notifRef} className="relative shrink-0">
              <button
                type="button"
                onClick={() => {
                  // Buka izin audio browser tanpa membunyikan apa pun,
                  // supaya bunyi notifikasi baru bisa terdengar nanti.
                  try {
                    if (!audioCtxRef.current) {
                      audioCtxRef.current = new (window.AudioContext || window.webkitAudioContext)()
                    }
                    if (audioCtxRef.current.state === 'suspended') audioCtxRef.current.resume()
                  } catch {
                    // Diamkan.
                  }
                  setNotifOpen((current) => !current)
                }}
                aria-label="Buka notifikasi"
                aria-expanded={notifOpen}
                className="relative grid h-10 w-10 place-items-center rounded-xl border border-[#dce2df] bg-white text-[#53625b] transition hover:-translate-y-0.5 hover:shadow-md"
              >
                <BellRing className="h-[18px] w-[18px]" aria-hidden />
                {visibleNotifications.length > 0 && (
                  <span className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-[#ef8354] px-1 text-[9px] font-bold text-white ring-2 ring-white">
                    {visibleNotifications.length > 9 ? '9+' : visibleNotifications.length}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="notif-dropdown absolute right-0 top-full z-50 mt-2 w-[340px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-[#e2e8f0] bg-white shadow-[0_16px_40px_rgba(15,23,42,0.16)]">
                  <div className="flex items-center justify-between border-b border-[#eef2f7] px-4 py-3">
                    <p className="text-sm font-semibold text-[#172033]">Notifikasi</p>
                    {visibleNotifications.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          const now = Date.now()
                          localStorage.setItem('smarttrack-notif-cleared-at', String(now))
                          setNotifClearedAt(now)
                        }}
                        className="text-xs font-medium text-[#0b6b75] transition-colors hover:text-[#084f57]"
                      >
                        Bersihkan
                      </button>
                    )}
                  </div>
                  <div className="max-h-[380px] overflow-y-auto">
                    {visibleNotifications.length === 0 ? (
                      <p className="px-4 py-6 text-center text-sm text-[#7b879a]">
                        Belum ada notifikasi.
                      </p>
                    ) : (
                      visibleNotifications.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            setNotifOpen(false)
                            navigate(item.link)
                          }}
                          className="block w-full border-b border-[#f1f5f9] px-4 py-3 text-left transition-colors last:border-0 hover:bg-[#f8fafc]"
                        >
                          <span className="flex items-start gap-2.5">
                            <span
                              className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                                item.type === 'alarm'
                                  ? 'bg-red-500'
                                  : item.type === 'kerusakan'
                                    ? 'bg-violet-500'
                                    : item.type === 'ruangan'
                                      ? 'bg-sky-500'
                                      : item.type === 'pengembalian'
                                        ? 'bg-emerald-500'
                                        : 'bg-teal-500'
                              }`}
                            />
                            <span className="min-w-0">
                              <span className="block truncate text-sm font-medium text-[#172033]">
                                {item.title}
                              </span>
                              <span className="block truncate text-xs text-[#64748b]">
                                {item.description}
                              </span>
                              <span className="mt-0.5 block text-[11px] text-[#94a3b8]">
                                {formatDateTime(item.at)}
                              </span>
                            </span>
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
            )}

            <span
              className={`hidden items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ring-1 ring-inset sm:inline-flex ${
                isAdmin
                  ? 'bg-[#edf3ff] text-[#2559ad] ring-[#d8e6ff]'
                  : 'bg-[#eef6ff] text-[#366891] ring-[#d9eafb]'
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
              className="inline-flex items-center gap-1.5 rounded-xl px-2.5 py-2 text-sm font-medium text-[#68758a] transition-colors hover:bg-[#f1f5f9] hover:text-[#172033]"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden md:inline">Keluar</span>
            </button>
          </div>
        </header>

        <main className="app-content nice-scroll flex-1 overflow-y-auto bg-[#f4f6f9]">
          <div key={location.pathname} className="fade-up mx-auto w-full max-w-[1480px] p-5 sm:p-6 lg:p-8">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}
