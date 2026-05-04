import { requirePermission } from '../middleware/permissions.js'
import { getSession } from '../middleware/auth.js'
import { json, newId } from '../utils.js'

// ─── Shared helpers ──────────────────────────────────────────────────────────

function paginate(url) {
  const page = Math.max(1, parseInt(url.searchParams.get('page') || '1'))
  const limit = Math.min(100, Math.max(1, parseInt(url.searchParams.get('limit') || '50')))
  const search = (url.searchParams.get('search') || '').trim()
  const offset = (page - 1) * limit
  return { page, limit, offset, search }
}

async function tenantId(req, env) {
  const session = await getSession(req, env)
  return session?.tenant_id
}

// ─── Vendors ─────────────────────────────────────────────────────────────────

export async function listVendors(req, env) {
  const tid = await tenantId(req, env)
  if (!tid) return json({ error: 'Unauthorized' }, 401)
  const { limit, offset, search } = paginate(new URL(req.url))
  const like = `%${search}%`
  const { results } = await env.DB.prepare(
    `SELECT id, name, contact_email, contact_phone, contact_address, account_number, notes, created_at
     FROM vendors WHERE tenant_id = ? AND name LIKE ?
     ORDER BY name LIMIT ? OFFSET ?`
  ).bind(tid, like, limit, offset).all()
  return json({ vendors: results })
}

export async function createVendor(req, env) {
  const { error } = await requirePermission(req, env, 'can_manage_tenant')
  if (error) return error
  const tid = await tenantId(req, env)
  const { name, contact_email, contact_phone, contact_address, account_number, notes } = await req.json()
  if (!name?.trim()) return json({ error: 'Name is required' }, 400)
  const id = newId()
  await env.DB.prepare(
    'INSERT INTO vendors (id, tenant_id, name, contact_email, contact_phone, contact_address, account_number, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
  ).bind(id, tid, name.trim(), contact_email || null, contact_phone || null, contact_address || null, account_number || null, notes || null).run()
  const vendor = await env.DB.prepare('SELECT * FROM vendors WHERE id = ?').bind(id).first()
  return json({ vendor }, 201)
}

export async function updateVendor(req, env, id) {
  const { error } = await requirePermission(req, env, 'can_manage_tenant')
  if (error) return error
  const tid = await tenantId(req, env)
  const { name, contact_email, contact_phone, contact_address, account_number, notes } = await req.json()
  if (!name?.trim()) return json({ error: 'Name is required' }, 400)
  await env.DB.prepare(
    'UPDATE vendors SET name = ?, contact_email = ?, contact_phone = ?, contact_address = ?, account_number = ?, notes = ? WHERE id = ? AND tenant_id = ?'
  ).bind(name.trim(), contact_email || null, contact_phone || null, contact_address || null, account_number || null, notes || null, id, tid).run()
  return json({ message: 'Updated' })
}

export async function deleteVendor(req, env, id) {
  const { error } = await requirePermission(req, env, 'can_manage_tenant')
  if (error) return error
  const tid = await tenantId(req, env)
  const inContracts = await env.DB.prepare('SELECT 1 FROM contracts WHERE vendor_id = ? LIMIT 1').bind(id).first()
  const inItems = await env.DB.prepare('SELECT 1 FROM budget_line_items WHERE vendor_id = ? LIMIT 1').bind(id).first()
  const inInvoices = await env.DB.prepare('SELECT 1 FROM invoices WHERE vendor_id = ? AND tenant_id = ? LIMIT 1').bind(id, tid).first()
  if (inContracts || inItems || inInvoices) {
    return json({ error: 'This vendor is referenced by contracts, line items, or invoices and cannot be deleted.' }, 409)
  }
  await env.DB.prepare('DELETE FROM vendors WHERE id = ? AND tenant_id = ?').bind(id, tid).run()
  return json({ message: 'Deleted' })
}

// ─── Departments ──────────────────────────────────────────────────────────────

