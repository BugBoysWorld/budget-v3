import { createContext, useContext, useEffect, useState } from 'react'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [tenant, setTenant] = useState(null)
  const [tenants, setTenants] = useState([])
  const [permissions, setPermissions] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch('/api/auth/me', { credentials: 'include' })
      .then(r => (r.ok ? r.json() : null))
      .then(data => {
        if (data) {
          setUser(data.user)
          setTenant(data.tenant)
          setTenants(data.tenants)
          setPermissions(data.permissions)
        }
      })
      .finally(() => setLoading(false))
  }, [])

  async function login(email, password) {
    const r = await fetch('/api/auth/login', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    })
    const data = await r.json()
    if (!r.ok) throw new Error(data.error || 'Login failed')
    setUser(data.user)
    setTenants(data.tenants)
    setTenant(data.tenant)
    if (data.tenant) {
      const me = await fetch('/api/auth/me', { credentials: 'include' }).then(r => r.json())
      setPermissions(me.permissions)
    }
    return data
  }

  async function selectTenant(tenantId) {
    const r = await fetch('/api/auth/tenant-select', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tenant_id: tenantId }),
    })
    const data = await r.json()
    if (!r.ok) throw new Error(data.error || 'Failed to select tenant')
    setTenant(data.tenant)
    // Reload permissions for the new tenant
    const me = await fetch('/api/auth/me', { credentials: 'include' }).then(r => r.json())
    setPermissions(me.permissions)
  }

  async function logout() {
    await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' })
    setUser(null)
    setTenant(null)
    setTenants([])
    setPermissions(null)
  }

  function can(flag) {
    if (!permissions) return false
    return permissions[flag] === 1
  }

  return (
    <AuthContext.Provider value={{ user, tenant, tenants, permissions, loading, login, logout, selectTenant, can }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
