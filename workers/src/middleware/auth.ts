// Auth middleware for Workers - uses KV for sessions

import type { D1Database, KVNamespace } from '@cloudflare/workers-types'

export interface SessionData {
  userId: string
  username: string
  expiresAt: number
}

export interface Env {
  DB: D1Database
  SESSIONS_KV: KVNamespace
  IMAGES_R2: R2Bucket
}

// Cookie utilities
export function getCookie(request: Request, name: string): string | null {
  const cookieHeader = request.headers.get('Cookie')
  if (!cookieHeader) return null
  
  const cookies = cookieHeader.split(';').map(c => c.trim())
  for (const cookie of cookies) {
    const [key, ...valueParts] = cookie.split('=')
    if (key === name) {
      return valueParts.join('=')
    }
  }
  return null
}

export function setCookie(
  name: string,
  value: string,
  options: {
    httpOnly?: boolean
    secure?: boolean
    sameSite?: 'Strict' | 'Lax' | 'None'
    maxAge?: number
    path?: string
  } = {}
): string {
  const { httpOnly = true, secure = true, sameSite = 'Lax', maxAge = 60 * 60 * 24 * 7, path = '/' } = options
  const parts = [
    `${name}=${value}`,
    `Path=${path}`,
    `Max-Age=${maxAge}`,
    `SameSite=${sameSite}`,
  ]
  if (httpOnly) parts.push('HttpOnly')
  if (secure) parts.push('Secure')
  return parts.join('; ')
}

export function deleteCookie(name: string, path = '/'): string {
  return setCookie(name, '', { maxAge: 0, path, httpOnly: true, secure: true, sameSite: 'Lax' })
}

// Session management
export async function createSession(
  kv: KVNamespace,
  userId: string,
  username: string,
  ttlSeconds = 60 * 60 * 24 * 7 // 7 days
): Promise<string> {
  const sessionToken = crypto.randomUUID()
  const expiresAt = Date.now() + ttlSeconds * 1000
  
  const sessionData: SessionData = { userId, username, expiresAt }
  await kv.put(`session:${sessionToken}`, JSON.stringify(sessionData), { expirationTtl: ttlSeconds })
  
  return sessionToken
}

export async function getSession(kv: KVNamespace, sessionToken: string): Promise<SessionData | null> {
  const data = await kv.get(`session:${sessionToken}`, 'json') as SessionData | null
  if (!data) return null
  if (data.expiresAt < Date.now()) {
    await kv.delete(`session:${sessionToken}`)
    return null
  }
  return data
}

export async function deleteSession(kv: KVNamespace, sessionToken: string): Promise<void> {
  await kv.delete(`session:${sessionToken}`)
}

// Auth middleware
export async function authMiddleware(
  request: Request,
  env: Env
): Promise<{ user: SessionData; response: Response } | { user: null; response: Response } | null> {
  const sessionToken = getCookie(request, 'session')
  
  // Allow login and public endpoints without auth
  const url = new URL(request.url)
  const publicPaths = ['/api/auth/login', '/api/auth/register']
  if (publicPaths.some(p => url.pathname.startsWith(p))) {
    return null // Continue without auth
  }
  
  if (!sessionToken) {
    return { user: null, response: unauthorized() }
  }
  
  const session = await getSession(env.SESSIONS_KV, sessionToken)
  if (!session) {
    const response = unauthorized()
    response.headers.set('Set-Cookie', deleteCookie('session'))
    return { user: null, response }
  }
  
  // Extend session on activity
  await env.SESSIONS_KV.put(`session:${sessionToken}`, JSON.stringify({
    ...session,
    expiresAt: Date.now() + 60 * 60 * 24 * 7 * 1000
  }), { expirationTtl: 60 * 60 * 24 * 7 })
  
  return { user: session, response: null as any } // null response means continue
}

function unauthorized(): Response {
  return new Response(JSON.stringify({ error: 'Unauthorized' }), {
    status: 401,
    headers: { 'Content-Type': 'application/json' }
  })
}

// Password hashing using Web Crypto API
export async function hashPassword(password: string): Promise<string> {
  const encoder = new TextEncoder()
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    { name: 'PBKDF2' },
    false,
    ['deriveBits']
  )
  const hash = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' },
    key,
    256
  )
  const hashArray = new Uint8Array(hash)
  const combined = new Uint8Array(salt.length + hashArray.length)
  combined.set(salt)
  combined.set(hashArray, salt.length)
  return btoa(String.fromCharCode(...combined))
}

export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  try {
    const combined = Uint8Array.from(atob(storedHash), c => c.charCodeAt(0))
    const salt = combined.slice(0, 16)
    const hash = combined.slice(16)
    
    const encoder = new TextEncoder()
    const key = await crypto.subtle.importKey(
      'raw',
      encoder.encode(password),
      { name: 'PBKDF2' },
      false,
      ['deriveBits']
    )
    const derivedHash = await crypto.subtle.deriveBits(
      { name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' },
      key,
      256
    )
    const derivedArray = new Uint8Array(derivedHash)
    
    // Constant-time comparison
    if (hash.length !== derivedArray.length) return false
    let result = 0
    for (let i = 0; i < hash.length; i++) {
      result |= hash[i] ^ derivedArray[i]
    }
    return result === 0
  } catch {
    return false
  }
}

// Get admin password hash from settings or create default
export async function getAdminPasswordHash(db: D1Database): Promise<string> {
  const row = await db.prepare('SELECT value FROM settings WHERE key = ?').bind('admin_password_hash').first() as { value: string } | null
  if (row?.value) return row.value
  
  // Default password is "bike@2024" - hash it on first run
  const hash = await hashPassword('bike@2024')
  await db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)').bind('admin_password_hash', hash).run()
  return hash
}

export async function validateAdminCredentials(db: D1Database, username: string, password: string): Promise<boolean> {
  if (username !== 'admin') return false
  const hash = await getAdminPasswordHash(db)
  return verifyPassword(password, hash)
}