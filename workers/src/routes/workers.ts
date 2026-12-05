// Workers routes

import type { Env } from '../middleware/auth'
import { validateBody, workerSchema, workerUpdateSchema } from '../middleware/validation'
import { WORKERS_QUERIES } from '../db/queries'
import { jsonResponse, errorResponse } from '../utils/helpers'

export async function workersRouter(request: Request, env: Env, _ctx: ExecutionContext): Promise<Response> {
  const url = new URL(request.url)
  const path = url.pathname
  const method = request.method
  
  // GET /api/workers - List all workers
  if (path === '/api/workers' && method === 'GET') {
    return handleGetWorkers(env)
  }
  
  // POST /api/workers - Create worker
  if (path === '/api/workers' && method === 'POST') {
    return handleCreateWorker(request, env)
  }
  
  // PUT /api/workers/:id - Update worker
  const updateMatch = path.match(/^\/api\/workers\/(\d+)$/)
  if (updateMatch && method === 'PUT') {
    return handleUpdateWorker(request, env, parseInt(updateMatch[1]))
  }
  
  // DELETE /api/workers/:id - Delete worker
  const deleteMatch = path.match(/^\/api\/workers\/(\d+)$/)
  if (deleteMatch && method === 'DELETE') {
    return handleDeleteWorker(env, parseInt(deleteMatch[1]))
  }
  
  return errorResponse('Not found', 404)
}

async function handleGetWorkers(env: Env): Promise<Response> {
  try {
    const result = await env.DB.prepare(WORKERS_QUERIES.getAll).all()
    const workers = result.results || []
    
    const formatted = workers.map((w: any) => ({
      id: w.id,
      name: String(w.name ?? ''),
      role: String(w.role ?? 'Sales'),
      phone: String(w.phone ?? ''),
      address: String(w.address ?? ''),
      aadhaar: String(w.aadhaar ?? ''),
      joiningDate: String(w.joining_date ?? ''),
      salaryType: String(w.salary_type ?? 'monthly'),
      baseSalary: String(w.base_salary ?? '0'),
      dailyBatta: String(w.daily_batta ?? '0'),
      advanceAmount: String(w.advance_amount ?? '0'),
      status: String(w.status ?? 'active'),
      notes: String(w.notes ?? ''),
    }))
    
    return jsonResponse(formatted)
  } catch (err) {
    console.error('[Workers] GET error:', err)
    return errorResponse('Failed to fetch workers', 500)
  }
}

async function handleCreateWorker(request: Request, env: Env): Promise<Response> {
  const validation = await validateBody(workerSchema)(request)
  if (validation.error) return validation.error
  
  const w = validation.data
  
  try {
    const result = await env.DB.prepare(WORKERS_QUERIES.insert)
      .bind(
        w.name, w.role, w.phone, w.address, w.aadhaar, w.joiningDate,
        w.salaryType, w.baseSalary, w.dailyBatta, w.advanceAmount, w.status, w.notes
      )
      .run()
    
    if (!result.success) {
      return errorResponse('Failed to create worker', 500)
    }
    
    return jsonResponse({ id: result.meta.last_row_id, ...w }, 201)
  } catch (err) {
    console.error('[Workers] POST error:', err)
    return errorResponse('Failed to create worker', 500)
  }
}

async function handleUpdateWorker(request: Request, env: Env, id: number): Promise<Response> {
  const validation = await validateBody(workerUpdateSchema)(request)
  if (validation.error) return validation.error
  
  const w = validation.data
  
  try {
    const result = await env.DB.prepare(WORKERS_QUERIES.update)
      .bind(
        w.name, w.role, w.phone, w.address, w.aadhaar, w.joiningDate,
        w.salaryType, w.baseSalary, w.dailyBatta, w.advanceAmount, w.status, w.notes, id
      )
      .run()
    
    if (!result.success || result.meta.changes === 0) {
      return errorResponse('Worker not found', 404)
    }
    
    return jsonResponse({ id, ...w })
  } catch (err) {
    console.error('[Workers] PUT error:', err)
    return errorResponse('Failed to update worker', 500)
  }
}

async function handleDeleteWorker(env: Env, id: number): Promise<Response> {
  try {
    // Delete worker and their attendance records
    await env.DB.batch([
      env.DB.prepare(WORKERS_QUERIES.deleteAttendance).bind(id),
      env.DB.prepare(WORKERS_QUERIES.delete).bind(id)
    ])
    
    return jsonResponse({ success: true })
  } catch (err) {
    console.error('[Workers] DELETE error:', err)
    return errorResponse('Failed to delete worker', 500)
  }
}