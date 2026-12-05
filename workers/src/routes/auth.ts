// Auth routes

import type { Env } from '../middleware/auth'
import { validateBody, loginSchema } from '../middleware/validation'
import { validateAdminCredentials, createSession, deleteSession, setCookie, deleteCookie } from '../middleware/auth'
import { jsonResponse, errorResponse } from '../utils/helpers'

export async function authRouter(request: Request, env: Env, _ctx: ExecutionContext): Promise<Response> {
  const url = new URL(request.url)
  const path = url.pathname
  
  if (path === '/api/auth/login' && request.method === 'POST') {
    return handleLogin(request, env)
  }
  
  if (path === '/api/auth/logout' && request.method === 'POST') {
    return handleLogout(request, env)
  }
  
  if (path === '/api/auth/me' && request.method === 'GET') {
    return handleMe(request, env)
  }
  
  return errorResponse('Not found', 404)
}

async function handleLogin(request: Request, env: Env): Promise<Response> {
  const validation = await validateBody(loginSchema)(request)
  if (validation.error) return validation.error
  
  const { username, password } = validation.data
  const isValid = await validateAdminCredentials(env.DB, username, password)
  
  if (!isValid) {
    return errorResponse('Invalid credentials', 401)
  }
  
  const sessionToken = await createSession(env.SESSIONS_KV, 'admin', username)
  
  const response = jsonResponse({ success: true, user: { username } })
  response.headers.set('Set-Cookie', setCookie('session', sessionToken))
  
  return response
}

async function handleLogout(request: Request, env: Env): Promise<Response> {
  const sessionToken = request.headers.get('Cookie')?.split('session=')[1]?.split(';')[0]
  if (sessionToken) {
    await deleteSession(env.SESSIONS_KV, sessionToken)
  }
  
  const response = jsonResponse({ success: true })
  response.headers.set('Set-Cookie', deleteCookie('session'))
  
  return response
}

async function handleMe(request: Request, env: Env): Promise<Response> {
  const sessionToken = request.headers.get('Cookie')?.split('session=')[1]?.split(';')[0]
  
  if (!sessionToken) {
    return errorResponse('Not authenticated', 401)
  }
  
  // Session is already validated by middleware
  const user = (request as any).user
  
  return jsonResponse({ user: { username: user?.username || 'admin' } })
}