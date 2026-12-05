// Backup/Restore routes

import type { Env } from '../middleware/auth'
import { BACKUP_QUERIES } from '../db/queries'
import { jsonResponse, errorResponse } from '../utils/helpers'

export async function backupRouter(request: Request, env: Env, _ctx: ExecutionContext): Promise<Response> {
  const url = new URL(request.url)
  const path = url.pathname
  const method = request.method
  
  // GET /api/backup - Export database
  if (path === '/api/backup' && method === 'GET') {
    return handleBackup(env)
  }
  
  // POST /api/restore - Import database
  if (path === '/api/restore' && method === 'POST') {
    return handleRestore(request, env)
  }
  
  return errorResponse('Not found', 404)
}

async function handleBackup(env: Env): Promise<Response> {
  try {
    const [yards, bikes, sales, workers, attendance, expenses] = await Promise.all([
      env.DB.prepare(BACKUP_QUERIES.getYards).all(),
      env.DB.prepare(BACKUP_QUERIES.getBikes).all(),
      env.DB.prepare(BACKUP_QUERIES.getSales).all(),
      env.DB.prepare(BACKUP_QUERIES.getWorkers).all(),
      env.DB.prepare(BACKUP_QUERIES.getAttendance).all(),
      env.DB.prepare(BACKUP_QUERIES.getExpenses).all(),
    ])
    
    const data = {
      version: 1,
      exportedAt: new Date().toISOString(),
      appName: 'Sri Natchiyar Bikes Management',
      yards: yards.results || [],
      bikes: bikes.results || [],
      sales: sales.results || [],
      workers: workers.results || [],
      attendance: attendance.results || [],
      expenses: expenses.results || [],
    }
    
    return jsonResponse(data)
  } catch (err) {
    console.error('[Backup] GET error:', err)
    return errorResponse('Failed to create backup', 500)
  }
}

