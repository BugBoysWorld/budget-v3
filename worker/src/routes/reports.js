import { getSession } from '../middleware/auth.js'
import { json } from '../utils.js'

const MONTH_COLS = ['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec']
const BUDGET_SUM = MONTH_COLS.map(m => `COALESCE(${m}_amount,0)`).join('+')

function budgetSum(ytdMonth) {
  if (!ytdMonth || ytdMonth >= 12) return BUDGET_SUM
  return MONTH_COLS.slice(0, ytdMonth).map(m => `COALESCE(${m}_amount,0)`).join('+')
}

async function resolveBudgetYear(env, tenantId, yearId) {
  if (yearId) {
    return env.DB.prepare('SELECT id, year FROM budget_years WHERE id = ? AND tenant_id = ?').bind(yearId, tenantId).first()
  }
  const y = new Date().getUTCFullYear()
  let by = await env.DB.prepare('SELECT id, year FROM budget_years WHERE tenant_id = ? AND year = ?').bind(tenantId, y).first()
  if (!by) by = await env.DB.prepare('SELECT id, year FROM budget_years WHERE tenant_id = ? ORDER BY year DESC LIMIT 1').bind(tenantId).first()
  return by
}

function dc(sql, params, deptId, col = 'department_id') {
  return deptId ? [`${sql} AND ${col} = ?`, [...params, deptId]] : [sql, params]
}

// ── Overall ────────────────────────────────────────────────────────────────────
async function fetchOverall(env, budgetYear, deptId, currentYear, currentMonth, ytdMonth) {
  const id = budgetYear.id
  const yr = budgetYear.year
  const bSum = budgetSum(ytdMonth)

  const [bSql, bP] = dc(`SELECT COALESCE(SUM(${bSum}),0) as total FROM budget_line_items WHERE budget_year_id=?`, [id], deptId)
  const [baNASql, baNAP] = dc(`SELECT COALESCE(SUM(amount),0) as total FROM invoices WHERE budget_year_id=? AND is_amortized=0 AND line_item_id IS NOT NULL`, [id], deptId)
  const [baASql, baAP] = dc(`SELECT COALESCE(SUM(ae.amount),0) as total FROM amortization_entries ae JOIN invoices inv ON inv.id=ae.invoice_id WHERE ae.year=? AND inv.budget_year_id=? AND inv.line_item_id IS NOT NULL AND (?<? OR ae.month<=?)`, [yr, id, yr, currentYear, currentMonth], deptId, 'inv.department_id')
  const [ubNASql, ubNAP] = dc(`SELECT COALESCE(SUM(amount),0) as total FROM invoices WHERE budget_year_id=? AND is_amortized=0 AND line_item_id IS NULL`, [id], deptId)
  const [ubASql, ubAP] = dc(`SELECT COALESCE(SUM(ae.amount),0) as total FROM amortization_entries ae JOIN invoices inv ON inv.id=ae.invoice_id WHERE ae.year=? AND inv.budget_year_id=? AND inv.line_item_id IS NULL AND (?<? OR ae.month<=?)`, [yr, id, yr, currentYear, currentMonth], deptId, 'inv.department_id')

  const [bRow, baNARow, baARow, ubNARow, ubARow] = await Promise.all([
    env.DB.prepare(bSql).bind(...bP).first(),
    env.DB.prepare(baNASql).bind(...baNAP).first(),
    env.DB.prepare(baASql).bind(...baAP).first(),
    env.DB.prepare(ubNASql).bind(...ubNAP).first(),
    env.DB.prepare(ubASql).bind(...ubAP).first(),
  ])

  return {
    budgeted: { budget: bRow.total, actual: baNARow.total + baARow.total },
    unbudgeted: { actual: ubNARow.total + ubARow.total },
  }
}

