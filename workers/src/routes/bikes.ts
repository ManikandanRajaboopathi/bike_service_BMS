// Bikes routes

import type { Env } from '../middleware/auth'
import { validateBody, validateQuery, bikeSchema, bikeUpdateSchema, bikeStatusSchema, bikeSellSchema } from '../middleware/validation'
import { BIKES_QUERIES, SALES_QUERIES } from '../db/queries'
import { syncAllBikeExpenses, sanitizeBikeInput } from '../db/helpers'
import { jsonResponse, errorResponse } from '../utils/helpers'

export async function bikesRouter(request: Request, env: Env, _ctx: ExecutionContext): Promise<Response> {
  const url = new URL(request.url)
  const path = url.pathname
  const method = request.method
  
  // GET /api/bikes - List all bikes
  if (path === '/api/bikes' && method === 'GET') {
    return handleGetBikes(env)
  }
  
  // POST /api/bikes - Create bike
  if (path === '/api/bikes' && method === 'POST') {
    return handleCreateBike(request, env)
  }
  
  // PUT /api/bikes/:id - Update bike
  const updateMatch = path.match(/^\/api\/bikes\/(\d+)$/)
  if (updateMatch && method === 'PUT') {
    return handleUpdateBike(request, env, parseInt(updateMatch[1]))
  }
  
  // PATCH /api/bikes/:id/status - Update bike status
  const statusMatch = path.match(/^\/api\/bikes\/(\d+)\/status$/)
  if (statusMatch && method === 'PATCH') {
    return handleUpdateBikeStatus(request, env, parseInt(statusMatch[1]))
  }
  
  // POST /api/bikes/:id/sell - Sell bike
  const sellMatch = path.match(/^\/api\/bikes\/(\d+)\/sell$/)
  if (sellMatch && method === 'POST') {
    return handleSellBike(request, env, parseInt(sellMatch[1]))
  }
  
  // DELETE /api/bikes/:id - Delete bike
  const deleteMatch = path.match(/^\/api\/bikes\/(\d+)$/)
  if (deleteMatch && method === 'DELETE') {
    return handleDeleteBike(env, parseInt(deleteMatch[1]))
  }
  
  return errorResponse('Not found', 404)
}

