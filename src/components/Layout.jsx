import { useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import {
  BellRing,
  Boxes,
  ClipboardCheck,
  Cpu,
  FileText,
  FlaskConical,
  LayoutDashboard,
  LogOut,
  Menu,
  Nfc,
  Radar,
  RotateCcw,
  ShieldCheck,
  X,
} from 'lucide-react'
import toast from 'react-hot-toast'
import { useAuth } from '../context/AuthContext.jsx'
import { isMockMode, resetDemoData } from '../services/index.js'
import { RoleBadge } from './ui/Badge.jsx'
import Button from './ui/Button.jsx'
import { ConfirmDialog } from './ui/Modal.jsx'

const NAV = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ['admin', 'pemohon'] },
  { to: '/assets', label: 'Manajemen Aset', icon: Boxes, roles: ['admin'] },
  { to: '/rfid', label: 'Manajemen RFID', icon: Nfc, roles: ['admin'] },
  { to: '/devices', label: 'Perangkat', icon: Cpu, roles: ['admin'] },
  { to: '/permissions', label: 'Manajemen Izin', icon: ClipboardCheck, roles: ['admin', 'pemohon'] },
  { to: '/monitoring', label: 'Monitoring', icon: Radar, roles: ['admin', 'pemohon'] },
  { to: '/alarms', label: 'Alarm', icon: BellRing, roles: ['admin'] },
  { to: '/reports', label: 'Laporan', icon: FileText, roles: ['admin'] },
  { to: '/dev/simulator', label: 'Simulator RFID', icon: FlaskConical, roles: ['admin'], mockOnly: true },
]

function SidebarContent({ onNavigate }) {
  const { user } = useAuth()
  const items = NAV.filter(
    (item) =>
      item.roles.includes(user?.role) && (!item.mockOnly || isMockMode),
  )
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
        <p className="mt-0.5">React + Tailwind + Mock API</p>
      </div>
    </div>
  )
}

export default function Layout() {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [confirmReset, setConfirmReset] = useState(false)
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  const handleLogout = async () => {
    await logout()
    toast.success('Anda sudah keluar.')
    navigate('/login', { replace: true })
  }

  const handleReset = () => {
    resetDemoData()
    toast.success('Data demo sudah direset ke kondisi awal.')
    navigate('/dashboard', { replace: true })
    window.location.reload()
  }

  return (
    <div className="flex h-screen overflow-hidden bg-slate-100">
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
            className="absolute right-3 top-3 rounded-lg bg-white p-2 text-slate-700 shadow"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 sm:px-6">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            aria-label="Buka menu"
            className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="hidden items-center gap-2 sm:flex">
            {isMockMode && (
              <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-800 ring-1 ring-inset ring-amber-200">
                MODE DEMO (DATA MOCK)
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            {isMockMode && (
              <Button variant="ghost" size="sm" onClick={() => setConfirmReset(true)} title="Kembalikan data demo ke kondisi awal">
                <RotateCcw className="h-4 w-4" />
                <span className="hidden md:inline">Reset data demo</span>
              </Button>
            )}
            <div className="flex items-center gap-2 border-l border-slate-200 pl-2 sm:pl-3">
              <div className="text-right">
                <p className="max-w-[140px] truncate text-sm font-semibold text-slate-900">{user?.name}</p>
                <p className="hidden text-xs text-slate-500 sm:block">{user?.email}</p>
              </div>
              <RoleBadge role={user?.role} />
              <Button variant="ghost" size="sm" onClick={handleLogout} title="Keluar">
                <LogOut className="h-4 w-4" />
                <span className="hidden md:inline">Keluar</span>
              </Button>
            </div>
          </div>
        </header>

        <main className="nice-scroll flex-1 overflow-y-auto p-4 sm:p-6">
          <Outlet />
        </main>
      </div>

      <ConfirmDialog
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        onConfirm={handleReset}
        title="Reset data demo?"
        message="Semua perubahan (aset, izin, log, perangkat) akan dikembalikan ke kondisi seed awal. Tindakan ini tidak bisa dibatalkan."
        confirmLabel="Ya, reset"
        danger
      />
    </div>
  )
}