// ── By Month ───────────────────────────────────────────────────────────────────
async function fetchByMonth(env, budgetYear, deptId, currentYear, currentMonth) {
  const id = budgetYear.id
  const yr = budgetYear.year
  const budgetSelect = MONTH_COLS.map((m, i) => `COALESCE(SUM(${m}_amount),0) as m${i + 1}`).join(', ')

  const [bSql, bP] = dc(`SELECT ${budgetSelect} FROM budget_line_items WHERE budget_year_id=?`, [id], deptId)
  const [invSql, invP] = dc(`SELECT CAST(strftime('%m',invoice_date) AS INTEGER) as month, SUM(CASE WHEN line_item_id IS NOT NULL THEN amount ELSE 0 END) as budgeted, SUM(CASE WHEN line_item_id IS NULL THEN amount ELSE 0 END) as unbudgeted FROM invoices WHERE budget_year_id=? AND is_amortized=0 GROUP BY month`, [id], deptId)
  const [amorSql, amorP] = dc(`SELECT ae.month, SUM(CASE WHEN inv.line_item_id IS NOT NULL THEN ae.amount ELSE 0 END) as budgeted, SUM(CASE WHEN inv.line_item_id IS NULL THEN ae.amount ELSE 0 END) as unbudgeted FROM amortization_entries ae JOIN invoices inv ON inv.id=ae.invoice_id WHERE ae.year=? AND inv.budget_year_id=? AND (?<? OR ae.month<=?) GROUP BY ae.month`, [yr, id, yr, currentYear, currentMonth], deptId, 'inv.department_id')

  const [bRow, { results: invRows }, { results: amorRows }] = await Promise.all([
    env.DB.prepare(bSql).bind(...bP).first(),
    env.DB.prepare(invSql).bind(...invP).all(),
    env.DB.prepare(amorSql).bind(...amorP).all(),
  ])

  const actualBudgeted = Array(12).fill(0)
  const actualUnbudgeted = Array(12).fill(0)
  for (const r of invRows) { actualBudgeted[r.month - 1] += r.budgeted; actualUnbudgeted[r.month - 1] += r.unbudgeted }
  for (const r of amorRows) { actualBudgeted[r.month - 1] += r.budgeted; actualUnbudgeted[r.month - 1] += r.unbudgeted }

  return Array.from({ length: 12 }, (_, i) => ({
    month: i + 1,
    month_name: ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][i],
    budget: bRow?.[`m${i + 1}`] || 0,
    actual_budgeted: actualBudgeted[i],
    actual_unbudgeted: actualUnbudgeted[i],
  }))
}

// ── By Line Item ───────────────────────────────────────────────────────────────
function sortableLi(bSum) {
  return {
    department_name: 'd.name',
    category_name: 'cat.name',
    product_service: 'li.product_service',
    total_budget: `(${bSum})`,
  }
}

async function fetchByLineItem(env, budgetYear, deptId, currentYear, currentMonth, page, limit, sortKey, dir, ytdMonth) {
  const id = budgetYear.id
  const yr = budgetYear.year
  const offset = (page - 1) * limit
  const bSum = budgetSum(ytdMonth)
  const sortCol = sortableLi(bSum)[sortKey] || 'd.name'
  const sortDir = dir === 'desc' ? 'DESC' : 'ASC'

  const conditions = ['li.budget_year_id=?']
  const baseParams = [id]
  if (deptId) { conditions.push('li.department_id=?'); baseParams.push(deptId) }
  const where = conditions.join(' AND ')

  const [{ results: lineItems }, countRow] = await Promise.all([
    env.DB.prepare(
      `SELECT li.id, li.product_service, d.name as department_name, cat.name as category_name,
              li.opex_or_capex, (${bSum}) as total_budget
       FROM budget_line_items li
       JOIN departments d ON d.id=li.department_id
       JOIN categories cat ON cat.id=li.category_id
       WHERE ${where} ORDER BY ${sortCol} ${sortDir} LIMIT ? OFFSET ?`
    ).bind(...baseParams, limit, offset).all(),
    env.DB.prepare(`SELECT COUNT(*) as n FROM budget_line_items li JOIN departments d ON d.id=li.department_id JOIN categories cat ON cat.id=li.category_id WHERE ${where}`).bind(...baseParams).first(),
  ])

  if (lineItems.length === 0) return { line_items: [], total: 0, page, limit }

  const liIds = lineItems.map(li => li.id)
  const placeholders = liIds.map(() => '?').join(',')

  const [invActuals, amorParams2] = [
    env.DB.prepare(`SELECT line_item_id, COALESCE(SUM(amount),0) as total FROM invoices WHERE budget_year_id=? AND is_amortized=0 AND line_item_id IN (${placeholders}) GROUP BY line_item_id`).bind(id, ...liIds).all(),
    env.DB.prepare(`SELECT inv.line_item_id, COALESCE(SUM(ae.amount),0) as total FROM amortization_entries ae JOIN invoices inv ON inv.id=ae.invoice_id WHERE ae.year=? AND inv.budget_year_id=? AND inv.line_item_id IN (${placeholders}) AND (?<? OR ae.month<=?) GROUP BY inv.line_item_id`).bind(yr, id, ...liIds, yr, currentYear, currentMonth).all(),
  ]
  const [{ results: invActualRows }, { results: amorActualRows }] = await Promise.all([invActuals, amorParams2])

  const actualMap = new Map()
  for (const r of invActualRows) actualMap.set(r.line_item_id, (actualMap.get(r.line_item_id) || 0) + r.total)
  for (const r of amorActualRows) actualMap.set(r.line_item_id, (actualMap.get(r.line_item_id) || 0) + r.total)

  const items = lineItems.map(li => ({ ...li, actual: actualMap.get(li.id) || 0 }))
  return { line_items: items, total: countRow.n, page, limit }
}

