import { useEffect, useState, useCallback } from 'react'
import { useAuth } from '@/contexts/AuthContext'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Plus, ChevronLeft, ChevronRight, Upload } from 'lucide-react'
import { ImportDialog } from '@/components/ImportDialog'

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

function Select({ className = '', children, ...props }) {
  return (
    <select
      className={`h-9 rounded-md border border-input bg-background px-3 py-1 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${className}`}
      {...props}
    >
      {children}
    </select>
  )
}

function Textarea({ className = '', ...props }) {
  return (
    <textarea
      className={`rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring min-h-[80px] resize-none ${className}`}
      {...props}
    />
  )
}

function StatusBadge({ status }) {
  const styles = {
    active: 'bg-green-100 text-green-700',
    expiring: 'bg-amber-100 text-amber-700',
    expired: 'bg-red-100 text-red-700',
  }
  return (
    <span className={`text-xs px-2 py-0.5 rounded-full font-medium capitalize ${styles[status] || ''}`}>
      {status}
    </span>
  )
}

const EMPTY_FORM = { vendor_id: '', product: '', description: '', contract_number: '', effective_date: '', expiration_date: '', notes: '' }

function ContractForm({ form, setForm, vendors, error, onSubmit, submitting }) {
  return (
    <form onSubmit={onSubmit} className="space-y-3">
      {error && <p className="text-sm text-destructive bg-destructive/10 rounded-md px-3 py-2">{error}</p>}
      <div className="grid grid-cols-2 gap-3">
        <div className="col-span-2 space-y-1">
          <label className="text-sm font-medium">Vendor *</label>
          <Select value={form.vendor_id} onChange={e => setForm(f => ({ ...f, vendor_id: e.target.value }))} required className="w-full">
            <option value="">Select vendor…</option>
            {vendors.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}
          </Select>
        </div>
        <div className="col-span-2 space-y-1">
          <label className="text-sm font-medium">Product *</label>
          <Input value={form.product} onChange={e => setForm(f => ({ ...f, product: e.target.value }))} required className="w-full" />
        </div>
        <div className="col-span-2 space-y-1">
          <label className="text-sm font-medium">Contract #</label>
          <Input value={form.contract_number} onChange={e => setForm(f => ({ ...f, contract_number: e.target.value }))} className="w-full" />
        </div>
        <div className="space-y-1">
          <label className="text-sm font-medium">Effective date *</label>
          <Input type="date" value={form.effective_date} onChange={e => setForm(f => ({ ...f, effective_date: e.target.value }))} required className="w-full" />
        </div>
        <div className="space-y-1">
          <label className="text-sm font-medium">Expiration date *</label>
          <Input type="date" value={form.expiration_date} onChange={e => setForm(f => ({ ...f, expiration_date: e.target.value }))} required className="w-full" />
        </div>
        <div className="col-span-2 space-y-1">
          <label className="text-sm font-medium">Description</label>
          <Textarea value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} className="w-full" />
        </div>
        <div className="col-span-2 space-y-1">
          <label className="text-sm font-medium">Notes</label>
          <Textarea value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} className="w-full" />
        </div>
      </div>
      <div className="flex justify-end gap-2 pt-2">
        <Button type="submit" disabled={submitting}>{submitting ? 'Saving…' : 'Save contract'}</Button>
      </div>
    </form>
  )
}

