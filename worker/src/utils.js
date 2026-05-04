// Password hashing using Web Crypto API (PBKDF2) — no npm deps needed
const ITERATIONS = 100000

export async function hashPassword(password) {
  const encoder = new TextEncoder()
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const keyMaterial = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits'])
  const hashBits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: ITERATIONS, hash: 'SHA-256' },
    keyMaterial,
    256
  )
  const saltB64 = btoa(String.fromCharCode(...salt))
  const hashB64 = btoa(String.fromCharCode(...new Uint8Array(hashBits)))
  return `pbkdf2:v1:${ITERATIONS}:${saltB64}:${hashB64}`
}

export async function verifyPassword(password, stored) {
  if (!stored || !stored.startsWith('pbkdf2:v1:')) return false
  const [, , iters, saltB64, hashB64] = stored.split(':')
  const salt = Uint8Array.from(atob(saltB64), c => c.charCodeAt(0))
  const expectedHash = Uint8Array.from(atob(hashB64), c => c.charCodeAt(0))
  const encoder = new TextEncoder()
  const keyMaterial = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits'])
  const hashBits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: parseInt(iters), hash: 'SHA-256' },
    keyMaterial,
    256
  )
  const hash = new Uint8Array(hashBits)
  // Constant-time comparison
  if (hash.length !== expectedHash.length) return false
  let diff = 0
  for (let i = 0; i < hash.length; i++) diff |= hash[i] ^ expectedHash[i]
  return diff === 0
}

export function parseCookie(cookieHeader, name) {
  const cookies = Object.fromEntries(
    (cookieHeader || '').split(';').map(c => {
      const [k, ...v] = c.trim().split('=')
      return [k.trim(), v.join('=').trim()]
    })
  )
  return cookies[name] || null
}

export function sessionCookie(token, isLocalhost, maxAgeSecs = 60 * 60 * 24 * 7) {
  const secure = isLocalhost ? '' : '; Secure'
  const sameSite = isLocalhost ? 'Lax' : 'None'
  return `session=${token}; HttpOnly; Path=/; SameSite=${sameSite}${secure}; Max-Age=${maxAgeSecs}`
}

export function clearSessionCookie(isLocalhost) {
  return sessionCookie('', isLocalhost, 0)
}

export function isLocalhostRequest(req) {
  const host = req.headers.get('Host') || ''
  return host.startsWith('localhost') || host.startsWith('127.0.0.1')
}

export function newId() {
  return crypto.randomUUID()
}

export function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}
