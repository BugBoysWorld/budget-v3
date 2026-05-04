import { useEffect, useState, useCallback } from 'react'
import { useAuth } from '@/contexts/AuthContext'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { FileText } from 'lucide-react'

// ─── Shared helpers ───────────────────────────────────────────────────────────

function api(path, opts = {}) {
  return fetch(path, { credentials: 'include', ...opts })
}

function Input({ className = '', ...props }) {
  return (
    <input
      className={`h-9 rounded-md border border-input bg-background px-3 py-1 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${className}`}
      {...props}
    />
  )
}

function ErrorMsg({ msg }) {
  if (!msg) return null
  return <p className="text-sm text-destructive bg-destructive/10 rounded-md px-3 py-2">{msg}</p>
}

// ─── Users tab ────────────────────────────────────────────────────────────────

const PERMISSION_FLAGS = [
  { key: 'can_manage_vendors', label: 'Vendors' },
  { key: 'can_manage_contracts', label: 'Contracts' },
  { key: 'can_manage_budget', label: 'Budget' },
  { key: 'can_manage_invoices', label: 'Invoices' },
  { key: 'can_reconcile', label: 'Reconcile' },
  { key: 'can_manage_users', label: 'Users' },
  { key: 'can_manage_tenant', label: 'Settings' },
]

