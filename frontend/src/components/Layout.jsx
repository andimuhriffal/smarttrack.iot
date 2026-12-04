import { useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import {
  BellRing,
  Boxes,
  ClipboardCheck,
  Cpu,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  Radar,
  ShieldCheck,
  User,
  Users,
  X,
} from 'lucide-react'
import toast from 'react-hot-toast'
import { useAuth } from '../context/AuthContext.jsx'

const NAV = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ['admin', 'pemohon'] },
  { to: '/assets', label: 'Manajemen Aset', icon: Boxes, roles: ['admin'] },
  { to: '/devices', label: 'Perangkat', icon: Cpu, roles: ['admin'] },
  { to: '/permissions', label: 'Manajemen Izin', icon: ClipboardCheck, roles: ['admin', 'pemohon'] },
  { to: '/monitoring', label: 'Monitoring', icon: Radar, roles: ['admin', 'pemohon'] },
  { to: '/alarms', label: 'Alarm', icon: BellRing, roles: ['admin'] },
  { to: '/reports', label: 'Laporan', icon: FileText, roles: ['admin'] },
  { to: '/users', label: 'Manajemen User', icon: Users, roles: ['admin'] },
]

function SidebarContent({ onNavigate }) {
  const { user } = useAuth()
  const items = NAV.filter((item) => item.roles.includes(user?.role))
  return (
    <div className="flex h-full flex-col bg-slate-900 text-slate-200">
      <div className="flex items-center gap-2.5 px-5 pb-5 pt-6">
        <span className="rounded-lg bg-teal-600 p-2 text-white">
          <ShieldCheck className="h-5 w-5" aria-hidden />
        </span>
        <div>
          <p className="text-base font-bold leading-tight text-white">SmartTrack</p>
          <p className="text-xs text-slate-400">Keamanan Aset RFID</p>
        </div>
      </div>
      <nav className="nice-scroll flex-1 overflow-y-auto px-3 pb-4" aria-label="Menu utama">
        {items.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            onClick={onNavigate}
            className={({ isActive }) =>
              `mb-1 flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                isActive ? 'bg-teal-600 text-white' : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`
            }
          >
            <item.icon className="h-4.5 w-4.5 shrink-0" aria-hidden />
            {item.label}
          </NavLink>
        ))}
      </nav>
      <div className="border-t border-slate-800 px-5 py-4 text-xs text-slate-400">
        <p>Prototipe pelatihan</p>
        <p className="mt-0.5">Terhubung ke backend API</p>
      </div>
    </div>
  )
}

export default function Layout() {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  const handleLogout = async () => {
    await logout()
    toast.success('Anda sudah keluar.')
    navigate('/login', { replace: true })
  }

  return (
    <div className="flex h-screen overflow-hidden bg-slate-950">
      {/* Sidebar desktop */}
      <aside className="hidden w-64 shrink-0 lg:block">
        <SidebarContent />
      </aside>

      {/* Sidebar mobile (overlay) */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-slate-900/50" onClick={() => setSidebarOpen(false)} aria-hidden />
          <aside className="absolute inset-y-0 left-0 w-64">
            <SidebarContent onNavigate={() => setSidebarOpen(false)} />
          </aside>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Tutup menu"
            className="absolute right-3 top-3 rounded-lg bg-slate-800 p-2 text-slate-200 shadow"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 shrink-0 items-center justify-between gap-3 border-b border-slate-800 bg-slate-900 px-4 sm:px-6">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            aria-label="Buka menu"
            className="rounded-lg p-2 text-slate-300 hover:bg-slate-800 lg:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="hidden items-center gap-2 sm:flex">
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="flex items-center gap-2 border-l border-slate-800 pl-2 sm:pl-3">
              <span className={`rounded-lg p-2 ${user?.role === 'admin' ? 'bg-teal-500/10 text-teal-300' : 'bg-sky-500/10 text-sky-300'}`}
                title={user?.role === 'admin' ? 'Admin' : 'Pemohon'}
              >
                {user?.role === 'admin' ? (
                  <ShieldCheck className="h-4 w-4" aria-hidden />
                ) : (
                  <User className="h-4 w-4" aria-hidden />
                )}
              </span>
              <p className="max-w-[140px] truncate text-sm font-semibold text-slate-100">{user?.name}</p>
              <button
                type="button"
                onClick={handleLogout}
                title="Keluar"
                className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium text-slate-300 transition-colors hover:bg-slate-800 hover:text-white"
              >
                <LogOut className="h-4 w-4" />
                <span className="hidden md:inline">Keluar</span>
              </button>
            </div>
          </div>
        </header>

        <main className="nice-scroll flex-1 overflow-y-auto p-4 sm:p-6">
          <Outlet />
        </main>
      </div>

    </div>
  )
}
