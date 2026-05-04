import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/contexts/AuthContext'

export default function TenantPicker() {
  const { tenants, selectTenant, user } = useAuth()
  const [loading, setLoading] = useState(null)
  const [error, setError] = useState('')
  const navigate = useNavigate()

  async function handleSelect(tenantId) {
    setLoading(tenantId)
    setError('')
    try {
      await selectTenant(tenantId)
      navigate('/', { replace: true })
    } catch (err) {
      setError(err.message)
      setLoading(null)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>Select organization</CardTitle>
          <CardDescription>
            {user ? `Signed in as ${user.email}` : 'Choose which organization to work in.'}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {error && (
            <p className="text-sm text-destructive bg-destructive/10 rounded-md px-3 py-2">{error}</p>
          )}
          {tenants.length === 0 && !user?.is_super_admin && (
            <p className="text-sm text-muted-foreground">You don't belong to any organizations yet.</p>
          )}
          {tenants.length === 0 && user?.is_super_admin && (
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">No organizations yet. Create one in Admin first.</p>
              <Button asChild className="w-full">
                <Link to="/admin">Go to Admin</Link>
              </Button>
            </div>
          )}
          {tenants.map(tenant => (
            <Button
              key={tenant.id}
              variant="outline"
              className="w-full justify-start"
              disabled={loading === tenant.id}
              onClick={() => handleSelect(tenant.id)}
            >
              {loading === tenant.id ? 'Loading...' : tenant.name}
            </Button>
          ))}
        </CardContent>
      </Card>
    </div>
  )
}
