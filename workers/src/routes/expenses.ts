// Expenses routes

import type { Env } from '../middleware/auth'
import { validateBody, expenseSchema, expenseUpdateSchema } from '../middleware/validation'
import { EXPENSES_QUERIES, BIKES_QUERIES } from '../db/queries'
import { syncAllBikeExpenses } from '../db/helpers'
import { jsonResponse, errorResponse } from '../utils/helpers'

export async function expensesRouter(request: Request, env: Env, _ctx: ExecutionContext): Promise<Response> {
  const url = new URL(request.url)
  const path = url.pathname
  const method = request.method
  
  // GET /api/expenses - List all expenses
  if (path === '/api/expenses' && method === 'GET') {
    return handleGetExpenses(env)
  }
  
  // POST /api/expenses - Create expense
  if (path === '/api/expenses' && method === 'POST') {
    return handleCreateExpense(request, env)
  }
  
  // PUT /api/expenses/:id - Update expense
  const updateMatch = path.match(/^\/api\/expenses\/(\d+)$/)
  if (updateMatch && method === 'PUT') {
    return handleUpdateExpense(request, env, parseInt(updateMatch[1]))
  }
  
  // DELETE /api/expenses/:id - Delete expense
  const deleteMatch = path.match(/^\/api\/expenses\/(\d+)$/)
  if (deleteMatch && method === 'DELETE') {
    return handleDeleteExpense(env, parseInt(deleteMatch[1]))
  }
  
  return errorResponse('Not found', 404)
}

async function handleGetExpenses(env: Env): Promise<Response> {
  try {
    const result = await env.DB.prepare(EXPENSES_QUERIES.getAll).all()
    const expenses = result.results || []
    
    const formatted = expenses.map((e: any) => ({
      id: e.id,
      title: String(e.title ?? ''),
      category: String(e.category ?? 'Others'),
      amount: String(e.amount ?? '0'),
      date: String(e.date ?? ''),
      paymentMode: String(e.payment_mode ?? 'cash'),
      vendorName: String(e.vendor_name ?? ''),
      bikeNumber: String(e.bike_number ?? ''),
      notes: String(e.notes ?? ''),
      receiptImage: String(e.receipt_image ?? ''),
    }))
    
    return jsonResponse(formatted)
  } catch (err) {
    console.error('[Expenses] GET error:', err)
    return errorResponse('Failed to fetch expenses', 500)
  }
}

async function handleCreateExpense(request: Request, env: Env): Promise<Response> {
  const validation = await validateBody(expenseSchema)(request)
  if (validation.error) return validation.error
  
  const exp = validation.data
  
  try {
    const result = await env.DB.prepare(EXPENSES_QUERIES.insert)
      .bind(
        exp.title, exp.category, exp.amount, exp.date, exp.paymentMode,
        exp.vendorName, exp.bikeNumber, exp.notes, exp.receiptImage
      )
      .run()
    
    if (!result.success) {
      return errorResponse('Failed to create expense', 500)
    }
    
    // Sync bike expenses after adding expense
    await syncAllBikeExpenses(env.DB)
    
    return jsonResponse({ id: result.meta.last_row_id, ...exp }, 201)
  } catch (err) {
    console.error('[Expenses] POST error:', err)
    return errorResponse('Failed to create expense', 500)
  }
}

async function handleUpdateExpense(request: Request, env: Env, id: number): Promise<Response> {
  const validation = await validateBody(expenseUpdateSchema)(request)
  if (validation.error) return validation.error
  
  const exp = validation.data
  
  try {
    const result = await env.DB.prepare(EXPENSES_QUERIES.update)
      .bind(
        exp.title, exp.category, exp.amount, exp.date, exp.paymentMode,
        exp.vendorName, exp.bikeNumber, exp.notes, exp.receiptImage, id
      )
      .run()
    
    if (!result.success || result.meta.changes === 0) {
      return errorResponse('Expense not found', 404)
    }
    
    // Sync bike expenses after updating expense
    await syncAllBikeExpenses(env.DB)
    
    return jsonResponse({ id, ...exp })
  } catch (err) {
    console.error('[Expenses] PUT error:', err)
    return errorResponse('Failed to update expense', 500)
  }
}

async function handleDeleteExpense(env: Env, id: number): Promise<Response> {
  try {
    const result = await env.DB.prepare(EXPENSES_QUERIES.delete).bind(id).run()
    
    if (!result.success || result.meta.changes === 0) {
      return errorResponse('Expense not found', 404)
    }
    
    // Sync bike expenses after deleting expense
    await syncAllBikeExpenses(env.DB)
    
    return jsonResponse({ success: true })
  } catch (err) {
    console.error('[Expenses] DELETE error:', err)
    return errorResponse('Failed to delete expense', 500)
  }
}