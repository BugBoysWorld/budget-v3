import { parseCookie } from '../utils.js'

export async function getSession(req, env) {
  const cookie = req.headers.get('Cookie') || ''
  const token = parseCookie(cookie, 'session')
  if (!token) return null

  const session = await env.DB.prepare(`
    SELECT s.id, s.user_id, s.tenant_id, s.expires_at,
           u.email, u.is_super_admin
    FROM sessions s
    JOIN users u ON u.id = s.user_id
    WHERE s.token = ? AND s.expires_at > datetime('now')
  `).bind(token).first()

  return session || null
}

export async function requireAuth(req, env) {
  const session = await getSession(req, env)
  if (!session) return null
  return session
}