function UsersTab({ tenantId }) {
  const [users, setUsers] = useState([])
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteStatus, setInviteStatus] = useState('')
  const [loading, setLoading] = useState(true)
  const { user: currentUser } = useAuth()

  const loadUsers = useCallback(async () => {
    const r = await api(`/api/tenants/${tenantId}/users`)
    if (r.ok) setUsers((await r.json()).users)
    setLoading(false)
  }, [tenantId])

  useEffect(() => { loadUsers() }, [loadUsers])

  async function handleInvite(e) {
    e.preventDefault()
    setInviteStatus('')
    const r = await api(`/api/tenants/${tenantId}/invitations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: inviteEmail }),
    })
    const data = await r.json()
    setInviteStatus(data.message || data.error)
    if (r.ok) setInviteEmail('')
  }

  async function handlePermissionToggle(userId, flag, currentValue) {
    const row = users.find(u => u.id === userId)
    if (!row) return
    const updated = { ...row, [flag]: currentValue ? 0 : 1 }
    const perms = Object.fromEntries(PERMISSION_FLAGS.map(f => [f.key, updated[f.key]]))
    await api(`/api/tenants/${tenantId}/users/${userId}/permissions`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(perms),
    })
    setUsers(users.map(u => u.id === userId ? updated : u))
  }

  async function handleRemove(userId) {
    if (!confirm('Remove this user from the organization?')) return
    const r = await api(`/api/tenants/${tenantId}/users/${userId}`, { method: 'DELETE' })
    if (r.ok) setUsers(users.filter(u => u.id !== userId))
  }

  if (loading) return <p className="text-sm text-muted-foreground">Loading...</p>

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader><CardTitle className="text-base">Invite user</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          <form onSubmit={handleInvite} className="flex gap-2">
            <Input type="email" placeholder="email@example.com" value={inviteEmail}
              onChange={e => setInviteEmail(e.target.value)} required className="flex-1" />
            <Button type="submit" size="sm">Send invite</Button>
          </form>
          {inviteStatus && <p className="text-sm text-muted-foreground">{inviteStatus}</p>}
        </CardContent>
      </Card>
      <div className="overflow-x-auto rounded-md border">
        <table className="w-full text-sm">
          <thead className="bg-muted/50">
            <tr>
              <th className="text-left py-2 px-4 font-medium">Email</th>
              {PERMISSION_FLAGS.map(f => (
                <th key={f.key} className="text-center py-2 px-2 font-medium text-xs whitespace-nowrap">{f.label}</th>
              ))}
              <th className="py-2 px-2" />
            </tr>
          </thead>
          <tbody>
            {users.map(u => (
              <tr key={u.id} className="border-t hover:bg-muted/30">
                <td className="py-2 px-4">{u.email}</td>
                {PERMISSION_FLAGS.map(f => (
                  <td key={f.key} className="text-center py-2 px-2">
                    <input type="checkbox" checked={!!u[f.key]}
                      disabled={u.id === currentUser?.id}
                      onChange={() => handlePermissionToggle(u.id, f.key, u[f.key])}
                      className="h-4 w-4 accent-primary" />
                  </td>
                ))}
                <td className="py-2 px-2">
                  {u.id !== currentUser?.id && (
                    <Button variant="ghost" size="sm" onClick={() => handleRemove(u.id)}
                      className="text-destructive hover:text-destructive h-7 px-2 text-xs">
                      Remove
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

// ─── Tenants tab (super admin) ────────────────────────────────────────────────

function TenantsTab() {
  const [tenants, setTenants] = useState([])
  const [name, setName] = useState('')
  const [firstAdminEmail, setFirstAdminEmail] = useState('')
  const [status, setStatus] = useState('')
  const [devInviteUrl, setDevInviteUrl] = useState('')

  async function loadTenants() {
    const r = await api('/api/admin/tenants')
    if (r.ok) setTenants((await r.json()).tenants)
  }

  useEffect(() => { loadTenants() }, [])

  async function handleCreate(e) {
    e.preventDefault()
    setDevInviteUrl('')
    const r = await api('/api/admin/tenants', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, first_admin_email: firstAdminEmail || undefined }),
    })
    const data = await r.json()
    if (r.ok) {
      setName('')
      setFirstAdminEmail('')
      setStatus(`"${data.tenant.name}" created.`)
      if (data.dev_invite_url) setDevInviteUrl(data.dev_invite_url)
      loadTenants()
    } else {
      setStatus(data.error)
    }
  }

  async function handleDelete(tenant) {
    if (!confirm(`Delete "${tenant.name}" and all its data? This cannot be undone.`)) return
    const r = await api(`/api/admin/tenants/${tenant.id}`, { method: 'DELETE' })
    const data = await r.json()
    if (r.ok) { setStatus(data.message); loadTenants() }
    else setStatus(data.error)
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader><CardTitle className="text-base">Create organization</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <form onSubmit={handleCreate} className="space-y-2">
            <div className="flex gap-2">
              <Input type="text" placeholder="Organization name *" value={name}
                onChange={e => setName(e.target.value)} required className="flex-1" />
            </div>
            <div className="flex gap-2">
              <Input type="email" placeholder="First admin email (optional)" value={firstAdminEmail}
                onChange={e => setFirstAdminEmail(e.target.value)} className="flex-1" />
              <Button type="submit" size="sm">Create</Button>
            </div>
          </form>
          {status && <p className="text-sm text-muted-foreground">{status}</p>}
          {devInviteUrl && (
            <div className="rounded-md bg-yellow-50 border border-yellow-200 px-3 py-2 text-xs">
              <p className="font-medium text-yellow-800 mb-1">Dev mode — invite link (no email sent):</p>
              <a href={devInviteUrl} className="text-blue-600 break-all underline">{devInviteUrl}</a>
            </div>
          )}
        </CardContent>
      </Card>
      <div className="rounded-md border overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-muted/50">
            <tr>
              <th className="text-left py-2 px-4 font-medium">Name</th>
              <th className="text-left py-2 px-4 font-medium">Created</th>
              <th className="py-2 px-4" />
            </tr>
          </thead>
          <tbody>
            {tenants.map(t => (
              <tr key={t.id} className="border-t hover:bg-muted/30">
                <td className="py-2 px-4">{t.name}</td>
                <td className="py-2 px-4 text-muted-foreground">{t.created_at?.slice(0, 10)}</td>
                <td className="py-2 px-4 text-right">
                  <Button variant="ghost" size="sm" onClick={() => handleDelete(t)}
                    className="h-7 text-xs text-destructive hover:text-destructive">
                    Delete
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

// ─── Vendors tab ──────────────────────────────────────────────────────────────

function VendorsTab() {
  const [vendors, setVendors] = useState([])
  const [search, setSearch] = useState('')
  const [form, setForm] = useState({ name: '', contact_email: '', contact_phone: '', contact_address: '', account_number: '', notes: '' })
  const [editId, setEditId] = useState(null)
  const [editForm, setEditForm] = useState({})
  const [error, setError] = useState('')
  const { can } = useAuth()

  const load = useCallback(async () => {
    const r = await api(`/api/vendors?search=${encodeURIComponent(search)}&limit=100`)
    if (r.ok) setVendors((await r.json()).vendors)
  }, [search])

  useEffect(() => { load() }, [load])

  async function handleAdd(e) {
    e.preventDefault(); setError('')
    const r = await api('/api/vendors', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) })
    const data = await r.json()
    if (!r.ok) { setError(data.error); return }
    setForm({ name: '', contact_email: '', contact_phone: '', contact_address: '', account_number: '', notes: '' })
    load()
  }

  async function handleUpdate(id) {
    setError('')
    const r = await api(`/api/vendors/${id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(editForm) })
    const data = await r.json()
    if (!r.ok) { setError(data.error); return }
    setEditId(null); load()
  }

  async function handleDelete(id) {
    if (!confirm('Delete this vendor?')) return; setError('')
    const r = await api(`/api/vendors/${id}`, { method: 'DELETE' })
    const data = await r.json()
    if (!r.ok) setError(data.error)
    else load()
  }

  return (
    <div className="space-y-4">
      {can('can_manage_tenant') && (
        <Card>
          <CardHeader><CardTitle className="text-base">Add vendor</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            <ErrorMsg msg={error} />
            <form onSubmit={handleAdd} className="grid grid-cols-2 gap-2">
              <Input placeholder="Name *" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} required className="col-span-2" />
              <Input placeholder="Email" value={form.contact_email} onChange={e => setForm(f => ({ ...f, contact_email: e.target.value }))} />
              <Input placeholder="Phone" value={form.contact_phone} onChange={e => setForm(f => ({ ...f, contact_phone: e.target.value }))} />
              <Input placeholder="Address" value={form.contact_address} onChange={e => setForm(f => ({ ...f, contact_address: e.target.value }))} className="col-span-2" />
              <Input placeholder="Account number" value={form.account_number} onChange={e => setForm(f => ({ ...f, account_number: e.target.value }))} className="col-span-2" />
              <textarea
                placeholder="Notes"
                value={form.notes}
                onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}
                rows={3}
                className="col-span-2 rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring resize-none"
              />
              <Button type="submit" size="sm" className="col-span-2 w-fit">Add vendor</Button>
            </form>
          </CardContent>
        </Card>
      )}
      <Input placeholder="Search vendors..." value={search} onChange={e => setSearch(e.target.value)} className="w-64" />
      <div className="rounded-md border overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-muted/50">
            <tr>
              <th className="text-left py-2 px-4 font-medium">Name</th>
              <th className="text-left py-2 px-4 font-medium">Account #</th>
              <th className="text-left py-2 px-4 font-medium">Email</th>
              <th className="text-left py-2 px-4 font-medium">Phone</th>
              {can('can_manage_tenant') && <th className="py-2 px-4" />}
            </tr>
          </thead>
          <tbody>
            {vendors.map(v => (
              <tr key={v.id} className="border-t hover:bg-muted/30">
                {editId === v.id ? (
                  <>
                    <td className="py-1 px-2" colSpan={4}>
                      <div className="grid grid-cols-2 gap-1">
                        <Input value={editForm.name} onChange={e => setEditForm(f => ({ ...f, name: e.target.value }))} placeholder="Name *" className="col-span-2 h-8" />
                        <Input value={editForm.contact_email || ''} onChange={e => setEditForm(f => ({ ...f, contact_email: e.target.value }))} placeholder="Email" className="h-8" />
                        <Input value={editForm.contact_phone || ''} onChange={e => setEditForm(f => ({ ...f, contact_phone: e.target.value }))} placeholder="Phone" className="h-8" />
                        <Input value={editForm.contact_address || ''} onChange={e => setEditForm(f => ({ ...f, contact_address: e.target.value }))} placeholder="Address" className="col-span-2 h-8" />
                        <Input value={editForm.account_number || ''} onChange={e => setEditForm(f => ({ ...f, account_number: e.target.value }))} placeholder="Account number" className="col-span-2 h-8" />
                        <textarea
                          value={editForm.notes || ''}
                          onChange={e => setEditForm(f => ({ ...f, notes: e.target.value }))}
                          placeholder="Notes"
                          rows={3}
                          className="col-span-2 rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring resize-none"
                        />
                      </div>
                    </td>
                    <td className="py-1 px-2 whitespace-nowrap">
                      <Button size="sm" className="h-7 text-xs mr-1" onClick={() => handleUpdate(v.id)}>Save</Button>
                      <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => setEditId(null)}>Cancel</Button>
                    </td>
                  </>
                ) : (
                  <>
                    <td className="py-2 px-4 font-medium">
                      <span className="flex items-center gap-1.5">
                        {v.name}
                        {v.notes && (
                          <FileText
                            className="h-3.5 w-3.5 text-muted-foreground shrink-0 cursor-help"
                            title={v.notes}
                          />
                        )}
                      </span>
                    </td>
                    <td className="py-2 px-4 text-muted-foreground">{v.account_number || '—'}</td>
                    <td className="py-2 px-4 text-muted-foreground">{v.contact_email || '—'}</td>
                    <td className="py-2 px-4 text-muted-foreground">{v.contact_phone || '—'}</td>
                    {can('can_manage_tenant') && (
                      <td className="py-2 px-4 whitespace-nowrap text-right">
                        <Button variant="ghost" size="sm" className="h-7 text-xs mr-1"
                          onClick={() => { setEditId(v.id); setEditForm(v) }}>Edit</Button>
                        <Button variant="ghost" size="sm" className="h-7 text-xs text-destructive hover:text-destructive"
                          onClick={() => handleDelete(v.id)}>Delete</Button>
                      </td>
                    )}
                  </>
                )}
              </tr>
            ))}
            {vendors.length === 0 && (
              <tr><td colSpan={5} className="py-6 text-center text-muted-foreground text-sm">No vendors found.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}

// ─── Departments tab ───────────────────────────────────────────────────────────

function DepartmentsTab() {
  const [depts, setDepts] = useState([])
  const [showInactive, setShowInactive] = useState(false)
  const [name, setName] = useState('')
  const [editId, setEditId] = useState(null)
  const [editName, setEditName] = useState('')
  const [error, setError] = useState('')
  const { can } = useAuth()

  const load = useCallback(async () => {
    const r = await api(`/api/departments${showInactive ? '?include_inactive=true' : ''}`)
    if (r.ok) setDepts((await r.json()).departments)
  }, [showInactive])

  useEffect(() => { load() }, [load])

  async function handleAdd(e) {
    e.preventDefault(); setError('')
    const r = await api('/api/departments', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name }) })
    const data = await r.json()
    if (!r.ok) { setError(data.error); return }
    setName(''); load()
  }

  async function handleUpdate(id, patch) {
    setError('')
    const r = await api(`/api/departments/${id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(patch) })
    if (!r.ok) { const d = await r.json(); setError(d.error); return }
    setEditId(null); load()
  }

  return (
    <div className="space-y-4">
      {can('can_manage_tenant') && (
        <Card>
          <CardHeader><CardTitle className="text-base">Add department</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            <ErrorMsg msg={error} />
            <form onSubmit={handleAdd} className="flex gap-2">
              <Input placeholder="Department name *" value={name} onChange={e => setName(e.target.value)} required className="flex-1" />
              <Button type="submit" size="sm">Add</Button>
            </form>
          </CardContent>
        </Card>
      )}
      <div className="flex items-center gap-2">
        <input type="checkbox" id="inactive" checked={showInactive} onChange={e => setShowInactive(e.target.checked)} className="h-4 w-4 accent-primary" />
        <label htmlFor="inactive" className="text-sm text-muted-foreground">Show inactive</label>
      </div>
      <div className="rounded-md border overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-muted/50">
            <tr>
              <th className="text-left py-2 px-4 font-medium">Name</th>
              <th className="text-left py-2 px-4 font-medium">Status</th>
              {can('can_manage_tenant') && <th className="py-2 px-4" />}
            </tr>
          </thead>
          <tbody>
            {depts.map(d => (
              <tr key={d.id} className="border-t hover:bg-muted/30">
                {editId === d.id ? (
                  <>
                    <td className="py-1 px-2">
                      <Input value={editName} onChange={e => setEditName(e.target.value)} className="h-8 w-full" />
                    </td>
                    <td className="py-1 px-2" />
                    <td className="py-1 px-2 whitespace-nowrap">
                      <Button size="sm" className="h-7 text-xs mr-1" onClick={() => handleUpdate(d.id, { name: editName })}>Save</Button>
                      <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => setEditId(null)}>Cancel</Button>
                    </td>
                  </>
                ) : (
                  <>
                    <td className="py-2 px-4 font-medium">{d.name}</td>
                    <td className="py-2 px-4">
                      <span className={`text-xs px-2 py-0.5 rounded-full ${d.is_active ? 'bg-green-100 text-green-700' : 'bg-muted text-muted-foreground'}`}>
                        {d.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    {can('can_manage_tenant') && (
                      <td className="py-2 px-4 whitespace-nowrap text-right">
                        <Button variant="ghost" size="sm" className="h-7 text-xs mr-1"
                          onClick={() => { setEditId(d.id); setEditName(d.name) }}>Rename</Button>
                        <Button variant="ghost" size="sm" className="h-7 text-xs"
                          onClick={() => handleUpdate(d.id, { is_active: d.is_active ? 0 : 1 })}>
                          {d.is_active ? 'Deactivate' : 'Activate'}
                        </Button>
                      </td>
                    )}
                  </>
                )}
              </tr>
            ))}
            {depts.length === 0 && (
              <tr><td colSpan={3} className="py-6 text-center text-muted-foreground text-sm">No departments found.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}

// ─── Simple list (Categories, Cost Centers, GL Accounts) ─────────────────────

function SimpleList({ endpoint, itemKey, itemsKey, fields, title }) {
  const [items, setItems] = useState([])
  const [form, setForm] = useState(() => Object.fromEntries(fields.map(f => [f.key, ''])))
  const [editId, setEditId] = useState(null)
  const [editForm, setEditForm] = useState({})
  const [error, setError] = useState('')
  const { can } = useAuth()

  const load = useCallback(async () => {
    const r = await api(endpoint)
    if (r.ok) setItems((await r.json())[itemsKey])
  }, [endpoint, itemsKey])

  useEffect(() => { load() }, [load])

  async function handleAdd(e) {
    e.preventDefault(); setError('')
    const r = await api(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) })
    const data = await r.json()
    if (!r.ok) { setError(data.error); return }
    setForm(Object.fromEntries(fields.map(f => [f.key, '']))); load()
  }

  async function handleUpdate(id) {
    setError('')
    const r = await api(`${endpoint}/${id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(editForm) })
    const data = await r.json()
    if (!r.ok) { setError(data.error); return }
    setEditId(null); load()
  }

  async function handleDelete(id) {
    if (!confirm(`Delete this ${title.toLowerCase().replace(/s$/, '')}?`)) return; setError('')
    const r = await api(`${endpoint}/${id}`, { method: 'DELETE' })
    const data = await r.json()
    if (!r.ok) setError(data.error)
    else load()
  }

  return (
    <div className="space-y-4">
      {can('can_manage_tenant') && (
        <Card>
          <CardHeader><CardTitle className="text-base">Add {title.toLowerCase().replace(/s$/, '')}</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            <ErrorMsg msg={error} />
            <form onSubmit={handleAdd} className="flex gap-2">
              {fields.map(f => (
                <Input key={f.key} placeholder={`${f.label}${f.required ? ' *' : ''}`} value={form[f.key]}
                  onChange={e => setForm(p => ({ ...p, [f.key]: e.target.value }))} required={f.required} className="flex-1" />
              ))}
              <Button type="submit" size="sm">Add</Button>
            </form>
          </CardContent>
        </Card>
      )}
      <div className="rounded-md border overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-muted/50">
            <tr>
              {fields.map(f => <th key={f.key} className="text-left py-2 px-4 font-medium">{f.label}</th>)}
              {can('can_manage_tenant') && <th className="py-2 px-4" />}
            </tr>
          </thead>
          <tbody>
            {items.map(item => (
              <tr key={item.id} className="border-t hover:bg-muted/30">
                {editId === item.id ? (
                  <>
                    {fields.map(f => (
                      <td key={f.key} className="py-1 px-2">
                        <Input value={editForm[f.key] || ''} onChange={e => setEditForm(p => ({ ...p, [f.key]: e.target.value }))} className="h-8 w-full" />
                      </td>
                    ))}
                    <td className="py-1 px-2 whitespace-nowrap">
                      <Button size="sm" className="h-7 text-xs mr-1" onClick={() => handleUpdate(item.id)}>Save</Button>
                      <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => setEditId(null)}>Cancel</Button>
                    </td>
                  </>
                ) : (
                  <>
                    {fields.map(f => <td key={f.key} className="py-2 px-4">{item[f.key]}</td>)}
                    {can('can_manage_tenant') && (
                      <td className="py-2 px-4 whitespace-nowrap text-right">
                        {handleUpdate && (
                          <Button variant="ghost" size="sm" className="h-7 text-xs mr-1"
                            onClick={() => { setEditId(item.id); setEditForm(item) }}>Edit</Button>
                        )}
                        <Button variant="ghost" size="sm" className="h-7 text-xs text-destructive hover:text-destructive"
                          onClick={() => handleDelete(item.id)}>Delete</Button>
                      </td>
                    )}
                  </>
                )}
              </tr>
            ))}
            {items.length === 0 && (
              <tr><td colSpan={fields.length + 1} className="py-6 text-center text-muted-foreground text-sm">No {title.toLowerCase()} found.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}

// ─── Admin page ───────────────────────────────────────────────────────────────

export default function Admin() {
  const { user, tenant, can } = useAuth()

  const firstTab = can('can_manage_users') ? 'users'
    : can('can_manage_tenant') ? 'vendors'
    : user?.is_super_admin ? 'tenants'
    : 'users'

  return (
    <div className="p-8 space-y-6">
      <h2 className="text-2xl font-bold">Admin</h2>
      <Tabs defaultValue={firstTab}>
        <TabsList className="flex-wrap h-auto gap-1">
          {can('can_manage_users') && <TabsTrigger value="users">Users</TabsTrigger>}
          {can('can_manage_tenant') && <TabsTrigger value="vendors">Vendors</TabsTrigger>}
          {can('can_manage_tenant') && <TabsTrigger value="departments">Departments</TabsTrigger>}
          {can('can_manage_tenant') && <TabsTrigger value="categories">Categories</TabsTrigger>}
          {can('can_manage_tenant') && <TabsTrigger value="cost-centers">Cost Centers</TabsTrigger>}
          {can('can_manage_tenant') && <TabsTrigger value="gl-accounts">GL Accounts</TabsTrigger>}
          {user?.is_super_admin && <TabsTrigger value="tenants">Organizations</TabsTrigger>}
        </TabsList>

        {can('can_manage_users') && tenant && (
          <TabsContent value="users"><UsersTab tenantId={tenant.id} /></TabsContent>
        )}
        {can('can_manage_tenant') && (
          <TabsContent value="vendors"><VendorsTab /></TabsContent>
        )}
        {can('can_manage_tenant') && (
          <TabsContent value="departments"><DepartmentsTab /></TabsContent>
        )}
        {can('can_manage_tenant') && (
          <TabsContent value="categories">
            <SimpleList
              endpoint="/api/categories" itemKey="category" itemsKey="categories" title="Categories"
              fields={[{ key: 'name', label: 'Name', required: true }]}
            />
          </TabsContent>
        )}
        {can('can_manage_tenant') && (
          <TabsContent value="cost-centers">
            <SimpleList
              endpoint="/api/cost-centers" itemKey="cost_center" itemsKey="cost_centers" title="Cost Centers"
              fields={[{ key: 'code', label: 'Code', required: true }, { key: 'name', label: 'Name', required: true }]}
            />
          </TabsContent>
        )}
        {can('can_manage_tenant') && (
          <TabsContent value="gl-accounts">
            <SimpleList
              endpoint="/api/gl-accounts" itemKey="gl_account" itemsKey="gl_accounts" title="GL Accounts"
              fields={[{ key: 'code', label: 'Code', required: true }, { key: 'name', label: 'Name', required: true }]}
            />
          </TabsContent>
        )}
        {user?.is_super_admin && (
          <TabsContent value="tenants"><TenantsTab /></TabsContent>
        )}
      </Tabs>
    </div>
  )
}
