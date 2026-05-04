import { json } from '../utils.js'
import { getSession } from './auth.js'

export async function getTenantPermissions(env, userId, tenantId) {
  return env.DB.prepare(
    'SELECT * FROM user_tenants WHERE user_id = ? AND tenant_id = ?'
  ).bind(userId, tenantId).first()
}

// Returns { session, permissions } or a 401/403 Response
export async function requirePermission(req, env, flag) {
  const session = await getSession(req, env)
  if (!session) return { error: json({ error: 'Unauthorized' }, 401) }
  if (!session.tenant_id) return { error: json({ error: 'No tenant selected' }, 403) }

  const permissions = await getTenantPermissions(env, session.user_id, session.tenant_id)
  if (!permissions || !permissions[flag]) {
    return { error: json({ error: 'Forbidden' }, 403) }
  }
  return { session, permissions }
}

export async function requireSuperAdmin(req, env) {
  const session = await getSession(req, env)
  if (!session) return { error: json({ error: 'Unauthorized' }, 401) }
  if (!session.is_super_admin) return { error: json({ error: 'Forbidden' }, 403) }
  return { session }
}
