// Port of expense matching logic from electron/main.ts

export function isBikeNumberMatch(num1: unknown, num2: unknown): boolean {
  const c1 = String(num1 ?? '').trim().replace(/[^a-zA-Z0-9]/g, '').toLowerCase()
  const c2 = String(num2 ?? '').trim().replace(/[^a-zA-Z0-9]/g, '').toLowerCase()
  if (!c1 || !c2) return false
  if (c1 === c2) return true
  if (c1.length >= 4 && c2.length >= 4) {
    if (c1.endsWith(c2) || c2.endsWith(c1)) return true
  }
  return false
}

export interface BikeForExpenseMatch {
  bike_name: string
  bike_number: string
}

export interface ExpenseForMatch {
  amount: string
  bike_number: string
  title: string
  notes: string
  vendor_name: string
}

export function isExpenseForBike(
  bike: BikeForExpenseMatch,
  expense: ExpenseForMatch
): boolean {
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

  // 3. Fallback search in title, notes, vendor text for registration number or bike name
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

export async function syncAllBikeExpenses(db: D1Database): Promise<void> {
  try {
    const expRows = await db.prepare(EXPENSES_QUERIES.getExpensesForSync).all() as {
      results: Array<{ amount: string; bike_number: string; title: string; notes: string; vendor_name: string }>
    }

    const bikes = await db.prepare(BIKES_QUERIES.getAllForExpenseSync).all() as {
      results: Array<{ id: number; bike_name: string; bike_number: string; expense_amount: string }>
    }

    const expenses = expRows.results || []
    const bikeList = bikes.results || []

    for (const b of bikeList) {
      let total = 0
      let hasMatch = false
      for (const er of expenses) {
        if (isExpenseForBike({ bike_name: b.bike_name, bike_number: b.bike_number }, er)) {
          total += parseFloat(er.amount) || 0
          hasMatch = true
        }
      }
      const newAmount = hasMatch && total > 0 ? String(total) : (b.expense_amount || '')
      if (b.expense_amount !== newAmount) {
        await db.prepare(BIKES_QUERIES.updateExpenseAmount).bind(newAmount, b.id).run()
      }
    }
  } catch (err) {
    console.error('[DB] Failed to sync all bike expenses:', err)
  }
}

export function sanitizeBikeInput(bike: any): Record<string, string> {
  return {
    bikeName: String(bike.bikeName ?? ''),
    bikeNumber: String(bike.bikeNumber ?? ''),
    engineNumber: String(bike.engineNumber ?? ''),
    chassisNumber: String(bike.chassisNumber ?? ''),
    modelYear: String(bike.modelYear ?? ''),
    brand: String(bike.brand ?? ''),
    color: String(bike.color ?? ''),
    ownerCount: String(bike.ownerCount ?? '1'),
    fineAmount: String(bike.fineAmount ?? ''),
    fineDetails: String(bike.fineDetails ?? ''),
    financeStatus: String(bike.financeStatus ?? 'no'),
    financeName: String(bike.financeName ?? ''),
    financeAmount: String(bike.financeAmount ?? ''),
    purchasePrice: String(bike.purchasePrice ?? ''),
    expenseAmount: String(bike.expenseAmount ?? ''),
    sellingPrice: String(bike.sellingPrice ?? ''),
    condition: String(bike.condition ?? 'good'),
    kmReading: String(bike.kmReading ?? ''),
    insuranceExpiry: String(bike.insuranceExpiry ?? ''),
    rcStatus: String(bike.rcStatus ?? 'available'),
    yardName: String(bike.yardName ?? ''),
    notes: String(bike.notes ?? ''),
    status: String(bike.status && String(bike.status).trim() ? bike.status : 'available'),
    sellerName: String(bike.sellerName ?? ''),
    sellerPhone: String(bike.sellerPhone ?? ''),
    sellerAddress: String(bike.sellerAddress ?? ''),
    sellerAadhaar: String(bike.sellerAadhaar ?? ''),
    purchaseDate: String(bike.purchaseDate ?? ''),
    buyerName: String(bike.buyerName ?? ''),
    buyerPhone: String(bike.buyerPhone ?? ''),
    buyerAddress: String(bike.buyerAddress ?? ''),
    buyerAadhaar: String(bike.buyerAadhaar ?? ''),
    buyerPhoto: String(bike.buyerPhoto ?? ''),
    saleDate: String(bike.saleDate ?? ''),
    finalSalePrice: String(bike.finalSalePrice ?? ''),
    paymentMode: String(bike.paymentMode ?? 'cash'),
    saleFinanceCompany: String(bike.saleFinanceCompany ?? ''),
    saleDownPayment: String(bike.saleDownPayment ?? ''),
    saleLoanAmount: String(bike.saleLoanAmount ?? ''),
    saleBankName: String(bike.saleBankName ?? ''),
    saleTxnRef: String(bike.saleTxnRef ?? ''),
    imageFront: String(bike.imageFront ?? ''),
    imageBack: String(bike.imageBack ?? ''),
    imageLeft: String(bike.imageLeft ?? ''),
    imageRight: String(bike.imageRight ?? ''),
  }
}
