// Settings routes

import type { Env } from '../middleware/auth'
import { validateBody, settingsSchema } from '../middleware/validation'
import { SETTINGS_QUERIES } from '../db/queries'
import { jsonResponse, errorResponse } from '../utils/helpers'

export async function settingsRouter(request: Request, env: Env, _ctx: ExecutionContext): Promise<Response> {
  const url = new URL(request.url)
  const path = url.pathname
  const method = request.method
  
  // GET /api/settings/:key - Get setting
  const getMatch = path.match(/^\/api\/settings\/(.+)$/)
  if (getMatch && method === 'GET') {
    return handleGetSetting(env, decodeURIComponent(getMatch[1]))
  }
  
  // PUT /api/settings/:key - Set setting
  const putMatch = path.match(/^\/api\/settings\/(.+)$/)
  if (putMatch && method === 'PUT') {
    return handleSetSetting(request, env, decodeURIComponent(putMatch[1]))
  }
  
  return errorResponse('Not found', 404)
}

async function handleGetSetting(env: Env, key: string): Promise<Response> {
  try {
    const result = await env.DB.prepare(SETTINGS_QUERIES.get).bind(key).first()
    return jsonResponse({ key, value: result?.value ?? '' })
  } catch (err) {
    console.error('[Settings] GET error:', err)
    return errorResponse('Failed to get setting', 500)
  }
}

async function handleSetSetting(request: Request, env: Env, key: string): Promise<Response> {
  const validation = await validateBody(settingsSchema)(request)
  if (validation.error) return validation.error
  
  const { value } = validation.data
  
  try {
    const result = await env.DB.prepare(SETTINGS_QUERIES.set).bind(key, value).run()
    
    if (!result.success) {
      return errorResponse('Failed to set setting', 500)
    }
    
    return jsonResponse({ key, value })
  } catch (err) {
    console.error('[Settings] PUT error:', err)
    return errorResponse('Failed to set setting', 500)
  }
}