// Yards routes

import type { Env } from '../middleware/auth'
import { validateBody, validateQuery, yardSchema, yardUpdateSchema } from '../middleware/validation'
import { YARDS_QUERIES } from '../db/queries'
import { jsonResponse, errorResponse } from '../utils/helpers'

export async function yardsRouter(request: Request, env: Env, _ctx: ExecutionContext): Promise<Response> {
  const url = new URL(request.url)
  const path = url.pathname
  const method = request.method
  
  // GET /api/yards - List all yards
  if (path === '/api/yards' && method === 'GET') {
    return handleGetYards(env)
  }
  
  // POST /api/yards - Create yard
  if (path === '/api/yards' && method === 'POST') {
    return handleCreateYard(request, env)
  }
  
  // PUT /api/yards/:id - Update yard
  const updateMatch = path.match(/^\/api\/yards\/(\d+)$/)
  if (updateMatch && method === 'PUT') {
    return handleUpdateYard(request, env, parseInt(updateMatch[1]))
  }
  
  // DELETE /api/yards/:id - Delete yard
  const deleteMatch = path.match(/^\/api\/yards\/(\d+)$/)
  if (deleteMatch && method === 'DELETE') {
    return handleDeleteYard(env, parseInt(deleteMatch[1]))
  }
  
  return errorResponse('Not found', 404)
}

async function handleGetYards(env: Env): Promise<Response> {
  try {
    const yardsResult = await env.DB.prepare(YARDS_QUERIES.getAll).all()
    const yards = yardsResult.results || []
    
    // Add registered/pending counts for each yard
    const yardsWithCounts = await Promise.all(
      yards.map(async (yard: any) => {
        const countResult = await env.DB.prepare(YARDS_QUERIES.getRegisteredCount).bind(yard.yard_name).first()
        const registeredCount = (countResult as any)?.cnt || 0
        const totalBikes = yard.total_bikes || 0
        const pendingCount = Math.max(0, totalBikes - registeredCount)
        
        return {
          ...yard,
          registered_bikes: registeredCount,
          pending_bikes: pendingCount,
        }
      })
    )
    
    return jsonResponse(yardsWithCounts)
  } catch (err) {
    console.error('[Yards] GET error:', err)
    return errorResponse('Failed to fetch yards', 500)
  }
}

async function handleCreateYard(request: Request, env: Env): Promise<Response> {
  const validation = await validateBody(yardSchema)(request)
  if (validation.error) return validation.error
  
  const { yardName, phone, address, email, totalBikes, notes } = validation.data
  
  try {
    const result = await env.DB.prepare(YARDS_QUERIES.insert)
      .bind(yardName, phone, address, email || '', totalBikes, notes || '')
      .run()
    
    if (!result.success) {
      return errorResponse('Failed to create yard', 500)
    }
    
    return jsonResponse({
      id: result.meta.last_row_id,
      yardName,
      phone,
      address,
      email: email || '',
      totalBikes,
      notes: notes || '',
    }, 201)
  } catch (err) {
    console.error('[Yards] POST error:', err)
    return errorResponse('Failed to create yard', 500)
  }
}

async function handleUpdateYard(request: Request, env: Env, id: number): Promise<Response> {
  const validation = await validateBody(yardUpdateSchema)(request)
  if (validation.error) return validation.error
  
  const { yardName, phone, address, email, totalBikes, notes } = validation.data
  
  try {
    const result = await env.DB.prepare(YARDS_QUERIES.update)
      .bind(yardName, phone, address, email || '', totalBikes, notes || '', id)
      .run()
    
    if (!result.success || result.meta.changes === 0) {
      return errorResponse('Yard not found', 404)
    }
    
    return jsonResponse({
      id,
      yardName,
      phone,
      address,
      email: email || '',
      totalBikes,
      notes: notes || '',
    })
  } catch (err) {
    console.error('[Yards] PUT error:', err)
    return errorResponse('Failed to update yard', 500)
  }
}

async function handleDeleteYard(env: Env, id: number): Promise<Response> {
  try {
    const result = await env.DB.prepare(YARDS_QUERIES.delete).bind(id).run()
    
    if (!result.success || result.meta.changes === 0) {
      return errorResponse('Yard not found', 404)
    }
    
    return jsonResponse({ success: true })
  } catch (err) {
    console.error('[Yards] DELETE error:', err)
    return errorResponse('Failed to delete yard', 500)
  }
}