export async function listDepartments(req, env) {
  const tid = await tenantId(req, env)
  if (!tid) return json({ error: 'Unauthorized' }, 401)
  const url = new URL(req.url)
  const includeInactive = url.searchParams.get('include_inactive') === 'true'
  const { results } = await env.DB.prepare(
    `SELECT id, name, is_active, created_at FROM departments
     WHERE tenant_id = ? ${includeInactive ? '' : 'AND is_active = 1'}
     ORDER BY name`
  ).bind(tid).all()
  return json({ departments: results })
}

export async function createDepartment(req, env) {
  const { error } = await requirePermission(req, env, 'can_manage_tenant')
  if (error) return error
  const tid = await tenantId(req, env)
  const { name } = await req.json()
  if (!name?.trim()) return json({ error: 'Name is required' }, 400)
  const id = newId()
  await env.DB.prepare('INSERT INTO departments (id, tenant_id, name) VALUES (?, ?, ?)').bind(id, tid, name.trim()).run()
  const dept = await env.DB.prepare('SELECT * FROM departments WHERE id = ?').bind(id).first()
  return json({ department: dept }, 201)
}

export async function updateDepartment(req, env, id) {
  const { error } = await requirePermission(req, env, 'can_manage_tenant')
  if (error) return error
  const tid = await tenantId(req, env)
  const { name, is_active } = await req.json()
  if (name !== undefined && !name.trim()) return json({ error: 'Name is required' }, 400)
  await env.DB.prepare(
    'UPDATE departments SET name = COALESCE(?, name), is_active = COALESCE(?, is_active) WHERE id = ? AND tenant_id = ?'
  ).bind(name?.trim() ?? null, is_active ?? null, id, tid).run()
  return json({ message: 'Updated' })
}

// ─── Categories ───────────────────────────────────────────────────────────────

export async function listCategories(req, env) {
  const tid = await tenantId(req, env)
  if (!tid) return json({ error: 'Unauthorized' }, 401)
  const { search } = paginate(new URL(req.url))
  const like = `%${search}%`
  const { results } = await env.DB.prepare(
    'SELECT id, name, created_at FROM categories WHERE tenant_id = ? AND name LIKE ? ORDER BY name'
  ).bind(tid, like).all()
  return json({ categories: results })
}

export async function createCategory(req, env) {
  const { error } = await requirePermission(req, env, 'can_manage_tenant')
  if (error) return error
  const tid = await tenantId(req, env)
  const { name } = await req.json()
  if (!name?.trim()) return json({ error: 'Name is required' }, 400)
  const id = newId()
  await env.DB.prepare('INSERT INTO categories (id, tenant_id, name) VALUES (?, ?, ?)').bind(id, tid, name.trim()).run()
  const cat = await env.DB.prepare('SELECT * FROM categories WHERE id = ?').bind(id).first()
  return json({ category: cat }, 201)
}

export async function deleteCategory(req, env, id) {
  const { error } = await requirePermission(req, env, 'can_manage_tenant')
  if (error) return error
  const inItems = await env.DB.prepare('SELECT 1 FROM budget_line_items WHERE category_id = ? LIMIT 1').bind(id).first()
  const inInvoices = await env.DB.prepare('SELECT 1 FROM invoices WHERE category_id = ? LIMIT 1').bind(id).first()
  if (inItems || inInvoices) {
    return json({ error: 'This category is in use by line items or invoices and cannot be deleted.' }, 409)
  }
  const tid = await tenantId(req, env)
  await env.DB.prepare('DELETE FROM categories WHERE id = ? AND tenant_id = ?').bind(id, tid).run()
  return json({ message: 'Deleted' })
}

// ─── Cost Centers ─────────────────────────────────────────────────────────────

export async function listCostCenters(req, env) {
  const tid = await tenantId(req, env)
  if (!tid) return json({ error: 'Unauthorized' }, 401)
  const { results } = await env.DB.prepare(
    'SELECT id, code, name, created_at FROM cost_centers WHERE tenant_id = ? ORDER BY code'
  ).bind(tid).all()
  return json({ cost_centers: results })
}

