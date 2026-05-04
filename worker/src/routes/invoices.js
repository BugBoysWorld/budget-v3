import { requirePermission } from '../middleware/permissions.js'
import { getSession } from '../middleware/auth.js'
import { json, newId } from '../utils.js'

const SELECT_INVOICE_COLS = `
  inv.id, inv.budget_year_id, inv.line_item_id, inv.department_id, d.name as department_name,
  inv.vendor_id, v.name as vendor_name, inv.category_id, cat.name as category_name,
  inv.cost_center_id, cc.code as cost_center_code, cc.name as cost_center_name,
  inv.gl_account_id, gl.code as gl_account_code, gl.name as gl_account_name,
  inv.contract_id, inv.opex_or_capex,
  inv.amount, inv.invoice_date, inv.internal_invoice_number, inv.vendor_invoice_number,
  inv.description, inv.is_amortized,
  inv.amortization_start_year, inv.amortization_start_month,
  inv.amortization_end_year, inv.amortization_end_month,
  inv.created_at, li.product_service as line_item_product_service`

const INVOICE_JOINS = `
  JOIN departments d ON d.id = inv.department_id
  JOIN vendors v ON v.id = inv.vendor_id
  JOIN categories cat ON cat.id = inv.category_id
  LEFT JOIN cost_centers cc ON cc.id = inv.cost_center_id
  LEFT JOIN gl_accounts gl ON gl.id = inv.gl_account_id
  LEFT JOIN budget_line_items li ON li.id = inv.line_item_id`

async function isMonthLocked(env, budgetYearId, invoiceDate) {
  const year = parseInt(invoiceDate.slice(0, 4))
  const month = parseInt(invoiceDate.slice(5, 7))
  const row = await env.DB.prepare(
    'SELECT 1 FROM reconciled_months WHERE budget_year_id = ? AND year = ? AND month = ?'
  ).bind(budgetYearId, year, month).first()
  return !!row
}

function generateSchedule(total, startYear, startMonth, endYear, endMonth) {
  const slots = []
  let y = startYear, m = startMonth
  while (y < endYear || (y === endYear && m <= endMonth)) {
    slots.push({ year: y, month: m })
    m++
    if (m > 12) { m = 1; y++ }
  }
  if (slots.length === 0) return []
  const base = Math.floor((total / slots.length) * 100) / 100
  const remainder = Math.round((total - base * slots.length) * 100) / 100
  return slots.map((s, i) => ({ ...s, amount: i === slots.length - 1 ? base + remainder : base }))
}

async function saveAmortizationEntries(env, invoiceId, total, startYear, startMonth, endYear, endMonth) {
  await env.DB.prepare('DELETE FROM amortization_entries WHERE invoice_id = ?').bind(invoiceId).run()
  const entries = generateSchedule(total, startYear, startMonth, endYear, endMonth)
  if (entries.length === 0) return
  const stmts = entries.map(e =>
    env.DB.prepare('INSERT INTO amortization_entries (id, invoice_id, year, month, amount) VALUES (?, ?, ?, ?, ?)')
      .bind(newId(), invoiceId, e.year, e.month, e.amount)
  )
  await env.DB.batch(stmts)
}

