// Attendance routes

import type { Env } from '../middleware/auth'
import { validateBody, validateQuery, attendanceSchema } from '../middleware/validation'
import { ATTENDANCE_QUERIES } from '../db/queries'
import { jsonResponse, errorResponse } from '../utils/helpers'
import { z } from 'zod'

const attendanceQuerySchema = z.object({
  month: z.string().regex(/^\d{4}-\d{2}$/, 'Month must be in YYYY-MM format'),
})

export async function attendanceRouter(request: Request, env: Env, _ctx: ExecutionContext): Promise<Response> {
  const url = new URL(request.url)
  const path = url.pathname
  const method = request.method
  
  // GET /api/attendance?month=YYYY-MM - Get attendance by month
  if (path === '/api/attendance' && method === 'GET') {
    return handleGetAttendance(request, env)
  }
  
  // POST /api/attendance - Mark attendance
  if (path === '/api/attendance' && method === 'POST') {
    return handleMarkAttendance(request, env)
  }
  
  return errorResponse('Not found', 404)
}

async function handleGetAttendance(request: Request, env: Env): Promise<Response> {
  const validation = validateQuery(attendanceQuerySchema)(request)
  if (validation.error) return validation.error
  
  const { month } = validation.data
  
  try {
    const result = await env.DB.prepare(ATTENDANCE_QUERIES.getByMonth).bind(`${month}%`).all()
    const attendance = result.results || []
    
    const formatted = attendance.map((a: any) => ({
      id: a.id,
      workerId: a.worker_id,
      date: String(a.date ?? ''),
      status: String(a.status ?? 'present'),
      notes: String(a.notes ?? ''),
    }))
    
    return jsonResponse(formatted)
  } catch (err) {
    console.error('[Attendance] GET error:', err)
    return errorResponse('Failed to fetch attendance', 500)
  }
}

async function handleMarkAttendance(request: Request, env: Env): Promise<Response> {
  const validation = await validateBody(attendanceSchema)(request)
  if (validation.error) return validation.error
  
  const { workerId, date, status, notes } = validation.data
  
  try {
    const result = await env.DB.prepare(ATTENDANCE_QUERIES.upsert)
      .bind(workerId, date, status, notes || '')
      .run()
    
    if (!result.success) {
      return errorResponse('Failed to mark attendance', 500)
    }
    
    return jsonResponse({ workerId, date, status, notes }, 201)
  } catch (err) {
    console.error('[Attendance] POST error:', err)
    return errorResponse('Failed to mark attendance', 500)
  }
}