// ── By Category ────────────────────────────────────────────────────────────────
async function fetchByCategory(env, budgetYear, deptId, currentYear, currentMonth, ytdMonth) {
  const id = budgetYear.id
  const yr = budgetYear.year
  const bSum = budgetSum(ytdMonth)

  const [bSql, bP] = dc(`SELECT cat.id as category_id, cat.name as category_name, COALESCE(SUM(${bSum}),0) as budget FROM budget_line_items li JOIN categories cat ON cat.id=li.category_id WHERE li.budget_year_id=? GROUP BY cat.id, cat.name ORDER BY cat.name`, [id], deptId, 'li.department_id')
  const [baNASql, baNAP] = dc(`SELECT inv.category_id, cat.name as category_name, COALESCE(SUM(inv.amount),0) as total FROM invoices inv JOIN categories cat ON cat.id=inv.category_id WHERE inv.budget_year_id=? AND inv.is_amortized=0 AND inv.line_item_id IS NOT NULL GROUP BY inv.category_id, cat.name`, [id], deptId, 'inv.department_id')
  const [baASql, baAP] = dc(`SELECT inv.category_id, COALESCE(SUM(ae.amount),0) as total FROM amortization_entries ae JOIN invoices inv ON inv.id=ae.invoice_id WHERE ae.year=? AND inv.budget_year_id=? AND inv.line_item_id IS NOT NULL AND (?<? OR ae.month<=?) GROUP BY inv.category_id`, [yr, id, yr, currentYear, currentMonth], deptId, 'inv.department_id')
  const [ubNASql, ubNAP] = dc(`SELECT inv.category_id, cat.name as category_name, COALESCE(SUM(inv.amount),0) as total FROM invoices inv JOIN categories cat ON cat.id=inv.category_id WHERE inv.budget_year_id=? AND inv.is_amortized=0 AND inv.line_item_id IS NULL GROUP BY inv.category_id, cat.name`, [id], deptId, 'inv.department_id')
  const [ubASql, ubAP] = dc(`SELECT inv.category_id, COALESCE(SUM(ae.amount),0) as total FROM amortization_entries ae JOIN invoices inv ON inv.id=ae.invoice_id WHERE ae.year=? AND inv.budget_year_id=? AND inv.line_item_id IS NULL AND (?<? OR ae.month<=?) GROUP BY inv.category_id`, [yr, id, yr, currentYear, currentMonth], deptId, 'inv.department_id')

  const [
    { results: budgetRows },
    { results: baNARows },
    { results: baARows },
    { results: ubNARows },
    { results: ubARows },
  ] = await Promise.all([
    env.DB.prepare(bSql).bind(...bP).all(),
    env.DB.prepare(baNASql).bind(...baNAP).all(),
    env.DB.prepare(baASql).bind(...baAP).all(),
    env.DB.prepare(ubNASql).bind(...ubNAP).all(),
    env.DB.prepare(ubASql).bind(...ubAP).all(),
  ])

  // Merge budgeted actuals
  const budgetedActual = new Map()
  for (const r of baNARows) budgetedActual.set(r.category_id, (budgetedActual.get(r.category_id) || 0) + r.total)
  for (const r of baARows) budgetedActual.set(r.category_id, (budgetedActual.get(r.category_id) || 0) + r.total)

  // Merge unbudgeted actuals (need category_name too)
  const unbudgetedMap = new Map()
  for (const r of ubNARows) {
    const e = unbudgetedMap.get(r.category_id) || { category_id: r.category_id, category_name: r.category_name, actual: 0 }
    e.actual += r.total
    unbudgetedMap.set(r.category_id, e)
  }
  for (const r of ubARows) {
    const e = unbudgetedMap.get(r.category_id) || { category_id: r.category_id, category_name: '', actual: 0 }
    e.actual += r.total
    unbudgetedMap.set(r.category_id, e)
  }

  const budgeted = budgetRows.map(r => ({
    category_id: r.category_id,
    category_name: r.category_name,
    budget: r.budget,
    actual: budgetedActual.get(r.category_id) || 0,
  }))

  // Include categories in unbudgeted that may not appear in budgeted
  const unbudgeted = Array.from(unbudgetedMap.values()).sort((a, b) => a.category_name.localeCompare(b.category_name))

  return { budgeted, unbudgeted }
}

