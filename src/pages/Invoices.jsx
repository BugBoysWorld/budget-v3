import { useEffect, useState, useCallback } from 'react'
import { useAuth } from '@/contexts/AuthContext'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Plus, ChevronLeft, ChevronRight, Lock, Upload } from 'lucide-react'
import { generateAmortizationSchedule } from '@/lib/amortization'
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

function fmtAmount(n) {
  if (n == null) return '—'
  return Number(n).toLocaleString('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2 })
}

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const MONTH_OPTIONS = [
  { value: '01', label: 'January' }, { value: '02', label: 'February' },
  { value: '03', label: 'March' }, { value: '04', label: 'April' },
  { value: '05', label: 'May' }, { value: '06', label: 'June' },
  { value: '07', label: 'July' }, { value: '08', label: 'August' },
  { value: '09', label: 'September' }, { value: '10', label: 'October' },
  { value: '11', label: 'November' }, { value: '12', label: 'December' },
]

const YEAR_RANGE = Array.from({ length: 16 }, (_, i) => 2020 + i) // 2020-2035

const EMPTY_BUDGETED_FORM = {
  invoiceType: 'budgeted',
  line_item_id: '', amount: '', invoice_date: '',
  internal_invoice_number: '', vendor_invoice_number: '', description: '',
  is_amortized: false,
  amortization_start_year: '', amortization_start_month: '',
  amortization_end_year: '', amortization_end_month: '',
}

const EMPTY_UNBUDGETED_FORM = {
  invoiceType: 'unbudgeted',
  department_id: '', vendor_id: '', category_id: '', opex_or_capex: 'opex',
  amount: '', invoice_date: '',
  internal_invoice_number: '', vendor_invoice_number: '', description: '',
  is_amortized: false,
  amortization_start_year: '', amortization_start_month: '',
  amortization_end_year: '', amortization_end_month: '',
}

function AmortizationDatePicker({ label, yearVal, monthVal, onYearChange, onMonthChange }) {
  return (
    <div className="space-y-1">
      <label className="text-sm font-medium">{label}</label>
      <div className="flex gap-2">
        <Select value={monthVal} onChange={e => onMonthChange(e.target.value)} className="flex-1">
          <option value="">Month</option>
          {MONTH_NAMES.map((m, i) => <option key={i + 1} value={i + 1}>{m}</option>)}
        </Select>
        <Select value={yearVal} onChange={e => onYearChange(e.target.value)} className="w-24">
          <option value="">Year</option>
          {YEAR_RANGE.map(y => <option key={y} value={y}>{y}</option>)}
        </Select>
      </div>
    </div>
  )
}

function InvoiceForm({ form, setForm, lineItems, vendors, departments, categories, contracts, error, onSubmit, submitting, onCancel, isEdit }) {
  const isBudgeted = form.invoiceType === 'budgeted'
  const selectedLineItem = isBudgeted ? lineItems.find(li => li.id === form.line_item_id) : null

  // Auto-fill amortization dates from contract when line item changes
  function handleLineItemChange(lineItemId) {
    const li = lineItems.find(l => l.id === lineItemId)
    const updates = { line_item_id: lineItemId }
    if (li?.contract_id && form.is_amortized) {
      const contract = contracts.find(c => c.id === li.contract_id)
      if (contract) {
        updates.amortization_start_year = String(parseInt(contract.effective_date.slice(0, 4)))
        updates.amortization_start_month = String(parseInt(contract.effective_date.slice(5, 7)))
        updates.amortization_end_year = String(parseInt(contract.expiration_date.slice(0, 4)))
        updates.amortization_end_month = String(parseInt(contract.expiration_date.slice(5, 7)))
      }
    }
    setForm(f => ({ ...f, ...updates }))
  }

  // Auto-fill when amortized toggle is turned on and line item already has a contract
  function handleAmortizedToggle(checked) {
    const updates = { is_amortized: checked }
    if (checked && selectedLineItem?.contract_id) {
      const contract = contracts.find(c => c.id === selectedLineItem.contract_id)
      if (contract) {
        updates.amortization_start_year = String(parseInt(contract.effective_date.slice(0, 4)))
        updates.amortization_start_month = String(parseInt(contract.effective_date.slice(5, 7)))
        updates.amortization_end_year = String(parseInt(contract.expiration_date.slice(0, 4)))
        updates.amortization_end_month = String(parseInt(contract.expiration_date.slice(5, 7)))
      }
    }
    setForm(f => ({ ...f, ...updates }))
  }

  // Preview calculation
  let amortizationPreview = null
  if (form.is_amortized && form.amount && form.amortization_start_year && form.amortization_start_month && form.amortization_end_year && form.amortization_end_month) {
    const entries = generateAmortizationSchedule(
      parseFloat(form.amount) || 0,
      parseInt(form.amortization_start_year), parseInt(form.amortization_start_month),
      parseInt(form.amortization_end_year), parseInt(form.amortization_end_month),
    )
    if (entries.length > 0) {
      amortizationPreview = { count: entries.length, monthly: entries[0].amount }
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {error && <p className="text-sm text-destructive bg-destructive/10 rounded-md px-3 py-2">{error}</p>}

      {/* Type selector — only on new invoices */}
      {!isEdit && (
        <div className="flex rounded-md border overflow-hidden">
          <button
            type="button"
            onClick={() => setForm({ ...EMPTY_BUDGETED_FORM })}
            className={`flex-1 py-2 text-sm font-medium transition-colors ${isBudgeted ? 'bg-primary text-primary-foreground' : 'hover:bg-muted'}`}
          >
            Budgeted
          </button>
          <button
            type="button"
            onClick={() => setForm({ ...EMPTY_UNBUDGETED_FORM })}
            className={`flex-1 py-2 text-sm font-medium transition-colors ${!isBudgeted ? 'bg-primary text-primary-foreground' : 'hover:bg-muted'}`}
          >
            Unbudgeted
          </button>
        </div>
      )}

      {isBudgeted ? (
        <>
          <div className="space-y-1">
            <label className="text-sm font-medium">Line item *</label>
            <Select value={form.line_item_id} onChange={e => handleLineItemChange(e.target.value)} required className="w-full">
              <option value="">Select line item…</option>
              {lineItems.map(li => (
                <option key={li.id} value={li.id}>{li.department_name} — {li.vendor_name} — {li.product_service}</option>
              ))}
            </Select>
          </div>
          {selectedLineItem && (
            <div className="grid grid-cols-3 gap-3 rounded-md bg-muted/50 px-3 py-2 text-sm">
              <div><span className="text-muted-foreground">Vendor: </span>{selectedLineItem.vendor_name}</div>
              <div><span className="text-muted-foreground">Dept: </span>{selectedLineItem.department_name}</div>
              <div><span className="text-muted-foreground">Category: </span>{selectedLineItem.category_name}</div>
            </div>
          )}
        </>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-sm font-medium">Department *</label>
            <Select value={form.department_id} onChange={e => setForm(f => ({ ...f, department_id: e.target.value }))} required className="w-full">
              <option value="">Select…</option>
              {departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
            </Select>
          </div>
          <div className="space-y-1">
            <label className="text-sm font-medium">Vendor *</label>
            <Select value={form.vendor_id} onChange={e => setForm(f => ({ ...f, vendor_id: e.target.value }))} required className="w-full">
              <option value="">Select…</option>
              {vendors.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}
            </Select>
          </div>
          <div className="space-y-1">
            <label className="text-sm font-medium">Category *</label>
            <Select value={form.category_id} onChange={e => setForm(f => ({ ...f, category_id: e.target.value }))} required className="w-full">
              <option value="">Select…</option>
              {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
          </div>
          <div className="space-y-1">
            <label className="text-sm font-medium">OpEx / CapEx *</label>
            <Select value={form.opex_or_capex} onChange={e => setForm(f => ({ ...f, opex_or_capex: e.target.value }))} className="w-full">
              <option value="opex">OpEx</option>
              <option value="capex">CapEx</option>
            </Select>
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1">
          <label className="text-sm font-medium">Invoice date *</label>
          <Input type="date" value={form.invoice_date} onChange={e => setForm(f => ({ ...f, invoice_date: e.target.value }))} required className="w-full" />
        </div>
        <div className="space-y-1">
          <label className="text-sm font-medium">Amount *</label>
          <Input type="number" min="0" step="0.01" value={form.amount} onChange={e => setForm(f => ({ ...f, amount: e.target.value }))} required className="w-full" placeholder="0.00" />
        </div>
        <div className="space-y-1">
          <label className="text-sm font-medium">Internal invoice #</label>
          <Input value={form.internal_invoice_number} onChange={e => setForm(f => ({ ...f, internal_invoice_number: e.target.value }))} className="w-full" />
        </div>
        <div className="space-y-1">
          <label className="text-sm font-medium">Vendor invoice #</label>
          <Input value={form.vendor_invoice_number} onChange={e => setForm(f => ({ ...f, vendor_invoice_number: e.target.value }))} className="w-full" />
        </div>
        <div className="col-span-2 space-y-1">
          <label className="text-sm font-medium">{isBudgeted ? 'Description' : 'Product / Service'}</label>
          <Textarea value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} className="w-full" />
        </div>
      </div>

      {/* Amortization */}
      <div className="rounded-md border p-3 space-y-3">
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={form.is_amortized}
            onChange={e => handleAmortizedToggle(e.target.checked)}
            className="h-4 w-4"
          />
          <span className="text-sm font-medium">Amortize this invoice</span>
        </label>

        {form.is_amortized && (
          <>
            <div className="grid grid-cols-2 gap-3">
              <AmortizationDatePicker
                label="Start *"
                yearVal={form.amortization_start_year}
                monthVal={form.amortization_start_month}
                onYearChange={v => setForm(f => ({ ...f, amortization_start_year: v }))}
                onMonthChange={v => setForm(f => ({ ...f, amortization_start_month: v }))}
              />
              <AmortizationDatePicker
                label="End *"
                yearVal={form.amortization_end_year}
                monthVal={form.amortization_end_month}
                onYearChange={v => setForm(f => ({ ...f, amortization_end_year: v }))}
                onMonthChange={v => setForm(f => ({ ...f, amortization_end_month: v }))}
              />
            </div>
            {isBudgeted && selectedLineItem?.contract_id && (
              <p className="text-xs text-muted-foreground">
                Dates pre-filled from linked contract. You can override them above.
              </p>
            )}
            {amortizationPreview && (
              <div className="rounded-md bg-blue-50 text-blue-700 px-3 py-2 text-sm">
                {fmtAmount(amortizationPreview.monthly)}/month over {amortizationPreview.count} month{amortizationPreview.count !== 1 ? 's' : ''}
              </div>
            )}
          </>
        )}
      </div>

      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="outline" onClick={onCancel}>Cancel</Button>
        <Button type="submit" disabled={submitting}>{submitting ? 'Saving…' : 'Save invoice'}</Button>
      </div>
    </form>
  )
}

export default function Invoices() {
  const { can } = useAuth()
  const [budgetYears, setBudgetYears] = useState([])
  const [selectedYear, setSelectedYear] = useState(null)
  const [invoices, setInvoices] = useState([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(false)

  const [vendors, setVendors] = useState([])
  const [departments, setDepartments] = useState([])
  const [categories, setCategories] = useState([])
  const [contracts, setContracts] = useState([])
  const [lineItems, setLineItems] = useState([])
  const [lockedMonths, setLockedMonths] = useState([])

  const [typeFilter, setTypeFilter] = useState('')
  const [deptFilter, setDeptFilter] = useState('')
  const [vendorFilter, setVendorFilter] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('')
  const [monthFilter, setMonthFilter] = useState('')

  const [formOpen, setFormOpen] = useState(false)
  const [editId, setEditId] = useState(null)
  const [form, setForm] = useState(EMPTY_BUDGETED_FORM)
  const [formError, setFormError] = useState('')
  const [formSubmitting, setFormSubmitting] = useState(false)
  const [deleteError, setDeleteError] = useState('')
  const [importOpen, setImportOpen] = useState(false)
  const limit = 50

  useEffect(() => {
    api('/api/vendors?limit=500').then(r => r.ok && r.json()).then(d => d && setVendors(d.vendors))
    api('/api/departments').then(r => r.ok && r.json()).then(d => d && setDepartments((d.departments || []).filter(dept => dept.is_active)))
    api('/api/categories').then(r => r.ok && r.json()).then(d => d && setCategories(d.categories))
    api('/api/contracts?limit=500').then(r => r.ok && r.json()).then(d => d && setContracts(d.contracts))
  }, [])

  useEffect(() => {
    api('/api/budget-years').then(r => r.ok && r.json()).then(d => {
      if (!d) return
      setBudgetYears(d.budget_years)
      if (d.budget_years.length > 0) setSelectedYear(d.budget_years[0].id)
    })
  }, [])

  useEffect(() => {
    if (!selectedYear) return
    api(`/api/budget-years/${selectedYear}/line-items?limit=500`).then(r => r.ok && r.json()).then(d => d && setLineItems(d.line_items))
    api(`/api/budget-years/${selectedYear}/reconciliation`).then(r => r.ok && r.json()).then(d => d && setLockedMonths(d.locked_months))
  }, [selectedYear])

  const loadInvoices = useCallback(async () => {
    if (!selectedYear) return
    setLoading(true)
    const params = new URLSearchParams({ page, limit })
    if (typeFilter) params.set('type', typeFilter)
    if (deptFilter) params.set('department_id', deptFilter)
    if (vendorFilter) params.set('vendor_id', vendorFilter)
    if (categoryFilter) params.set('category_id', categoryFilter)
    if (monthFilter) params.set('month', monthFilter)
    const r = await api(`/api/budget-years/${selectedYear}/invoices?${params}`)
    if (r.ok) {
      const data = await r.json()
      setInvoices(data.invoices)
      setTotal(data.total)
    }
    setLoading(false)
  }, [selectedYear, page, typeFilter, deptFilter, vendorFilter, categoryFilter, monthFilter])

  useEffect(() => { loadInvoices() }, [loadInvoices])
  useEffect(() => { setPage(1) }, [selectedYear, typeFilter, deptFilter, vendorFilter, categoryFilter, monthFilter])

  const selectedYearObj = budgetYears.find(y => y.id === selectedYear)
  const monthOptions = selectedYearObj
    ? MONTH_OPTIONS.map(m => ({ value: `${selectedYearObj.year}-${m.value}`, label: m.label }))
    : []

  async function handleSubmit(e) {
    e.preventDefault(); setFormError(''); setFormSubmitting(true)
    const isBudgeted = form.invoiceType === 'budgeted'
    const payload = {
      invoice_date: form.invoice_date,
      amount: parseFloat(form.amount),
      internal_invoice_number: form.internal_invoice_number || null,
      vendor_invoice_number: form.vendor_invoice_number || null,
      description: form.description || null,
      is_amortized: form.is_amortized,
    }
    if (form.is_amortized) {
      payload.amortization_start_year = parseInt(form.amortization_start_year)
      payload.amortization_start_month = parseInt(form.amortization_start_month)
      payload.amortization_end_year = parseInt(form.amortization_end_year)
      payload.amortization_end_month = parseInt(form.amortization_end_month)
    }
    if (isBudgeted) {
      payload.line_item_id = form.line_item_id
    } else {
      payload.department_id = form.department_id
      payload.vendor_id = form.vendor_id
      payload.category_id = form.category_id
      payload.opex_or_capex = form.opex_or_capex
    }

    const url = editId
      ? `/api/budget-years/${selectedYear}/invoices/${editId}`
      : `/api/budget-years/${selectedYear}/invoices`
    const r = await api(url, { method: editId ? 'PUT' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
    const data = await r.json()
    setFormSubmitting(false)
    if (!r.ok) { setFormError(data.error); return }
    setFormOpen(false); setEditId(null); loadInvoices()
  }

  async function handleDelete(inv) {
    if (!confirm('Delete this invoice?')) return
    setDeleteError('')
    const r = await api(`/api/budget-years/${selectedYear}/invoices/${inv.id}`, { method: 'DELETE' })
    const data = await r.json()
    if (!r.ok) setDeleteError(data.error)
    else loadInvoices()
  }

  function openAdd() {
    setEditId(null); setForm({ ...EMPTY_BUDGETED_FORM }); setFormError(''); setFormOpen(true)
  }

  function openEdit(inv) {
    const isBudgeted = !!inv.line_item_id
    setEditId(inv.id)
    const base = {
      amount: String(inv.amount),
      invoice_date: inv.invoice_date,
      internal_invoice_number: inv.internal_invoice_number || '',
      vendor_invoice_number: inv.vendor_invoice_number || '',
      description: inv.description || '',
      is_amortized: !!inv.is_amortized,
      amortization_start_year: inv.amortization_start_year ? String(inv.amortization_start_year) : '',
      amortization_start_month: inv.amortization_start_month ? String(inv.amortization_start_month) : '',
      amortization_end_year: inv.amortization_end_year ? String(inv.amortization_end_year) : '',
      amortization_end_month: inv.amortization_end_month ? String(inv.amortization_end_month) : '',
    }
    if (isBudgeted) {
      setForm({ invoiceType: 'budgeted', line_item_id: inv.line_item_id, ...base })
    } else {
      setForm({ invoiceType: 'unbudgeted', department_id: inv.department_id, vendor_id: inv.vendor_id, category_id: inv.category_id, opex_or_capex: inv.opex_or_capex, ...base })
    }
    setFormError(''); setFormOpen(true)
  }

  const totalPages = Math.ceil(total / limit)

  function isInvoiceLocked(inv) {
    const month = parseInt(inv.invoice_date.slice(5, 7))
    return lockedMonths.some(lm => lm.month === month)
  }

  return (
    <div className="p-8 space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold">Invoices</h2>
        {can('can_manage_invoices') && selectedYear && (
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setImportOpen(true)}>
              <Upload className="h-4 w-4 mr-1" />Import
            </Button>
            <Button size="sm" onClick={openAdd}><Plus className="h-4 w-4 mr-1" />Add invoice</Button>
          </div>
        )}
      </div>

      <ImportDialog
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title="Import Invoices"
        templatePath="/templates/invoices-import-template.csv"
        uploadPath={`/api/budget-years/${selectedYear}/invoices/import`}
        onSuccess={loadInvoices}
      />

      {budgetYears.length > 0 ? (
        <div className="flex gap-2 flex-wrap">
          {budgetYears.map(y => (
            <button key={y.id} onClick={() => setSelectedYear(y.id)}
              className={`px-4 py-1.5 rounded-full text-sm font-medium border transition-colors ${selectedYear === y.id ? 'bg-primary text-primary-foreground border-primary' : 'border-border hover:bg-muted'}`}>
              {y.year}
            </button>
          ))}
        </div>
      ) : (
        <Card>
          <CardContent className="py-8 text-center text-muted-foreground text-sm">
            No budget years found. Create one in the Budget page first.
          </CardContent>
        </Card>
      )}

      {selectedYear && (
        <>
          <Card>
            <CardContent className="pt-4">
              <div className="flex flex-wrap gap-3">
                <Select value={typeFilter} onChange={e => setTypeFilter(e.target.value)} className="w-44">
                  <option value="">All types</option>
                  <option value="budgeted">Budgeted</option>
                  <option value="unbudgeted">Unbudgeted</option>
                </Select>
                <Select value={deptFilter} onChange={e => setDeptFilter(e.target.value)} className="w-48">
                  <option value="">All departments</option>
                  {departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                </Select>
                <Select value={vendorFilter} onChange={e => setVendorFilter(e.target.value)} className="w-48">
                  <option value="">All vendors</option>
                  {vendors.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}
                </Select>
                <Select value={categoryFilter} onChange={e => setCategoryFilter(e.target.value)} className="w-48">
                  <option value="">All categories</option>
                  {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </Select>
                <Select value={monthFilter} onChange={e => setMonthFilter(e.target.value)} className="w-40">
                  <option value="">All months</option>
                  {monthOptions.map(m => <option key={m.value} value={m.value}>{m.label}</option>)}
                </Select>
              </div>
            </CardContent>
          </Card>

          {deleteError && <p className="text-sm text-destructive bg-destructive/10 rounded-md px-3 py-2">{deleteError}</p>}

          <div className="rounded-md border overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-muted/50">
                <tr>
                  <th className="text-left py-2 px-4 font-medium">Date</th>
                  <th className="text-left py-2 px-4 font-medium">Type</th>
                  <th className="text-left py-2 px-4 font-medium">Department</th>
                  <th className="text-left py-2 px-4 font-medium">Vendor</th>
                  <th className="text-left py-2 px-4 font-medium">Line item / Description</th>
                  <th className="text-left py-2 px-4 font-medium">Category</th>
                  <th className="text-right py-2 px-4 font-medium">Amount</th>
                  <th className="text-left py-2 px-4 font-medium">Internal #</th>
                  {can('can_manage_invoices') && <th className="py-2 px-4" />}
                </tr>
              </thead>
              <tbody>
                {loading && <tr><td colSpan={9} className="py-8 text-center text-muted-foreground">Loading…</td></tr>}
                {!loading && invoices.length === 0 && <tr><td colSpan={9} className="py-8 text-center text-muted-foreground">No invoices found.</td></tr>}
                {!loading && invoices.map(inv => {
                  const isBudgeted = !!inv.line_item_id
                  const monthLocked = isInvoiceLocked(inv)
                  return (
                    <tr key={inv.id} className={`border-t hover:bg-muted/30 ${monthLocked ? 'bg-amber-50/30' : ''}`}>
                      <td className="py-2 px-4 text-muted-foreground whitespace-nowrap">
                        <span className="flex items-center gap-1">
                          {inv.invoice_date}
                          {monthLocked && <Lock className="h-3 w-3 text-amber-600" title="Month locked" />}
                        </span>
                      </td>
                      <td className="py-2 px-4">
                        <div className="flex flex-col gap-0.5">
                          <span className={`text-xs px-2 py-0.5 rounded-full font-medium w-fit ${isBudgeted ? 'bg-green-100 text-green-700' : 'bg-orange-100 text-orange-700'}`}>
                            {isBudgeted ? 'Budgeted' : 'Unbudgeted'}
                          </span>
                          {inv.is_amortized ? <span className="text-xs px-2 py-0.5 rounded-full font-medium w-fit bg-blue-100 text-blue-700">Amortized</span> : null}
                        </div>
                      </td>
                      <td className="py-2 px-4 font-medium whitespace-nowrap">{inv.department_name}</td>
                      <td className="py-2 px-4 whitespace-nowrap">{inv.vendor_name}</td>
                      <td className="py-2 px-4 text-muted-foreground">{isBudgeted ? inv.line_item_product_service : (inv.description || '—')}</td>
                      <td className="py-2 px-4 text-muted-foreground whitespace-nowrap">{inv.category_name}</td>
                      <td className="py-2 px-4 text-right font-medium tabular-nums">{fmtAmount(inv.amount)}</td>
                      <td className="py-2 px-4 text-muted-foreground">{inv.internal_invoice_number || '—'}</td>
                      {can('can_manage_invoices') && (
                        <td className="py-2 px-4 whitespace-nowrap text-right">
                          <Button variant="ghost" size="sm" className="h-7 text-xs mr-1" disabled={monthLocked} onClick={() => openEdit(inv)}>Edit</Button>
                          <Button variant="ghost" size="sm" className="h-7 text-xs text-destructive hover:text-destructive" disabled={monthLocked} onClick={() => handleDelete(inv)}>Delete</Button>
                        </td>
                      )}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between text-sm text-muted-foreground">
              <span>{total} invoices</span>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(p => p - 1)}><ChevronLeft className="h-4 w-4" /></Button>
                <span>Page {page} of {totalPages}</span>
                <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage(p => p + 1)}><ChevronRight className="h-4 w-4" /></Button>
              </div>
            </div>
          )}
        </>
      )}

      <Dialog open={formOpen} onOpenChange={open => { if (!open) { setFormOpen(false); setEditId(null) } }}>
        <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{editId ? 'Edit invoice' : 'New invoice'}</DialogTitle></DialogHeader>
          <InvoiceForm
            form={form} setForm={setForm}
            lineItems={lineItems} vendors={vendors} departments={departments}
            categories={categories} contracts={contracts}
            error={formError} onSubmit={handleSubmit} submitting={formSubmitting}
            onCancel={() => { setFormOpen(false); setEditId(null) }}
            isEdit={!!editId}
          />
        </DialogContent>
      </Dialog>
    </div>
  )
}
