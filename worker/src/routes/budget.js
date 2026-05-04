import { requirePermission } from '../middleware/permissions.js'
import { getSession } from '../middleware/auth.js'
import { json, newId } from '../utils.js'

async function hasLockedMonth(env, budgetYearId) {
  const row = await env.DB.prepare('SELECT 1 FROM reconciled_months WHERE budget_year_id = ? LIMIT 1').bind(budgetYearId).first()
  return !!row
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
const MONTH_COLS = MONTHS.map(m => `${m}_amount`).join(', ')

const SELECT_ITEM_COLS = `
  i.id, i.budget_year_id, i.department_id, d.name as department_name,
  i.vendor_id, v.name as vendor_name, i.category_id, cat.name as category_name,
  i.cost_center_id, cc.code as cost_center_code, cc.name as cost_center_name,
  i.gl_account_id, gl.code as gl_account_code, gl.name as gl_account_name,
  i.contract_id, c.product as contract_product,
  i.product_service, i.opex_or_capex,
  i.jan_amount, i.feb_amount, i.mar_amount, i.apr_amount, i.may_amount, i.jun_amount,
  i.jul_amount, i.aug_amount, i.sep_amount, i.oct_amount, i.nov_amount, i.dec_amount,
  (i.jan_amount + i.feb_amount + i.mar_amount + i.apr_amount + i.may_amount + i.jun_amount +
   i.jul_amount + i.aug_amount + i.sep_amount + i.oct_amount + i.nov_amount + i.dec_amount) as total_amount,
  i.created_at`

const ITEM_JOINS = `
  JOIN departments d ON d.id = i.department_id
  JOIN vendors v ON v.id = i.vendor_id
  JOIN categories cat ON cat.id = i.category_id
  JOIN cost_centers cc ON cc.id = i.cost_center_id
  JOIN gl_accounts gl ON gl.id = i.gl_account_id
  LEFT JOIN contracts c ON c.id = i.contract_id`

// GET /api/budget-years
export async function listBudgetYears(req, env) {
  const session = await getSession(req, env)
  if (!session?.tenant_id) return json({ error: 'Unauthorized' }, 401)
  const { results } = await env.DB.prepare(
    `SELECT id, year, created_at FROM budget_years WHERE tenant_id = ? ORDER BY year DESC`
  ).bind(session.tenant_id).all()
  return json({ budget_years: results })
}

// POST /api/budget-years
export async function createBudgetYear(req, env) {
  const { error } = await requirePermission(req, env, 'can_manage_budget')
  if (error) return error
  const session = await getSession(req, env)
  const { year } = await req.json()
  if (!year || isNaN(parseInt(year))) return json({ error: 'Year is required' }, 400)
  const y = parseInt(year)
  if (y < 2000 || y > 2100) return json({ error: 'Year must be between 2000 and 2100' }, 400)
  const existing = await env.DB.prepare('SELECT id FROM budget_years WHERE tenant_id = ? AND year = ?').bind(session.tenant_id, y).first()
  if (existing) return json({ error: `Budget year ${y} already exists` }, 409)
  const id = newId()
  await env.DB.prepare('INSERT INTO budget_years (id, tenant_id, year) VALUES (?, ?, ?)').bind(id, session.tenant_id, y).run()
  return json({ budget_year: { id, year: y } }, 201)
}

// GET /api/budget-years/:id/line-items
export async function listLineItems(req, env, yearId) {
  const session = await getSession(req, env)
  if (!session?.tenant_id) return json({ error: 'Unauthorized' }, 401)

  const budgetYear = await env.DB.prepare('SELECT id FROM budget_years WHERE id = ? AND tenant_id = ?').bind(yearId, session.tenant_id).first()
  if (!budgetYear) return json({ error: 'Budget year not found' }, 404)

  const url = new URL(req.url)
  const page = Math.max(1, parseInt(url.searchParams.get('page') || '1'))
  const limit = Math.min(100, parseInt(url.searchParams.get('limit') || '50'))
  const offset = (page - 1) * limit
  const deptId = url.searchParams.get('department_id') || ''
  const categoryId = url.searchParams.get('category_id') || ''
  const vendorId = url.searchParams.get('vendor_id') || ''
  const opexCapex = url.searchParams.get('opex_or_capex') || ''
  const costCenterId = url.searchParams.get('cost_center_id') || ''

  const SORTABLE = {
    department_name: 'd.name',
    vendor_name: 'v.name',
    product_service: 'i.product_service',
    category_name: 'cat.name',
    opex_or_capex: 'i.opex_or_capex',
    total_amount: 'total_amount',
  }
  const sortParam = url.searchParams.get('sort') || 'department_name'
  const sortCol = SORTABLE[sortParam] || 'd.name'
  const sortDir = url.searchParams.get('dir') === 'desc' ? 'DESC' : 'ASC'

  const conditions = ['i.budget_year_id = ?']
  const params = [yearId]
  if (deptId) { conditions.push('i.department_id = ?'); params.push(deptId) }
  if (categoryId) { conditions.push('i.category_id = ?'); params.push(categoryId) }
  if (vendorId) { conditions.push('i.vendor_id = ?'); params.push(vendorId) }
  if (opexCapex) { conditions.push('i.opex_or_capex = ?'); params.push(opexCapex) }
  if (costCenterId) { conditions.push('i.cost_center_id = ?'); params.push(costCenterId) }

  const where = conditions.join(' AND ')
  const { results } = await env.DB.prepare(
    `SELECT ${SELECT_ITEM_COLS} FROM budget_line_items i ${ITEM_JOINS}
     WHERE ${where} ORDER BY ${sortCol} ${sortDir} LIMIT ? OFFSET ?`
  ).bind(...params, limit, offset).all()

  const countRow = await env.DB.prepare(
    `SELECT COUNT(*) as n FROM budget_line_items i ${ITEM_JOINS} WHERE ${where}`
  ).bind(...params).first()

  return json({ line_items: results, total: countRow.n, page, limit })
}

// POST /api/budget-years/:id/line-items
export async function createLineItem(req, env, yearId) {
  const { error, session } = await requirePermission(req, env, 'can_manage_budget')
  if (error) return error

  const budgetYear = await env.DB.prepare('SELECT id FROM budget_years WHERE id = ? AND tenant_id = ?').bind(yearId, session.tenant_id).first()
  if (!budgetYear) return json({ error: 'Budget year not found' }, 404)

  const body = await req.json()
  const validationError = validateLineItem(body)
  if (validationError) return json({ error: validationError }, 400)

  const id = newId()
  const amounts = MONTHS.map(m => parseFloat(body[`${m}_amount`] || 0))
  await env.DB.prepare(
    `INSERT INTO budget_line_items
      (id, budget_year_id, department_id, vendor_id, category_id, cost_center_id, gl_account_id,
       contract_id, product_service, opex_or_capex,
       jan_amount, feb_amount, mar_amount, apr_amount, may_amount, jun_amount,
       jul_amount, aug_amount, sep_amount, oct_amount, nov_amount, dec_amount)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).bind(id, yearId, body.department_id, body.vendor_id, body.category_id, body.cost_center_id,
    body.gl_account_id, body.contract_id || null, body.product_service.trim(), body.opex_or_capex,
    ...amounts).run()

  const item = await env.DB.prepare(
    `SELECT ${SELECT_ITEM_COLS} FROM budget_line_items i ${ITEM_JOINS} WHERE i.id = ?`
  ).bind(id).first()

  return json({ line_item: item }, 201)
}

// PUT /api/budget-years/:id/line-items/:itemId
export async function updateLineItem(req, env, yearId, itemId) {
  const { error, session } = await requirePermission(req, env, 'can_manage_budget')
  if (error) return error

  const existing = await env.DB.prepare(
    `SELECT i.id FROM budget_line_items i
     JOIN budget_years y ON y.id = i.budget_year_id
     WHERE i.id = ? AND i.budget_year_id = ? AND y.tenant_id = ?`
  ).bind(itemId, yearId, session.tenant_id).first()
  if (!existing) return json({ error: 'Not found' }, 404)

  if (await hasLockedMonth(env, yearId)) {
    return json({ error: 'This budget year has locked months and cannot be edited.' }, 409)
  }

  const body = await req.json()
  const validationError = validateLineItem(body)
  if (validationError) return json({ error: validationError }, 400)

  const amounts = MONTHS.map(m => parseFloat(body[`${m}_amount`] || 0))
  await env.DB.prepare(
    `UPDATE budget_line_items SET
       department_id=?, vendor_id=?, category_id=?, cost_center_id=?, gl_account_id=?,
       contract_id=?, product_service=?, opex_or_capex=?,
       jan_amount=?, feb_amount=?, mar_amount=?, apr_amount=?, may_amount=?, jun_amount=?,
       jul_amount=?, aug_amount=?, sep_amount=?, oct_amount=?, nov_amount=?, dec_amount=?
     WHERE id=?`
  ).bind(body.department_id, body.vendor_id, body.category_id, body.cost_center_id,
    body.gl_account_id, body.contract_id || null, body.product_service.trim(), body.opex_or_capex,
    ...amounts, itemId).run()

  return json({ message: 'Updated' })
}

// DELETE /api/budget-years/:id/line-items/:itemId
export async function deleteLineItem(req, env, yearId, itemId) {
  const { error, session } = await requirePermission(req, env, 'can_manage_budget')
  if (error) return error

  const existing = await env.DB.prepare(
    `SELECT i.id FROM budget_line_items i
     JOIN budget_years y ON y.id = i.budget_year_id
     WHERE i.id = ? AND i.budget_year_id = ? AND y.tenant_id = ?`
  ).bind(itemId, yearId, session.tenant_id).first()
  if (!existing) return json({ error: 'Not found' }, 404)

  if (await hasLockedMonth(env, yearId)) {
    return json({ error: 'This budget year has locked months and cannot be edited.' }, 409)
  }

  const inUse = await env.DB.prepare('SELECT 1 FROM invoices WHERE line_item_id = ? LIMIT 1').bind(itemId).first()
  if (inUse) return json({ error: 'This line item is referenced by invoices and cannot be deleted.' }, 409)

  await env.DB.prepare('DELETE FROM budget_line_items WHERE id = ?').bind(itemId).run()
  return json({ message: 'Deleted' })
}

// POST /api/budget-years/:id/line-items/copy-from/:sourceYearId
export async function copyLineItems(req, env, targetYearId, sourceYearId) {
  const { error, session } = await requirePermission(req, env, 'can_manage_budget')
  if (error) return error

  const [target, source] = await Promise.all([
    env.DB.prepare('SELECT id FROM budget_years WHERE id = ? AND tenant_id = ?').bind(targetYearId, session.tenant_id).first(),
    env.DB.prepare('SELECT id FROM budget_years WHERE id = ? AND tenant_id = ?').bind(sourceYearId, session.tenant_id).first(),
  ])
  if (!target) return json({ error: 'Target budget year not found' }, 404)
  if (!source) return json({ error: 'Source budget year not found' }, 404)
  if (targetYearId === sourceYearId) return json({ error: 'Source and target must be different years' }, 400)

  const { results: sourceItems } = await env.DB.prepare(
    `SELECT department_id, vendor_id, category_id, cost_center_id, gl_account_id, contract_id, product_service, opex_or_capex
     FROM budget_line_items WHERE budget_year_id = ?`
  ).bind(sourceYearId).all()

  if (sourceItems.length === 0) return json({ message: 'No line items to copy', copied: 0 })

  const stmts = sourceItems.map(item =>
    env.DB.prepare(
      `INSERT INTO budget_line_items
        (id, budget_year_id, department_id, vendor_id, category_id, cost_center_id, gl_account_id,
         contract_id, product_service, opex_or_capex)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(newId(), targetYearId, item.department_id, item.vendor_id, item.category_id,
      item.cost_center_id, item.gl_account_id, item.contract_id || null,
      item.product_service, item.opex_or_capex)
  )

  await env.DB.batch(stmts)
  return json({ message: 'Copied', copied: sourceItems.length })
}

// GET /api/budget-years/:id/prior-commitments
export async function getPriorCommitments(req, env, yearId) {
  const session = await getSession(req, env)
  if (!session?.tenant_id) return json({ error: 'Unauthorized' }, 401)

  const budgetYear = await env.DB.prepare('SELECT id, year FROM budget_years WHERE id = ? AND tenant_id = ?').bind(yearId, session.tenant_id).first()
  if (!budgetYear) return json({ error: 'Budget year not found' }, 404)

  const { results } = await env.DB.prepare(
    `SELECT d.id as department_id, d.name as department_name, ae.month, SUM(ae.amount) as total
     FROM amortization_entries ae
     JOIN invoices inv ON inv.id = ae.invoice_id
     JOIN departments d ON d.id = inv.department_id
     WHERE ae.year = ?
       AND inv.budget_year_id != ?
       AND inv.tenant_id = ?
     GROUP BY d.id, d.name, ae.month
     ORDER BY d.name, ae.month`
  ).bind(budgetYear.year, yearId, session.tenant_id).all()

  return json({ commitments: results, year: budgetYear.year })
}

function validateLineItem(body) {
  if (!body.department_id) return 'Department is required'
  if (!body.vendor_id) return 'Vendor is required'
  if (!body.category_id) return 'Category is required'
  if (!body.cost_center_id) return 'Cost center is required'
  if (!body.gl_account_id) return 'GL account is required'
  if (!body.product_service?.trim()) return 'Product/service is required'
  if (!['opex', 'capex'].includes(body.opex_or_capex)) return 'OpEx or CapEx is required'
  return null
}
