// CORS middleware for Workers

export function corsMiddleware(request: Request): Response | null {
  const origin = request.headers.get('Origin')
  const allowedOrigins = [
    'http://localhost:5173',
    'http://localhost:3000',
    'http://127.0.0.1:5173',
    'http://127.0.0.1:3000',
    // Add production domains here
  ]
  
  const isAllowed = !origin || allowedOrigins.includes(origin)
  
  const headers = new Headers()
  if (isAllowed && origin) {
    headers.set('Access-Control-Allow-Origin', origin)
    headers.set('Access-Control-Allow-Credentials', 'true')
  }
  headers.set('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS')
  headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization')
  headers.set('Access-Control-Max-Age', '86400')
  
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers })
  }
  
  return null // Continue
}

export function addCorsHeaders(response: Response, request: Request): Response {
  const origin = request.headers.get('Origin')
  const allowedOrigins = [
    'http://localhost:5173',
    'http://localhost:3000',
    'http://127.0.0.1:5173',
    'http://127.0.0.1:3000',
  ]
  
  const newHeaders = new Headers(response.headers)
  if (origin && allowedOrigins.includes(origin)) {
    newHeaders.set('Access-Control-Allow-Origin', origin)
    newHeaders.set('Access-Control-Allow-Credentials', 'true')
  }
  
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers: newHeaders,
  })
}