export async function createCostCenter(req, env) {
  const { error } = await requirePermission(req, env, 'can_manage_tenant')
  if (error) return error
  const tid = await tenantId(req, env)
  const { code, name } = await req.json()
  if (!code?.trim() || !name?.trim()) return json({ error: 'Code and name are required' }, 400)
  const id = newId()
  await env.DB.prepare('INSERT INTO cost_centers (id, tenant_id, code, name) VALUES (?, ?, ?, ?)').bind(id, tid, code.trim(), name.trim()).run()
  const cc = await env.DB.prepare('SELECT * FROM cost_centers WHERE id = ?').bind(id).first()
  return json({ cost_center: cc }, 201)
}

export async function updateCostCenter(req, env, id) {
  const { error } = await requirePermission(req, env, 'can_manage_tenant')
  if (error) return error
  const tid = await tenantId(req, env)
  const { code, name } = await req.json()
  if (!code?.trim() || !name?.trim()) return json({ error: 'Code and name are required' }, 400)
  await env.DB.prepare('UPDATE cost_centers SET code = ?, name = ? WHERE id = ? AND tenant_id = ?').bind(code.trim(), name.trim(), id, tid).run()
  return json({ message: 'Updated' })
}

export async function deleteCostCenter(req, env, id) {
  const { error } = await requirePermission(req, env, 'can_manage_tenant')
  if (error) return error
  const inItems = await env.DB.prepare('SELECT 1 FROM budget_line_items WHERE cost_center_id = ? LIMIT 1').bind(id).first()
  if (inItems) return json({ error: 'This cost center is in use by line items and cannot be deleted.' }, 409)
  const tid = await tenantId(req, env)
  await env.DB.prepare('DELETE FROM cost_centers WHERE id = ? AND tenant_id = ?').bind(id, tid).run()
  return json({ message: 'Deleted' })
}

// ─── GL Accounts ──────────────────────────────────────────────────────────────

export async function listGlAccounts(req, env) {
  const tid = await tenantId(req, env)
  if (!tid) return json({ error: 'Unauthorized' }, 401)
  const { results } = await env.DB.prepare(
    'SELECT id, code, name, created_at FROM gl_accounts WHERE tenant_id = ? ORDER BY code'
  ).bind(tid).all()
  return json({ gl_accounts: results })
}

export async function createGlAccount(req, env) {
  const { error } = await requirePermission(req, env, 'can_manage_tenant')
  if (error) return error
  const tid = await tenantId(req, env)
  const { code, name } = await req.json()
  if (!code?.trim() || !name?.trim()) return json({ error: 'Code and name are required' }, 400)
  const id = newId()
  await env.DB.prepare('INSERT INTO gl_accounts (id, tenant_id, code, name) VALUES (?, ?, ?, ?)').bind(id, tid, code.trim(), name.trim()).run()
  const gl = await env.DB.prepare('SELECT * FROM gl_accounts WHERE id = ?').bind(id).first()
  return json({ gl_account: gl }, 201)
}

export async function updateGlAccount(req, env, id) {
  const { error } = await requirePermission(req, env, 'can_manage_tenant')
  if (error) return error
  const tid = await tenantId(req, env)
  const { code, name } = await req.json()
  if (!code?.trim() || !name?.trim()) return json({ error: 'Code and name are required' }, 400)
  await env.DB.prepare('UPDATE gl_accounts SET code = ?, name = ? WHERE id = ? AND tenant_id = ?').bind(code.trim(), name.trim(), id, tid).run()
  return json({ message: 'Updated' })
}

export async function deleteGlAccount(req, env, id) {
  const { error } = await requirePermission(req, env, 'can_manage_tenant')
  if (error) return error
  const inItems = await env.DB.prepare('SELECT 1 FROM budget_line_items WHERE gl_account_id = ? LIMIT 1').bind(id).first()
  if (inItems) return json({ error: 'This GL account is in use by line items and cannot be deleted.' }, 409)
  const tid = await tenantId(req, env)
  await env.DB.prepare('DELETE FROM gl_accounts WHERE id = ? AND tenant_id = ?').bind(id, tid).run()
  return json({ message: 'Deleted' })
}
