import { useEffect, useState, useCallback } from 'react'
import { Download } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { Drawer } from '@/components/ui/drawer'

const api = (path, opts) =>
  fetch(`/api${path}`, { credentials: 'include', ...opts }).then(r => r.json())

const fmt = n =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(n || 0)

const MONTH_NAMES = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']
const CURRENT_MONTH = new Date().getMonth() + 1

// ── Shared filter bar ──────────────────────────────────────────────────────────
function FilterBar({ budgetYears, selectedYearId, onYearChange, departments, deptFilter, onDeptChange }) {
  return (
    <div className="flex items-center gap-3 flex-wrap">
      <div className="flex gap-1 flex-wrap">
        {budgetYears.map(y => (
          <button
            key={y.id}
            onClick={() => onYearChange(y.id)}
            className={`px-3 py-1 rounded-full text-sm font-medium border transition-colors ${
              selectedYearId === y.id
                ? 'bg-primary text-primary-foreground border-primary'
                : 'bg-background border-border hover:bg-muted'
            }`}
          >
            {y.year}
          </button>
        ))}
      </div>
      <select
        value={deptFilter}
        onChange={e => onDeptChange(e.target.value)}
        className="text-sm border rounded px-2 py-1"
      >
        <option value="">All Departments</option>
        {departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
      </select>
    </div>
  )
}

// ── Export CSV button ──────────────────────────────────────────────────────────
function ExportButton({ view, selectedYearId, deptFilter, ytdMode }) {
  function download() {
    const params = new URLSearchParams()
    if (selectedYearId) params.set('budget_year_id', selectedYearId)
    if (deptFilter) params.set('department_id', deptFilter)
    if (ytdMode) params.set('ytd_month', CURRENT_MONTH)
    window.location.href = `/api/reports/${view}/csv?${params}`
  }
  return (
    <Button variant="outline" size="sm" onClick={download} className="gap-1.5">
      <Download className="h-4 w-4" />
      Export CSV
    </Button>
  )
}

// ── Overall tab ────────────────────────────────────────────────────────────────
function OverallTab({ data, onRowClick }) {
  if (!data) return null
  const { budgeted, unbudgeted } = data
  const totalActual = budgeted.actual + unbudgeted.actual
  const remaining = budgeted.budget - totalActual
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-3 gap-4">
        <Card>
          <CardHeader><CardTitle className="text-sm font-medium text-muted-foreground">Total Budget</CardTitle></CardHeader>
          <CardContent><p className="text-2xl font-bold">{fmt(budgeted.budget)}</p></CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-sm font-medium text-muted-foreground">Total Actual</CardTitle></CardHeader>
          <CardContent><p className="text-2xl font-bold">{fmt(totalActual)}</p></CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-sm font-medium text-muted-foreground">Remaining</CardTitle></CardHeader>
          <CardContent>
            <p className={`text-2xl font-bold ${remaining < 0 ? 'text-red-600' : ''}`}>{fmt(Math.abs(remaining))}</p>
            {remaining < 0 && <p className="text-xs text-red-600 mt-1">Over budget</p>}
          </CardContent>
        </Card>
      </div>
      <table className="w-full text-sm border rounded-lg overflow-hidden">
        <thead className="bg-muted">
          <tr>
            <th className="text-left px-4 py-2">Section</th>
            <th className="text-right px-4 py-2">Budget</th>
            <th className="text-right px-4 py-2">Actual</th>
            <th className="text-right px-4 py-2">Variance</th>
          </tr>
        </thead>
        <tbody>
          <tr className="border-t hover:bg-muted/40 cursor-pointer" onClick={() => onRowClick({ label: 'Budgeted line items' })}>
            <td className="px-4 py-2 font-medium">Budgeted line items</td>
            <td className="px-4 py-2 text-right">{fmt(budgeted.budget)}</td>
            <td className="px-4 py-2 text-right">{fmt(budgeted.actual)}</td>
            <td className={`px-4 py-2 text-right ${budgeted.actual > budgeted.budget ? 'text-red-600' : 'text-green-700'}`}>
              {fmt(Math.abs(budgeted.budget - budgeted.actual))} {budgeted.actual > budgeted.budget ? 'over' : 'under'}
            </td>
          </tr>
          <tr className="border-t bg-amber-50">
            <td className="px-4 py-2 font-medium text-amber-800">Unbudgeted invoices</td>
            <td className="px-4 py-2 text-right text-muted-foreground">—</td>
            <td className="px-4 py-2 text-right">{fmt(unbudgeted.actual)}</td>
            <td className="px-4 py-2 text-right text-muted-foreground">—</td>
          </tr>
        </tbody>
      </table>
    </div>
  )
}

