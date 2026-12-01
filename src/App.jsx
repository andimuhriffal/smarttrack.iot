import { Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext.jsx'
import Layout from './components/Layout.jsx'
import ProtectedRoute from './components/ProtectedRoute.jsx'
import Login from './pages/Login.jsx'
import Dashboard from './pages/Dashboard.jsx'
import Assets from './pages/Assets.jsx'
import Rfid from './pages/Rfid.jsx'
import Devices from './pages/Devices.jsx'
import Permissions from './pages/Permissions.jsx'
import Monitoring from './pages/Monitoring.jsx'
import Alarms from './pages/Alarms.jsx'
import Reports from './pages/Reports.jsx'
import Simulator from './pages/Simulator.jsx'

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
            path="/rfid"
            element={
              <ProtectedRoute roles={['admin']}>
                <Rfid />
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
          <Route path="/monitoring" element={<Monitoring />} />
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
            path="/dev/simulator"
            element={
              <ProtectedRoute roles={['admin']}>
                <Simulator />
              </ProtectedRoute>
            }
          />
        </Route>
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </AuthProvider>
  )
}