// ── Line Item Invoice Drill-down ───────────────────────────────────────────────
async function fetchLineItemInvoices(env, session, lineItemId, budgetYearId, monthFilter) {
  const now = new Date()
  const currentYear = now.getUTCFullYear()
  const currentMonth = now.getUTCMonth() + 1

  // Verify line item belongs to this tenant and fetch monthly budget columns
  const li = await env.DB.prepare(
    `SELECT li.id, li.budget_year_id, li.product_service,
            li.jan_amount, li.feb_amount, li.mar_amount, li.apr_amount,
            li.may_amount, li.jun_amount, li.jul_amount, li.aug_amount,
            li.sep_amount, li.oct_amount, li.nov_amount, li.dec_amount
     FROM budget_line_items li
     JOIN budget_years by2 ON by2.id = li.budget_year_id
     WHERE li.id = ? AND by2.tenant_id = ?`
  ).bind(lineItemId, session.tenant_id).first()
  if (!li) return null

  const byId = budgetYearId || li.budget_year_id
  const budgetYear = await env.DB.prepare('SELECT id, year FROM budget_years WHERE id = ?').bind(byId).first()
  if (!budgetYear) return null

  // Monthly budget from line item columns
  const monthKeys = ['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec']
  const monthNames = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']
  const monthlyBudget = monthKeys.map(m => li[`${m}_amount`] || 0)

  // Actual spend per month: direct invoices
  const invMonthSql = `SELECT CAST(strftime('%m', invoice_date) AS INTEGER) as month, COALESCE(SUM(amount),0) as total
    FROM invoices WHERE line_item_id = ? AND budget_year_id = ? AND is_amortized = 0 GROUP BY month`
  // Actual spend per month: amortized entries (time-gated)
  const amorMonthSql = `SELECT ae.month, COALESCE(SUM(ae.amount),0) as total
    FROM amortization_entries ae JOIN invoices inv ON inv.id = ae.invoice_id
    WHERE inv.line_item_id = ? AND ae.year = ? AND inv.budget_year_id = ?
      AND (? < ? OR ae.month <= ?) GROUP BY ae.month`

  const [{ results: invMonthRows }, { results: amorMonthRows }] = await Promise.all([
    env.DB.prepare(invMonthSql).bind(lineItemId, byId).all(),
    env.DB.prepare(amorMonthSql).bind(lineItemId, budgetYear.year, byId, budgetYear.year, currentYear, currentMonth).all(),
  ])

  const monthlyActual = Array(12).fill(0)
  for (const r of invMonthRows) monthlyActual[r.month - 1] += r.total
  for (const r of amorMonthRows) monthlyActual[r.month - 1] += r.total

  const monthly = monthlyBudget.map((budget, i) => ({
    month: i + 1,
    month_name: monthNames[i],
    budget,
    actual: monthlyActual[i],
  }))

  // Invoice rows: direct invoices
  let invSql = `SELECT inv.id, inv.invoice_date, inv.amount, inv.description, 0 as is_amortized,
      CAST(strftime('%m', inv.invoice_date) AS INTEGER) as month_applied,
      v.name as vendor_name
    FROM invoices inv
    JOIN vendors v ON v.id = inv.vendor_id
    WHERE inv.line_item_id = ? AND inv.budget_year_id = ? AND inv.is_amortized = 0`
  const invP = [lineItemId, byId]
  if (monthFilter) { invSql += ` AND CAST(strftime('%m', inv.invoice_date) AS INTEGER) = ?`; invP.push(monthFilter) }
  invSql += ' ORDER BY inv.invoice_date DESC'

  // Invoice rows: amortized entries (time-gated)
  let amorSql = `SELECT ae.id, inv.invoice_date, ae.amount, inv.description, 1 as is_amortized,
      ae.month as month_applied, v.name as vendor_name
    FROM amortization_entries ae
    JOIN invoices inv ON inv.id = ae.invoice_id
    JOIN vendors v ON v.id = inv.vendor_id
    WHERE inv.line_item_id = ? AND ae.year = ? AND inv.budget_year_id = ?
      AND (? < ? OR ae.month <= ?)`
  const amorP = [lineItemId, budgetYear.year, byId, budgetYear.year, currentYear, currentMonth]
  if (monthFilter) { amorSql += ' AND ae.month = ?'; amorP.push(monthFilter) }
  amorSql += ' ORDER BY ae.month DESC'

  const [{ results: invRows }, { results: amorRows }] = await Promise.all([
    env.DB.prepare(invSql).bind(...invP).all(),
    env.DB.prepare(amorSql).bind(...amorP).all(),
  ])

  const invoices = [
    ...invRows.map(r => ({ ...r, is_amortized: false })),
    ...amorRows.map(r => ({ ...r, is_amortized: true })),
  ].sort((a, b) => b.month_applied - a.month_applied || a.invoice_date?.localeCompare(b.invoice_date || '') || 0)

  return { product_service: li.product_service, monthly, invoices }
}

export async function getLineItemInvoices(req, env, lineItemId) {
  const session = await getSession(req, env)
  if (!session?.tenant_id) return json({ error: 'Unauthorized' }, 401)
  const url = new URL(req.url)
  const budgetYearId = url.searchParams.get('budget_year_id') || ''
  const monthRaw = parseInt(url.searchParams.get('month') || '', 10)
  const monthFilter = monthRaw >= 1 && monthRaw <= 12 ? monthRaw : null
  const data = await fetchLineItemInvoices(env, session, lineItemId, budgetYearId, monthFilter)
  if (!data) return json({ error: 'Not found' }, 404)
  return json(data)
}