async function handleGetBikes(env: Env): Promise<Response> {
  try {
    // Sync expenses first (matches Electron behavior)
    await syncAllBikeExpenses(env.DB)
    
    const bikesResult = await env.DB.prepare(BIKES_QUERIES.getAll).all()
    const bikes = bikesResult.results || []
    
    // Fetch expenses for computing expense amounts (same as Electron)
    const expResult = await env.DB.prepare(BIKES_QUERIES.getExpensesForSync).all()
    const expRows = expResult.results || []
    
    const bikesWithExpenses = bikes.map((bike: any) => {
      const bikeNo = String(bike.bike_number ?? '')
      const bikeName = String(bike.bike_name ?? '')
      
      let totalExpense = 0
      let hasMatch = false
      
      for (const er of expRows) {
        if (isExpenseForBikeMatching({ bike_name: bikeName, bike_number: bikeNo }, er)) {
          totalExpense += parseFloat(er.amount) || 0
          hasMatch = true
        }
      }
      
      const computedExp = hasMatch && totalExpense > 0
        ? String(totalExpense)
        : String(bike.expense_amount ?? '')
      
      return {
        id: bike.id,
        bikeName: bikeName,
        bikeNumber: bikeNo,
        engineNumber: String(bike.engine_number ?? ''),
        chassisNumber: String(bike.chassis_number ?? ''),
        modelYear: String(bike.model_year ?? ''),
        brand: String(bike.brand ?? ''),
        color: String(bike.color ?? ''),
        ownerCount: String(bike.owner_count ?? '1'),
        fineAmount: String(bike.fine_amount ?? ''),
        fineDetails: String(bike.fine_details ?? ''),
        financeStatus: String(bike.finance_status ?? 'no'),
        financeName: String(bike.finance_name ?? ''),
        financeAmount: String(bike.finance_amount ?? ''),
        purchasePrice: String(bike.purchase_price ?? ''),
        expenseAmount: computedExp,
        sellingPrice: String(bike.selling_price ?? ''),
        condition: String(bike.condition ?? 'good'),
        kmReading: String(bike.km_reading ?? ''),
        insuranceExpiry: String(bike.insurance_expiry ?? ''),
        rcStatus: String(bike.rc_status ?? 'available'),
        yardName: String(bike.yard_name ?? ''),
        notes: String(bike.notes ?? ''),
        status: String((bike.status && String(bike.status).trim()) ? bike.status : 'available'),
        sellerName: String(bike.seller_name ?? ''),
        sellerPhone: String(bike.seller_phone ?? ''),
        sellerAddress: String(bike.seller_address ?? ''),
        sellerAadhaar: String(bike.seller_aadhaar ?? ''),
        purchaseDate: String(bike.purchase_date ?? ''),
        buyerName: String(bike.buyer_name ?? ''),
        buyerPhone: String(bike.buyer_phone ?? ''),
        buyerAddress: String(bike.buyer_address ?? ''),
        buyerAadhaar: String(bike.buyer_aadhaar ?? ''),
        buyerPhoto: String(bike.buyer_photo ?? ''),
        saleDate: String(bike.sale_date ?? ''),
        finalSalePrice: String(bike.final_sale_price ?? ''),
        paymentMode: String(bike.payment_mode ?? 'cash'),
        saleFinanceCompany: String(bike.sale_finance_company ?? ''),
        saleDownPayment: String(bike.sale_down_payment ?? ''),
        saleLoanAmount: String(bike.sale_loan_amount ?? ''),
        saleBankName: String(bike.sale_bank_name ?? ''),
        saleTxnRef: String(bike.sale_txn_ref ?? ''),
        imageFront: String(bike.image_front ?? ''),
        imageBack: String(bike.image_back ?? ''),
        imageLeft: String(bike.image_left ?? ''),
        imageRight: String(bike.image_right ?? ''),
      }
    })
    
    return jsonResponse(bikesWithExpenses)
  } catch (err) {
    console.error('[Bikes] GET error:', err)
    return errorResponse('Failed to fetch bikes', 500)
  }
}

// Helper function matching Electron's isExpenseForBike
function isExpenseForBikeMatching(bike: { bike_name: string; bike_number: string }, expense: { amount: string; bike_number: string; title: string; notes: string; vendor_name: string }): boolean {
  const bNo = String(bike.bike_number ?? '').trim()
  const bName = String(bike.bike_name ?? '').trim()

  const expNo = String(expense.bike_number ?? '').trim()
  const expTitle = String(expense.title ?? '').trim()
  const expNotes = String(expense.notes ?? '').trim()
  const expVendor = String(expense.vendor_name ?? '').trim()

  // 1. Direct match on registration number
  if (expNo && isBikeNumberMatch(bNo, expNo)) {
    return true
  }

  // 2. Exact clean number match
  const cleanBNo = bNo.replace(/[^a-zA-Z0-9]/g, '').toLowerCase()
  const cleanExpNo = expNo.replace(/[^a-zA-Z0-9]/g, '').toLowerCase()
  if (cleanBNo && cleanExpNo && cleanBNo === cleanExpNo) {
    return true
  }

  // 3. Fallback search in title, notes, vendor text
  const fullText = `${expTitle} ${expNotes} ${expVendor} ${expNo}`.toLowerCase().replace(/[^a-zA-Z0-9]/g, '')
  if (cleanBNo && cleanBNo.length >= 4 && fullText.includes(cleanBNo)) {
    return true
  }

  const cleanBName = bName.toLowerCase().replace(/[^a-zA-Z0-9]/g, '')
  if (cleanBName && cleanBName.length >= 3 && fullText.includes(cleanBName)) {
    return true
  }

  return false
}

function isBikeNumberMatch(num1: string, num2: string): boolean {
  const c1 = num1.trim().replace(/[^a-zA-Z0-9]/g, '').toLowerCase()
  const c2 = num2.trim().replace(/[^a-zA-Z0-9]/g, '').toLowerCase()
  if (!c1 || !c2) return false
  if (c1 === c2) return true
  if (c1.length >= 4 && c2.length >= 4) {
    if (c1.endsWith(c2) || c2.endsWith(c1)) return true
  }
  return false
}

