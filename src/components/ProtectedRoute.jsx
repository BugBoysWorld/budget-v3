import { Navigate } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'

export default function ProtectedRoute({ children }) {
  const { user, tenant, loading } = useAuth()

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-muted-foreground text-sm">
        Loading...
      </div>
    )
  }

  if (!user) return <Navigate to="/login" replace />
  if (!tenant && !user.is_super_admin) return <Navigate to="/select-tenant" replace />

  return children
}