export async function getLineItemInvoicesCsv(req, env, lineItemId) {
  const session = await getSession(req, env)
  if (!session?.tenant_id) return json({ error: 'Unauthorized' }, 401)
  const url = new URL(req.url)
  const budgetYearId = url.searchParams.get('budget_year_id') || ''
  const monthRaw = parseInt(url.searchParams.get('month') || '', 10)
  const monthFilter = monthRaw >= 1 && monthRaw <= 12 ? monthRaw : null
  const data = await fetchLineItemInvoices(env, session, lineItemId, budgetYearId, monthFilter)
  if (!data) return json({ error: 'Not found' }, 404)
  const monthNames = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']
  const csv = toCsv(
    ['Month Applied', 'Invoice Date', 'Vendor', 'Description', 'Amount', 'Type'],
    data.invoices.map(r => [
      monthNames[r.month_applied - 1], r.invoice_date, r.vendor_name,
      r.description || '', r.amount.toFixed(2), r.is_amortized ? 'Amortized' : 'Direct',
    ])
  )
  return new Response(csv, {
    status: 200,
    headers: {
      'Content-Type': 'text/csv',
      'Content-Disposition': `attachment; filename="line-item-invoices.csv"`,
    },
  })
}

// ── Month Invoice Drill-down ───────────────────────────────────────────────────
async function fetchMonthInvoices(env, session, budgetYearId, year, month) {
  const budgetYear = await env.DB.prepare(
    'SELECT id, year FROM budget_years WHERE id = ? AND tenant_id = ?'
  ).bind(budgetYearId, session.tenant_id).first()
  if (!budgetYear) return null

  const now = new Date()
  const currentYear = now.getUTCFullYear()
  const currentMonth = now.getUTCMonth() + 1

  // Direct invoices for this month
  const { results: invRows } = await env.DB.prepare(
    `SELECT inv.id, inv.invoice_date, inv.amount, inv.description, inv.line_item_id,
            0 as is_amortized, v.name as vendor_name, cat.name as category_name,
            li.product_service as line_item_name
     FROM invoices inv
     JOIN vendors v ON v.id = inv.vendor_id
     JOIN categories cat ON cat.id = inv.category_id
     LEFT JOIN budget_line_items li ON li.id = inv.line_item_id
     WHERE inv.budget_year_id = ? AND inv.is_amortized = 0
       AND CAST(strftime('%m', inv.invoice_date) AS INTEGER) = ?
     ORDER BY inv.invoice_date DESC`
  ).bind(budgetYearId, month).all()

  // Amortized entries for this month (time-gated)
  const { results: amorRows } = await env.DB.prepare(
    `SELECT ae.id, inv.invoice_date, ae.amount, inv.description, inv.line_item_id,
            1 as is_amortized, v.name as vendor_name, cat.name as category_name,
            li.product_service as line_item_name
     FROM amortization_entries ae
     JOIN invoices inv ON inv.id = ae.invoice_id
     JOIN vendors v ON v.id = inv.vendor_id
     JOIN categories cat ON cat.id = inv.category_id
     LEFT JOIN budget_line_items li ON li.id = inv.line_item_id
     WHERE ae.year = ? AND inv.budget_year_id = ? AND ae.month = ?
       AND (? < ? OR ae.month <= ?)
     ORDER BY inv.invoice_date DESC`
  ).bind(year, budgetYearId, month, year, currentYear, currentMonth).all()

  const invoices = [
    ...invRows.map(r => ({ ...r, is_amortized: false })),
    ...amorRows.map(r => ({ ...r, is_amortized: true })),
  ]

  return { month, year, invoices }
}

export async function getMonthInvoices(req, env) {
  const session = await getSession(req, env)
  if (!session?.tenant_id) return json({ error: 'Unauthorized' }, 401)
  const url = new URL(req.url)
  const budgetYearId = url.searchParams.get('budget_year_id') || ''
  const yearParam = parseInt(url.searchParams.get('year') || '', 10)
  const monthParam = parseInt(url.searchParams.get('month') || '', 10)
  if (!budgetYearId || !yearParam || monthParam < 1 || monthParam > 12) {
    return json({ error: 'budget_year_id, year, and month (1-12) are required' }, 400)
  }
  const data = await fetchMonthInvoices(env, session, budgetYearId, yearParam, monthParam)
  if (!data) return json({ error: 'Not found' }, 404)
  return json(data)
}