async function handleRestore(request: Request, env: Env): Promise<Response> {
  try {
    const body = await request.json()
    
    if (!body || typeof body !== 'object') {
      return errorResponse('Invalid backup data', 400)
    }
    
    // Validate backup structure
    const requiredTables = ['yards', 'bikes', 'sales', 'workers', 'attendance', 'expenses']
    for (const table of requiredTables) {
      if (!Array.isArray(body[table])) {
        return errorResponse(`Missing or invalid ${table} in backup`, 400)
      }
    }
    
    // Run restore in a transaction
    const statements: any[] = []
    
    // 1. Yards
    if (body.yards.length > 0) {
      statements.push(env.DB.prepare('DELETE FROM yards'))
      const insertYard = env.DB.prepare(`
        INSERT INTO yards (id, yard_name, phone, address, email, total_bikes, notes)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `)
      for (const r of body.yards) {
        statements.push(insertYard.bind(
          r.id, r.yard_name ?? r.yardName ?? '', r.phone ?? '', r.address ?? '',
          r.email ?? '', Number(r.total_bikes ?? r.totalBikes ?? 0), r.notes ?? ''
        ))
      }
    }
    
    // 2. Bikes
    if (body.bikes.length > 0) {
      statements.push(env.DB.prepare('DELETE FROM bikes'))
      const insertBike = env.DB.prepare(`
        INSERT INTO bikes (
          id, bike_name, bike_number, engine_number, chassis_number, model_year, brand, color,
          owner_count, fine_amount, fine_details, finance_status, finance_name, finance_amount,
          purchase_price, selling_price, expense_amount, condition, km_reading, insurance_expiry,
          rc_status, yard_name, notes, image_front, image_back, image_left, image_right,
          seller_name, seller_phone, seller_address, seller_aadhaar, purchase_date, status,
          buyer_name, buyer_phone, buyer_address, buyer_aadhaar, buyer_photo, sale_date,
          final_sale_price, payment_mode, sale_finance_company, sale_down_payment,
          sale_loan_amount, sale_bank_name, sale_txn_ref
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      for (const r of body.bikes) {
        statements.push(insertBike.bind(
          r.id,
          r.bike_name ?? r.bikeName ?? '',
          r.bike_number ?? r.bikeNumber ?? '',
          r.engine_number ?? r.engineNumber ?? '',
          r.chassis_number ?? r.chassisNumber ?? r.frame_number ?? r.frameNumber ?? '',
          r.model_year ?? r.modelYear ?? '',
          r.brand ?? '',
          r.color ?? '',
          String(r.owner_count ?? r.ownerCount ?? '1'),
          String(r.fine_amount ?? r.fineAmount ?? ''),
          r.fine_details ?? r.fineDetails ?? '',
          r.finance_status ?? r.financeStatus ?? 'no',
          r.finance_name ?? r.financeName ?? '',
          String(r.finance_amount ?? r.financeAmount ?? ''),
          String(r.purchase_price ?? r.purchasePrice ?? '0'),
          String(r.selling_price ?? r.sellingPrice ?? r.sale_price ?? r.salePrice ?? '0'),
          String(r.expense_amount ?? r.expenseAmount ?? r.total_expenses ?? r.totalExpenses ?? ''),
          r.condition ?? 'good',
          String(r.km_reading ?? r.kmReading ?? ''),
          r.insurance_expiry ?? r.insuranceExpiry ?? r.insurance_status ?? r.insuranceStatus ?? '',
          r.rc_status ?? r.rcStatus ?? 'available',
          r.yard_name ?? r.yardName ?? '',
          r.notes ?? '',
          r.image_front ?? r.imageFront ?? (Array.isArray(r.images) ? r.images[0] ?? '' : ''),
          r.image_back ?? r.imageBack ?? (Array.isArray(r.images) ? r.images[1] ?? '' : ''),
          r.image_left ?? r.imageLeft ?? (Array.isArray(r.images) ? r.images[2] ?? '' : ''),
          r.image_right ?? r.imageRight ?? (Array.isArray(r.images) ? r.images[3] ?? '' : ''),
          r.seller_name ?? r.sellerName ?? r.customer_name ?? r.customerName ?? '',
          r.seller_phone ?? r.sellerPhone ?? r.customer_phone ?? r.customerPhone ?? '',
          r.seller_address ?? r.sellerAddress ?? r.customer_address ?? r.customerAddress ?? '',
          r.seller_aadhaar ?? r.sellerAadhaar ?? '',
          r.purchase_date ?? r.purchaseDate ?? '',
          r.status ?? 'available',
          r.buyer_name ?? r.buyerName ?? '',
          r.buyer_phone ?? r.buyerPhone ?? '',
          r.buyer_address ?? r.buyerAddress ?? '',
          r.buyer_aadhaar ?? r.buyerAadhaar ?? '',
          r.buyer_photo ?? r.buyerPhoto ?? '',
          r.sale_date ?? r.saleDate ?? r.sold_date ?? r.soldDate ?? '',
          String(r.final_sale_price ?? r.finalSalePrice ?? r.sale_price ?? r.salePrice ?? ''),
          r.payment_mode ?? r.paymentMode ?? 'cash',
          r.sale_finance_company ?? r.saleFinanceCompany ?? '',
          String(r.sale_down_payment ?? r.saleDownPayment ?? ''),
          String(r.sale_loan_amount ?? r.saleLoanAmount ?? ''),
          r.sale_bank_name ?? r.saleBankName ?? '',
          r.sale_txn_ref ?? r.saleTxnRef ?? ''
        ))
      }
    }
    
    // 3. Sales
    if (body.sales.length > 0) {
      statements.push(env.DB.prepare('DELETE FROM sales'))
      const insertSale = env.DB.prepare(`
        INSERT INTO sales (
          id, bike_id, bike_name, bike_number, buyer_name, buyer_phone, buyer_address,
          buyer_aadhaar, buyer_photo, sale_price, sale_date, payment_mode,
          sale_finance_company, sale_down_payment, sale_loan_amount, sale_bank_name, sale_txn_ref, notes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      for (const r of body.sales) {
        statements.push(insertSale.bind(
          r.id,
          Number(r.bike_id ?? r.bikeId ?? 0),
          r.bike_name ?? r.bikeName ?? '',
          r.bike_number ?? r.bikeNumber ?? '',
          r.buyer_name ?? r.buyerName ?? '',
          r.buyer_phone ?? r.buyerPhone ?? '',
          r.buyer_address ?? r.buyerAddress ?? '',
          r.buyer_aadhaar ?? r.buyerAadhaar ?? '',
          r.buyer_photo ?? r.buyerPhoto ?? '',
          String(r.sale_price ?? r.salePrice ?? '0'),
          r.sale_date ?? r.saleDate ?? '',
          r.payment_mode ?? r.paymentMode ?? 'cash',
          r.sale_finance_company ?? r.saleFinanceCompany ?? '',
          String(r.sale_down_payment ?? r.saleDownPayment ?? ''),
          String(r.sale_loan_amount ?? r.saleLoanAmount ?? ''),
          r.sale_bank_name ?? r.saleBankName ?? '',
          r.sale_txn_ref ?? r.saleTxnRef ?? '',
          r.notes ?? ''
        ))
      }
    }
    
    // 4. Workers
    if (body.workers.length > 0) {
      statements.push(env.DB.prepare('DELETE FROM workers'))
      const insertWorker = env.DB.prepare(`
        INSERT INTO workers (
          id, name, role, phone, address, aadhaar, joining_date, salary_type,
          base_salary, daily_batta, advance_amount, status, notes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      for (const r of body.workers) {
        statements.push(insertWorker.bind(
          r.id,
          r.name ?? '',
          r.role ?? 'Sales',
          r.phone ?? '',
          r.address ?? '',
          r.aadhaar ?? '',
          r.joining_date ?? r.joiningDate ?? '',
          r.salary_type ?? r.salaryType ?? 'monthly',
          String(r.base_salary ?? r.baseSalary ?? '0'),
          String(r.daily_batta ?? r.dailyBatta ?? '0'),
          String(r.advance_amount ?? r.advanceAmount ?? '0'),
          r.status ?? 'active',
          r.notes ?? ''
        ))
      }
    }
    
    // 5. Attendance
    if (body.attendance.length > 0) {
      statements.push(env.DB.prepare('DELETE FROM attendance'))
      const insertAtt = env.DB.prepare(`
        INSERT INTO attendance (id, worker_id, date, status, notes)
        VALUES (?, ?, ?, ?, ?)
      `)
      for (const r of body.attendance) {
        statements.push(insertAtt.bind(
          r.id,
          Number(r.worker_id ?? r.workerId ?? 0),
          r.date ?? '',
          r.status ?? 'present',
          r.notes ?? ''
        ))
      }
    }
    
    // 6. Expenses
    if (body.expenses.length > 0) {
      statements.push(env.DB.prepare('DELETE FROM expenses'))
      const insertExp = env.DB.prepare(`
        INSERT INTO expenses (
          id, title, category, amount, date, payment_mode, vendor_name, bike_number, notes, receipt_image
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      for (const r of body.expenses) {
        statements.push(insertExp.bind(
          r.id,
          r.title ?? '',
          r.category ?? 'Others',
          String(r.amount ?? '0'),
          r.date ?? '',
          r.payment_mode ?? r.paymentMode ?? 'cash',
          r.vendor_name ?? r.vendorName ?? '',
          r.bike_number ?? r.bikeNumber ?? '',
          r.notes ?? '',
          r.receipt_image ?? r.receiptImage ?? ''
        ))
      }
    }
    
    // Execute all statements in batch
    await env.DB.batch(statements)
    
    return jsonResponse({ success: true, message: 'Database restored successfully' })
  } catch (err) {
    console.error('[Restore] POST error:', err)
    return errorResponse('Failed to restore backup', 500)
  }
}