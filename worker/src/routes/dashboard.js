import { getSession } from '../middleware/auth.js'
import { json } from '../utils.js'

// GET /api/dashboard?budget_year_id=&department_id=
export async function getDashboard(req, env) {
  const session = await getSession(req, env)
  if (!session?.tenant_id) return json({ error: 'Unauthorized' }, 401)

  const url = new URL(req.url)
  const budgetYearId = url.searchParams.get('budget_year_id') || ''
  const deptId = url.searchParams.get('department_id') || ''
  const ytdMonthRaw = parseInt(url.searchParams.get('ytd_month') || '', 10)
  const ytdMonth = ytdMonthRaw >= 1 && ytdMonthRaw <= 12 ? ytdMonthRaw : null

  // Resolve which budget year to use (explicit or current calendar year)
  let budgetYear
  if (budgetYearId) {
    budgetYear = await env.DB.prepare('SELECT id, year FROM budget_years WHERE id = ? AND tenant_id = ?').bind(budgetYearId, session.tenant_id).first()
  } else {
    const currentYear = new Date().getUTCFullYear()
    budgetYear = await env.DB.prepare('SELECT id, year FROM budget_years WHERE tenant_id = ? AND year = ?').bind(session.tenant_id, currentYear).first()
    if (!budgetYear) {
      // Fall back to most recent year
      budgetYear = await env.DB.prepare('SELECT id, year FROM budget_years WHERE tenant_id = ? ORDER BY year DESC LIMIT 1').bind(session.tenant_id).first()
    }
  }

  if (!budgetYear) {
    return json({
      budget_year_id: null, year: null,
      total_allocated: 0, total_spent: 0,
      monthly_budget: Array(12).fill(0),
      monthly_actual: Array(12).fill(0),
      current_month_budget: 0, current_month_actual: 0,
      prior_month_budget: 0, prior_month_actual: 0,
    })
  }

  const now = new Date()
  const currentYear = now.getUTCFullYear()
  const currentMonth = now.getUTCMonth() + 1
  const priorMonth = currentMonth === 1 ? 12 : currentMonth - 1

  // ── Monthly budget from line items ─────────────────────────────────────────
  const MONTH_NAMES = ['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec']
  const budgetSelect = MONTH_NAMES.map((m, i) => `COALESCE(SUM(${m}_amount), 0) as m${i + 1}`).join(', ')
  let budgetSql = `SELECT ${budgetSelect} FROM budget_line_items WHERE budget_year_id = ?`
  const budgetParams = [budgetYear.id]
  if (deptId) { budgetSql += ' AND department_id = ?'; budgetParams.push(deptId) }

  const budgetRow = await env.DB.prepare(budgetSql).bind(...budgetParams).first()
  const monthlyBudget = Array.from({ length: 12 }, (_, i) => budgetRow?.[`m${i + 1}`] || 0)

  // ── Non-amortized invoice actuals by month (split budgeted / unbudgeted) ───
  let invSql = `
    SELECT CAST(strftime('%m', invoice_date) AS INTEGER) as month,
           SUM(CASE WHEN line_item_id IS NOT NULL THEN amount ELSE 0 END) as budgeted,
           SUM(CASE WHEN line_item_id IS NULL THEN amount ELSE 0 END) as unbudgeted
    FROM invoices
    WHERE budget_year_id = ? AND is_amortized = 0`
  const invParams = [budgetYear.id]
  if (deptId) { invSql += ' AND department_id = ?'; invParams.push(deptId) }
  invSql += ' GROUP BY month'
  const { results: invRows } = await env.DB.prepare(invSql).bind(...invParams).all()

  // ── Time-gated amortization entries (split budgeted / unbudgeted) ──────────
  let amorSql = `
    SELECT ae.month,
           SUM(CASE WHEN inv.line_item_id IS NOT NULL THEN ae.amount ELSE 0 END) as budgeted,
           SUM(CASE WHEN inv.line_item_id IS NULL THEN ae.amount ELSE 0 END) as unbudgeted
    FROM amortization_entries ae
    JOIN invoices inv ON inv.id = ae.invoice_id
    WHERE ae.year = ? AND inv.tenant_id = ?
      AND (? < ? OR ae.month <= ?)`
  const amorParams = [budgetYear.year, session.tenant_id, budgetYear.year, currentYear, currentMonth]
  if (deptId) { amorSql += ' AND inv.department_id = ?'; amorParams.push(deptId) }
  amorSql += ' GROUP BY ae.month'
  const { results: amorRows } = await env.DB.prepare(amorSql).bind(...amorParams).all()

  // ── Combine into monthly actual arrays ────────────────────────────────────
  const monthlyBudgetedActual = Array(12).fill(0)
  const monthlyUnbudgetedActual = Array(12).fill(0)
  for (const row of invRows) {
    monthlyBudgetedActual[row.month - 1] += row.budgeted
    monthlyUnbudgetedActual[row.month - 1] += row.unbudgeted
  }
  for (const row of amorRows) {
    monthlyBudgetedActual[row.month - 1] += row.budgeted
    monthlyUnbudgetedActual[row.month - 1] += row.unbudgeted
  }
  const monthlyActual = monthlyBudgetedActual.map((v, i) => v + monthlyUnbudgetedActual[i])

  const totalAllocated = (ytdMonth ? monthlyBudget.slice(0, ytdMonth) : monthlyBudget).reduce((s, v) => s + v, 0)
  const totalSpent = monthlyActual.reduce((s, v) => s + v, 0)

  const currentMonthBudget = monthlyBudget[currentMonth - 1] || 0
  const currentMonthActual = monthlyActual[currentMonth - 1] || 0
  const priorMonthBudget = monthlyBudget[priorMonth - 1] || 0
  const priorMonthActual = monthlyActual[priorMonth - 1] || 0

  return json({
    budget_year_id: budgetYear.id,
    year: budgetYear.year,
    total_allocated: totalAllocated,
    total_spent: totalSpent,
    monthly_budget: monthlyBudget,
    monthly_actual: monthlyActual,
    monthly_budgeted_actual: monthlyBudgetedActual,
    monthly_unbudgeted_actual: monthlyUnbudgetedActual,
    current_month_budget: currentMonthBudget,
    current_month_actual: currentMonthActual,
    prior_month_budget: priorMonthBudget,
    prior_month_actual: priorMonthActual,
    current_month: currentMonth,
    prior_month: priorMonth,
  })
}