async function handleCreateBike(request: Request, env: Env): Promise<Response> {
  const validation = await validateBody(bikeSchema)(request)
  if (validation.error) return validation.error
  
  const bike = sanitizeBikeInput(validation.data)
  
  try {
    const result = await env.DB.prepare(BIKES_QUERIES.insert)
      .bind(
        bike.bikeName, bike.bikeNumber, bike.engineNumber, bike.chassisNumber, bike.modelYear,
        bike.brand, bike.color, bike.ownerCount, bike.fineAmount, bike.fineDetails, bike.financeStatus,
        bike.financeName, bike.financeAmount, bike.purchasePrice, bike.expenseAmount, bike.sellingPrice,
        bike.condition, bike.kmReading, bike.insuranceExpiry, bike.rcStatus, bike.yardName, bike.notes, bike.status,
        bike.sellerName, bike.sellerPhone, bike.sellerAddress, bike.sellerAadhaar, bike.purchaseDate,
        bike.buyerName, bike.buyerPhone, bike.buyerAddress, bike.buyerAadhaar, bike.buyerPhoto,
        bike.saleDate, bike.finalSalePrice, bike.paymentMode, bike.saleFinanceCompany,
        bike.saleDownPayment, bike.saleLoanAmount, bike.saleBankName, bike.saleTxnRef,
        bike.imageFront, bike.imageBack, bike.imageLeft, bike.imageRight
      )
      .run()
    
    if (!result.success) {
      return errorResponse('Failed to create bike', 500)
    }
    
    const id = result.meta.last_row_id as number
    
    // Sync expenses after adding bike
    await syncAllBikeExpenses(env.DB)
    
    return jsonResponse({ id, ...bike }, 201)
  } catch (err) {
    console.error('[Bikes] POST error:', err)
    return errorResponse('Failed to create bike', 500)
  }
}

async function handleUpdateBike(request: Request, env: Env, id: number): Promise<Response> {
  const validation = await validateBody(bikeUpdateSchema)(request)
  if (validation.error) return validation.error
  
  const bike = sanitizeBikeInput({ ...validation.data, id })
  
  try {
    const result = await env.DB.prepare(BIKES_QUERIES.update)
      .bind(
        bike.bikeName, bike.bikeNumber, bike.engineNumber, bike.chassisNumber, bike.modelYear,
        bike.brand, bike.color, bike.ownerCount, bike.fineAmount, bike.fineDetails, bike.financeStatus,
        bike.financeName, bike.financeAmount, bike.purchasePrice, bike.expenseAmount, bike.sellingPrice,
        bike.condition, bike.kmReading, bike.insuranceExpiry, bike.rcStatus, bike.yardName, bike.notes, bike.status,
        bike.sellerName, bike.sellerPhone, bike.sellerAddress, bike.sellerAadhaar, bike.purchaseDate,
        bike.buyerName, bike.buyerPhone, bike.buyerAddress, bike.buyerAadhaar, bike.buyerPhoto,
        bike.saleDate, bike.finalSalePrice, bike.paymentMode, bike.saleFinanceCompany,
        bike.saleDownPayment, bike.saleLoanAmount, bike.saleBankName, bike.saleTxnRef,
        bike.imageFront, bike.imageBack, bike.imageLeft, bike.imageRight,
        id
      )
      .run()
    
    if (!result.success || result.meta.changes === 0) {
      return errorResponse('Bike not found', 404)
    }
    
    // Sync expenses after updating bike
    await syncAllBikeExpenses(env.DB)
    
    return jsonResponse({ id, ...bike })
  } catch (err) {
    console.error('[Bikes] PUT error:', err)
    return errorResponse('Failed to update bike', 500)
  }
}

async function handleUpdateBikeStatus(request: Request, env: Env, id: number): Promise<Response> {
  const validation = await validateBody(bikeStatusSchema)(request)
  if (validation.error) return validation.error
  
  const { status } = validation.data
  
  try {
    const result = await env.DB.prepare(BIKES_QUERIES.updateStatus).bind(status, id).run()
    
    if (!result.success || result.meta.changes === 0) {
      return errorResponse('Bike not found', 404)
    }
    
    return jsonResponse({ id, status })
  } catch (err) {
    console.error('[Bikes] PATCH status error:', err)
    return errorResponse('Failed to update bike status', 500)
  }
}

