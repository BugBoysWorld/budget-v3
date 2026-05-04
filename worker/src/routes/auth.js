import { hashPassword, verifyPassword, sessionCookie, clearSessionCookie, isLocalhostRequest, newId, json } from '../utils.js'
import { getSession } from '../middleware/auth.js'

const SESSION_DAYS = 7

// POST /api/auth/setup — create first super admin (only if no users exist)
export async function setup(req, env) {
  const count = await env.DB.prepare('SELECT COUNT(*) as n FROM users').first()
  if (count.n > 0) return json({ error: 'Setup already complete' }, 409)

  const { email, password } = await req.json()
  if (!email || !password) return json({ error: 'Email and password required' }, 400)
  if (password.length < 8) return json({ error: 'Password must be at least 8 characters' }, 400)

  const passwordHash = await hashPassword(password)
  const userId = newId()

  await env.DB.prepare(
    'INSERT INTO users (id, email, password_hash, is_super_admin) VALUES (?, ?, ?, 1)'
  ).bind(userId, email.toLowerCase().trim(), passwordHash).run()

  return json({ message: 'Super admin created. You can now log in.' })
}

// POST /api/auth/login
export async function login(req, env) {
  const { email, password } = await req.json()
  if (!email || !password) return json({ error: 'Email and password required' }, 400)

  const user = await env.DB.prepare(
    'SELECT id, email, password_hash, is_super_admin FROM users WHERE email = ?'
  ).bind(email.toLowerCase().trim()).first()

  if (!user) return json({ error: 'Invalid email or password' }, 401)

  const valid = await verifyPassword(password, user.password_hash)
  if (!valid) return json({ error: 'Invalid email or password' }, 401)

  // Load tenants for this user
  const { results: tenants } = await env.DB.prepare(
    'SELECT t.id, t.name FROM tenants t JOIN user_tenants ut ON ut.tenant_id = t.id WHERE ut.user_id = ?'
  ).bind(user.id).all()

  // If exactly one tenant, set it on the session immediately
  const tenantId = tenants.length === 1 ? tenants[0].id : null

  const token = newId()
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86400 * 1000).toISOString().replace('T', ' ').slice(0, 19)
  const sessionId = newId()

  await env.DB.prepare(
    'INSERT INTO sessions (id, user_id, tenant_id, token, expires_at) VALUES (?, ?, ?, ?, ?)'
  ).bind(sessionId, user.id, tenantId, token, expiresAt).run()

  const isLocalhost = isLocalhostRequest(req)
  const headers = {
    'Content-Type': 'application/json',
    'Set-Cookie': sessionCookie(token, isLocalhost),
  }

  return new Response(JSON.stringify({
    user: { id: user.id, email: user.email, is_super_admin: user.is_super_admin === 1 },
    tenants,
    tenant: tenantId ? tenants[0] : null,
  }), { status: 200, headers })
}

// POST /api/auth/logout
export async function logout(req, env) {
  const cookie = req.headers.get('Cookie') || ''
  const token = cookie.match(/session=([^;]+)/)?.[1]
  if (token) {
    await env.DB.prepare('DELETE FROM sessions WHERE token = ?').bind(token).run()
  }
  const isLocalhost = isLocalhostRequest(req)
  return new Response(JSON.stringify({ message: 'Logged out' }), {
    status: 200,
    headers: {
      'Content-Type': 'application/json',
      'Set-Cookie': clearSessionCookie(isLocalhost),
    },
  })
}

// POST /api/auth/tenant-select
export async function tenantSelect(req, env) {
  const session = await getSession(req, env)
  if (!session) return json({ error: 'Unauthorized' }, 401)

  const { tenant_id } = await req.json()
  if (!tenant_id) return json({ error: 'tenant_id required' }, 400)

  // Verify this user belongs to this tenant
  const membership = await env.DB.prepare(
    'SELECT tenant_id FROM user_tenants WHERE user_id = ? AND tenant_id = ?'
  ).bind(session.user_id, tenant_id).first()

  if (!membership) return json({ error: 'Access denied' }, 403)

  const tenant = await env.DB.prepare('SELECT id, name FROM tenants WHERE id = ?').bind(tenant_id).first()

  await env.DB.prepare('UPDATE sessions SET tenant_id = ? WHERE id = ?').bind(tenant_id, session.id).run()

  return json({ tenant })
}

// GET /api/auth/me
export async function me(req, env) {
  const session = await getSession(req, env)
  if (!session) return json({ error: 'Unauthorized' }, 401)

  const { results: tenants } = await env.DB.prepare(
    'SELECT t.id, t.name FROM tenants t JOIN user_tenants ut ON ut.tenant_id = t.id WHERE ut.user_id = ?'
  ).bind(session.user_id).all()

  let tenant = null
  let permissions = null
  if (session.tenant_id) {
    tenant = await env.DB.prepare('SELECT id, name FROM tenants WHERE id = ?').bind(session.tenant_id).first()
    permissions = await env.DB.prepare(
      'SELECT * FROM user_tenants WHERE user_id = ? AND tenant_id = ?'
    ).bind(session.user_id, session.tenant_id).first()
  }

  return json({
    user: { id: session.user_id, email: session.email, is_super_admin: session.is_super_admin === 1 },
    tenants,
    tenant,
    permissions,
  })
}
