import { requirePermission } from '../middleware/permissions.js'
import { getSession } from '../middleware/auth.js'
import { json, newId } from '../utils.js'

// GET /api/budget-years/:id/reconciliation
export async function getReconciliation(req, env, yearId) {
  const session = await getSession(req, env)
  if (!session?.tenant_id) return json({ error: 'Unauthorized' }, 401)

  const budgetYear = await env.DB.prepare('SELECT id FROM budget_years WHERE id = ? AND tenant_id = ?').bind(yearId, session.tenant_id).first()
  if (!budgetYear) return json({ error: 'Budget year not found' }, 404)

  const { results } = await env.DB.prepare(
    `SELECT r.year, r.month, r.locked_at, u.username as locked_by_username
     FROM reconciled_months r JOIN users u ON u.id = r.locked_by_user_id
     WHERE r.budget_year_id = ? ORDER BY r.year, r.month`
  ).bind(yearId).all()

  return json({ locked_months: results })
}

// POST /api/budget-years/:id/reconciliation/lock
export async function lockMonth(req, env, yearId) {
  const { error, session } = await requirePermission(req, env, 'can_reconcile')
  if (error) return error

  const budgetYear = await env.DB.prepare('SELECT id FROM budget_years WHERE id = ? AND tenant_id = ?').bind(yearId, session.tenant_id).first()
  if (!budgetYear) return json({ error: 'Budget year not found' }, 404)

  const { year, month } = await req.json()
  if (!year || !month || month < 1 || month > 12) return json({ error: 'Valid year and month (1–12) are required' }, 400)

  const existing = await env.DB.prepare('SELECT 1 FROM reconciled_months WHERE budget_year_id = ? AND year = ? AND month = ?').bind(yearId, year, month).first()
  if (existing) return json({ error: 'This month is already locked' }, 409)

  await env.DB.prepare(
    'INSERT INTO reconciled_months (id, tenant_id, budget_year_id, year, month, locked_by_user_id) VALUES (?, ?, ?, ?, ?, ?)'
  ).bind(newId(), session.tenant_id, yearId, year, month, session.user_id).run()

  return json({ message: 'Month locked' })
}

// POST /api/budget-years/:id/reconciliation/unlock
export async function unlockMonth(req, env, yearId) {
  const { error, session } = await requirePermission(req, env, 'can_reconcile')
  if (error) return error

  const budgetYear = await env.DB.prepare('SELECT id FROM budget_years WHERE id = ? AND tenant_id = ?').bind(yearId, session.tenant_id).first()
  if (!budgetYear) return json({ error: 'Budget year not found' }, 404)

  const { year, month } = await req.json()
  if (!year || !month || month < 1 || month > 12) return json({ error: 'Valid year and month (1–12) are required' }, 400)

  const existing = await env.DB.prepare('SELECT 1 FROM reconciled_months WHERE budget_year_id = ? AND year = ? AND month = ?').bind(yearId, year, month).first()
  if (!existing) return json({ error: 'This month is not locked' }, 404)

  await env.DB.prepare('DELETE FROM reconciled_months WHERE budget_year_id = ? AND year = ? AND month = ?').bind(yearId, year, month).run()

  return json({ message: 'Month unlocked' })
}