async function handleSellBike(request: Request, env: Env, bikeId: number): Promise<Response> {
  const validation = await validateBody(bikeSellSchema)(request)
  if (validation.error) return validation.error
  
  const sale = validation.data
  
  try {
    // Use transaction for atomicity
    const txnResults = await env.DB.batch([
      env.DB.prepare(SALES_QUERIES.insert).bind(
        sale.bikeId, sale.bikeName, sale.bikeNumber, sale.buyerName, sale.buyerPhone,
        sale.buyerAddress, sale.buyerAadhaar, sale.buyerPhoto, sale.salePrice, sale.saleDate,
        sale.paymentMode, sale.saleFinanceCompany, sale.saleDownPayment, sale.saleLoanAmount,
        sale.saleBankName, sale.saleTxnRef, sale.notes
      ),
      env.DB.prepare(BIKES_QUERIES.update).bind(
        // We need to update the bike with sale info
        // Get current bike first
        ...(await getBikeForUpdate(env.DB, sale.bikeId)).values,
        sale.bikeId
      )
    ])
    
    // Better approach: get bike, update it, insert sale
    const bikeResult = await env.DB.prepare('SELECT * FROM bikes WHERE id = ?').bind(sale.bikeId).first()
    if (!bikeResult) {
      return errorResponse('Bike not found', 404)
    }
    
    // Update bike with sale info
    const updateResult = await env.DB.prepare(`
      UPDATE bikes SET
        status = 'sold',
        buyer_name = ?,
        buyer_phone = ?,
        buyer_address = ?,
        buyer_aadhaar = ?,
        buyer_photo = ?,
        sale_date = ?,
        final_sale_price = ?,
        payment_mode = ?,
        sale_finance_company = ?,
        sale_down_payment = ?,
        sale_loan_amount = ?,
        sale_bank_name = ?,
        sale_txn_ref = ?
      WHERE id = ?
    `).bind(
      sale.buyerName, sale.buyerPhone, sale.buyerAddress, sale.buyerAadhaar,
      sale.buyerPhoto, sale.saleDate, sale.salePrice, sale.paymentMode,
      sale.saleFinanceCompany, sale.saleDownPayment, sale.saleLoanAmount,
      sale.saleBankName, sale.saleTxnRef, sale.bikeId
    ).run()
    
    if (!updateResult.success || updateResult.meta.changes === 0) {
      return errorResponse('Failed to update bike', 500)
    }
    
    // Insert sale record
    const saleResult = await env.DB.prepare(SALES_QUERIES.insert)
      .bind(
        sale.bikeId, sale.bikeName, sale.bikeNumber, sale.buyerName, sale.buyerPhone,
        sale.buyerAddress, sale.buyerAadhaar, sale.buyerPhoto, sale.salePrice, sale.saleDate,
        sale.paymentMode, sale.saleFinanceCompany, sale.saleDownPayment, sale.saleLoanAmount,
        sale.saleBankName, sale.saleTxnRef, sale.notes
      )
      .run()
    
    if (!saleResult.success) {
      return errorResponse('Failed to create sale record', 500)
    }
    
    const saleId = saleResult.meta.last_row_id as number
    
    return jsonResponse({ 
      id: saleId, 
      ...sale,
      bikeId: sale.bikeId 
    }, 201)
  } catch (err) {
    console.error('[Bikes] Sell error:', err)
    return errorResponse('Failed to sell bike', 500)
  }
}

async function getBikeForUpdate(db: any, bikeId: number) {
  const bike = await db.prepare('SELECT * FROM bikes WHERE id = ?').bind(bikeId).first()
  return bike
}

async function handleDeleteBike(env: Env, id: number): Promise<Response> {
  try {
    const result = await env.DB.prepare(BIKES_QUERIES.delete).bind(id).run()
    
    if (!result.success || result.meta.changes === 0) {
      return errorResponse('Bike not found', 404)
    }
    
    // Sync expenses after deleting bike
    await syncAllBikeExpenses(env.DB)
    
    return jsonResponse({ success: true })
  } catch (err) {
    console.error('[Bikes] DELETE error:', err)
    return errorResponse('Failed to delete bike', 500)
  }
}