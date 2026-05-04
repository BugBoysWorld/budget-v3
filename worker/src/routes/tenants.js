import { requirePermission } from '../middleware/permissions.js'
import { getSession } from '../middleware/auth.js'
import { hashPassword, json, newId } from '../utils.js'

const PERMISSION_FLAGS = [
  'can_manage_vendors',
  'can_manage_contracts',
  'can_manage_budget',
  'can_manage_invoices',
  'can_reconcile',
  'can_manage_users',
  'can_manage_tenant',
]

// GET /api/tenants/:id/users
export async function listUsers(req, env, tenantId) {
  const { error } = await requirePermission(req, env, 'can_manage_users')
  if (error) return error

  const { results } = await env.DB.prepare(`
    SELECT u.id, u.email, ut.can_manage_vendors, ut.can_manage_contracts,
           ut.can_manage_budget, ut.can_manage_invoices, ut.can_reconcile,
           ut.can_manage_users, ut.can_manage_tenant, ut.created_at
    FROM users u
    JOIN user_tenants ut ON ut.user_id = u.id
    WHERE ut.tenant_id = ?
    ORDER BY u.email
  `).bind(tenantId).all()

  return json({ users: results })
}

// PUT /api/tenants/:id/users/:userId/permissions
export async function updatePermissions(req, env, tenantId, userId) {
  const { error } = await requirePermission(req, env, 'can_manage_users')
  if (error) return error

  const body = await req.json()

  const updates = PERMISSION_FLAGS.map(f => `${f} = ?`).join(', ')
  const values = PERMISSION_FLAGS.map(f => (body[f] ? 1 : 0))

  await env.DB.prepare(
    `UPDATE user_tenants SET ${updates} WHERE user_id = ? AND tenant_id = ?`
  ).bind(...values, userId, tenantId).run()

  return json({ message: 'Permissions updated' })
}

// DELETE /api/tenants/:id/users/:userId
export async function removeUser(req, env, tenantId, userId) {
  const { error, session } = await requirePermission(req, env, 'can_manage_users')
  if (error) return error

  if (session.user_id === userId) return json({ error: 'Cannot remove yourself' }, 400)

  await env.DB.prepare(
    'DELETE FROM user_tenants WHERE user_id = ? AND tenant_id = ?'
  ).bind(userId, tenantId).run()

  return json({ message: 'User removed' })
}

// POST /api/tenants/:id/invitations
export async function createInvitation(req, env, tenantId) {
  const { error } = await requirePermission(req, env, 'can_manage_users')
  if (error) return error

  const { email } = await req.json()
  if (!email || !email.trim()) return json({ error: 'Email is required' }, 400)

  const normalizedEmail = email.toLowerCase().trim()

  // Check the user isn't already in this tenant
  const existing = await env.DB.prepare(`
    SELECT u.id FROM users u
    JOIN user_tenants ut ON ut.user_id = u.id
    WHERE u.email = ? AND ut.tenant_id = ?
  `).bind(normalizedEmail, tenantId).first()
  if (existing) return json({ error: 'This user is already a member of this tenant' }, 409)

  // Delete any existing pending invite for this email+tenant
  await env.DB.prepare(
    'DELETE FROM invitations WHERE email = ? AND tenant_id = ? AND accepted_at IS NULL'
  ).bind(normalizedEmail, tenantId).run()

  const token = newId()
  const invitationId = newId()
  const expiresAt = new Date(Date.now() + 7 * 86400 * 1000).toISOString().replace('T', ' ').slice(0, 19)

  await env.DB.prepare(
    'INSERT INTO invitations (id, tenant_id, email, token, expires_at) VALUES (?, ?, ?, ?, ?)'
  ).bind(invitationId, tenantId, normalizedEmail, token, expiresAt).run()

  const tenant = await env.DB.prepare('SELECT name FROM tenants WHERE id = ?').bind(tenantId).first()
  const appUrl = env.APP_URL || 'http://localhost:5173'
  const inviteUrl = `${appUrl}/accept-invite?token=${token}`

  await sendInviteEmail(env, normalizedEmail, tenant.name, inviteUrl)

  return json({ message: `Invitation sent to ${normalizedEmail}` }, 201)
}

