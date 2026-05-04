import { requirePermission } from '../middleware/permissions.js'
import { getSession } from '../middleware/auth.js'
import { json, newId } from '../utils.js'

const STATUS_SQL = `CASE
  WHEN c.expiration_date <= date('now') THEN 'expired'
  WHEN c.expiration_date <= date('now', '+90 days') THEN 'expiring'
  ELSE 'active'
END`

const SELECT_COLS = `
  c.id, c.vendor_id, v.name as vendor_name, c.product, c.description,
  c.contract_number, c.effective_date, c.expiration_date, c.notes, c.created_at,
  ${STATUS_SQL} as status`

// GET /api/contracts
export async function listContracts(req, env) {
  const session = await getSession(req, env)
  if (!session?.tenant_id) return json({ error: 'Unauthorized' }, 401)

  const url = new URL(req.url)
  const page = Math.max(1, parseInt(url.searchParams.get('page') || '1'))
  const limit = Math.min(100, parseInt(url.searchParams.get('limit') || '50'))
  const offset = (page - 1) * limit
  const search = url.searchParams.get('search')?.trim() || ''
  const vendorId = url.searchParams.get('vendor_id') || ''
  const expiringMonths = parseInt(url.searchParams.get('expiring_within_months') || '0')
  const sortField = ['expiration_date', 'vendor_name', 'product', 'contract_number'].includes(url.searchParams.get('sort'))
    ? url.searchParams.get('sort') : 'expiration_date'
  const sortDir = url.searchParams.get('dir') === 'desc' ? 'DESC' : 'ASC'

  const conditions = ['c.tenant_id = ?']
  const params = [session.tenant_id]

  if (search) {
    conditions.push('(v.name LIKE ? OR c.product LIKE ? OR c.contract_number LIKE ?)')
    const like = `%${search}%`
    params.push(like, like, like)
  }
  if (vendorId) { conditions.push('c.vendor_id = ?'); params.push(vendorId) }
  if (expiringMonths > 0) {
    conditions.push(`c.expiration_date > date('now') AND c.expiration_date <= date('now', '+${expiringMonths} months')`)
  }

  const where = conditions.join(' AND ')
  const { results } = await env.DB.prepare(
    `SELECT ${SELECT_COLS} FROM contracts c JOIN vendors v ON v.id = c.vendor_id
     WHERE ${where} ORDER BY ${sortField === 'vendor_name' ? 'v.name' : 'c.' + sortField} ${sortDir}
     LIMIT ? OFFSET ?`
  ).bind(...params, limit, offset).all()

  const countRow = await env.DB.prepare(
    `SELECT COUNT(*) as n FROM contracts c JOIN vendors v ON v.id = c.vendor_id WHERE ${where}`
  ).bind(...params).first()

  return json({ contracts: results, total: countRow.n, page, limit })
}

// GET /api/contracts/:id
export async function getContract(req, env, id) {
  const session = await getSession(req, env)
  if (!session?.tenant_id) return json({ error: 'Unauthorized' }, 401)

  const contract = await env.DB.prepare(
    `SELECT ${SELECT_COLS} FROM contracts c JOIN vendors v ON v.id = c.vendor_id
     WHERE c.id = ? AND c.tenant_id = ?`
  ).bind(id, session.tenant_id).first()

  if (!contract) return json({ error: 'Not found' }, 404)
  return json({ contract })
}

// POST /api/contracts
export async function createContract(req, env) {
  const { error } = await requirePermission(req, env, 'can_manage_contracts')
  if (error) return error

  const session = await getSession(req, env)
  const body = await req.json()
  const { vendor_id, product, description, contract_number, effective_date, expiration_date, notes } = body

  if (!vendor_id) return json({ error: 'Vendor is required' }, 400)
  if (!product?.trim()) return json({ error: 'Product is required' }, 400)
  if (!effective_date) return json({ error: 'Effective date is required' }, 400)
  if (!expiration_date) return json({ error: 'Expiration date is required' }, 400)
  if (expiration_date < effective_date) return json({ error: 'Expiration date must be after effective date' }, 400)

  // Verify vendor belongs to this tenant
  const vendor = await env.DB.prepare('SELECT id FROM vendors WHERE id = ? AND tenant_id = ?').bind(vendor_id, session.tenant_id).first()
  if (!vendor) return json({ error: 'Vendor not found' }, 404)

  const id = newId()
  await env.DB.prepare(
    `INSERT INTO contracts (id, tenant_id, vendor_id, product, description, contract_number, effective_date, expiration_date, notes)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).bind(id, session.tenant_id, vendor_id, product.trim(), description || null, contract_number?.trim() || null, effective_date, expiration_date, notes || null).run()

  const contract = await env.DB.prepare(
    `SELECT ${SELECT_COLS} FROM contracts c JOIN vendors v ON v.id = c.vendor_id WHERE c.id = ?`
  ).bind(id).first()

  return json({ contract }, 201)
}

// PUT /api/contracts/:id
export async function updateContract(req, env, id) {
  const { error } = await requirePermission(req, env, 'can_manage_contracts')
  if (error) return error

  const session = await getSession(req, env)
  const existing = await env.DB.prepare('SELECT id FROM contracts WHERE id = ? AND tenant_id = ?').bind(id, session.tenant_id).first()
  if (!existing) return json({ error: 'Not found' }, 404)

  const { vendor_id, product, description, contract_number, effective_date, expiration_date, notes } = await req.json()
  if (!vendor_id) return json({ error: 'Vendor is required' }, 400)
  if (!product?.trim()) return json({ error: 'Product is required' }, 400)
  if (!effective_date) return json({ error: 'Effective date is required' }, 400)
  if (!expiration_date) return json({ error: 'Expiration date is required' }, 400)
  if (expiration_date < effective_date) return json({ error: 'Expiration date must be after effective date' }, 400)

  await env.DB.prepare(
    `UPDATE contracts SET vendor_id=?, product=?, description=?, contract_number=?, effective_date=?, expiration_date=?, notes=?
     WHERE id=? AND tenant_id=?`
  ).bind(vendor_id, product.trim(), description || null, contract_number?.trim() || null, effective_date, expiration_date, notes || null, id, session.tenant_id).run()

  return json({ message: 'Updated' })
}

// DELETE /api/contracts/:id
export async function deleteContract(req, env, id) {
  const { error } = await requirePermission(req, env, 'can_manage_contracts')
  if (error) return error

  const session = await getSession(req, env)
  const existing = await env.DB.prepare('SELECT id FROM contracts WHERE id = ? AND tenant_id = ?').bind(id, session.tenant_id).first()
  if (!existing) return json({ error: 'Not found' }, 404)

  const inItems = await env.DB.prepare('SELECT 1 FROM budget_line_items WHERE contract_id = ? LIMIT 1').bind(id).first()
  const inInvoices = await env.DB.prepare('SELECT 1 FROM invoices WHERE contract_id = ? LIMIT 1').bind(id).first()
  if (inItems || inInvoices) {
    return json({ error: 'This contract is referenced by budget line items or invoices and cannot be deleted.' }, 409)
  }

  await env.DB.prepare('DELETE FROM contracts WHERE id = ? AND tenant_id = ?').bind(id, session.tenant_id).run()
  return json({ message: 'Deleted' })
}