export default function Contracts() {
  const { can } = useAuth()
  const [contracts, setContracts] = useState([])
  const [vendors, setVendors] = useState([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)

  // Filters
  const [search, setSearch] = useState('')
  const [vendorFilter, setVendorFilter] = useState('')
  const [expiringMonths, setExpiringMonths] = useState('')
  const [sort, setSort] = useState('expiration_date')
  const [sortDir, setSortDir] = useState('asc')

  // Add dialog
  const [addOpen, setAddOpen] = useState(false)
  const [addForm, setAddForm] = useState(EMPTY_FORM)
  const [addError, setAddError] = useState('')
  const [addSubmitting, setAddSubmitting] = useState(false)

  // Edit dialog
  const [editId, setEditId] = useState(null)
  const [editForm, setEditForm] = useState(EMPTY_FORM)
  const [editError, setEditError] = useState('')
  const [editSubmitting, setEditSubmitting] = useState(false)

  const [deleteError, setDeleteError] = useState('')
  const [importOpen, setImportOpen] = useState(false)

  const limit = 50

  const load = useCallback(async () => {
    setLoading(true)
    const params = new URLSearchParams({ page, limit, sort, dir: sortDir })
    if (search) params.set('search', search)
    if (vendorFilter) params.set('vendor_id', vendorFilter)
    if (expiringMonths) params.set('expiring_within_months', expiringMonths)
    const r = await api(`/api/contracts?${params}`)
    if (r.ok) {
      const data = await r.json()
      setContracts(data.contracts)
      setTotal(data.total)
    }
    setLoading(false)
  }, [page, search, vendorFilter, expiringMonths, sort, sortDir])

  useEffect(() => { load() }, [load])

  useEffect(() => {
    api('/api/vendors?limit=500').then(r => r.ok && r.json()).then(d => d && setVendors(d.vendors))
  }, [])

  // Reset to page 1 when filters change
  useEffect(() => { setPage(1) }, [search, vendorFilter, expiringMonths])

  async function handleAdd(e) {
    e.preventDefault(); setAddError(''); setAddSubmitting(true)
    const r = await api('/api/contracts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(addForm) })
    const data = await r.json()
    setAddSubmitting(false)
    if (!r.ok) { setAddError(data.error); return }
    setAddOpen(false); setAddForm(EMPTY_FORM); load()
  }

  async function handleEdit(e) {
    e.preventDefault(); setEditError(''); setEditSubmitting(true)
    const r = await api(`/api/contracts/${editId}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(editForm) })
    const data = await r.json()
    setEditSubmitting(false)
    if (!r.ok) { setEditError(data.error); return }
    setEditId(null); load()
  }

  async function handleDelete(id) {
    if (!confirm('Delete this contract?')) return
    setDeleteError('')
    const r = await api(`/api/contracts/${id}`, { method: 'DELETE' })
    const data = await r.json()
    if (!r.ok) setDeleteError(data.error)
    else load()
  }

  function openEdit(contract) {
    setEditId(contract.id)
    setEditForm({
      vendor_id: contract.vendor_id,
      product: contract.product,
      description: contract.description || '',
      contract_number: contract.contract_number || '',
      effective_date: contract.effective_date,
      expiration_date: contract.expiration_date,
      notes: contract.notes || '',
    })
    setEditError('')
  }

  function handleSort(field) {
    if (sort === field) setSortDir(d => d === 'asc' ? 'desc' : 'asc')
    else { setSort(field); setSortDir('asc') }
  }

  const totalPages = Math.ceil(total / limit)

  return (
    <div className="p-8 space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold">Contracts</h2>
        {can('can_manage_contracts') && (
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setImportOpen(true)}>
              <Upload className="h-4 w-4 mr-1" />Import
            </Button>
            <ImportDialog
              open={importOpen}
              onClose={() => setImportOpen(false)}
              title="Import Contracts"
              templatePath="/templates/contracts-import-template.csv"
              uploadPath="/api/contracts/import"
              onSuccess={load}
            />
            <Dialog open={addOpen} onOpenChange={setAddOpen}>
            <DialogTrigger asChild>
              <Button size="sm"><Plus className="h-4 w-4 mr-1" />Add contract</Button>
            </DialogTrigger>
            <DialogContent className="max-h-[90vh] overflow-y-auto">
              <DialogHeader><DialogTitle>New contract</DialogTitle></DialogHeader>
              <ContractForm form={addForm} setForm={setAddForm} vendors={vendors} error={addError} onSubmit={handleAdd} submitting={addSubmitting} />
            </DialogContent>
          </Dialog>
          </div>
        )}
      </div>

      {/* Edit dialog */}
      <Dialog open={!!editId} onOpenChange={open => !open && setEditId(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Edit contract</DialogTitle></DialogHeader>
          <ContractForm form={editForm} setForm={setEditForm} vendors={vendors} error={editError} onSubmit={handleEdit} submitting={editSubmitting} />
        </DialogContent>
      </Dialog>

      {/* Filters */}
      <Card>
        <CardContent className="pt-4">
          <div className="flex flex-wrap gap-3">
            <Input placeholder="Search…" value={search} onChange={e => setSearch(e.target.value)} className="w-48" />
            <Select value={vendorFilter} onChange={e => setVendorFilter(e.target.value)} className="w-48">
              <option value="">All vendors</option>
              {vendors.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}
            </Select>
            <Select value={expiringMonths} onChange={e => setExpiringMonths(e.target.value)} className="w-56">
              <option value="">All expiration dates</option>
              <option value="3">Expiring within 3 months</option>
              <option value="6">Expiring within 6 months</option>
              <option value="12">Expiring within 12 months</option>
              <option value="18">Expiring within 18 months</option>
            </Select>
          </div>
        </CardContent>
      </Card>

      {deleteError && <p className="text-sm text-destructive bg-destructive/10 rounded-md px-3 py-2">{deleteError}</p>}

      {/* Table */}
      <div className="rounded-md border overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-muted/50">
            <tr>
              <th className="text-left py-2 px-4 font-medium">Status</th>
              <SortTh label="Vendor" field="vendor_name" sort={sort} sortDir={sortDir} onSort={handleSort} />
              <SortTh label="Product" field="product" sort={sort} sortDir={sortDir} onSort={handleSort} />
              <th className="text-left py-2 px-4 font-medium">Contract #</th>
              <SortTh label="Effective" field="effective_date" sort={sort} sortDir={sortDir} onSort={handleSort} />
              <SortTh label="Expiration" field="expiration_date" sort={sort} sortDir={sortDir} onSort={handleSort} />
              {can('can_manage_contracts') && <th className="py-2 px-4" />}
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr><td colSpan={7} className="py-8 text-center text-muted-foreground text-sm">Loading…</td></tr>
            )}
            {!loading && contracts.length === 0 && (
              <tr><td colSpan={7} className="py-8 text-center text-muted-foreground text-sm">No contracts found.</td></tr>
            )}
            {!loading && contracts.map(c => (
              <tr key={c.id} className="border-t hover:bg-muted/30">
                <td className="py-2 px-4"><StatusBadge status={c.status} /></td>
                <td className="py-2 px-4 font-medium">{c.vendor_name}</td>
                <td className="py-2 px-4">{c.product}</td>
                <td className="py-2 px-4 text-muted-foreground">{c.contract_number || '—'}</td>
                <td className="py-2 px-4 text-muted-foreground">{c.effective_date}</td>
                <td className="py-2 px-4 text-muted-foreground">{c.expiration_date}</td>
                {can('can_manage_contracts') && (
                  <td className="py-2 px-4 whitespace-nowrap text-right">
                    <Button variant="ghost" size="sm" className="h-7 text-xs mr-1" onClick={() => openEdit(c)}>Edit</Button>
                    <Button variant="ghost" size="sm" className="h-7 text-xs text-destructive hover:text-destructive" onClick={() => handleDelete(c.id)}>Delete</Button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>{total} contracts</span>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span>Page {page} of {totalPages}</span>
            <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage(p => p + 1)}>
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}

function SortTh({ label, field, sort, sortDir, onSort }) {
  const active = sort === field
  return (
    <th className="text-left py-2 px-4 font-medium">
      <button onClick={() => onSort(field)} className="flex items-center gap-1 hover:text-foreground">
        {label}
        <span className="text-xs opacity-50">{active ? (sortDir === 'asc' ? '↑' : '↓') : '↕'}</span>
      </button>
    </th>
  )
}