// ── By Month tab ───────────────────────────────────────────────────────────────
function ByMonthTab({ data, ytdMode, onRowClick }) {
  if (!data?.rows) return null
  return (
    <table className="w-full text-sm border rounded-lg overflow-hidden">
      <thead className="bg-muted">
        <tr>
          <th className="text-left px-4 py-2">Month</th>
          <th className="text-right px-4 py-2">Budget</th>
          <th className="text-right px-4 py-2">Budgeted Actual</th>
          <th className="text-right px-4 py-2">Unbudgeted Actual</th>
          <th className="text-right px-4 py-2">Total Actual</th>
          <th className="text-right px-4 py-2">Variance</th>
        </tr>
      </thead>
      <tbody>
        {data.rows.map(r => {
          const isFuture = ytdMode && r.month > CURRENT_MONTH
          const totalActual = r.actual_budgeted + r.actual_unbudgeted
          const variance = r.budget - totalActual
          return (
            <tr
              key={r.month}
              className={`border-t ${isFuture ? 'opacity-40' : 'hover:bg-muted/40 cursor-pointer'}`}
              onClick={() => { if (!isFuture) onRowClick(r) }}
            >
              <td className="px-4 py-2 font-medium">{r.month_name}</td>
              <td className="px-4 py-2 text-right">{fmt(r.budget)}</td>
              <td className="px-4 py-2 text-right">{isFuture ? '—' : fmt(r.actual_budgeted)}</td>
              <td className={`px-4 py-2 text-right ${!isFuture && r.actual_unbudgeted > 0 ? 'text-amber-700' : ''}`}>
                {isFuture ? '—' : fmt(r.actual_unbudgeted)}
              </td>
              <td className="px-4 py-2 text-right">{isFuture ? '—' : fmt(totalActual)}</td>
              <td className={`px-4 py-2 text-right ${!isFuture && variance < 0 ? 'text-red-600' : !isFuture ? 'text-green-700' : ''}`}>
                {isFuture ? '—' : `${variance < 0 ? '-' : '+'}${fmt(Math.abs(variance))}`}
              </td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}

// ── By Line Item tab ───────────────────────────────────────────────────────────
const SORT_COLS = [
  { key: 'department_name', label: 'Department' },
  { key: 'category_name', label: 'Category' },
  { key: 'product_service', label: 'Product / Service' },
  { key: 'total_budget', label: 'Budget' },
]

function ByLineItemTab({ data, sort, dir, onSort, page, onPage, onRowClick }) {
  if (!data) return null
  const { line_items, total, limit } = data
  const totalPages = Math.ceil(total / limit)

  function SortTh({ col, label }) {
    const active = sort === col
    return (
      <th
        className="text-right px-4 py-2 cursor-pointer select-none hover:bg-muted/60"
        onClick={() => onSort(col)}
      >
        {label} {active ? (dir === 'asc' ? '↑' : '↓') : ''}
      </th>
    )
  }

  return (
    <div className="space-y-2">
      <table className="w-full text-sm border rounded-lg overflow-hidden">
        <thead className="bg-muted">
          <tr>
            {SORT_COLS.slice(0,3).map(c => (
              <th key={c.key} className="text-left px-4 py-2 cursor-pointer select-none hover:bg-muted/60" onClick={() => onSort(c.key)}>
                {c.label} {sort === c.key ? (dir === 'asc' ? '↑' : '↓') : ''}
              </th>
            ))}
            <th className="text-left px-4 py-2">Type</th>
            <SortTh col="total_budget" label="Budget" />
            <th className="text-right px-4 py-2">Actual</th>
            <th className="text-right px-4 py-2">Variance</th>
          </tr>
        </thead>
        <tbody>
          {line_items.map(li => {
            const variance = li.total_budget - li.actual
            return (
              <tr
                key={li.id}
                className="border-t hover:bg-muted/40 cursor-pointer"
                onClick={() => onRowClick(li)}
              >
                <td className="px-4 py-2">{li.department_name}</td>
                <td className="px-4 py-2">{li.category_name}</td>
                <td className="px-4 py-2">{li.product_service}</td>
                <td className="px-4 py-2 uppercase text-xs font-medium text-muted-foreground">{li.opex_or_capex}</td>
                <td className="px-4 py-2 text-right">{fmt(li.total_budget)}</td>
                <td className="px-4 py-2 text-right">{fmt(li.actual)}</td>
                <td className={`px-4 py-2 text-right ${variance < 0 ? 'text-red-600' : 'text-green-700'}`}>
                  {variance < 0 ? '-' : '+'}{fmt(Math.abs(variance))}
                </td>
              </tr>
            )
          })}
          {line_items.length === 0 && (
            <tr><td colSpan={7} className="px-4 py-8 text-center text-muted-foreground">No line items found.</td></tr>
          )}
        </tbody>
      </table>
      {totalPages > 1 && (
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>{total} items</span>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={page === 1} onClick={() => onPage(page - 1)}>Prev</Button>
            <span className="px-2 py-1">Page {page} of {totalPages}</span>
            <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => onPage(page + 1)}>Next</Button>
          </div>
        </div>
      )}
    </div>
  )
}

// ── By Category tab ────────────────────────────────────────────────────────────
function ByCategoryTab({ data, onRowClick }) {
  if (!data) return null
  const { budgeted, unbudgeted } = data
  return (
    <div className="space-y-6">
      <table className="w-full text-sm border rounded-lg overflow-hidden">
        <thead className="bg-muted">
          <tr>
            <th className="text-left px-4 py-2">Category</th>
            <th className="text-right px-4 py-2">Budget</th>
            <th className="text-right px-4 py-2">Actual</th>
            <th className="text-right px-4 py-2">Variance</th>
          </tr>
        </thead>
        <tbody>
          {budgeted.map(r => {
            const variance = r.budget - r.actual
            return (
              <tr key={r.category_id} className="border-t hover:bg-muted/40 cursor-pointer" onClick={() => onRowClick(r)}>
                <td className="px-4 py-2 font-medium">{r.category_name}</td>
                <td className="px-4 py-2 text-right">{fmt(r.budget)}</td>
                <td className="px-4 py-2 text-right">{fmt(r.actual)}</td>
                <td className={`px-4 py-2 text-right ${variance < 0 ? 'text-red-600' : 'text-green-700'}`}>
                  {variance < 0 ? '-' : '+'}{fmt(Math.abs(variance))}
                </td>
              </tr>
            )
          })}
          {budgeted.length === 0 && (
            <tr><td colSpan={4} className="px-4 py-4 text-center text-muted-foreground">No budgeted categories.</td></tr>
          )}
        </tbody>
      </table>

      {unbudgeted.length > 0 && (
        <>
          <h3 className="text-sm font-semibold text-amber-800">Unbudgeted Invoices by Category</h3>
          <table className="w-full text-sm border border-amber-200 rounded-lg overflow-hidden bg-amber-50">
            <thead className="bg-amber-100">
              <tr>
                <th className="text-left px-4 py-2">Category</th>
                <th className="text-right px-4 py-2">Actual Spend</th>
              </tr>
            </thead>
            <tbody>
              {unbudgeted.map(r => (
                <tr key={r.category_id} className="border-t border-amber-200 hover:bg-amber-100/60 cursor-pointer" onClick={() => onRowClick(r)}>
                  <td className="px-4 py-2">{r.category_name}</td>
                  <td className="px-4 py-2 text-right">{fmt(r.actual)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </div>
  )
}

// ── Line Item Drawer ───────────────────────────────────────────────────────────
function LineItemDrawer({ lineItem, selectedYearId, onClose }) {
  const [drawerData, setDrawerData] = useState(null)
  const [monthFilter, setMonthFilter] = useState('')

  useEffect(() => {
    if (!lineItem) return
    setDrawerData(null)
    const p = new URLSearchParams()
    if (selectedYearId) p.set('budget_year_id', selectedYearId)
    if (monthFilter) p.set('month', monthFilter)
    fetch(`/api/reports/line-item/${lineItem.id}/invoices?${p}`, { credentials: 'include' })
      .then(r => r.json()).then(setDrawerData)
  }, [lineItem?.id, selectedYearId, monthFilter])

  function handleExport() {
    const p = new URLSearchParams()
    if (selectedYearId) p.set('budget_year_id', selectedYearId)
    if (monthFilter) p.set('month', monthFilter)
    window.location.href = `/api/reports/line-item/${lineItem.id}/invoices/csv?${p}`
  }

  const summary = drawerData ? (() => {
    const ytdBudget = drawerData.monthly.reduce((s, m) => s + m.budget, 0)
    const ytdActual = drawerData.monthly.reduce((s, m) => s + m.actual, 0)
    const variance = ytdBudget - ytdActual
    return `Budget: ${fmt(ytdBudget)} · Actual: ${fmt(ytdActual)} · ${variance < 0 ? 'Over' : 'Under'}: ${fmt(Math.abs(variance))}`
  })() : null

  return (
    <Drawer
      open={!!lineItem}
      onClose={onClose}
      title={lineItem?.product_service || ''}
      summary={summary}
      onExport={lineItem ? handleExport : null}
    >
      {!drawerData && <p className="text-sm text-muted-foreground">Loading…</p>}
      {drawerData && (
        <div className="space-y-6">
          {/* Monthly breakdown header */}
          <div>
            <h4 className="text-sm font-semibold mb-2">Monthly Budget vs. Actual</h4>
            <div className="overflow-x-auto">
              <table className="w-full text-xs border rounded-lg overflow-hidden">
                <thead className="bg-muted">
                  <tr>
                    {drawerData.monthly.map(m => (
                      <th key={m.month} className="px-2 py-1.5 text-center font-medium">{m.month_name}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-t">
                    {drawerData.monthly.map(m => (
                      <td key={m.month} className="px-2 py-1.5 text-center text-muted-foreground">{fmt(m.budget)}</td>
                    ))}
                  </tr>
                  <tr className="border-t">
                    {drawerData.monthly.map(m => (
                      <td key={m.month} className={`px-2 py-1.5 text-center font-medium ${m.actual > m.budget ? 'text-red-600' : 'text-green-700'}`}>
                        {fmt(m.actual)}
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
              <p className="text-xs text-muted-foreground mt-1">Row 1: Budget · Row 2: Actual</p>
            </div>
          </div>

          {/* Invoice table */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <h4 className="text-sm font-semibold">Invoices</h4>
              <select
                value={monthFilter}
                onChange={e => setMonthFilter(e.target.value)}
                className="text-xs border rounded px-2 py-1"
              >
                <option value="">All Months</option>
                {MONTH_NAMES.map((name, i) => (
                  <option key={i + 1} value={i + 1}>{name}</option>
                ))}
              </select>
            </div>
            {drawerData.invoices.length === 0 ? (
              <p className="text-sm text-muted-foreground py-4 text-center">No invoices found.</p>
            ) : (
              <table className="w-full text-xs border rounded-lg overflow-hidden">
                <thead className="bg-muted">
                  <tr>
                    <th className="text-left px-3 py-2">Month</th>
                    <th className="text-left px-3 py-2">Date</th>
                    <th className="text-left px-3 py-2">Vendor</th>
                    <th className="text-left px-3 py-2">Description</th>
                    <th className="text-right px-3 py-2">Amount</th>
                    <th className="text-center px-3 py-2">Type</th>
                  </tr>
                </thead>
                <tbody>
                  {drawerData.invoices.map((inv, idx) => (
                    <tr key={`${inv.id}-${idx}`} className="border-t hover:bg-muted/40">
                      <td className="px-3 py-2">{MONTH_NAMES[inv.month_applied - 1]}</td>
                      <td className="px-3 py-2 whitespace-nowrap">{inv.invoice_date}</td>
                      <td className="px-3 py-2">{inv.vendor_name}</td>
                      <td className="px-3 py-2 text-muted-foreground">{inv.description || '—'}</td>
                      <td className="px-3 py-2 text-right font-medium">{fmt(inv.amount)}</td>
                      <td className="px-3 py-2 text-center">
                        {inv.is_amortized
                          ? <span className="text-xs bg-blue-100 text-blue-700 rounded px-1.5 py-0.5">Amortized</span>
                          : <span className="text-xs bg-muted text-muted-foreground rounded px-1.5 py-0.5">Direct</span>
                        }
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}
    </Drawer>
  )
}

// ── Month Drawer ───────────────────────────────────────────────────────────────
function MonthDrawer({ monthRow, budgetYear, onClose }) {
  const [drawerData, setDrawerData] = useState(null)

  useEffect(() => {
    if (!monthRow || !budgetYear) return
    setDrawerData(null)
    const p = new URLSearchParams({
      budget_year_id: budgetYear.budget_year_id,
      year: budgetYear.year,
      month: monthRow.month,
    })
    fetch(`/api/reports/month-invoices?${p}`, { credentials: 'include' })
      .then(r => r.json()).then(setDrawerData)
  }, [monthRow?.month, budgetYear?.budget_year_id])

  function handleExport() {
    const p = new URLSearchParams({
      budget_year_id: budgetYear.budget_year_id,
      year: budgetYear.year,
      month: monthRow.month,
    })
    window.location.href = `/api/reports/month-invoices/csv?${p}`
  }

  const summary = drawerData ? (() => {
    const total = drawerData.invoices.reduce((s, r) => s + r.amount, 0)
    return `${drawerData.invoices.length} invoice${drawerData.invoices.length !== 1 ? 's' : ''} · Total: ${fmt(total)}`
  })() : null

  return (
    <Drawer
      open={!!monthRow}
      onClose={onClose}
      title={monthRow ? `${monthRow.month_name} Invoices` : ''}
      summary={summary}
      onExport={monthRow ? handleExport : null}
    >
      {!drawerData && <p className="text-sm text-muted-foreground">Loading…</p>}
      {drawerData && (
        drawerData.invoices.length === 0 ? (
          <p className="text-sm text-muted-foreground py-4 text-center">No invoices for this month.</p>
        ) : (
          <table className="w-full text-xs border rounded-lg overflow-hidden">
            <thead className="bg-muted">
              <tr>
                <th className="text-left px-3 py-2">Date</th>
                <th className="text-left px-3 py-2">Vendor</th>
                <th className="text-left px-3 py-2">Category</th>
                <th className="text-left px-3 py-2">Line Item</th>
                <th className="text-left px-3 py-2">Description</th>
                <th className="text-right px-3 py-2">Amount</th>
                <th className="text-center px-3 py-2">Type</th>
              </tr>
            </thead>
            <tbody>
              {drawerData.invoices.map((inv, idx) => (
                <tr key={`${inv.id}-${idx}`} className={`border-t hover:bg-muted/40 ${!inv.line_item_id ? 'bg-amber-50' : ''}`}>
                  <td className="px-3 py-2 whitespace-nowrap">{inv.invoice_date}</td>
                  <td className="px-3 py-2">{inv.vendor_name}</td>
                  <td className="px-3 py-2">{inv.category_name}</td>
                  <td className="px-3 py-2">{inv.line_item_name || <span className="text-amber-700 font-medium">Unbudgeted</span>}</td>
                  <td className="px-3 py-2 text-muted-foreground">{inv.description || '—'}</td>
                  <td className="px-3 py-2 text-right font-medium">{fmt(inv.amount)}</td>
                  <td className="px-3 py-2 text-center">
                    {inv.is_amortized
                      ? <span className="text-xs bg-blue-100 text-blue-700 rounded px-1.5 py-0.5">Amortized</span>
                      : <span className="text-xs bg-muted text-muted-foreground rounded px-1.5 py-0.5">Direct</span>
                    }
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )
      )}
    </Drawer>
  )
}

// ── Category Drawer ────────────────────────────────────────────────────────────
function CategoryDrawer({ category, selectedYearId, onClose }) {
  const [drawerData, setDrawerData] = useState(null)
  const [monthFilter, setMonthFilter] = useState('')

  useEffect(() => {
    if (!category || !selectedYearId) return
    setDrawerData(null)
    const p = new URLSearchParams({ budget_year_id: selectedYearId })
    if (monthFilter) p.set('month', monthFilter)
    fetch(`/api/reports/category/${category.category_id}/invoices?${p}`, { credentials: 'include' })
      .then(r => r.json()).then(setDrawerData)
  }, [category?.category_id, selectedYearId, monthFilter])

  function handleExport() {
    const p = new URLSearchParams({ budget_year_id: selectedYearId })
    if (monthFilter) p.set('month', monthFilter)
    window.location.href = `/api/reports/category/${category.category_id}/invoices/csv?${p}`
  }

  const summary = drawerData ? (() => {
    const ytdBudget = drawerData.monthly.reduce((s, m) => s + m.budget, 0)
    const ytdActual = drawerData.monthly.reduce((s, m) => s + m.actual, 0)
    const variance = ytdBudget - ytdActual
    return `Budget: ${fmt(ytdBudget)} · Actual: ${fmt(ytdActual)} · ${variance < 0 ? 'Over' : 'Under'}: ${fmt(Math.abs(variance))}`
  })() : null

  return (
    <Drawer
      open={!!category}
      onClose={onClose}
      title={category?.category_name || ''}
      summary={summary}
      onExport={category ? handleExport : null}
    >
      {!drawerData && <p className="text-sm text-muted-foreground">Loading…</p>}
      {drawerData && (
        <div className="space-y-6">
          {/* Monthly breakdown */}
          <div>
            <h4 className="text-sm font-semibold mb-2">Monthly Budget vs. Actual</h4>
            <div className="overflow-x-auto">
              <table className="w-full text-xs border rounded-lg overflow-hidden">
                <thead className="bg-muted">
                  <tr>
                    {drawerData.monthly.map(m => (
                      <th key={m.month} className="px-2 py-1.5 text-center font-medium">{m.month_name}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-t">
                    {drawerData.monthly.map(m => (
                      <td key={m.month} className="px-2 py-1.5 text-center text-muted-foreground">{fmt(m.budget)}</td>
                    ))}
                  </tr>
                  <tr className="border-t">
                    {drawerData.monthly.map(m => (
                      <td key={m.month} className={`px-2 py-1.5 text-center font-medium ${m.actual > m.budget ? 'text-red-600' : 'text-green-700'}`}>
                        {fmt(m.actual)}
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
              <p className="text-xs text-muted-foreground mt-1">Row 1: Budget · Row 2: Actual</p>
            </div>
          </div>

          {/* Invoice table */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <h4 className="text-sm font-semibold">Invoices</h4>
              <select
                value={monthFilter}
                onChange={e => setMonthFilter(e.target.value)}
                className="text-xs border rounded px-2 py-1"
              >
                <option value="">All Months</option>
                {MONTH_NAMES.map((name, i) => (
                  <option key={i + 1} value={i + 1}>{name}</option>
                ))}
              </select>
            </div>
            {drawerData.invoices.length === 0 ? (
              <p className="text-sm text-muted-foreground py-4 text-center">No invoices found.</p>
            ) : (
              <table className="w-full text-xs border rounded-lg overflow-hidden">
                <thead className="bg-muted">
                  <tr>
                    <th className="text-left px-3 py-2">Month</th>
                    <th className="text-left px-3 py-2">Date</th>
                    <th className="text-left px-3 py-2">Vendor</th>
                    <th className="text-left px-3 py-2">Line Item</th>
                    <th className="text-left px-3 py-2">Description</th>
                    <th className="text-right px-3 py-2">Amount</th>
                    <th className="text-center px-3 py-2">Type</th>
                  </tr>
                </thead>
                <tbody>
                  {drawerData.invoices.map((inv, idx) => (
                    <tr key={`${inv.id}-${idx}`} className={`border-t hover:bg-muted/40 ${!inv.line_item_id ? 'bg-amber-50' : ''}`}>
                      <td className="px-3 py-2">{MONTH_NAMES[inv.month_applied - 1]}</td>
                      <td className="px-3 py-2 whitespace-nowrap">{inv.invoice_date}</td>
                      <td className="px-3 py-2">{inv.vendor_name}</td>
                      <td className="px-3 py-2">{inv.line_item_name || <span className="text-amber-700 font-medium">Unbudgeted</span>}</td>
                      <td className="px-3 py-2 text-muted-foreground">{inv.description || '—'}</td>
                      <td className="px-3 py-2 text-right font-medium">{fmt(inv.amount)}</td>
                      <td className="px-3 py-2 text-center">
                        {inv.is_amortized
                          ? <span className="text-xs bg-blue-100 text-blue-700 rounded px-1.5 py-0.5">Amortized</span>
                          : <span className="text-xs bg-muted text-muted-foreground rounded px-1.5 py-0.5">Direct</span>
                        }
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}
    </Drawer>
  )
}

// ── Overall Section Drawer ─────────────────────────────────────────────────────
function SectionDrawer({ section, selectedYearId, ytdMode, onClose }) {
  const [lineItems, setLineItems] = useState(null)
  const [drillLineItem, setDrillLineItem] = useState(null)

  useEffect(() => {
    if (!section || !selectedYearId) return
    setLineItems(null)
    setDrillLineItem(null)
    const p = new URLSearchParams()
    p.set('budget_year_id', selectedYearId)
    if (ytdMode) p.set('ytd_month', CURRENT_MONTH)
    p.set('limit', '1000')
    fetch(`/api/reports/by-line-item?${p}`, { credentials: 'include' })
      .then(r => r.json())
      .then(data => {
        // Filter to line items in this section (matching the section label)
        // The Overall tab uses "Budgeted line items" as section name
        setLineItems(data.line_items || [])
      })
  }, [section?.label, selectedYearId, ytdMode])

  function handleExport() {
    const p = new URLSearchParams({ budget_year_id: selectedYearId })
    if (ytdMode) p.set('ytd_month', CURRENT_MONTH)
    p.set('limit', '10000')
    window.location.href = `/api/reports/by-line-item/csv?${p}`
  }

  const title = drillLineItem ? drillLineItem.product_service : (section?.label || '')
  const isLineItemView = !!drillLineItem

  return (
    <Drawer
      open={!!section}
      onClose={onClose}
      title={title}
      onExport={handleExport}
    >
      {isLineItemView && (
        <div className="mb-4">
          <button
            onClick={() => setDrillLineItem(null)}
            className="text-sm text-muted-foreground hover:text-foreground flex items-center gap-1"
          >
            ← Back to {section?.label}
          </button>
        </div>
      )}

      {!isLineItemView && (
        <>
          {!lineItems && <p className="text-sm text-muted-foreground">Loading…</p>}
          {lineItems && lineItems.length === 0 && (
            <p className="text-sm text-muted-foreground py-4 text-center">No line items found.</p>
          )}
          {lineItems && lineItems.length > 0 && (
            <table className="w-full text-sm border rounded-lg overflow-hidden">
              <thead className="bg-muted">
                <tr>
                  <th className="text-left px-4 py-2">Product / Service</th>
                  <th className="text-left px-4 py-2">Department</th>
                  <th className="text-left px-4 py-2">Category</th>
                  <th className="text-right px-4 py-2">Budget</th>
                  <th className="text-right px-4 py-2">Actual</th>
                  <th className="text-right px-4 py-2">Variance</th>
                </tr>
              </thead>
              <tbody>
                {lineItems.map(li => {
                  const variance = li.total_budget - li.actual
                  return (
                    <tr key={li.id} className="border-t hover:bg-muted/40 cursor-pointer" onClick={() => setDrillLineItem(li)}>
                      <td className="px-4 py-2 font-medium">{li.product_service}</td>
                      <td className="px-4 py-2">{li.department_name}</td>
                      <td className="px-4 py-2">{li.category_name}</td>
                      <td className="px-4 py-2 text-right">{fmt(li.total_budget)}</td>
                      <td className="px-4 py-2 text-right">{fmt(li.actual)}</td>
                      <td className={`px-4 py-2 text-right ${variance < 0 ? 'text-red-600' : 'text-green-700'}`}>
                        {variance < 0 ? '-' : '+'}{fmt(Math.abs(variance))}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </>
      )}

      {isLineItemView && (
        <LineItemDrawerContent lineItem={drillLineItem} selectedYearId={selectedYearId} />
      )}
    </Drawer>
  )
}

// Extracted content for reuse inside SectionDrawer
function LineItemDrawerContent({ lineItem, selectedYearId }) {
  const [drawerData, setDrawerData] = useState(null)
  const [monthFilter, setMonthFilter] = useState('')

  useEffect(() => {
    if (!lineItem) return
    setDrawerData(null)
    setMonthFilter('')
  }, [lineItem?.id])

  useEffect(() => {
    if (!lineItem) return
    setDrawerData(null)
    const p = new URLSearchParams()
    if (selectedYearId) p.set('budget_year_id', selectedYearId)
    if (monthFilter) p.set('month', monthFilter)
    fetch(`/api/reports/line-item/${lineItem.id}/invoices?${p}`, { credentials: 'include' })
      .then(r => r.json()).then(setDrawerData)
  }, [lineItem?.id, selectedYearId, monthFilter])

  if (!drawerData) return <p className="text-sm text-muted-foreground">Loading…</p>

  return (
    <div className="space-y-6">
      <div>
        <h4 className="text-sm font-semibold mb-2">Monthly Budget vs. Actual</h4>
        <div className="overflow-x-auto">
          <table className="w-full text-xs border rounded-lg overflow-hidden">
            <thead className="bg-muted">
              <tr>{drawerData.monthly.map(m => <th key={m.month} className="px-2 py-1.5 text-center font-medium">{m.month_name}</th>)}</tr>
            </thead>
            <tbody>
              <tr className="border-t">{drawerData.monthly.map(m => <td key={m.month} className="px-2 py-1.5 text-center text-muted-foreground">{fmt(m.budget)}</td>)}</tr>
              <tr className="border-t">{drawerData.monthly.map(m => <td key={m.month} className={`px-2 py-1.5 text-center font-medium ${m.actual > m.budget ? 'text-red-600' : 'text-green-700'}`}>{fmt(m.actual)}</td>)}</tr>
            </tbody>
          </table>
          <p className="text-xs text-muted-foreground mt-1">Row 1: Budget · Row 2: Actual</p>
        </div>
      </div>
      <div>
        <div className="flex items-center justify-between mb-2">
          <h4 className="text-sm font-semibold">Invoices</h4>
          <select value={monthFilter} onChange={e => setMonthFilter(e.target.value)} className="text-xs border rounded px-2 py-1">
            <option value="">All Months</option>
            {MONTH_NAMES.map((name, i) => <option key={i + 1} value={i + 1}>{name}</option>)}
          </select>
        </div>
        {drawerData.invoices.length === 0 ? (
          <p className="text-sm text-muted-foreground py-4 text-center">No invoices found.</p>
        ) : (
          <table className="w-full text-xs border rounded-lg overflow-hidden">
            <thead className="bg-muted">
              <tr>
                <th className="text-left px-3 py-2">Month</th>
                <th className="text-left px-3 py-2">Date</th>
                <th className="text-left px-3 py-2">Vendor</th>
                <th className="text-left px-3 py-2">Description</th>
                <th className="text-right px-3 py-2">Amount</th>
                <th className="text-center px-3 py-2">Type</th>
              </tr>
            </thead>
            <tbody>
              {drawerData.invoices.map((inv, idx) => (
                <tr key={`${inv.id}-${idx}`} className="border-t hover:bg-muted/40">
                  <td className="px-3 py-2">{MONTH_NAMES[inv.month_applied - 1]}</td>
                  <td className="px-3 py-2 whitespace-nowrap">{inv.invoice_date}</td>
                  <td className="px-3 py-2">{inv.vendor_name}</td>
                  <td className="px-3 py-2 text-muted-foreground">{inv.description || '—'}</td>
                  <td className="px-3 py-2 text-right font-medium">{fmt(inv.amount)}</td>
                  <td className="px-3 py-2 text-center">
                    {inv.is_amortized
                      ? <span className="text-xs bg-blue-100 text-blue-700 rounded px-1.5 py-0.5">Amortized</span>
                      : <span className="text-xs bg-muted text-muted-foreground rounded px-1.5 py-0.5">Direct</span>
                    }
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}

// ── Main page ──────────────────────────────────────────────────────────────────
export default function Reports() {
  const [budgetYears, setBudgetYears] = useState([])
  const [selectedYearId, setSelectedYearId] = useState('')
  const [departments, setDepartments] = useState([])
  const [deptFilter, setDeptFilter] = useState('')
  const [activeTab, setActiveTab] = useState('overall')
  const [loading, setLoading] = useState(false)
  const [ytdMode, setYtdMode] = useState(true)

  const [overallData, setOverallData] = useState(null)
  const [byMonthData, setByMonthData] = useState(null)
  const [byLineItemData, setByLineItemData] = useState(null)
  const [byCategoryData, setByCategoryData] = useState(null)

  const [liPage, setLiPage] = useState(1)
  const [liSort, setLiSort] = useState('department_name')
  const [liDir, setLiDir] = useState('asc')
  const [selectedLineItem, setSelectedLineItem] = useState(null)
  const [selectedMonth, setSelectedMonth] = useState(null)
  const [selectedCategory, setSelectedCategory] = useState(null)
  const [selectedSection, setSelectedSection] = useState(null)

  useEffect(() => {
    api('/budget-years').then(r => setBudgetYears(r.budget_years || []))
    api('/departments').then(r => setDepartments(r.departments || []))
  }, [])

  const loadTab = useCallback(async (tab, yearId, dept, page, sort, dir, ytd) => {
    setLoading(true)
    const p = new URLSearchParams()
    if (yearId) p.set('budget_year_id', yearId)
    if (dept) p.set('department_id', dept)
    if (ytd) p.set('ytd_month', CURRENT_MONTH)

    if (tab === 'overall') {
      const d = await api(`/reports/overall?${p}`)
      if (!d.error) { setOverallData(d); if (d.budget_year_id && !yearId) setSelectedYearId(d.budget_year_id) }
    } else if (tab === 'by-month') {
      const d = await api(`/reports/by-month?${p}`)
      if (!d.error) { setByMonthData(d); if (d.budget_year_id && !yearId) setSelectedYearId(d.budget_year_id) }
    } else if (tab === 'by-line-item') {
      p.set('page', page); p.set('sort', sort); p.set('dir', dir)
      const d = await api(`/reports/by-line-item?${p}`)
      if (!d.error) { setByLineItemData(d); if (d.budget_year_id && !yearId) setSelectedYearId(d.budget_year_id) }
    } else if (tab === 'by-category') {
      const d = await api(`/reports/by-category?${p}`)
      if (!d.error) { setByCategoryData(d); if (d.budget_year_id && !yearId) setSelectedYearId(d.budget_year_id) }
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    loadTab(activeTab, selectedYearId, deptFilter, liPage, liSort, liDir, ytdMode)
  }, [activeTab, selectedYearId, deptFilter, liPage, liSort, liDir, ytdMode, loadTab])

  function handleTabChange(tab) {
    setActiveTab(tab)
    if (tab === 'by-line-item') { setLiPage(1) }
  }

  function handleYearChange(id) {
    setSelectedYearId(id)
    setLiPage(1)
  }

  function handleDeptChange(id) {
    setDeptFilter(id)
    setLiPage(1)
  }

  function handleLiSort(col) {
    if (col === liSort) {
      setLiDir(d => d === 'asc' ? 'desc' : 'asc')
    } else {
      setLiSort(col)
      setLiDir('asc')
    }
    setLiPage(1)
  }

  const csvView = activeTab

  return (
    <div className="p-8 space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <h2 className="text-2xl font-bold">Reports</h2>
        <div className="flex items-center gap-3 flex-wrap">
          <FilterBar
            budgetYears={budgetYears}
            selectedYearId={selectedYearId}
            onYearChange={handleYearChange}
            departments={departments}
            deptFilter={deptFilter}
            onDeptChange={handleDeptChange}
          />
          <div className="flex items-center gap-1 border rounded-full p-0.5 bg-muted text-sm">
            <button
              onClick={() => setYtdMode(true)}
              className={`px-3 py-1 rounded-full font-medium transition-colors ${
                ytdMode ? 'bg-background shadow-sm' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              YTD
            </button>
            <button
              onClick={() => setYtdMode(false)}
              className={`px-3 py-1 rounded-full font-medium transition-colors ${
                !ytdMode ? 'bg-background shadow-sm' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              Full Year
            </button>
          </div>
          {ytdMode && (
            <span className="text-xs text-muted-foreground">Viewing: Jan–{MONTH_NAMES[CURRENT_MONTH - 1]}</span>
          )}
          <ExportButton view={csvView} selectedYearId={selectedYearId} deptFilter={deptFilter} ytdMode={ytdMode} />
        </div>
      </div>

      {loading && <p className="text-sm text-muted-foreground">Loading…</p>}

      <Tabs value={activeTab} onValueChange={handleTabChange}>
        <TabsList>
          <TabsTrigger value="overall">Overall</TabsTrigger>
          <TabsTrigger value="by-month">By Month</TabsTrigger>
          <TabsTrigger value="by-line-item">By Line Item</TabsTrigger>
          <TabsTrigger value="by-category">By Category</TabsTrigger>
        </TabsList>

        <TabsContent value="overall">
          <OverallTab data={overallData} onRowClick={setSelectedSection} />
        </TabsContent>

        <TabsContent value="by-month">
          <ByMonthTab data={byMonthData} ytdMode={ytdMode} onRowClick={setSelectedMonth} />
        </TabsContent>

        <TabsContent value="by-line-item">
          <ByLineItemTab
            data={byLineItemData}
            sort={liSort}
            dir={liDir}
            onSort={handleLiSort}
            page={liPage}
            onPage={setLiPage}
            onRowClick={setSelectedLineItem}
          />
        </TabsContent>

        <TabsContent value="by-category">
          <ByCategoryTab data={byCategoryData} onRowClick={setSelectedCategory} />
        </TabsContent>
      </Tabs>

      <LineItemDrawer
        lineItem={selectedLineItem}
        selectedYearId={selectedYearId}
        onClose={() => setSelectedLineItem(null)}
      />
      <MonthDrawer
        monthRow={selectedMonth}
        budgetYear={byMonthData}
        onClose={() => setSelectedMonth(null)}
      />
      <CategoryDrawer
        category={selectedCategory}
        selectedYearId={selectedYearId}
        onClose={() => setSelectedCategory(null)}
      />
      <SectionDrawer
        section={selectedSection}
        selectedYearId={selectedYearId}
        ytdMode={ytdMode}
        onClose={() => setSelectedSection(null)}
      />
    </div>
  )
}
