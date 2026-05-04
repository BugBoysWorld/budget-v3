import { requireSuperAdmin } from '../middleware/permissions.js'
import { json, newId } from '../utils.js'
import { sendInviteEmail } from './tenants.js'

const DEFAULT_CATEGORIES = [
  'Hardware',
  'Hosting',
  'Maintenance',
  'Office Supplies',
  'Payroll',
  'Professional Services',
  'Software & Subscriptions',
  'Telecom & Internet',
  'Travel & Lodging',
  'Utilities',
]

// GET /api/admin/tenants
export async function listTenants(req, env) {
  const { error } = await requireSuperAdmin(req, env)
  if (error) return error

  const { results } = await env.DB.prepare(
    'SELECT id, name, created_at FROM tenants ORDER BY name'
  ).all()

  return json({ tenants: results })
}

// POST /api/admin/tenants
export async function createTenant(req, env) {
  const { error } = await requireSuperAdmin(req, env)
  if (error) return error

  const { name, first_admin_email } = await req.json()
  if (!name || !name.trim()) return json({ error: 'Tenant name is required' }, 400)

  const tenantId = newId()

  const stmts = [
    env.DB.prepare('INSERT INTO tenants (id, name) VALUES (?, ?)').bind(tenantId, name.trim()),
    ...DEFAULT_CATEGORIES.map(cat =>
      env.DB.prepare('INSERT INTO categories (id, tenant_id, name) VALUES (?, ?, ?)').bind(newId(), tenantId, cat)
    ),
  ]

  await env.DB.batch(stmts)

  const tenant = await env.DB.prepare('SELECT id, name, created_at FROM tenants WHERE id = ?').bind(tenantId).first()

  let devInviteUrl = null
  if (first_admin_email?.trim()) {
    const email = first_admin_email.toLowerCase().trim()
    const token = newId()
    const expiresAt = new Date(Date.now() + 7 * 86400 * 1000).toISOString().replace('T', ' ').slice(0, 19)
    await env.DB.prepare(
      'INSERT INTO invitations (id, tenant_id, email, token, expires_at) VALUES (?, ?, ?, ?, ?)'
    ).bind(newId(), tenantId, email, token, expiresAt).run()
    const appUrl = env.APP_URL || 'http://localhost:5173'
    const inviteUrl = `${appUrl}/accept-invite?token=${token}`
    await sendInviteEmail(env, email, tenant.name, inviteUrl)
    if (!env.RESEND_API_KEY) devInviteUrl = inviteUrl
  }

  return json({ tenant, dev_invite_url: devInviteUrl }, 201)
}

// DELETE /api/admin/tenants/:id
export async function deleteTenant(req, env, tenantId) {
  const { error } = await requireSuperAdmin(req, env)
  if (error) return error

  const tenant = await env.DB.prepare('SELECT id, name FROM tenants WHERE id = ?').bind(tenantId).first()
  if (!tenant) return json({ error: 'Tenant not found' }, 404)

  await env.DB.prepare('DELETE FROM tenants WHERE id = ?').bind(tenantId).run()
  return json({ message: `"${tenant.name}" deleted` })
}
