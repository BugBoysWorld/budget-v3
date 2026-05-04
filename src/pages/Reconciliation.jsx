import { useEffect, useState, useCallback } from 'react'
import { useAuth } from '@/contexts/AuthContext'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Lock, Unlock } from 'lucide-react'

function api(path, opts = {}) {
  return fetch(path, { credentials: 'include', ...opts })
}

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December']

function fmtDate(iso) {
  if (!iso) return ''
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

export default function Reconciliation() {
  const { can } = useAuth()
  const [budgetYears, setBudgetYears] = useState([])
  const [selectedYear, setSelectedYear] = useState(null)
  const [lockedMonths, setLockedMonths] = useState([]) // [{year, month, locked_at, locked_by_username}]
  const [loading, setLoading] = useState(false)
  const [actionError, setActionError] = useState('')
  const [actioning, setActioning] = useState(null) // month number being toggled

  useEffect(() => {
    api('/api/budget-years').then(r => r.ok && r.json()).then(d => {
      if (!d) return
      setBudgetYears(d.budget_years)
      if (d.budget_years.length > 0) setSelectedYear(d.budget_years[0].id)
    })
  }, [])

  const loadReconciliation = useCallback(async () => {
    if (!selectedYear) return
    setLoading(true)
    const r = await api(`/api/budget-years/${selectedYear}/reconciliation`)
    if (r.ok) {
      const data = await r.json()
      setLockedMonths(data.locked_months)
    }
    setLoading(false)
  }, [selectedYear])

  useEffect(() => { loadReconciliation() }, [loadReconciliation])

  const selectedYearObj = budgetYears.find(y => y.id === selectedYear)

  function isLocked(monthNum) {
    return lockedMonths.some(lm => lm.month === monthNum)
  }

  function getLockInfo(monthNum) {
    return lockedMonths.find(lm => lm.month === monthNum)
  }

  async function toggleMonth(monthNum) {
    setActionError('')
    setActioning(monthNum)
    const locked = isLocked(monthNum)
    const r = await api(`/api/budget-years/${selectedYear}/reconciliation/${locked ? 'unlock' : 'lock'}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ year: selectedYearObj.year, month: monthNum }),
    })
    const data = await r.json()
    setActioning(null)
    if (!r.ok) { setActionError(data.error); return }
    loadReconciliation()
  }

  const lockedCount = lockedMonths.length

  return (
    <div className="p-8 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">Reconciliation</h2>
          {selectedYearObj && lockedCount > 0 && (
            <p className="text-sm text-muted-foreground mt-1">
              {lockedCount} of 12 months locked for {selectedYearObj.year}
            </p>
          )}
        </div>
      </div>

      {/* Year selector */}
      {budgetYears.length > 0 ? (
        <div className="flex gap-2 flex-wrap">
          {budgetYears.map(y => (
            <button
              key={y.id}
              onClick={() => { setSelectedYear(y.id); setActionError('') }}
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
            No budget years found. Create one in the Budget page first.
          </CardContent>
        </Card>
      )}

      {actionError && (
        <p className="text-sm text-destructive bg-destructive/10 rounded-md px-3 py-2">{actionError}</p>
      )}

      {selectedYear && (
        <div className={`grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 ${loading ? 'opacity-50 pointer-events-none' : ''}`}>
          {MONTH_NAMES.map((name, i) => {
            const monthNum = i + 1
            const locked = isLocked(monthNum)
            const info = getLockInfo(monthNum)
            const busy = actioning === monthNum

            return (
              <Card key={monthNum} className={locked ? 'border-amber-300 bg-amber-50/50' : ''}>
                <CardContent className="pt-4 pb-3 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-sm">{name}</span>
                    {locked
                      ? <Lock className="h-4 w-4 text-amber-600" />
                      : <Unlock className="h-4 w-4 text-muted-foreground" />
                    }
                  </div>

                  {locked && info ? (
                    <div className="text-xs text-muted-foreground space-y-0.5">
                      <div>Locked {fmtDate(info.locked_at)}</div>
                      <div>by {info.locked_by_username}</div>
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground">Open</p>
                  )}

                  {can('can_reconcile') && (
                    <Button
                      variant={locked ? 'outline' : 'default'}
                      size="sm"
                      className="w-full h-7 text-xs"
                      disabled={busy}
                      onClick={() => toggleMonth(monthNum)}
                    >
                      {busy ? '…' : locked ? 'Unlock' : 'Lock'}
                    </Button>
                  )}
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      {!can('can_reconcile') && selectedYear && (
        <p className="text-sm text-muted-foreground">
          You do not have permission to lock or unlock months. Contact your administrator.
        </p>
      )}
    </div>
  )
}