export async function getMonthInvoicesCsv(req, env) {
  const session = await getSession(req, env)
  if (!session?.tenant_id) return json({ error: 'Unauthorized' }, 401)
  const url = new URL(req.url)
  const budgetYearId = url.searchParams.get('budget_year_id') || ''
  const yearParam = parseInt(url.searchParams.get('year') || '', 10)
  const monthParam = parseInt(url.searchParams.get('month') || '', 10)
  if (!budgetYearId || !yearParam || monthParam < 1 || monthParam > 12) {
    return json({ error: 'budget_year_id, year, and month (1-12) are required' }, 400)
  }
  const data = await fetchMonthInvoices(env, session, budgetYearId, yearParam, monthParam)
  if (!data) return json({ error: 'Not found' }, 404)
  const monthNames = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']
  const csv = toCsv(
    ['Invoice Date', 'Vendor', 'Category', 'Line Item', 'Description', 'Amount', 'Type'],
    data.invoices.map(r => [
      r.invoice_date, r.vendor_name, r.category_name,
      r.line_item_name || '', r.description || '',
      r.amount.toFixed(2), r.is_amortized ? 'Amortized' : 'Direct',
    ])
  )
  return new Response(csv, {
    status: 200,
    headers: {
      'Content-Type': 'text/csv',
      'Content-Disposition': `attachment; filename="month-${monthNames[monthParam - 1]}-invoices.csv"`,
    },
  })
}

// ── Category Invoice Drill-down ────────────────────────────────────────────────
async function fetchCategoryInvoices(env, session, categoryId, budgetYearId, monthFilter) {
  const now = new Date()
  const currentYear = now.getUTCFullYear()
  const currentMonth = now.getUTCMonth() + 1

  // Verify budget year belongs to tenant
  const budgetYear = await env.DB.prepare(
    'SELECT id, year FROM budget_years WHERE id = ? AND tenant_id = ?'
  ).bind(budgetYearId, session.tenant_id).first()
  if (!budgetYear) return null

  // Monthly budget for this category (sum of all line items in this category for this budget year)
  const monthKeys = ['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec']
  const monthNames = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']
  const { results: budgetMonthRows } = await env.DB.prepare(
    `SELECT ${monthKeys.map((m, i) => `COALESCE(SUM(${m}_amount),0) as m${i + 1}`).join(', ')}
     FROM budget_line_items WHERE budget_year_id = ? AND category_id = ?`
  ).bind(budgetYearId, categoryId).all()
  const bRow = budgetMonthRows[0] || {}
  const monthlyBudget = monthKeys.map((_, i) => bRow[`m${i + 1}`] || 0)

  // Actual per month: direct invoices
  const invMonthSql = `SELECT CAST(strftime('%m', invoice_date) AS INTEGER) as month, COALESCE(SUM(amount),0) as total
    FROM invoices WHERE budget_year_id = ? AND category_id = ? AND is_amortized = 0 GROUP BY month`
  // Actual per month: amortized (time-gated)
  const amorMonthSql = `SELECT ae.month, COALESCE(SUM(ae.amount),0) as total
    FROM amortization_entries ae JOIN invoices inv ON inv.id = ae.invoice_id
    WHERE inv.budget_year_id = ? AND inv.category_id = ? AND ae.year = ?
      AND (? < ? OR ae.month <= ?) GROUP BY ae.month`

  const [{ results: invMonthRows }, { results: amorMonthRows }] = await Promise.all([
    env.DB.prepare(invMonthSql).bind(budgetYearId, categoryId).all(),
    env.DB.prepare(amorMonthSql).bind(budgetYearId, categoryId, budgetYear.year, budgetYear.year, currentYear, currentMonth).all(),
  ])
  const monthlyActual = Array(12).fill(0)
  for (const r of invMonthRows) monthlyActual[r.month - 1] += r.total
  for (const r of amorMonthRows) monthlyActual[r.month - 1] += r.total

  const monthly = monthlyBudget.map((budget, i) => ({
    month: i + 1, month_name: monthNames[i], budget, actual: monthlyActual[i],
  }))

  // Invoice rows: direct
  let invSql = `SELECT inv.id, inv.invoice_date, inv.amount, inv.description, inv.line_item_id,
      0 as is_amortized, CAST(strftime('%m', inv.invoice_date) AS INTEGER) as month_applied,
      v.name as vendor_name, li.product_service as line_item_name
    FROM invoices inv
    JOIN vendors v ON v.id = inv.vendor_id
    LEFT JOIN budget_line_items li ON li.id = inv.line_item_id
    WHERE inv.budget_year_id = ? AND inv.category_id = ? AND inv.is_amortized = 0`
  const invP = [budgetYearId, categoryId]
  if (monthFilter) { invSql += ` AND CAST(strftime('%m', inv.invoice_date) AS INTEGER) = ?`; invP.push(monthFilter) }
  invSql += ' ORDER BY inv.invoice_date DESC'

  // Invoice rows: amortized
  let amorSql = `SELECT ae.id, inv.invoice_date, ae.amount, inv.description, inv.line_item_id,
      1 as is_amortized, ae.month as month_applied,
      v.name as vendor_name, li.product_service as line_item_name
    FROM amortization_entries ae
    JOIN invoices inv ON inv.id = ae.invoice_id
    JOIN vendors v ON v.id = inv.vendor_id
    LEFT JOIN budget_line_items li ON li.id = inv.line_item_id
    WHERE inv.budget_year_id = ? AND inv.category_id = ? AND ae.year = ?
      AND (? < ? OR ae.month <= ?)`
  const amorP = [budgetYearId, categoryId, budgetYear.year, budgetYear.year, currentYear, currentMonth]
  if (monthFilter) { amorSql += ' AND ae.month = ?'; amorP.push(monthFilter) }
  amorSql += ' ORDER BY ae.month DESC'

  const [{ results: invRows }, { results: amorRows }] = await Promise.all([
    env.DB.prepare(invSql).bind(...invP).all(),
    env.DB.prepare(amorSql).bind(...amorP).all(),
  ])

  const invoices = [
    ...invRows.map(r => ({ ...r, is_amortized: false })),
    ...amorRows.map(r => ({ ...r, is_amortized: true })),
  ].sort((a, b) => b.month_applied - a.month_applied)

  return { monthly, invoices }
}

