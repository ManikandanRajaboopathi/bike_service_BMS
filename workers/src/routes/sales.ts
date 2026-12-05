// Sales routes

import type { Env } from '../middleware/auth'
import { validateBody, saleSchema } from '../middleware/validation'
import { SALES_QUERIES } from '../db/queries'
import { jsonResponse, errorResponse } from '../utils/helpers'

export async function salesRouter(request: Request, env: Env, _ctx: ExecutionContext): Promise<Response> {
  const url = new URL(request.url)
  const path = url.pathname
  const method = request.method
  
  // GET /api/sales - List all sales
  if (path === '/api/sales' && method === 'GET') {
    return handleGetSales(env)
  }
  
  // DELETE /api/sales/:id - Delete sale
  const deleteMatch = path.match(/^\/api\/sales\/(\d+)$/)
  if (deleteMatch && method === 'DELETE') {
    return handleDeleteSale(env, parseInt(deleteMatch[1]))
  }
  
  return errorResponse('Not found', 404)
}

async function handleGetSales(env: Env): Promise<Response> {
  try {
    const result = await env.DB.prepare(SALES_QUERIES.getAll).all()
    const sales = result.results || []
    
    const formatted = sales.map((sale: any) => ({
      id: sale.id,
      bikeId: sale.bike_id,
      bikeName: String(sale.bike_name ?? ''),
      bikeNumber: String(sale.bike_number ?? ''),
      buyerName: String(sale.buyer_name ?? ''),
      buyerPhone: String(sale.buyer_phone ?? ''),
      buyerAddress: String(sale.buyer_address ?? ''),
      buyerAadhaar: String(sale.buyer_aadhaar ?? ''),
      buyerPhoto: String(sale.buyer_photo ?? ''),
      salePrice: String(sale.sale_price ?? ''),
      saleDate: String(sale.sale_date ?? ''),
      paymentMode: String(sale.payment_mode ?? 'cash'),
      saleFinanceCompany: String(sale.sale_finance_company ?? ''),
      saleDownPayment: String(sale.sale_down_payment ?? ''),
      saleLoanAmount: String(sale.sale_loan_amount ?? ''),
      saleBankName: String(sale.sale_bank_name ?? ''),
      saleTxnRef: String(sale.sale_txn_ref ?? ''),
      notes: String(sale.notes ?? ''),
    }))
    
    return jsonResponse(formatted)
  } catch (err) {
    console.error('[Sales] GET error:', err)
    return errorResponse('Failed to fetch sales', 500)
  }
}

async function handleDeleteSale(env: Env, id: number): Promise<Response> {
  try {
    const result = await env.DB.prepare(SALES_QUERIES.delete).bind(id).run()
    
    if (!result.success || result.meta.changes === 0) {
      return errorResponse('Sale not found', 404)
    }
    
    return jsonResponse({ success: true })
  } catch (err) {
    console.error('[Sales] DELETE error:', err)
    return errorResponse('Failed to delete sale', 500)
  }
}