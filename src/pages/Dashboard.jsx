import { useEffect, useState, useCallback } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Combobox } from '@/components/ui/combobox'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
} from 'recharts'

const api = (path, opts) =>
  fetch(`/api${path}`, { credentials: 'include', ...opts }).then(r => r.json())

const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']

function fmtK(n) {
  if (Math.abs(n) >= 1_000_000) return `$${(n / 1_000_000).toFixed(1)}M`
  if (Math.abs(n) >= 1_000) return `$${(n / 1_000).toFixed(1)}K`
  return `$${n.toFixed(0)}`
}

function fmtFull(n) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(n)
}

function KpiCard({ title, value, sub, subOver }) {
  return (
    <Card>
      <CardHeader><CardTitle className="text-sm font-medium text-muted-foreground">{title}</CardTitle></CardHeader>
      <CardContent>
        <p className="text-2xl font-bold">{fmtFull(value)}</p>
        {sub != null && (
          <p className={`text-sm mt-1 ${subOver ? 'text-red-600 font-medium' : 'text-muted-foreground'}`}>
            {subOver ? `${fmtFull(Math.abs(sub))} over budget` : `${fmtFull(sub)} remaining`}
          </p>
        )}
      </CardContent>
    </Card>
  )
}

function MonthlyChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null
  const budget = payload.find(p => p.dataKey === 'Budget')?.value || 0
  const budgeted = payload.find(p => p.dataKey === 'Budgeted Actual')?.value || 0
  const unbudgeted = payload.find(p => p.dataKey === 'Unbudgeted')?.value || 0
  return (
    <div className="bg-background border rounded shadow-md p-3 text-sm space-y-1">
      <p className="font-semibold mb-1">{label}</p>
      <p><span className="text-[#6366f1] font-medium">Budget:</span> {fmtFull(budget)}</p>
      <p><span className="text-[#22c55e] font-medium">Budgeted Actual:</span> {fmtFull(budgeted)}</p>
      <p><span className="text-[#f59e0b] font-medium">Unbudgeted:</span> {fmtFull(unbudgeted)}</p>
    </div>
  )
}

function MonthlyChart({ monthlyBudget, monthlyBudgetedActual, monthlyUnbudgetedActual }) {
  const data = MONTHS.map((m, i) => ({
    month: m,
    Budget: monthlyBudget[i] || 0,
    'Budgeted Actual': monthlyBudgetedActual[i] || 0,
    Unbudgeted: monthlyUnbudgetedActual[i] || 0,
  }))
  return (
    <ResponsiveContainer width="100%" height={300}>
      <BarChart data={data} margin={{ top: 4, right: 16, left: 16, bottom: 4 }}>
        <CartesianGrid strokeDasharray="3 3" />
        <XAxis dataKey="month" tick={{ fontSize: 12 }} />
        <YAxis tickFormatter={fmtK} tick={{ fontSize: 12 }} width={64} />
        <Tooltip content={<MonthlyChartTooltip />} />
        <Legend />
        <Bar dataKey="Budget" fill="#6366f1" radius={[3,3,0,0]} />
        <Bar dataKey="Budgeted Actual" stackId="actual" fill="#22c55e" radius={[0,0,0,0]} />
        <Bar dataKey="Unbudgeted" stackId="actual" fill="#f59e0b" radius={[3,3,0,0]} />
      </BarChart>
    </ResponsiveContainer>
  )
}

function SpotlightChart({ label, budget, actual }) {
  const over = actual > budget
  const data = [{ label, Budget: budget, Actual: actual }]
  return (
    <ResponsiveContainer width="100%" height={180}>
      <BarChart data={data} margin={{ top: 4, right: 16, left: 16, bottom: 4 }}>
        <CartesianGrid strokeDasharray="3 3" />
        <XAxis dataKey="label" tick={{ fontSize: 12 }} />
        <YAxis tickFormatter={fmtK} tick={{ fontSize: 12 }} width={64} />
        <Tooltip formatter={(v) => fmtFull(v)} />
        <Legend />
        <Bar dataKey="Budget" fill="#6366f1" radius={[3,3,0,0]} />
        <Bar dataKey="Actual" fill={over ? '#ef4444' : '#22c55e'} radius={[3,3,0,0]} />
      </BarChart>
    </ResponsiveContainer>
  )
}

const CURRENT_MONTH = new Date().getMonth() + 1

function ytdLabel() {
  return `Jan–${MONTHS[CURRENT_MONTH - 1]}`
}

