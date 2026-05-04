import { useEffect, useState, useCallback } from 'react'
import { useAuth } from '@/contexts/AuthContext'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Plus, ChevronLeft, ChevronRight, Copy, Lock, ClipboardList, Upload } from 'lucide-react'
import { Combobox } from '@/components/ui/combobox'
import { pivotCommitments, totalCommitments } from '@/lib/commitments'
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


const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

const EMPTY_FORM = {
  department_id: '', vendor_id: '', category_id: '', cost_center_id: '', gl_account_id: '',
  contract_id: '', product_service: '', opex_or_capex: 'opex',
  ...Object.fromEntries(MONTHS.map(m => [`${m}_amount`, '0'])),
}

function fmt(n) {
  if (!n && n !== 0) return '—'
  return Number(n).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 })
}

function SortTh({ label, field, sort, sortDir, onSort, className = '' }) {
  const active = sort === field
  return (
    <th className={`text-left py-2 px-3 font-medium whitespace-nowrap ${className}`}>
      <button onClick={() => onSort(field)} className="flex items-center gap-1 hover:text-foreground">
        {label}
        <span className="text-xs opacity-50">{active ? (sortDir === 'asc' ? '↑' : '↓') : '↕'}</span>
      </button>
    </th>
  )
}

function LineItemForm({ form, setForm, vendors, departments, categories, costCenters, glAccounts, contracts, error, onSubmit, submitting, onCancel }) {
  const [fullYearAmt, setFullYearAmt] = useState('')
  const [splitEvenly, setSplitEvenly] = useState(false)
  const totalAmt = MONTHS.reduce((sum, m) => sum + parseFloat(form[`${m}_amount`] || 0), 0)

  function applySplit(amount) {
    const monthly = Math.round((parseFloat(amount) / 12) * 100) / 100
    setForm(f => ({ ...f, ...Object.fromEntries(MONTHS.map(m => [`${m}_amount`, String(monthly)])) }))
  }

  function handleFullYearChange(val) {
    setFullYearAmt(val)
    if (splitEvenly && val !== '') applySplit(val)
  }

  function handleSplitToggle(checked) {
    setSplitEvenly(checked)
    if (checked && fullYearAmt !== '') applySplit(fullYearAmt)
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {error && <p className="text-sm text-destructive bg-destructive/10 rounded-md px-3 py-2">{error}</p>}

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1">
          <label className="text-sm font-medium">Department *</label>
          <Combobox value={form.department_id} onChange={val => setForm(f => ({ ...f, department_id: val }))} options={departments.map(d => ({ value: d.id, label: d.name }))} placeholder="Select…" required className="w-full" />
        </div>
        <div className="space-y-1">
          <label className="text-sm font-medium">Vendor *</label>
          <Combobox value={form.vendor_id} onChange={val => setForm(f => ({ ...f, vendor_id: val }))} options={vendors.map(v => ({ value: v.id, label: v.name }))} placeholder="Select…" required className="w-full" />
        </div>
        <div className="col-span-2 space-y-1">
          <label className="text-sm font-medium">Product / Service *</label>
          <Input value={form.product_service} onChange={e => setForm(f => ({ ...f, product_service: e.target.value }))} required className="w-full" />
        </div>
        <div className="space-y-1">
          <label className="text-sm font-medium">Category *</label>
          <Combobox value={form.category_id} onChange={val => setForm(f => ({ ...f, category_id: val }))} options={categories.map(c => ({ value: c.id, label: c.name }))} placeholder="Select…" required className="w-full" />
        </div>
        <div className="space-y-1">
          <label className="text-sm font-medium">OpEx / CapEx *</label>
          <Combobox value={form.opex_or_capex} onChange={val => setForm(f => ({ ...f, opex_or_capex: val }))} options={[{ value: 'opex', label: 'OpEx' }, { value: 'capex', label: 'CapEx' }]} className="w-full" />
        </div>
        <div className="space-y-1">
          <label className="text-sm font-medium">Cost Center *</label>
          <Combobox value={form.cost_center_id} onChange={val => setForm(f => ({ ...f, cost_center_id: val }))} options={costCenters.map(c => ({ value: c.id, label: `${c.code} — ${c.name}` }))} placeholder="Select…" required className="w-full" />
        </div>
        <div className="space-y-1">
          <label className="text-sm font-medium">GL Account *</label>
          <Combobox value={form.gl_account_id} onChange={val => setForm(f => ({ ...f, gl_account_id: val }))} options={glAccounts.map(g => ({ value: g.id, label: `${g.code} — ${g.name}` }))} placeholder="Select…" required className="w-full" />
        </div>
        <div className="col-span-2 space-y-1">
          <label className="text-sm font-medium">Contract (optional)</label>
          <Combobox value={form.contract_id} onChange={val => setForm(f => ({ ...f, contract_id: val }))} options={[{ value: '', label: 'None' }, ...contracts.map(c => ({ value: c.id, label: `${c.vendor_name} — ${c.product}` }))]} placeholder="None" className="w-full" />
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between mb-2">
          <label className="text-sm font-medium">Monthly amounts</label>
          <span className="text-sm text-muted-foreground">Total: ${fmt(totalAmt)}</span>
        </div>
        <div className="flex items-center gap-4 mb-3">
          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Full year amount</label>
            <Input
              type="number"
              min="0"
              step="0.01"
              value={fullYearAmt}
              onChange={e => handleFullYearChange(e.target.value)}
              placeholder="0.00"
              className="w-40"
            />
          </div>
          <label className="flex items-center gap-2 text-sm cursor-pointer pt-4">
            <input
              type="checkbox"
              checked={splitEvenly}
              onChange={e => handleSplitToggle(e.target.checked)}
              className="rounded"
            />
            Split evenly
          </label>
        </div>
        <div className="grid grid-cols-4 gap-2">
          {MONTHS.map((m, i) => (
            <div key={m} className="space-y-1">
              <label className="text-xs text-muted-foreground">{MONTH_LABELS[i]}</label>
              <Input
                type="number"
                min="0"
                step="0.01"
                value={form[`${m}_amount`]}
                onChange={e => setForm(f => ({ ...f, [`${m}_amount`]: e.target.value }))}
                className="w-full"
              />
            </div>
          ))}
        </div>
      </div>

      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="outline" onClick={onCancel}>Cancel</Button>
        <Button type="submit" disabled={submitting}>{submitting ? 'Saving…' : 'Save line item'}</Button>
      </div>
    </form>
  )
}