export async function sendInviteEmail(env, to, tenantName, inviteUrl) {
  if (!env.RESEND_API_KEY) {
    console.log(`[DEV] Invite URL for ${to}: ${inviteUrl}`)
    return
  }

  await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: `Budget Manager <noreply@${env.EMAIL_DOMAIN || 'example.com'}>`,
      to: [to],
      subject: `You've been invited to ${tenantName}`,
      text: `You've been invited to join ${tenantName} on Budget & Contract Manager.\n\nAccept your invitation: ${inviteUrl}\n\nThis link expires in 7 days.`,
      html: `<p>You've been invited to join <strong>${tenantName}</strong> on Budget &amp; Contract Manager.</p><p><a href="${inviteUrl}">Accept invitation</a></p><p>This link expires in 7 days.</p>`,
    }),
  })
}

// GET /api/auth/check-invite?token=...
export async function checkInvite(req, env) {
  const url = new URL(req.url)
  const token = url.searchParams.get('token')
  if (!token) return json({ error: 'Token required' }, 400)

  const invitation = await env.DB.prepare(`
    SELECT i.id, i.email, i.tenant_id, t.name as tenant_name
    FROM invitations i
    JOIN tenants t ON t.id = i.tenant_id
    WHERE i.token = ? AND i.accepted_at IS NULL AND i.expires_at > datetime('now')
  `).bind(token).first()

  if (!invitation) return json({ error: 'Invitation is invalid or has expired' }, 404)

  const existingUser = await env.DB.prepare(
    'SELECT id FROM users WHERE email = ?'
  ).bind(invitation.email).first()

  return json({
    email: invitation.email,
    tenant_name: invitation.tenant_name,
    needs_password: !existingUser,
  })
}

// POST /api/auth/accept-invite
export async function acceptInvite(req, env) {
  const { token, password } = await req.json()
  if (!token) return json({ error: 'Token required' }, 400)

  const invitation = await env.DB.prepare(`
    SELECT i.id, i.email, i.tenant_id
    FROM invitations i
    WHERE i.token = ? AND i.accepted_at IS NULL AND i.expires_at > datetime('now')
  `).bind(token).first()

  if (!invitation) return json({ error: 'Invitation is invalid or has expired' }, 404)

  let existingUser = await env.DB.prepare(
    'SELECT id FROM users WHERE email = ?'
  ).bind(invitation.email).first()

  if (!existingUser) {
    if (!password || password.length < 8) {
      return json({ error: 'Password must be at least 8 characters' }, 400)
    }
    const passwordHash = await hashPassword(password)
    const userId = newId()
    await env.DB.prepare(
      'INSERT INTO users (id, email, password_hash) VALUES (?, ?, ?)'
    ).bind(userId, invitation.email, passwordHash).run()
    existingUser = { id: userId }
  }

  // First user accepted into this tenant becomes full admin
  const memberCount = await env.DB.prepare(
    'SELECT COUNT(*) as n FROM user_tenants WHERE tenant_id = ?'
  ).bind(invitation.tenant_id).first()

  const isFirstAdmin = memberCount.n === 0
  await env.DB.prepare(
    isFirstAdmin
      ? `INSERT OR IGNORE INTO user_tenants (user_id, tenant_id, can_manage_vendors, can_manage_contracts, can_manage_budget, can_manage_invoices, can_reconcile, can_manage_users, can_manage_tenant) VALUES (?, ?, 1, 1, 1, 1, 1, 1, 1)`
      : `INSERT OR IGNORE INTO user_tenants (user_id, tenant_id) VALUES (?, ?)`
  ).bind(existingUser.id, invitation.tenant_id).run()

  // Mark invitation as accepted
  await env.DB.prepare(
    "UPDATE invitations SET accepted_at = datetime('now') WHERE id = ?"
  ).bind(invitation.id).run()

  return json({ message: 'Invitation accepted. You can now log in.' })
}