export default function Dashboard() {
  const [budgetYears, setBudgetYears] = useState([])
  const [selectedYearId, setSelectedYearId] = useState('')
  const [departments, setDepartments] = useState([])
  const [deptFilter, setDeptFilter] = useState('')
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(false)
  const [ytdMode, setYtdMode] = useState(true)

  useEffect(() => {
    api('/budget-years').then(r => setBudgetYears(r.budget_years || []))
    api('/departments').then(r => setDepartments(r.departments || []))
  }, [])

  const loadDashboard = useCallback(async (yearId, deptId, ytd) => {
    setLoading(true)
    const params = new URLSearchParams()
    if (yearId) params.set('budget_year_id', yearId)
    if (deptId) params.set('department_id', deptId)
    if (ytd) params.set('ytd_month', CURRENT_MONTH)
    const result = await api(`/dashboard?${params}`)
    if (!result.error) {
      setData(result)
      if (result.budget_year_id && !yearId) setSelectedYearId(result.budget_year_id)
    }
    setLoading(false)
  }, [])

  useEffect(() => { loadDashboard('', '', true) }, [loadDashboard])

  function selectYear(id) {
    setSelectedYearId(id)
    loadDashboard(id, deptFilter, ytdMode)
  }

  function selectDept(id) {
    setDeptFilter(id)
    loadDashboard(selectedYearId, id, ytdMode)
  }

  function toggleYtd(ytd) {
    setYtdMode(ytd)
    loadDashboard(selectedYearId, deptFilter, ytd)
  }

  const remaining = data ? data.total_allocated - data.total_spent : 0
  const remainingOver = remaining < 0

  const currentMonthName = data ? MONTHS[(data.current_month ?? 1) - 1] : ''
  const priorMonthName = data ? MONTHS[(data.prior_month ?? 12) - 1] : ''

  return (
    <div className="p-8 space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <h2 className="text-2xl font-bold">Dashboard</h2>
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex gap-1 flex-wrap">
            {budgetYears.map(y => (
              <button
                key={y.id}
                onClick={() => selectYear(y.id)}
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
          <Combobox value={deptFilter} onChange={val => selectDept(val)} options={[{ value: '', label: 'All Departments' }, ...departments.map(d => ({ value: d.id, label: d.name }))]} className="w-48" />
          <div className="flex flex-col items-end gap-0.5">
            <div className="flex items-center gap-1 border rounded-full p-0.5 bg-muted text-sm">
              <button
                onClick={() => toggleYtd(true)}
                className={`px-3 py-1 rounded-full font-medium transition-colors ${
                  ytdMode ? 'bg-background shadow-sm' : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                YTD
              </button>
              <button
                onClick={() => toggleYtd(false)}
                className={`px-3 py-1 rounded-full font-medium transition-colors ${
                  !ytdMode ? 'bg-background shadow-sm' : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                Full Year
              </button>
            </div>
            <span className="text-xs text-muted-foreground">
              {ytdMode ? `Viewing: ${ytdLabel()}` : 'Viewing: Full Year'}
            </span>
          </div>
        </div>
      </div>

      {loading && <p className="text-sm text-muted-foreground">Loading…</p>}

      {data && !loading && (
        <>
          <div className="grid grid-cols-3 gap-4">
            <KpiCard title={ytdMode ? 'YTD Budget' : 'Total Allocated'} value={data.total_allocated} />
            <KpiCard title="Total Spent" value={data.total_spent} />
            <KpiCard title={ytdMode ? 'YTD Remaining' : 'Remaining'} value={Math.abs(remaining)} sub={remaining} subOver={remainingOver} />
          </div>

          <Card>
            <CardHeader><CardTitle>Monthly Budget vs. Actual</CardTitle></CardHeader>
            <CardContent>
              <MonthlyChart
                monthlyBudget={data.monthly_budget}
                monthlyBudgetedActual={data.monthly_budgeted_actual}
                monthlyUnbudgetedActual={data.monthly_unbudgeted_actual}
              />
            </CardContent>
          </Card>

          <div className="grid grid-cols-2 gap-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">{currentMonthName} (Current Month)</CardTitle>
              </CardHeader>
              <CardContent>
                <SpotlightChart
                  label={currentMonthName}
                  budget={data.current_month_budget}
                  actual={data.current_month_actual}
                />
                <div className="flex justify-between text-sm mt-2 text-muted-foreground">
                  <span>Budget: {fmtFull(data.current_month_budget)}</span>
                  <span>Actual: {fmtFull(data.current_month_actual)}</span>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-base">{priorMonthName} (Prior Month)</CardTitle>
              </CardHeader>
              <CardContent>
                <SpotlightChart
                  label={priorMonthName}
                  budget={data.prior_month_budget}
                  actual={data.prior_month_actual}
                />
                <div className="flex justify-between text-sm mt-2 text-muted-foreground">
                  <span>Budget: {fmtFull(data.prior_month_budget)}</span>
                  <span>Actual: {fmtFull(data.prior_month_actual)}</span>
                </div>
              </CardContent>
            </Card>
          </div>
        </>
      )}

      {data && !loading && !data.budget_year_id && (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground text-sm">
            No budget years found. Create one to see dashboard data.
          </CardContent>
        </Card>
      )}
    </div>
  )
}