const MONTH_LABELS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

function PriorCommitmentsTable({ rows, year }) {
  if (!rows || rows.length === 0) {
    return <p className="text-sm text-muted-foreground py-4 text-center">No prior commitments for {year}.</p>
  }

  const pivoted = pivotCommitments(rows)
  const grandTotal = totalCommitments(rows)

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">
        Amortized spend committed from prior-year invoices that falls in {year}.
      </p>
      <div className="rounded-md border overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-muted/50">
            <tr>
              <th className="text-left py-2 px-3 font-medium whitespace-nowrap">Department</th>
              {MONTH_LABELS_SHORT.map(m => (
                <th key={m} className="text-right py-2 px-2 font-medium">{m}</th>
              ))}
              <th className="text-right py-2 px-3 font-medium">Total</th>
            </tr>
          </thead>
          <tbody>
            {pivoted.map(dept => (
              <tr key={dept.department_id} className="border-t hover:bg-muted/30">
                <td className="py-2 px-3 font-medium whitespace-nowrap">{dept.department_name}</td>
                {Array.from({ length: 12 }, (_, i) => i + 1).map(m => (
                  <td key={m} className="py-2 px-2 text-right text-muted-foreground tabular-nums">
                    {dept.months[m] ? fmt(dept.months[m]) : '—'}
                  </td>
                ))}
                <td className="py-2 px-3 text-right font-medium tabular-nums">${fmt(dept.total)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot className="border-t bg-muted/30">
            <tr>
              <td className="py-2 px-3 font-semibold">Total</td>
              {Array.from({ length: 12 }, (_, i) => i + 1).map(m => {
                const monthTotal = rows.filter(r => r.month === m).reduce((s, r) => s + r.total, 0)
                return (
                  <td key={m} className="py-2 px-2 text-right font-medium tabular-nums">
                    {monthTotal ? fmt(monthTotal) : '—'}
                  </td>
                )
              })}
              <td className="py-2 px-3 text-right font-semibold tabular-nums">${fmt(grandTotal)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  )
}

export default function Budget() {
  const { can } = useAuth()
  const [budgetYears, setBudgetYears] = useState([])
  const [selectedYear, setSelectedYear] = useState(null)
  const [lineItems, setLineItems] = useState([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(false)

  // Reference data
  const [vendors, setVendors] = useState([])
  const [departments, setDepartments] = useState([])
  const [categories, setCategories] = useState([])
  const [costCenters, setCostCenters] = useState([])
  const [glAccounts, setGlAccounts] = useState([])
  const [contracts, setContracts] = useState([])

  // Filters
  const [deptFilter, setDeptFilter] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('')
  const [vendorFilter, setVendorFilter] = useState('')
  const [opexFilter, setOpexFilter] = useState('')
  const [sort, setSort] = useState('department_name')
  const [sortDir, setSortDir] = useState('asc')

  // Add year dialog
  const [addYearOpen, setAddYearOpen] = useState(false)
  const [newYear, setNewYear] = useState('')
  const [yearError, setYearError] = useState('')
  const [yearSubmitting, setYearSubmitting] = useState(false)

  // Add/Edit line item dialog
  const [formOpen, setFormOpen] = useState(false)
  const [editId, setEditId] = useState(null)
  const [form, setForm] = useState(EMPTY_FORM)
  const [formError, setFormError] = useState('')
  const [formSubmitting, setFormSubmitting] = useState(false)

  // Copy dialog
  const [copyOpen, setCopyOpen] = useState(false)
  const [copySourceId, setCopySourceId] = useState('')
  const [copyError, setCopyError] = useState('')
  const [copySubmitting, setCopySubmitting] = useState(false)

  const [deleteError, setDeleteError] = useState('')
  const [lockedMonths, setLockedMonths] = useState([])
  const [commitmentsOpen, setCommitmentsOpen] = useState(false)
  const [commitmentRows, setCommitmentRows] = useState([])
  const [commitmentsYear, setCommitmentsYear] = useState(null)
  const [importOpen, setImportOpen] = useState(false)
  const limit = 50

  // Load reference data once
  useEffect(() => {
    api('/api/vendors?limit=500').then(r => r.ok && r.json()).then(d => d && setVendors(d.vendors))
    api('/api/departments').then(r => r.ok && r.json()).then(d => d && setDepartments((d.departments || []).filter(dept => dept.is_active)))
    api('/api/categories').then(r => r.ok && r.json()).then(d => d && setCategories(d.categories))
    api('/api/cost-centers?limit=500').then(r => r.ok && r.json()).then(d => d && setCostCenters(d.cost_centers))
    api('/api/gl-accounts?limit=500').then(r => r.ok && r.json()).then(d => d && setGlAccounts(d.gl_accounts))
    api('/api/contracts?limit=500').then(r => r.ok && r.json()).then(d => d && setContracts(d.contracts))
  }, [])

  // Load budget years
  const loadYears = useCallback(async () => {
    const r = await api('/api/budget-years')
    if (r.ok) {
      const data = await r.json()
      setBudgetYears(data.budget_years)
      if (!selectedYear && data.budget_years.length > 0) {
        setSelectedYear(data.budget_years[0].id)
      }
    }
  }, [selectedYear])

  useEffect(() => { loadYears() }, [loadYears])

  useEffect(() => {
    if (!selectedYear) return
    api(`/api/budget-years/${selectedYear}/reconciliation`).then(r => r.ok && r.json()).then(d => d && setLockedMonths(d.locked_months))
  }, [selectedYear])

  // Load line items
  const loadItems = useCallback(async () => {
    if (!selectedYear) return
    setLoading(true)
    const params = new URLSearchParams({ page, limit, sort, dir: sortDir })
    if (deptFilter) params.set('department_id', deptFilter)
    if (categoryFilter) params.set('category_id', categoryFilter)
    if (vendorFilter) params.set('vendor_id', vendorFilter)
    if (opexFilter) params.set('opex_or_capex', opexFilter)
    const r = await api(`/api/budget-years/${selectedYear}/line-items?${params}`)
    if (r.ok) {
      const data = await r.json()
      setLineItems(data.line_items)
      setTotal(data.total)
    }
    setLoading(false)
  }, [selectedYear, page, deptFilter, categoryFilter, vendorFilter, opexFilter, sort, sortDir])

  useEffect(() => { loadItems() }, [loadItems])
  useEffect(() => { setPage(1) }, [selectedYear, deptFilter, categoryFilter, vendorFilter, opexFilter])

  async function handleAddYear(e) {
    e.preventDefault(); setYearError(''); setYearSubmitting(true)
    const r = await api('/api/budget-years', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ year: parseInt(newYear) }) })
    const data = await r.json()
    setYearSubmitting(false)
    if (!r.ok) { setYearError(data.error); return }
    setAddYearOpen(false); setNewYear('')
    await loadYears()
    setSelectedYear(data.budget_year.id)
    openCommitments(data.budget_year.id)
  }

  async function openCommitments(yearId) {
    const id = yearId || selectedYear
    if (!id) return
    const r = await api(`/api/budget-years/${id}/prior-commitments`)
    if (!r.ok) return
    const data = await r.json()
    setCommitmentRows(data.commitments)
    setCommitmentsYear(data.year)
    setCommitmentsOpen(true)
  }

  async function handleSubmitItem(e) {
    e.preventDefault(); setFormError(''); setFormSubmitting(true)
    const payload = { ...form }
    MONTHS.forEach(m => { payload[`${m}_amount`] = parseFloat(payload[`${m}_amount`] || 0) })
    if (!payload.contract_id) payload.contract_id = null

    let r
    if (editId) {
      r = await api(`/api/budget-years/${selectedYear}/line-items/${editId}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
    } else {
      r = await api(`/api/budget-years/${selectedYear}/line-items`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
    }
    const data = await r.json()
    setFormSubmitting(false)
    if (!r.ok) { setFormError(data.error); return }
    setFormOpen(false); setEditId(null); setForm(EMPTY_FORM); loadItems()
  }

  async function handleDelete(id) {
    if (!confirm('Delete this line item?')) return
    setDeleteError('')
    const r = await api(`/api/budget-years/${selectedYear}/line-items/${id}`, { method: 'DELETE' })
    const data = await r.json()
    if (!r.ok) setDeleteError(data.error)
    else loadItems()
  }

  async function handleCopy(e) {
    e.preventDefault(); setCopyError(''); setCopySubmitting(true)
    const r = await api(`/api/budget-years/${selectedYear}/line-items/copy-from/${copySourceId}`, { method: 'POST' })
    const data = await r.json()
    setCopySubmitting(false)
    if (!r.ok) { setCopyError(data.error); return }
    setCopyOpen(false); setCopySourceId(''); loadItems()
  }

  function openAdd() {
    setEditId(null); setForm(EMPTY_FORM); setFormError(''); setFormOpen(true)
  }

  function openEdit(item) {
    setEditId(item.id)
    setForm({
      department_id: item.department_id,
      vendor_id: item.vendor_id,
      category_id: item.category_id,
      cost_center_id: item.cost_center_id,
      gl_account_id: item.gl_account_id,
      contract_id: item.contract_id || '',
      product_service: item.product_service,
      opex_or_capex: item.opex_or_capex,
      ...Object.fromEntries(MONTHS.map(m => [`${m}_amount`, String(item[`${m}_amount`] ?? 0)])),
    })
    setFormError(''); setFormOpen(true)
  }

  function handleSort(field) {
    if (sort === field) setSortDir(d => d === 'asc' ? 'desc' : 'asc')
    else { setSort(field); setSortDir('asc') }
  }

  const totalPages = Math.ceil(total / limit)
  const selectedYearObj = budgetYears.find(y => y.id === selectedYear)
  const otherYears = budgetYears.filter(y => y.id !== selectedYear)

  return (
    <div className="p-8 space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold">Budget</h2>
        <div className="flex items-center gap-2">
          {selectedYear && (
            <Button variant="outline" size="sm" onClick={() => openCommitments()}>
              <ClipboardList className="h-4 w-4 mr-1" />Prior commitments
            </Button>
          )}
          {can('can_manage_budget') && selectedYear && otherYears.length > 0 && (
            <Button variant="outline" size="sm" onClick={() => { setCopySourceId(''); setCopyError(''); setCopyOpen(true) }}>
              <Copy className="h-4 w-4 mr-1" />Copy from year
            </Button>
          )}
          {can('can_manage_budget') && selectedYear && (
            <Button variant="outline" size="sm" onClick={() => setImportOpen(true)}>
              <Upload className="h-4 w-4 mr-1" />Import
            </Button>
          )}
          {can('can_manage_budget') && selectedYear && (
            <Button size="sm" disabled={lockedMonths.length > 0} onClick={openAdd}><Plus className="h-4 w-4 mr-1" />Add line item</Button>
          )}
          {can('can_manage_budget') && (
            <Button variant="outline" size="sm" onClick={() => { setNewYear(''); setYearError(''); setAddYearOpen(true) }}>
              <Plus className="h-4 w-4 mr-1" />New year
            </Button>
          )}
        </div>
      </div>

      <ImportDialog
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title="Import Budget Line Items"
        templatePath="/templates/line-items-import-template.csv"
        uploadPath={`/api/budget-years/${selectedYear}/line-items/import`}
        onSuccess={loadItems}
      />

      {/* Year selector */}
      {budgetYears.length > 0 ? (
        <div className="flex gap-2 flex-wrap">
          {budgetYears.map(y => (
            <button
              key={y.id}
              onClick={() => setSelectedYear(y.id)}
              className={`px-4 py-1.5 rounded-full text-sm font-medium border transition-colors ${
                selectedYear === y.id
                  ? 'bg-primary text-primary-foreground border-primary'
                  : 'border-border hover:bg-muted'
              }`}
            >
              {y.year}
            </button>
          ))}
        </div>
      ) : (
        <Card>
          <CardContent className="py-8 text-center text-muted-foreground text-sm">
            No budget years yet.{can('can_manage_budget') && ' Click "New year" to create one.'}
          </CardContent>
        </Card>
      )}

      {selectedYear && (
        <>
          {/* Filters */}
          <Card>
            <CardContent className="pt-4">
              <div className="flex flex-wrap gap-3">
                <Combobox value={deptFilter} onChange={val => setDeptFilter(val)} options={[{ value: '', label: 'All departments' }, ...departments.map(d => ({ value: d.id, label: d.name }))]} className="w-48" />
                <Combobox value={vendorFilter} onChange={val => setVendorFilter(val)} options={[{ value: '', label: 'All vendors' }, ...vendors.map(v => ({ value: v.id, label: v.name }))]} className="w-48" />
                <Combobox value={categoryFilter} onChange={val => setCategoryFilter(val)} options={[{ value: '', label: 'All categories' }, ...categories.map(c => ({ value: c.id, label: c.name }))]} className="w-48" />
                <Combobox value={opexFilter} onChange={val => setOpexFilter(val)} options={[{ value: '', label: 'OpEx + CapEx' }, { value: 'opex', label: 'OpEx only' }, { value: 'capex', label: 'CapEx only' }]} className="w-40" />
              </div>
            </CardContent>
          </Card>

          {deleteError && <p className="text-sm text-destructive bg-destructive/10 rounded-md px-3 py-2">{deleteError}</p>}
          {lockedMonths.length > 0 && (
            <div className="flex items-center gap-2 rounded-md bg-amber-50 border border-amber-200 px-3 py-2 text-sm text-amber-800">
              <Lock className="h-4 w-4 shrink-0" />
              {lockedMonths.length} month{lockedMonths.length !== 1 ? 's' : ''} locked — line items cannot be edited or deleted.
            </div>
          )}

          {/* Table */}
          <div className="rounded-md border overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/50">
                <tr>
                  <SortTh label="Department" field="department_name" sort={sort} sortDir={sortDir} onSort={handleSort} />
                  <SortTh label="Vendor" field="vendor_name" sort={sort} sortDir={sortDir} onSort={handleSort} />
                  <SortTh label="Product / Service" field="product_service" sort={sort} sortDir={sortDir} onSort={handleSort} />
                  <SortTh label="Category" field="category_name" sort={sort} sortDir={sortDir} onSort={handleSort} />
                  <SortTh label="Type" field="opex_or_capex" sort={sort} sortDir={sortDir} onSort={handleSort} />
                  {MONTH_LABELS.map(m => (
                    <th key={m} className="text-right py-2 px-3 font-medium">{m}</th>
                  ))}
                  <SortTh label="Total" field="total_amount" sort={sort} sortDir={sortDir} onSort={handleSort} className="text-right" />
                  {can('can_manage_budget') && <th className="py-2 px-3" />}
                </tr>
              </thead>
              <tbody>
                {loading && (
                  <tr><td colSpan={18} className="py-8 text-center text-muted-foreground">Loading…</td></tr>
                )}
                {!loading && lineItems.length === 0 && (
                  <tr><td colSpan={18} className="py-8 text-center text-muted-foreground">No line items found.</td></tr>
                )}
                {!loading && lineItems.map(item => (
                  <tr key={item.id} className="border-t hover:bg-muted/30">
                    <td className="py-2 px-3 font-medium whitespace-nowrap">{item.department_name}</td>
                    <td className="py-2 px-3 whitespace-nowrap">{item.vendor_name}</td>
                    <td className="py-2 px-3">{item.product_service}</td>
                    <td className="py-2 px-3 text-muted-foreground whitespace-nowrap">{item.category_name}</td>
                    <td className="py-2 px-3">
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium uppercase ${item.opex_or_capex === 'capex' ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-700'}`}>
                        {item.opex_or_capex}
                      </span>
                    </td>
                    {MONTHS.map(m => (
                      <td key={m} className="py-2 px-3 text-right text-muted-foreground tabular-nums">
                        {item[`${m}_amount`] ? fmt(item[`${m}_amount`]) : '—'}
                      </td>
                    ))}
                    <td className="py-2 px-3 text-right font-medium tabular-nums">${fmt(item.total_amount)}</td>
                    {can('can_manage_budget') && (
                      <td className="py-2 px-3 whitespace-nowrap text-right">
                        <Button variant="ghost" size="sm" className="h-7 text-xs mr-1" disabled={lockedMonths.length > 0} onClick={() => openEdit(item)}>Edit</Button>
                        <Button variant="ghost" size="sm" className="h-7 text-xs text-destructive hover:text-destructive" disabled={lockedMonths.length > 0} onClick={() => handleDelete(item.id)}>Delete</Button>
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
              <span>{total} line items</span>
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
        </>
      )}

      {/* Add year dialog */}
      <Dialog open={addYearOpen} onOpenChange={setAddYearOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>New budget year</DialogTitle></DialogHeader>
          <form onSubmit={handleAddYear} className="space-y-3">
            {yearError && <p className="text-sm text-destructive bg-destructive/10 rounded-md px-3 py-2">{yearError}</p>}
            <div className="space-y-1">
              <label className="text-sm font-medium">Year *</label>
              <Input type="number" value={newYear} onChange={e => setNewYear(e.target.value)} placeholder="2025" required min="2000" max="2100" className="w-full" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setAddYearOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={yearSubmitting}>{yearSubmitting ? 'Creating…' : 'Create year'}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Add/Edit line item dialog */}
      <Dialog open={formOpen} onOpenChange={open => { if (!open) { setFormOpen(false); setEditId(null) } }}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{editId ? 'Edit line item' : 'New line item'}</DialogTitle></DialogHeader>
          <LineItemForm
            form={form} setForm={setForm}
            vendors={vendors} departments={departments} categories={categories}
            costCenters={costCenters} glAccounts={glAccounts} contracts={contracts}
            error={formError} onSubmit={handleSubmitItem} submitting={formSubmitting}
            onCancel={() => { setFormOpen(false); setEditId(null) }}
          />
        </DialogContent>
      </Dialog>

      {/* Copy from year dialog */}
      <Dialog open={copyOpen} onOpenChange={setCopyOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Copy line items from another year</DialogTitle></DialogHeader>
          <form onSubmit={handleCopy} className="space-y-3">
            {copyError && <p className="text-sm text-destructive bg-destructive/10 rounded-md px-3 py-2">{copyError}</p>}
            <p className="text-sm text-muted-foreground">
              All line items from the selected year will be copied into <strong>{selectedYearObj?.year}</strong> with monthly amounts reset to zero.
            </p>
            <div className="space-y-1">
              <label className="text-sm font-medium">Copy from *</label>
              <Combobox value={copySourceId} onChange={val => setCopySourceId(val)} options={otherYears.map(y => ({ value: y.id, label: String(y.year) }))} placeholder="Select year…" required className="w-full" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setCopyOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={copySubmitting}>{copySubmitting ? 'Copying…' : 'Copy line items'}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Prior commitments dialog */}
      <Dialog open={commitmentsOpen} onOpenChange={setCommitmentsOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Prior commitments — {commitmentsYear}</DialogTitle>
          </DialogHeader>
          <PriorCommitmentsTable rows={commitmentRows} year={commitmentsYear} />
          <div className="flex justify-end pt-2">
            <Button onClick={() => setCommitmentsOpen(false)}>Continue to budget</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
