import { Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { Spinner } from './ui/Table.jsx'

// Proteksi route: harus login, dan (kalau roles diisi) role harus cocok.
export default function ProtectedRoute({ children, roles }) {
  const { isAuthenticated, user, ready } = useAuth()

  if (!ready) {
    return (
      <div className="flex h-screen items-center justify-center bg-slate-950">
        <Spinner label="Memeriksa sesi..." />
      </div>
    )
  }
  if (!isAuthenticated) return <Navigate to="/login" replace />
  if (roles && !roles.includes(user.role)) return <Navigate to="/dashboard" replace />
  return children
}
