import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { AuthProvider } from '@/contexts/AuthContext'
import ProtectedRoute from '@/components/ProtectedRoute'
import Layout from '@/components/Layout'
import Login from '@/pages/Login'
import TenantPicker from '@/pages/TenantPicker'
import Dashboard from '@/pages/Dashboard'
import Contracts from '@/pages/Contracts'
import Budget from '@/pages/Budget'
import Invoices from '@/pages/Invoices'
import Reports from '@/pages/Reports'
import Admin from '@/pages/Admin'
import Reconciliation from '@/pages/Reconciliation'
import AcceptInvite from '@/pages/AcceptInvite'

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/select-tenant" element={<TenantPicker />} />
          <Route path="/accept-invite" element={<AcceptInvite />} />
          <Route
            element={
              <ProtectedRoute>
                <Layout />
              </ProtectedRoute>
            }
          >
            <Route path="/" element={<Dashboard />} />
            <Route path="/contracts" element={<Contracts />} />
            <Route path="/budget" element={<Budget />} />
            <Route path="/invoices" element={<Invoices />} />
            <Route path="/reports" element={<Reports />} />
            <Route path="/reconciliation" element={<Reconciliation />} />
            <Route path="/admin" element={<Admin />} />
          </Route>
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}