export async function getCategoryInvoices(req, env, categoryId) {
  const session = await getSession(req, env)
  if (!session?.tenant_id) return json({ error: 'Unauthorized' }, 401)
  const url = new URL(req.url)
  const budgetYearId = url.searchParams.get('budget_year_id') || ''
  if (!budgetYearId) return json({ error: 'budget_year_id is required' }, 400)
  const monthRaw = parseInt(url.searchParams.get('month') || '', 10)
  const monthFilter = monthRaw >= 1 && monthRaw <= 12 ? monthRaw : null
  const data = await fetchCategoryInvoices(env, session, categoryId, budgetYearId, monthFilter)
  if (!data) return json({ error: 'Not found' }, 404)
  return json(data)
}

export async function getCategoryInvoicesCsv(req, env, categoryId) {
  const session = await getSession(req, env)
  if (!session?.tenant_id) return json({ error: 'Unauthorized' }, 401)
  const url = new URL(req.url)
  const budgetYearId = url.searchParams.get('budget_year_id') || ''
  if (!budgetYearId) return json({ error: 'budget_year_id is required' }, 400)
  const monthRaw = parseInt(url.searchParams.get('month') || '', 10)
  const monthFilter = monthRaw >= 1 && monthRaw <= 12 ? monthRaw : null
  const data = await fetchCategoryInvoices(env, session, categoryId, budgetYearId, monthFilter)
  if (!data) return json({ error: 'Not found' }, 404)
  const monthNames = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']
  const csv = toCsv(
    ['Month Applied', 'Invoice Date', 'Vendor', 'Line Item', 'Description', 'Amount', 'Type'],
    data.invoices.map(r => [
      monthNames[r.month_applied - 1], r.invoice_date, r.vendor_name,
      r.line_item_name || '', r.description || '',
      r.amount.toFixed(2), r.is_amortized ? 'Amortized' : 'Direct',
    ])
  )
  return new Response(csv, {
    status: 200,
    headers: {
      'Content-Type': 'text/csv',
      'Content-Disposition': `attachment; filename="category-invoices.csv"`,
    },
  })
}

// ── CSV formatter ──────────────────────────────────────────────────────────────
function toCsv(headers, rows) {
  const esc = v => {
    const s = v == null ? '' : String(v)
    return s.includes(',') || s.includes('"') || s.includes('\n') ? `"${s.replace(/"/g, '""')}"` : s
  }
  const lines = [headers.join(',')]
  for (const row of rows) lines.push(row.map(esc).join(','))
  return lines.join('\n')
}

function overallToCsv(data) {
  return toCsv(
    ['Section', 'Total Budget', 'Total Actual'],
    [
      ['Budgeted', data.budgeted.budget.toFixed(2), data.budgeted.actual.toFixed(2)],
      ['Unbudgeted', '', data.unbudgeted.actual.toFixed(2)],
    ]
  )
}

function byMonthToCsv(rows) {
  return toCsv(
    ['Month', 'Budget', 'Budgeted Actual', 'Unbudgeted Actual', 'Total Actual'],
    rows.map(r => [r.month_name, r.budget.toFixed(2), r.actual_budgeted.toFixed(2), r.actual_unbudgeted.toFixed(2), (r.actual_budgeted + r.actual_unbudgeted).toFixed(2)])
  )
}

function byLineItemToCsv(rows) {
  return toCsv(
    ['Department', 'Category', 'Product / Service', 'Type', 'Budget', 'Actual'],
    rows.map(r => [r.department_name, r.category_name, r.product_service, r.opex_or_capex?.toUpperCase(), r.total_budget.toFixed(2), r.actual.toFixed(2)])
  )
}

