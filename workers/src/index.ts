// Main Worker entry point with routing

import { corsMiddleware } from './middleware/cors'
import { authMiddleware, type Env } from './middleware/auth'
import { jsonResponse, errorResponse } from './utils/helpers'
import { yardsRouter } from './routes/yards'
import { bikesRouter } from './routes/bikes'
import { salesRouter } from './routes/sales'
import { workersRouter } from './routes/workers'
import { attendanceRouter } from './routes/attendance'
import { expensesRouter } from './routes/expenses'
import { settingsRouter } from './routes/settings'
import { backupRouter } from './routes/backup'
import { authRouter } from './routes/auth'
import { imagesRouter } from './routes/images'

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    // Handle CORS preflight
    const corsResponse = corsMiddleware(request)
    if (corsResponse) return corsResponse
    
    const url = new URL(request.url)
    const path = url.pathname
    
    try {
      // Auth routes (public)
      if (path.startsWith('/api/auth/')) {
        return authRouter(request, env, ctx)
      }
      
      // Image routes (public for signed URLs)
      if (path.startsWith('/api/images/')) {
        return imagesRouter(request, env, ctx)
      }
      
      // Apply auth middleware for all other API routes
      const authResult = await authMiddleware(request, env)
      if (authResult) {
        if (authResult.response) return authResult.response
        // Attach user to request for downstream use
        ;(request as any).user = authResult.user
      }
      
      // Route to appropriate handler
      if (path.startsWith('/api/yards')) {
        return yardsRouter(request, env, ctx)
      }
      if (path.startsWith('/api/bikes')) {
        return bikesRouter(request, env, ctx)
      }
      if (path.startsWith('/api/sales')) {
        return salesRouter(request, env, ctx)
      }
      if (path.startsWith('/api/workers')) {
        return workersRouter(request, env, ctx)
      }
      if (path.startsWith('/api/attendance')) {
        return attendanceRouter(request, env, ctx)
      }
      if (path.startsWith('/api/expenses')) {
        return expensesRouter(request, env, ctx)
      }
      if (path.startsWith('/api/settings')) {
        return settingsRouter(request, env, ctx)
      }
      if (path.startsWith('/api/backup') || path.startsWith('/api/restore')) {
        return backupRouter(request, env, ctx)
      }
      
      return errorResponse('Not found', 404)
    } catch (err) {
      console.error('[Worker] Unhandled error:', err)
      return errorResponse('Internal server error', 500)
    }
  },
} satisfies ExportedHandler<Env>