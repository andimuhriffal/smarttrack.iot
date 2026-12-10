import { Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext.jsx'
import Layout from './components/Layout.jsx'
import ProtectedRoute from './components/ProtectedRoute.jsx'
import Login from './pages/Login.jsx'
import Dashboard from './pages/Dashboard.jsx'
import Assets from './pages/Assets.jsx'
import Devices from './pages/Devices.jsx'
import Permissions from './pages/Permissions.jsx'
import Alarms from './pages/Alarms.jsx'
import Reports from './pages/Reports.jsx'
import Users from './pages/Users.jsx'
import Settings from './pages/Settings.jsx'
import Damages from './pages/Damages.jsx'
import Rooms from './pages/Rooms.jsx'
import RoomRequests from './pages/RoomRequests.jsx'

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route
          element={
            <ProtectedRoute>
              <Layout />
            </ProtectedRoute>
          }
        >
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route
            path="/assets"
            element={
              <ProtectedRoute roles={['admin']}>
                <Assets />
              </ProtectedRoute>
            }
          />
          <Route
            path="/devices"
            element={
              <ProtectedRoute roles={['admin']}>
                <Devices />
              </ProtectedRoute>
            }
          />
          <Route path="/permissions" element={<Permissions />} />
          <Route path="/rooms" element={<Rooms variant="all" />} />
          <Route path="/rooms-bersama" element={<Rooms variant="bookable" />} />
          <Route path="/rooms-khusus" element={<Rooms variant="restricted" />} />
          <Route path="/room-requests" element={<RoomRequests />} />
          <Route
            path="/alarms"
            element={
              <ProtectedRoute roles={['admin']}>
                <Alarms />
              </ProtectedRoute>
            }
          />
          <Route
            path="/reports"
            element={
              <ProtectedRoute roles={['admin']}>
                <Reports />
              </ProtectedRoute>
            }
          />
          <Route
            path="/users"
            element={
              <ProtectedRoute roles={['admin']}>
                <Users />
              </ProtectedRoute>
            }
          />
          <Route
            path="/damages"
            element={
              <ProtectedRoute roles={['admin']}>
                <Damages />
              </ProtectedRoute>
            }
          />
          <Route
            path="/settings"
            element={
              <ProtectedRoute roles={['admin']}>
                <Settings />
              </ProtectedRoute>
            }
          />
        </Route>
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </AuthProvider>
  )
}
