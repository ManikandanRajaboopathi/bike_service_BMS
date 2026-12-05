// Helper utilities

export function jsonResponse<T>(data: T, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

export function errorResponse(message: string, status = 400): Response {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

export function successResponse(message: string, data?: any): Response {
  return new Response(JSON.stringify({ success: true, message, ...data }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  })
}

export async function parseMultipartFormData(request: Request): Promise<{
  fields: Record<string, string>
  files: Record<string, File>
}> {
  const contentType = request.headers.get('Content-Type')
  if (!contentType || !contentType.includes('multipart/form-data')) {
    throw new Error('Not a multipart form data request')
  }
  
  const formData = await request.formData()
  const fields: Record<string, string> = {}
  const files: Record<string, File> = {}
  
  for (const [key, value] of formData.entries()) {
    if (value instanceof File) {
      files[key] = value
    } else {
      fields[key] = value
    }
  }
  
  return { fields, files }
}

// Generate a unique ID
export function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
}

// Format date for database
export function formatDate(date: Date = new Date()): string {
  return date.toISOString().split('T')[0]
}

// Parse numeric string safely
export function parseNumber(value: string | number | undefined, defaultValue = 0): number {
  if (value === undefined || value === '') return defaultValue
  const num = typeof value === 'string' ? parseFloat(value) : value
  return isNaN(num) ? defaultValue : num
}

// Calculate profit/loss for a bike
export function calculateBikeProfit(bike: {
  purchasePrice: string
  expenseAmount: string
  finalSalePrice: string
  status: string
}): number {
  if (bike.status !== 'sold') return 0
  const purchase = parseNumber(bike.purchasePrice)
  const expenses = parseNumber(bike.expenseAmount)
  const sale = parseNumber(bike.finalSalePrice)
  return sale - purchase - expenses
}