function byCategoryToCsv(data) {
  const rows = []
  for (const r of data.budgeted) rows.push(['Budgeted', r.category_name, r.budget.toFixed(2), r.actual.toFixed(2)])
  for (const r of data.unbudgeted) rows.push(['Unbudgeted', r.category_name, '', r.actual.toFixed(2)])
  return toCsv(['Section', 'Category', 'Budget', 'Actual'], rows)
}

// ── Public handlers ────────────────────────────────────────────────────────────
async function resolveContext(req, env) {
  const session = await getSession(req, env)
  if (!session?.tenant_id) return { error: json({ error: 'Unauthorized' }, 401) }
  const url = new URL(req.url)
  const budgetYearId = url.searchParams.get('budget_year_id') || ''
  const deptId = url.searchParams.get('department_id') || ''
  const ytdMonthRaw = parseInt(url.searchParams.get('ytd_month') || '', 10)
  const ytdMonth = ytdMonthRaw >= 1 && ytdMonthRaw <= 12 ? ytdMonthRaw : null
  const budgetYear = await resolveBudgetYear(env, session.tenant_id, budgetYearId)
  return { session, url, deptId, ytdMonth, budgetYear }
}

export async function getReport(req, env, view) {
  const ctx = await resolveContext(req, env)
  if (ctx.error) return ctx.error

  const { url, deptId, ytdMonth, budgetYear } = ctx
  if (!budgetYear) return json({ error: 'No budget year found' }, 404)

  const now = new Date()
  const currentYear = now.getUTCFullYear()
  const currentMonth = now.getUTCMonth() + 1

  if (view === 'overall') {
    const data = await fetchOverall(env, budgetYear, deptId, currentYear, currentMonth, ytdMonth)
    return json({ budget_year_id: budgetYear.id, year: budgetYear.year, ...data })
  }
  if (view === 'by-month') {
    const rows = await fetchByMonth(env, budgetYear, deptId, currentYear, currentMonth)
    return json({ budget_year_id: budgetYear.id, year: budgetYear.year, rows })
  }
  if (view === 'by-line-item') {
    const page = Math.max(1, parseInt(url.searchParams.get('page') || '1'))
    const limit = Math.min(100, parseInt(url.searchParams.get('limit') || '50'))
    const sort = url.searchParams.get('sort') || 'department_name'
    const dir = url.searchParams.get('dir') || 'asc'
    const data = await fetchByLineItem(env, budgetYear, deptId, currentYear, currentMonth, page, limit, sort, dir, ytdMonth)
    return json({ budget_year_id: budgetYear.id, year: budgetYear.year, ...data })
  }
  if (view === 'by-category') {
    const data = await fetchByCategory(env, budgetYear, deptId, currentYear, currentMonth, ytdMonth)
    return json({ budget_year_id: budgetYear.id, year: budgetYear.year, ...data })
  }
  return json({ error: 'Unknown report view' }, 400)
}

export async function getReportCsv(req, env, view) {
  const ctx = await resolveContext(req, env)
  if (ctx.error) return ctx.error

  const { deptId, ytdMonth, budgetYear } = ctx
  if (!budgetYear) return json({ error: 'No budget year found' }, 404)

  const now = new Date()
  const currentYear = now.getUTCFullYear()
  const currentMonth = now.getUTCMonth() + 1

  let csv, filename
  if (view === 'overall') {
    const data = await fetchOverall(env, budgetYear, deptId, currentYear, currentMonth, ytdMonth)
    csv = overallToCsv(data)
    filename = `report-overall-${budgetYear.year}.csv`
  } else if (view === 'by-month') {
    const rows = await fetchByMonth(env, budgetYear, deptId, currentYear, currentMonth)
    csv = byMonthToCsv(rows)
    filename = `report-by-month-${budgetYear.year}.csv`
  } else if (view === 'by-line-item') {
    // Fetch all (no pagination) for CSV
    const data = await fetchByLineItem(env, budgetYear, deptId, currentYear, currentMonth, 1, 10000, 'department_name', 'asc', ytdMonth)
    csv = byLineItemToCsv(data.line_items)
    filename = `report-by-line-item-${budgetYear.year}.csv`
  } else if (view === 'by-category') {
    const data = await fetchByCategory(env, budgetYear, deptId, currentYear, currentMonth, ytdMonth)
    csv = byCategoryToCsv(data)
    filename = `report-by-category-${budgetYear.year}.csv`
  } else {
    return json({ error: 'Unknown report view' }, 400)
  }

  return new Response(csv, {
    status: 200,
    headers: {
      'Content-Type': 'text/csv',
      'Content-Disposition': `attachment; filename="${filename}"`,
    },
  })
}
