import { requirePermission } from '../middleware/permissions.js'
import { json, newId } from '../utils.js'
import { parseCsv } from '../lib/csvParser.js'
import { validateContractRow, validateLineItemRow, validateInvoiceRow } from '../lib/importValidation.js'
import { contractFingerprint, invoiceFingerprint, findDuplicateRows } from '../lib/importDuplicates.js'

// ─── Shared helpers ───────────────────────────────────────────────────────────

function tagRows(rawRows) {
  return rawRows.map((raw, i) => ({ rowNumber: i + 2, raw }))
}

async function resolveOrCreateVendor(env, tenantId, name, cache, created) {
  const key = name.toLowerCase().trim()
  if (cache[key]) return cache[key]
  const id = newId()
  await env.DB.prepare('INSERT INTO vendors (id, tenant_id, name) VALUES (?, ?, ?)')
    .bind(id, tenantId, name.trim()).run()
  cache[key] = id
  created.push(name.trim())
  return id
}

// ─── POST /api/contracts/import ───────────────────────────────────────────────

export async function importContracts(req, env) {
  const { error, session } = await requirePermission(req, env, 'can_manage_contracts')
  if (error) return error

  const formData = await req.formData()
  const file = formData.get('file')
  if (!file) return json({ error: 'No file provided' }, 400)

  const rawRows = parseCsv(await file.text())
  if (rawRows.length === 0) return json({ error: 'File is empty or has no data rows' }, 400)

  // Validate all rows
  const validationErrors = []
  const validatedRows = []
  for (const { rowNumber, raw } of tagRows(rawRows)) {
    const result = validateContractRow(raw)
    if (result.errors) {
      result.errors.forEach(e => validationErrors.push({ row: rowNumber, ...e }))
    } else {
      validatedRows.push({ rowNumber, record: result.record })
    }
  }
  if (validationErrors.length > 0) return json({ errors: validationErrors }, 422)

  // Duplicate detection
  const { results: existing } = await env.DB.prepare(
    `SELECT v.name as vendor_name, c.product, c.effective_date
     FROM contracts c JOIN vendors v ON v.id = c.vendor_id WHERE c.tenant_id = ?`
  ).bind(session.tenant_id).all()

  const existingFps = new Set(existing.map(c => contractFingerprint(c.vendor_name, c.product, c.effective_date)))
  const skippedRows = findDuplicateRows(validatedRows, existingFps, r => contractFingerprint(r.vendor_name, r.product, r.effective_date))
  const skippedSet = new Set(skippedRows)
  const toInsert = validatedRows.filter(({ rowNumber }) => !skippedSet.has(rowNumber))

  if (toInsert.length === 0) {
    return json({ imported: 0, skipped: skippedRows.length, skippedRows, created: { vendors: [] } })
  }

  // Build vendor cache
  const { results: existingVendors } = await env.DB.prepare(
    'SELECT id, name FROM vendors WHERE tenant_id = ?'
  ).bind(session.tenant_id).all()
  const vendorCache = {}
  existingVendors.forEach(v => { vendorCache[v.name.toLowerCase().trim()] = v.id })

  const createdVendors = []
  const stmts = []

  // Vendor inserts (collect new ones first, deduplicated)
  const newVendorNames = new Set()
  for (const { record } of toInsert) {
    const key = record.vendor_name.toLowerCase().trim()
    if (!vendorCache[key] && !newVendorNames.has(key)) {
      newVendorNames.add(key)
      const vid = newId()
      stmts.push(env.DB.prepare('INSERT INTO vendors (id, tenant_id, name) VALUES (?, ?, ?)')
        .bind(vid, session.tenant_id, record.vendor_name.trim()))
      vendorCache[key] = vid
      createdVendors.push(record.vendor_name.trim())
    }
  }

  // Contract inserts
  for (const { record } of toInsert) {
    const vendorId = vendorCache[record.vendor_name.toLowerCase().trim()]
    stmts.push(env.DB.prepare(
      `INSERT INTO contracts (id, tenant_id, vendor_id, product, description, contract_number, effective_date, expiration_date, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(newId(), session.tenant_id, vendorId, record.product, record.description, record.contract_number, record.effective_date, record.expiration_date, record.notes))
  }

  await env.DB.batch(stmts)

  return json({ imported: toInsert.length, skipped: skippedRows.length, skippedRows, created: { vendors: createdVendors } })
}

// ─── POST /api/budget-years/:id/line-items/import ─────────────────────────────

export async function importLineItems(req, env, yearId) {
  const { error, session } = await requirePermission(req, env, 'can_manage_budget')
  if (error) return error

  const budgetYear = await env.DB.prepare(
    'SELECT id FROM budget_years WHERE id = ? AND tenant_id = ?'
  ).bind(yearId, session.tenant_id).first()
  if (!budgetYear) return json({ error: 'Budget year not found' }, 404)

  const formData = await req.formData()
  const file = formData.get('file')
  if (!file) return json({ error: 'No file provided' }, 400)

  const rawRows = parseCsv(await file.text())
  if (rawRows.length === 0) return json({ error: 'File is empty or has no data rows' }, 400)

  // Format validation
  const validationErrors = []
  const validatedRows = []
  for (const { rowNumber, raw } of tagRows(rawRows)) {
    const result = validateLineItemRow(raw)
    if (result.errors) {
      result.errors.forEach(e => validationErrors.push({ row: rowNumber, ...e }))
    } else {
      validatedRows.push({ rowNumber, record: result.record })
    }
  }
  if (validationErrors.length > 0) return json({ errors: validationErrors }, 422)

  // Load reference data
  const [{ results: depts }, { results: cats }] = await Promise.all([
    env.DB.prepare('SELECT id, name FROM departments WHERE tenant_id = ? AND is_active = 1').bind(session.tenant_id).all(),
    env.DB.prepare('SELECT id, name FROM categories WHERE tenant_id = ?').bind(session.tenant_id).all(),
  ])

  const deptMap = {}
  depts.forEach(d => { deptMap[d.name.toLowerCase().trim()] = d.id })
  const catMap = {}
  cats.forEach(c => { catMap[c.name.toLowerCase().trim()] = c.id })

  // Reference validation (departments + categories must exist)
  const refErrors = []
  for (const { rowNumber, record } of validatedRows) {
    if (!deptMap[record.department.toLowerCase().trim()]) {
      refErrors.push({ row: rowNumber, field: 'department', message: `Department "${record.department}" not found` })
    }
    if (!catMap[record.category.toLowerCase().trim()]) {
      refErrors.push({ row: rowNumber, field: 'category', message: `Category "${record.category}" not found` })
    }
  }
  if (refErrors.length > 0) return json({ errors: refErrors }, 422)

  // Load existing vendors, cost centers, GL accounts
  const [{ results: existingVendors }, { results: existingCcs }, { results: existingGls }] = await Promise.all([
    env.DB.prepare('SELECT id, name FROM vendors WHERE tenant_id = ?').bind(session.tenant_id).all(),
    env.DB.prepare('SELECT id, code FROM cost_centers WHERE tenant_id = ?').bind(session.tenant_id).all(),
    env.DB.prepare('SELECT id, code FROM gl_accounts WHERE tenant_id = ?').bind(session.tenant_id).all(),
  ])

  const vendorCache = {}
  existingVendors.forEach(v => { vendorCache[v.name.toLowerCase().trim()] = v.id })
  const ccCache = {}
  existingCcs.forEach(c => { ccCache[c.code.toLowerCase().trim()] = c.id })
  const glCache = {}
  existingGls.forEach(g => { glCache[g.code.toLowerCase().trim()] = g.id })

  const createdVendors = []
  const createdCostCenters = []
  const createdGlAccounts = []
  const stmts = []

  // Collect new entities (deduplicated)
  const newVendorNames = new Set()
  const newCcCodes = new Set()
  const newGlCodes = new Set()

  for (const { record } of validatedRows) {
    const vKey = record.vendor_name.toLowerCase().trim()
    if (!vendorCache[vKey] && !newVendorNames.has(vKey)) {
      newVendorNames.add(vKey)
      const id = newId()
      stmts.push(env.DB.prepare('INSERT INTO vendors (id, tenant_id, name) VALUES (?, ?, ?)')
        .bind(id, session.tenant_id, record.vendor_name.trim()))
      vendorCache[vKey] = id
      createdVendors.push(record.vendor_name.trim())
    }

    const ccKey = record.cost_center_code.toLowerCase().trim()
    if (!ccCache[ccKey] && !newCcCodes.has(ccKey)) {
      newCcCodes.add(ccKey)
      const id = newId()
      const code = record.cost_center_code.trim()
      stmts.push(env.DB.prepare('INSERT INTO cost_centers (id, tenant_id, code, name) VALUES (?, ?, ?, ?)')
        .bind(id, session.tenant_id, code, `CC${code}`))
      ccCache[ccKey] = id
      createdCostCenters.push(code)
    }

    const glKey = record.gl_account_code.toLowerCase().trim()
    if (!glCache[glKey] && !newGlCodes.has(glKey)) {
      newGlCodes.add(glKey)
      const id = newId()
      const code = record.gl_account_code.trim()
      stmts.push(env.DB.prepare('INSERT INTO gl_accounts (id, tenant_id, code, name) VALUES (?, ?, ?, ?)')
        .bind(id, session.tenant_id, code, `GL${code}`))
      glCache[glKey] = id
      createdGlAccounts.push(code)
    }
  }

  // Line item inserts
  for (const { record } of validatedRows) {
    stmts.push(env.DB.prepare(
      `INSERT INTO budget_line_items
       (id, budget_year_id, department_id, vendor_id, category_id, cost_center_id, gl_account_id,
        product_service, opex_or_capex,
        jan_amount, feb_amount, mar_amount, apr_amount, may_amount, jun_amount,
        jul_amount, aug_amount, sep_amount, oct_amount, nov_amount, dec_amount)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(
      newId(), yearId,
      deptMap[record.department.toLowerCase().trim()],
      vendorCache[record.vendor_name.toLowerCase().trim()],
      catMap[record.category.toLowerCase().trim()],
      ccCache[record.cost_center_code.toLowerCase().trim()],
      glCache[record.gl_account_code.toLowerCase().trim()],
      record.product_service, record.opex_or_capex,
      record.jan_amount, record.feb_amount, record.mar_amount, record.apr_amount,
      record.may_amount, record.jun_amount, record.jul_amount, record.aug_amount,
      record.sep_amount, record.oct_amount, record.nov_amount, record.dec_amount
    ))
  }

  await env.DB.batch(stmts)

  return json({
    imported: validatedRows.length,
    skipped: 0,
    skippedRows: [],
    created: { vendors: createdVendors, costCenters: createdCostCenters, glAccounts: createdGlAccounts },
  })
}

// ─── POST /api/budget-years/:id/invoices/import ───────────────────────────────

export async function importInvoices(req, env, yearId) {
  const { error, session } = await requirePermission(req, env, 'can_manage_invoices')
  if (error) return error

  const budgetYear = await env.DB.prepare(
    'SELECT id FROM budget_years WHERE id = ? AND tenant_id = ?'
  ).bind(yearId, session.tenant_id).first()
  if (!budgetYear) return json({ error: 'Budget year not found' }, 404)

  const formData = await req.formData()
  const file = formData.get('file')
  if (!file) return json({ error: 'No file provided' }, 400)

  const rawRows = parseCsv(await file.text())
  if (rawRows.length === 0) return json({ error: 'File is empty or has no data rows' }, 400)

  // Format validation
  const validationErrors = []
  const validatedRows = []
  for (const { rowNumber, raw } of tagRows(rawRows)) {
    const result = validateInvoiceRow(raw)
    if (result.errors) {
      result.errors.forEach(e => validationErrors.push({ row: rowNumber, ...e }))
    } else {
      validatedRows.push({ rowNumber, record: result.record })
    }
  }
  if (validationErrors.length > 0) return json({ errors: validationErrors }, 422)

  // Load departments (must pre-exist)
  const { results: depts } = await env.DB.prepare(
    'SELECT id, name FROM departments WHERE tenant_id = ? AND is_active = 1'
  ).bind(session.tenant_id).all()
  const deptMap = {}
  depts.forEach(d => { deptMap[d.name.toLowerCase().trim()] = d.id })

  const refErrors = []
  for (const { rowNumber, record } of validatedRows) {
    if (!deptMap[record.department.toLowerCase().trim()]) {
      refErrors.push({ row: rowNumber, field: 'department', message: `Department "${record.department}" not found` })
    }
  }
  if (refErrors.length > 0) return json({ errors: refErrors }, 422)

  // Load existing vendors, categories
  const [{ results: existingVendors }, { results: existingCats }] = await Promise.all([
    env.DB.prepare('SELECT id, name FROM vendors WHERE tenant_id = ?').bind(session.tenant_id).all(),
    env.DB.prepare('SELECT id, name FROM categories WHERE tenant_id = ?').bind(session.tenant_id).all(),
  ])

  const vendorCache = {}
  existingVendors.forEach(v => { vendorCache[v.name.toLowerCase().trim()] = v.id })
  const catCache = {}
  existingCats.forEach(c => { catCache[c.name.toLowerCase().trim()] = c.id })

  // Duplicate detection
  const { results: existingInvoices } = await env.DB.prepare(
    `SELECT v.name as vendor_name, inv.amount, inv.invoice_date, inv.vendor_invoice_number
     FROM invoices inv JOIN vendors v ON v.id = inv.vendor_id WHERE inv.tenant_id = ?`
  ).bind(session.tenant_id).all()

  const existingFps = new Set(
    existingInvoices.map(i => invoiceFingerprint(i.vendor_name, i.amount, i.invoice_date, i.vendor_invoice_number))
  )
  const skippedRows = findDuplicateRows(
    validatedRows,
    existingFps,
    r => invoiceFingerprint(r.vendor_name, r.amount, r.invoice_date, r.vendor_invoice_number)
  )
  const skippedSet = new Set(skippedRows)
  const toInsert = validatedRows.filter(({ rowNumber }) => !skippedSet.has(rowNumber))

  if (toInsert.length === 0) {
    return json({ imported: 0, skipped: skippedRows.length, skippedRows, created: { vendors: [], categories: [] } })
  }

  const createdVendors = []
  const createdCategories = []
  const stmts = []

  const newVendorNames = new Set()
  const newCatNames = new Set()

  for (const { record } of toInsert) {
    const vKey = record.vendor_name.toLowerCase().trim()
    if (!vendorCache[vKey] && !newVendorNames.has(vKey)) {
      newVendorNames.add(vKey)
      const id = newId()
      stmts.push(env.DB.prepare('INSERT INTO vendors (id, tenant_id, name) VALUES (?, ?, ?)')
        .bind(id, session.tenant_id, record.vendor_name.trim()))
      vendorCache[vKey] = id
      createdVendors.push(record.vendor_name.trim())
    }

    const cKey = record.category.toLowerCase().trim()
    if (!catCache[cKey] && !newCatNames.has(cKey)) {
      newCatNames.add(cKey)
      const id = newId()
      stmts.push(env.DB.prepare('INSERT INTO categories (id, tenant_id, name) VALUES (?, ?, ?)')
        .bind(id, session.tenant_id, record.category.trim()))
      catCache[cKey] = id
      createdCategories.push(record.category.trim())
    }
  }

  for (const { record } of toInsert) {
    stmts.push(env.DB.prepare(
      `INSERT INTO invoices
       (id, tenant_id, budget_year_id, department_id, vendor_id, category_id,
        opex_or_capex, amount, invoice_date, description,
        internal_invoice_number, vendor_invoice_number, is_amortized)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`
    ).bind(
      newId(), session.tenant_id, yearId,
      deptMap[record.department.toLowerCase().trim()],
      vendorCache[record.vendor_name.toLowerCase().trim()],
      catCache[record.category.toLowerCase().trim()],
      record.opex_or_capex, record.amount, record.invoice_date,
      record.description, record.internal_invoice_number, record.vendor_invoice_number
    ))
  }

  await env.DB.batch(stmts)

  return json({
    imported: toInsert.length,
    skipped: skippedRows.length,
    skippedRows,
    created: { vendors: createdVendors, categories: createdCategories },
  })
}