// GET /api/budget-years/:id/invoices
export async function listInvoices(req, env, yearId) {
  const session = await getSession(req, env)
  if (!session?.tenant_id) return json({ error: 'Unauthorized' }, 401)

  const budgetYear = await env.DB.prepare('SELECT id FROM budget_years WHERE id = ? AND tenant_id = ?').bind(yearId, session.tenant_id).first()
  if (!budgetYear) return json({ error: 'Budget year not found' }, 404)

  const url = new URL(req.url)
  const page = Math.max(1, parseInt(url.searchParams.get('page') || '1'))
  const limit = Math.min(100, parseInt(url.searchParams.get('limit') || '50'))
  const offset = (page - 1) * limit
  const deptId = url.searchParams.get('department_id') || ''
  const vendorId = url.searchParams.get('vendor_id') || ''
  const categoryId = url.searchParams.get('category_id') || ''
  const month = url.searchParams.get('month') || ''
  const type = url.searchParams.get('type') || ''

  const conditions = ['inv.budget_year_id = ?']
  const params = [yearId]

  if (type === 'budgeted') conditions.push('inv.line_item_id IS NOT NULL')
  else if (type === 'unbudgeted') conditions.push('inv.line_item_id IS NULL')

  if (deptId) { conditions.push('inv.department_id = ?'); params.push(deptId) }
  if (vendorId) { conditions.push('inv.vendor_id = ?'); params.push(vendorId) }
  if (categoryId) { conditions.push('inv.category_id = ?'); params.push(categoryId) }
  if (month) { conditions.push('inv.invoice_date LIKE ?'); params.push(`${month}%`) }

  const where = conditions.join(' AND ')
  const { results } = await env.DB.prepare(
    `SELECT ${SELECT_INVOICE_COLS} FROM invoices inv ${INVOICE_JOINS}
     WHERE ${where} ORDER BY inv.invoice_date DESC, inv.created_at DESC LIMIT ? OFFSET ?`
  ).bind(...params, limit, offset).all()

  const countRow = await env.DB.prepare(
    `SELECT COUNT(*) as n FROM invoices inv ${INVOICE_JOINS} WHERE ${where}`
  ).bind(...params).first()

  return json({ invoices: results, total: countRow.n, page, limit })
}

