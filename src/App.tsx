import { Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { ReactNode } from 'react'
import { useAuth } from './lib/auth'
import { isSupabaseConfigured } from './lib/supabase'
import Layout from './components/Layout'
import Landing from './pages/Landing'
import Auth from './pages/Auth'
import NewSwap from './pages/NewSwap'
import Orders from './pages/Orders'
import OrderDetail from './pages/OrderDetail'
import AdminOrders from './pages/admin/AdminOrders'
import AdminSettings from './pages/admin/AdminSettings'

function Protected({ children, admin }: { children: ReactNode; admin?: boolean }) {
  const { session, profile, loading } = useAuth()
  const location = useLocation()
  if (loading) {
    return <div className="flex min-h-screen items-center justify-center text-shwa">Loading...</div>
  }
  if (!session) {
    return <Navigate to="/auth" state={{ from: location.pathname }} replace />
  }
  if (admin && !profile?.is_admin) {
    return <Navigate to="/app" replace />
  }
  return <>{children}</>
}

function SetupNotice() {
  return (
    <div className="mx-auto mt-20 max-w-xl rounded-xl border border-yellow-600 bg-panel p-6 text-sm">
      <h2 className="mb-2 text-lg font-bold text-yellow-400">Backend not configured</h2>
      <p className="text-gray-300">
        Create a <code>.env</code> file with <code>VITE_SUPABASE_URL</code> and{' '}
        <code>VITE_SUPABASE_ANON_KEY</code>, then restart the dev server. See README.md for the
        full go-live checklist.
      </p>
    </div>
  )
}

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Landing />} />
        <Route path="/auth" element={isSupabaseConfigured ? <Auth /> : <SetupNotice />} />
        <Route
          path="/app"
          element={
            <Protected>
              <NewSwap />
            </Protected>
          }
        />
        <Route
          path="/app/orders"
          element={
            <Protected>
              <Orders />
            </Protected>
          }
        />
        <Route
          path="/app/orders/:id"
          element={
            <Protected>
              <OrderDetail />
            </Protected>
          }
        />
        <Route
          path="/admin"
          element={
            <Protected admin>
              <AdminOrders />
            </Protected>
          }
        />
        <Route
          path="/admin/settings"
          element={
            <Protected admin>
              <AdminSettings />
            </Protected>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}