// POST /api/budget-years/:id/invoices
export async function createInvoice(req, env, yearId) {
  const { error, session } = await requirePermission(req, env, 'can_manage_invoices')
  if (error) return error

  const budgetYear = await env.DB.prepare('SELECT id FROM budget_years WHERE id = ? AND tenant_id = ?').bind(yearId, session.tenant_id).first()
  if (!budgetYear) return json({ error: 'Budget year not found' }, 404)

  const body = await req.json()
  const err = validateCommonFields(body)
  if (err) return json({ error: err }, 400)

  if (await isMonthLocked(env, yearId, body.invoice_date)) {
    return json({ error: 'This month is locked and cannot be edited.' }, 409)
  }

  const isAmortized = !!body.is_amortized
  if (isAmortized) {
    const aErr = validateAmortizationFields(body)
    if (aErr) return json({ error: aErr }, 400)
  }

  const id = newId()

  if (body.line_item_id) {
    const lineItem = await env.DB.prepare(
      `SELECT li.department_id, li.vendor_id, li.category_id, li.cost_center_id, li.gl_account_id,
              li.contract_id, li.opex_or_capex
       FROM budget_line_items li JOIN budget_years y ON y.id = li.budget_year_id
       WHERE li.id = ? AND li.budget_year_id = ? AND y.tenant_id = ?`
    ).bind(body.line_item_id, yearId, session.tenant_id).first()
    if (!lineItem) return json({ error: 'Line item not found' }, 404)

    await env.DB.prepare(
      `INSERT INTO invoices
        (id, tenant_id, budget_year_id, line_item_id, department_id, vendor_id, category_id,
         cost_center_id, gl_account_id, contract_id, opex_or_capex,
         amount, invoice_date, internal_invoice_number, vendor_invoice_number, description,
         is_amortized, amortization_start_year, amortization_start_month,
         amortization_end_year, amortization_end_month)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(
      id, session.tenant_id, yearId, body.line_item_id,
      lineItem.department_id, lineItem.vendor_id, lineItem.category_id,
      lineItem.cost_center_id, lineItem.gl_account_id, lineItem.contract_id, lineItem.opex_or_capex,
      body.amount, body.invoice_date,
      body.internal_invoice_number || null, body.vendor_invoice_number || null, body.description || null,
      isAmortized ? 1 : 0,
      isAmortized ? body.amortization_start_year : null,
      isAmortized ? body.amortization_start_month : null,
      isAmortized ? body.amortization_end_year : null,
      isAmortized ? body.amortization_end_month : null,
    ).run()
  } else {
    const uErr = validateUnbudgetedFields(body)
    if (uErr) return json({ error: uErr }, 400)

    await env.DB.prepare(
      `INSERT INTO invoices
        (id, tenant_id, budget_year_id, department_id, vendor_id, category_id, opex_or_capex,
         amount, invoice_date, internal_invoice_number, vendor_invoice_number, description,
         is_amortized, amortization_start_year, amortization_start_month,
         amortization_end_year, amortization_end_month)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(
      id, session.tenant_id, yearId,
      body.department_id, body.vendor_id, body.category_id, body.opex_or_capex,
      body.amount, body.invoice_date,
      body.internal_invoice_number || null, body.vendor_invoice_number || null, body.description || null,
      isAmortized ? 1 : 0,
      isAmortized ? body.amortization_start_year : null,
      isAmortized ? body.amortization_start_month : null,
      isAmortized ? body.amortization_end_year : null,
      isAmortized ? body.amortization_end_month : null,
    ).run()
  }

  if (isAmortized) {
    await saveAmortizationEntries(env, id, body.amount,
      body.amortization_start_year, body.amortization_start_month,
      body.amortization_end_year, body.amortization_end_month)
  }

  const invoice = await env.DB.prepare(
    `SELECT ${SELECT_INVOICE_COLS} FROM invoices inv ${INVOICE_JOINS} WHERE inv.id = ?`
  ).bind(id).first()
  return json({ invoice }, 201)
}

// PUT /api/budget-years/:id/invoices/:invoiceId
export async function updateInvoice(req, env, yearId, invoiceId) {
  const { error, session } = await requirePermission(req, env, 'can_manage_invoices')
  if (error) return error

  const existing = await env.DB.prepare(
    'SELECT id, invoice_date, line_item_id FROM invoices WHERE id = ? AND budget_year_id = ? AND tenant_id = ?'
  ).bind(invoiceId, yearId, session.tenant_id).first()
  if (!existing) return json({ error: 'Not found' }, 404)

  if (await isMonthLocked(env, yearId, existing.invoice_date)) {
    return json({ error: 'This month is locked and cannot be edited.' }, 409)
  }

  const body = await req.json()
  const err = validateCommonFields(body)
  if (err) return json({ error: err }, 400)

  if (body.invoice_date !== existing.invoice_date && await isMonthLocked(env, yearId, body.invoice_date)) {
    return json({ error: 'The target month is locked and cannot be edited.' }, 409)
  }

  const isAmortized = !!body.is_amortized
  if (isAmortized) {
    const aErr = validateAmortizationFields(body)
    if (aErr) return json({ error: aErr }, 400)
  }

  if (existing.line_item_id) {
    let lineItem
    const usedLineItemId = body.line_item_id || existing.line_item_id
    if (body.line_item_id && body.line_item_id !== existing.line_item_id) {
      lineItem = await env.DB.prepare(
        `SELECT li.department_id, li.vendor_id, li.category_id, li.cost_center_id, li.gl_account_id,
                li.contract_id, li.opex_or_capex
         FROM budget_line_items li JOIN budget_years y ON y.id = li.budget_year_id
         WHERE li.id = ? AND li.budget_year_id = ? AND y.tenant_id = ?`
      ).bind(body.line_item_id, yearId, session.tenant_id).first()
      if (!lineItem) return json({ error: 'Line item not found' }, 404)
    } else {
      lineItem = await env.DB.prepare(
        'SELECT department_id, vendor_id, category_id, cost_center_id, gl_account_id, contract_id, opex_or_capex FROM budget_line_items WHERE id = ?'
      ).bind(existing.line_item_id).first()
    }
    await env.DB.prepare(
      `UPDATE invoices SET
         line_item_id=?, department_id=?, vendor_id=?, category_id=?, cost_center_id=?,
         gl_account_id=?, contract_id=?, opex_or_capex=?,
         amount=?, invoice_date=?, internal_invoice_number=?, vendor_invoice_number=?, description=?,
         is_amortized=?, amortization_start_year=?, amortization_start_month=?,
         amortization_end_year=?, amortization_end_month=?
       WHERE id=?`
    ).bind(
      usedLineItemId, lineItem.department_id, lineItem.vendor_id, lineItem.category_id,
      lineItem.cost_center_id, lineItem.gl_account_id, lineItem.contract_id, lineItem.opex_or_capex,
      body.amount, body.invoice_date,
      body.internal_invoice_number || null, body.vendor_invoice_number || null, body.description || null,
      isAmortized ? 1 : 0,
      isAmortized ? body.amortization_start_year : null,
      isAmortized ? body.amortization_start_month : null,
      isAmortized ? body.amortization_end_year : null,
      isAmortized ? body.amortization_end_month : null,
      invoiceId
    ).run()
  } else {
    const uErr = validateUnbudgetedFields(body)
    if (uErr) return json({ error: uErr }, 400)
    await env.DB.prepare(
      `UPDATE invoices SET
         department_id=?, vendor_id=?, category_id=?, opex_or_capex=?,
         amount=?, invoice_date=?, internal_invoice_number=?, vendor_invoice_number=?, description=?,
         is_amortized=?, amortization_start_year=?, amortization_start_month=?,
         amortization_end_year=?, amortization_end_month=?
       WHERE id=?`
    ).bind(
      body.department_id, body.vendor_id, body.category_id, body.opex_or_capex,
      body.amount, body.invoice_date,
      body.internal_invoice_number || null, body.vendor_invoice_number || null, body.description || null,
      isAmortized ? 1 : 0,
      isAmortized ? body.amortization_start_year : null,
      isAmortized ? body.amortization_start_month : null,
      isAmortized ? body.amortization_end_year : null,
      isAmortized ? body.amortization_end_month : null,
      invoiceId
    ).run()
  }

  if (isAmortized) {
    await saveAmortizationEntries(env, invoiceId, body.amount,
      body.amortization_start_year, body.amortization_start_month,
      body.amortization_end_year, body.amortization_end_month)
  } else {
    await env.DB.prepare('DELETE FROM amortization_entries WHERE invoice_id = ?').bind(invoiceId).run()
  }

  return json({ message: 'Updated' })
}

// DELETE /api/budget-years/:id/invoices/:invoiceId
export async function deleteInvoice(req, env, yearId, invoiceId) {
  const { error, session } = await requirePermission(req, env, 'can_manage_invoices')
  if (error) return error

  const existing = await env.DB.prepare(
    'SELECT id, invoice_date FROM invoices WHERE id = ? AND budget_year_id = ? AND tenant_id = ?'
  ).bind(invoiceId, yearId, session.tenant_id).first()
  if (!existing) return json({ error: 'Not found' }, 404)

  if (await isMonthLocked(env, yearId, existing.invoice_date)) {
    return json({ error: 'This month is locked and cannot be deleted.' }, 409)
  }

  // amortization_entries cascade-deleted by FK ON DELETE CASCADE
  await env.DB.prepare('DELETE FROM invoices WHERE id = ?').bind(invoiceId).run()
  return json({ message: 'Deleted' })
}

function validateCommonFields(body) {
  if (!body.invoice_date) return 'Invoice date is required'
  if (body.amount == null || body.amount === '') return 'Amount is required'
  if (isNaN(parseFloat(body.amount)) || parseFloat(body.amount) < 0) return 'Amount must be a non-negative number'
  return null
}

function validateUnbudgetedFields(body) {
  if (!body.department_id) return 'Department is required'
  if (!body.vendor_id) return 'Vendor is required'
  if (!body.category_id) return 'Category is required'
  if (!['opex', 'capex'].includes(body.opex_or_capex)) return 'OpEx or CapEx is required'
  return null
}

function validateAmortizationFields(body) {
  const sy = parseInt(body.amortization_start_year), sm = parseInt(body.amortization_start_month)
  const ey = parseInt(body.amortization_end_year), em = parseInt(body.amortization_end_month)
  if (!sy || !sm || !ey || !em) return 'Amortization start and end year/month are required'
  if (sm < 1 || sm > 12 || em < 1 || em > 12) return 'Month must be between 1 and 12'
  if (ey < sy || (ey === sy && em < sm)) return 'Amortization end must be after or equal to start'
  return null
}
