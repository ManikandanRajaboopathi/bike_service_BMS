import { app, BrowserWindow, ipcMain, nativeTheme, dialog } from 'electron'
import { join } from 'path'
import { existsSync, mkdirSync, writeFileSync, readFileSync, readdirSync, statSync } from 'fs'
import {
  initDatabase,
  getDatabase,
  closeDatabase,
  exportDatabaseData,
  importDatabaseData,
  clearAllDatabaseTables
} from '../database/database'

let mainWindow: BrowserWindow | null = null

function getIconPath(): string {
  const devPath = join(process.cwd(), 'public', 'images', 'logo.png')
  if (existsSync(devPath)) return devPath
  const prodPath = join(__dirname, '../renderer/images/logo.png')
  if (existsSync(prodPath)) return prodPath
  return join(app.getAppPath(), 'public/images/logo.png')
}

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 1024,
    minHeight: 600,
    show: false,
    autoHideMenuBar: true,
    titleBarStyle: 'hiddenInset',
    trafficLightPosition: { x: 16, y: 16 },
    icon: getIconPath(),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false
    }
  })

  nativeTheme.themeSource = 'light'

  mainWindow.on('ready-to-show', () => {
    mainWindow?.show()
  })

  if (process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL)
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

app.whenReady().then(() => {
  try {
    initDatabase()
  } catch (err) {
    console.error('[DB] Failed to initialize database:', err)
  }
  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  closeDatabase()
  if (process.platform !== 'darwin') app.quit()
})

// ─── Database Backup & Restore IPC Handlers ─────────────────────────────────

ipcMain.handle('db:backup', async () => {
  const data = exportDatabaseData()
  const dateStr = new Date().toISOString().split('T')[0]
  const defaultFilename = `Sri_Natchiyar_Bikes_Backup_${dateStr}.json`

  // Auto save copy to app backups folder
  const backupsDir = join(app.getPath('userData'), 'backups')
  if (!existsSync(backupsDir)) {
    mkdirSync(backupsDir, { recursive: true })
  }
  const autoSavePath = join(backupsDir, defaultFilename)
  writeFileSync(autoSavePath, JSON.stringify(data, null, 2), 'utf-8')

  // Show native save dialog to user
  if (mainWindow) {
    const { filePath, canceled } = await dialog.showSaveDialog(mainWindow, {
      title: 'Export Database Backup',
      defaultPath: defaultFilename,
      filters: [{ name: 'JSON Backup (*.json)', extensions: ['json'] }]
    })

    if (!canceled && filePath) {
      writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8')
      return { success: true, filePath }
    }
  }

  return { success: true, filePath: autoSavePath }
})

ipcMain.handle('db:restore', async () => {
  if (!mainWindow) return { success: false, error: 'No main window' }

  const { filePaths, canceled } = await dialog.showOpenDialog(mainWindow, {
    title: 'Select Backup File to Restore',
    filters: [{ name: 'JSON Backup (*.json)', extensions: ['json'] }],
    properties: ['openFile']
  })

  if (canceled || filePaths.length === 0) {
    return { success: false, canceled: true }
  }

  try {
    const content = readFileSync(filePaths[0], 'utf-8')
    const parsed = JSON.parse(content)
    if (!parsed || typeof parsed !== 'object') {
      throw new Error('Invalid backup file format.')
    }
    const result = importDatabaseData(parsed)
    return { success: true, filePath: filePaths[0], ...result }
  } catch (err: any) {
    return { success: false, error: err.message || 'Failed to restore backup' }
  }
})

ipcMain.handle('app:reload', () => {
  if (mainWindow) {
    mainWindow.reload()
  }
  return { success: true }
})

ipcMain.handle('db:listLocalBackups', () => {
  const backupsDir = join(app.getPath('userData'), 'backups')
  if (!existsSync(backupsDir)) {
    return []
  }
  const files = readdirSync(backupsDir).filter(f => f.endsWith('.json'))
  return files.map(filename => {
    const fullPath = join(backupsDir, filename)
    const stats = statSync(fullPath)
    return {
      filename,
      filePath: fullPath,
      sizeBytes: stats.size,
      createdAt: stats.mtime.toISOString()
    }
  })
})

ipcMain.handle('db:clearAll', () => {
  const db = getDatabase()
  return clearAllDatabaseTables(db)
})

// ─── Yard IPC Handlers ────────────────────────────────────────────────────────

ipcMain.handle('yards:getAll', () => {
  const db = getDatabase()
  const rows = db.prepare('SELECT * FROM yards ORDER BY id ASC').all() as Record<string, unknown>[]

  return rows.map(r => {
    const yardName = String(r.yard_name ?? '').trim()
    const totalBikes = Number(r.total_bikes || 0)

    const regCountRow = db.prepare('SELECT COUNT(*) as cnt FROM bikes WHERE LOWER(TRIM(yard_name)) = LOWER(TRIM(?))').get(yardName) as { cnt: number } | undefined
    const registeredCount = regCountRow?.cnt || 0
    const pendingCount = Math.max(0, totalBikes - registeredCount)

    return {
      ...r,
      registered_bikes: registeredCount,
      pending_bikes: pendingCount,
    }
  })
})

ipcMain.handle('yards:add', (_event, yard: {
  yardName: string; phone: string; address: string; email?: string; totalBikes: number; notes: string
}) => {
  const db = getDatabase()
  const payload = { ...yard, email: yard.email || '' }
  const result = db.prepare(`
    INSERT INTO yards (yard_name, phone, address, email, total_bikes, notes)
    VALUES (@yardName, @phone, @address, @email, @totalBikes, @notes)
  `).run(payload)
  return { id: result.lastInsertRowid, ...payload }
})

ipcMain.handle('yards:update', (_event, yard: {
  id: number; yardName: string; phone: string; address: string; email?: string; totalBikes: number; notes: string
}) => {
  const db = getDatabase()
  const payload = { ...yard, email: yard.email || '' }
  db.prepare(`
    UPDATE yards
    SET yard_name = @yardName, phone = @phone, address = @address,
        email = @email, total_bikes = @totalBikes, notes = @notes
    WHERE id = @id
  `).run(payload)
  return payload
})

ipcMain.handle('yards:delete', (_event, id: number) => {
  const db = getDatabase()
  db.prepare('DELETE FROM yards WHERE id = ?').run(id)
  return { success: true }
})

// ─── Bike IPC Handlers ────────────────────────────────────────────────────────

function sanitizeBikeInput(bike: any) {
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

function syncYardBikeCounts(_db: ReturnType<typeof getDatabase>) {
  // Do NOT overwrite user's total_bikes (physical incoming lot capacity) in yards table.
}

function isBikeNumberMatch(num1: unknown, num2: unknown): boolean {
  const c1 = String(num1 ?? '').trim().replace(/[^a-zA-Z0-9]/g, '').toLowerCase()
  const c2 = String(num2 ?? '').trim().replace(/[^a-zA-Z0-9]/g, '').toLowerCase()
  if (!c1 || !c2) return false
  if (c1 === c2) return true
  if (c1.length >= 4 && c2.length >= 4) {
    if (c1.endsWith(c2) || c2.endsWith(c1)) return true
  }
  return false
}

function isExpenseForBike(
  bike: { bike_name?: unknown; bike_number?: unknown },
  expense: { bike_number?: unknown; title?: unknown; notes?: unknown; vendor_name?: unknown }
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

function syncAllBikeExpenses(database: ReturnType<typeof getDatabase>) {
  try {
    const expRows = database.prepare('SELECT amount, bike_number, title, notes, vendor_name FROM expenses').all() as { amount: string; bike_number: string; title: string; notes: string; vendor_name: string }[]
    const bikes = database.prepare('SELECT id, bike_name, bike_number, expense_amount FROM bikes').all() as { id: number; bike_name: string; bike_number: string; expense_amount: string }[]

    for (const b of bikes) {
      let total = 0
      let hasMatch = false
      for (const er of expRows) {
        if (isExpenseForBike(b, er)) {
          total += parseFloat(er.amount) || 0
          hasMatch = true
        }
      }
      const newAmount = hasMatch && total > 0 ? String(total) : (b.expense_amount || '')
      if (b.expense_amount !== newAmount) {
        database.prepare('UPDATE bikes SET expense_amount = ? WHERE id = ?').run(newAmount, b.id)
      }
    }
  } catch (err) {
    console.error('[DB] Failed to sync all bike expenses:', err)
  }
}

ipcMain.handle('bikes:getAll', () => {
  const db = getDatabase()
  syncAllBikeExpenses(db)
  const rows = db.prepare('SELECT * FROM bikes ORDER BY id DESC').all() as Record<string, unknown>[]

  let expRows: { amount: string; bike_number: string; title: string; notes: string; vendor_name: string }[] = []
  try {
    expRows = db.prepare('SELECT amount, bike_number, title, notes, vendor_name FROM expenses').all() as { amount: string; bike_number: string; title: string; notes: string; vendor_name: string }[]
  } catch (e) {
    console.error('[DB] Failed to fetch expenses for bike sum:', e)
  }

  return rows.map(r => {
    const bikeNo = String(r.bike_number ?? '')
    const bikeName = String(r.bike_name ?? '')

    // Sum all expenses matching this bike
    let totalExpense = 0
    let hasMatch = false
    for (const er of expRows) {
      if (isExpenseForBike({ bike_name: bikeName, bike_number: bikeNo }, er)) {
        totalExpense += parseFloat(er.amount) || 0
        hasMatch = true
      }
    }

    const computedExp = hasMatch && totalExpense > 0
      ? String(totalExpense)
      : String(r.expense_amount ?? '')

    return {
      id: r.id,
      bikeName: bikeName,
      bikeNumber: bikeNo,
      engineNumber: String(r.engine_number ?? ''),
      chassisNumber: String(r.chassis_number ?? ''),
      modelYear: String(r.model_year ?? ''),
      brand: String(r.brand ?? ''),
      color: String(r.color ?? ''),
      ownerCount: String(r.owner_count ?? '1'),
      fineAmount: String(r.fine_amount ?? ''),
      fineDetails: String(r.fine_details ?? ''),
      financeStatus: String(r.finance_status ?? 'no'),
      financeName: String(r.finance_name ?? ''),
      financeAmount: String(r.finance_amount ?? ''),
      purchasePrice: String(r.purchase_price ?? ''),
      expenseAmount: computedExp,
      sellingPrice: String(r.selling_price ?? ''),
      condition: String(r.condition ?? 'good'),
      kmReading: String(r.km_reading ?? ''),
      insuranceExpiry: String(r.insurance_expiry ?? ''),
      rcStatus: String(r.rc_status ?? 'available'),
      yardName: String(r.yard_name ?? ''),
      notes: String(r.notes ?? ''),
      status: String((r.status && String(r.status).trim()) ? r.status : 'available'),
      sellerName: String(r.seller_name ?? ''),
      sellerPhone: String(r.seller_phone ?? ''),
      sellerAddress: String(r.seller_address ?? ''),
      sellerAadhaar: String(r.seller_aadhaar ?? ''),
      purchaseDate: String(r.purchase_date ?? ''),
      buyerName: String(r.buyer_name ?? ''),
      buyerPhone: String(r.buyer_phone ?? ''),
      buyerAddress: String(r.buyer_address ?? ''),
      buyerAadhaar: String(r.buyer_aadhaar ?? ''),
      buyerPhoto: String(r.buyer_photo ?? ''),
      saleDate: String(r.sale_date ?? ''),
      finalSalePrice: String(r.final_sale_price ?? ''),
      paymentMode: String(r.payment_mode ?? 'cash'),
      saleFinanceCompany: String(r.sale_finance_company ?? ''),
      saleDownPayment: String(r.sale_down_payment ?? ''),
      saleLoanAmount: String(r.sale_loan_amount ?? ''),
      saleBankName: String(r.sale_bank_name ?? ''),
      saleTxnRef: String(r.sale_txn_ref ?? ''),
      imageFront: String(r.image_front ?? ''),
      imageBack: String(r.image_back ?? ''),
      imageLeft: String(r.image_left ?? ''),
      imageRight: String(r.image_right ?? ''),
    }
  })
})

ipcMain.handle('bikes:add', (_event, rawBike: any) => {
  const db = getDatabase()
  const bike = sanitizeBikeInput(rawBike)
  const result = db.prepare(`
    INSERT INTO bikes (
      bike_name, bike_number, engine_number, chassis_number, model_year,
      brand, color, owner_count, fine_amount, fine_details, finance_status,
      finance_name, finance_amount, purchase_price, expense_amount, selling_price, condition,
      km_reading, insurance_expiry, rc_status, yard_name, notes, status,
      seller_name, seller_phone, seller_address, seller_aadhaar, purchase_date,
      buyer_name, buyer_phone, buyer_address, buyer_aadhaar, buyer_photo, sale_date,
      final_sale_price, payment_mode, sale_finance_company, sale_down_payment,
      sale_loan_amount, sale_bank_name, sale_txn_ref,
      image_front, image_back, image_left, image_right
    ) VALUES (
      @bikeName, @bikeNumber, @engineNumber, @chassisNumber, @modelYear,
      @brand, @color, @ownerCount, @fineAmount, @fineDetails, @financeStatus,
      @financeName, @financeAmount, @purchasePrice, @expenseAmount, @sellingPrice, @condition,
      @kmReading, @insuranceExpiry, @rcStatus, @yardName, @notes, @status,
      @sellerName, @sellerPhone, @sellerAddress, @sellerAadhaar, @purchaseDate,
      @buyerName, @buyerPhone, @buyerAddress, @buyerAadhaar, @buyerPhoto, @saleDate,
      @finalSalePrice, @paymentMode, @saleFinanceCompany, @saleDownPayment,
      @saleLoanAmount, @saleBankName, @saleTxnRef,
      @imageFront, @imageBack, @imageLeft, @imageRight
    )
  `).run(bike)

  syncYardBikeCounts(db)

  return { id: Number(result.lastInsertRowid), ...bike }
})

ipcMain.handle('bikes:update', (_event, rawBike: any) => {
  const db = getDatabase()
  const bike = { id: rawBike.id, ...sanitizeBikeInput(rawBike) }
  db.prepare(`
    UPDATE bikes SET
      bike_name = @bikeName, bike_number = @bikeNumber, engine_number = @engineNumber,
      chassis_number = @chassisNumber, model_year = @modelYear, brand = @brand,
      color = @color, owner_count = @ownerCount, fine_amount = @fineAmount,
      fine_details = @fineDetails, finance_status = @financeStatus,
      finance_name = @financeName, finance_amount = @financeAmount,
      purchase_price = @purchasePrice, expense_amount = @expenseAmount, selling_price = @sellingPrice,
      condition = @condition, km_reading = @kmReading,
      insurance_expiry = @insuranceExpiry, rc_status = @rcStatus,
      yard_name = @yardName, notes = @notes, status = @status,
      seller_name = @sellerName, seller_phone = @sellerPhone,
      seller_address = @sellerAddress, seller_aadhaar = @sellerAadhaar,
      purchase_date = @purchaseDate,
      buyer_name = @buyerName, buyer_phone = @buyerPhone,
      buyer_address = @buyerAddress, buyer_aadhaar = @buyerAadhaar,
      buyer_photo = @buyerPhoto,
      sale_date = @saleDate, final_sale_price = @finalSalePrice,
      payment_mode = @paymentMode, sale_finance_company = @saleFinanceCompany,
      sale_down_payment = @saleDownPayment, sale_loan_amount = @saleLoanAmount,
      sale_bank_name = @saleBankName, sale_txn_ref = @saleTxnRef,
      image_front = @imageFront, image_back = @imageBack,
      image_left = @imageLeft, image_right = @imageRight
    WHERE id = @id
  `).run(bike)

  syncYardBikeCounts(db)

  return bike
})

ipcMain.handle('bikes:delete', (_event, id: number) => {
  const db = getDatabase()
  db.prepare('DELETE FROM bikes WHERE id = ?').run(id)
  syncYardBikeCounts(db)
  return { success: true }
})

ipcMain.handle('bikes:sell', (_event, rawSale: any) => {
  const db = getDatabase()
  const sale = {
    bikeId: Number(rawSale.bikeId),
    bikeName: String(rawSale.bikeName ?? ''),
    bikeNumber: String(rawSale.bikeNumber ?? ''),
    buyerName: String(rawSale.buyerName ?? ''),
    buyerPhone: String(rawSale.buyerPhone ?? ''),
    buyerAddress: String(rawSale.buyerAddress ?? ''),
    buyerAadhaar: String(rawSale.buyerAadhaar ?? ''),
    buyerPhoto: String(rawSale.buyerPhoto ?? ''),
    salePrice: String(rawSale.salePrice ?? ''),
    saleDate: String(rawSale.saleDate ?? ''),
    paymentMode: String(rawSale.paymentMode ?? 'cash'),
    saleFinanceCompany: String(rawSale.saleFinanceCompany ?? ''),
    saleDownPayment: String(rawSale.saleDownPayment ?? ''),
    saleLoanAmount: String(rawSale.saleLoanAmount ?? ''),
    saleBankName: String(rawSale.saleBankName ?? ''),
    saleTxnRef: String(rawSale.saleTxnRef ?? ''),
    notes: String(rawSale.notes ?? ''),
  }

  const res = db.prepare(`
    INSERT INTO sales (
      bike_id, bike_name, bike_number, buyer_name, buyer_phone,
      buyer_address, buyer_aadhaar, buyer_photo, sale_price, sale_date, payment_mode,
      sale_finance_company, sale_down_payment, sale_loan_amount,
      sale_bank_name, sale_txn_ref, notes
    ) VALUES (
      @bikeId, @bikeName, @bikeNumber, @buyerName, @buyerPhone,
      @buyerAddress, @buyerAadhaar, @buyerPhoto, @salePrice, @saleDate, @paymentMode,
      @saleFinanceCompany, @saleDownPayment, @saleLoanAmount,
      @saleBankName, @saleTxnRef, @notes
    )
  `).run(sale)

  db.prepare(`
    UPDATE bikes SET
      status = 'sold',
      buyer_name = @buyerName,
      buyer_phone = @buyerPhone,
      buyer_address = @buyerAddress,
      buyer_aadhaar = @buyerAadhaar,
      buyer_photo = @buyerPhoto,
      sale_date = @saleDate,
      final_sale_price = @salePrice,
      payment_mode = @paymentMode,
      sale_finance_company = @saleFinanceCompany,
      sale_down_payment = @saleDownPayment,
      sale_loan_amount = @saleLoanAmount,
      sale_bank_name = @saleBankName,
      sale_txn_ref = @saleTxnRef
    WHERE id = @bikeId
  `).run(sale)

  syncYardBikeCounts(db)
  return { id: Number(res.lastInsertRowid), ...sale }
})

ipcMain.handle('bikes:updateStatus', (_event, { id, status }: { id: number; status: string }) => {
  const db = getDatabase()
  db.prepare('UPDATE bikes SET status = ? WHERE id = ?').run(status, id)
  return { id, status }
})

ipcMain.handle('sales:getAll', () => {
  const db = getDatabase()
  const rows = db.prepare('SELECT * FROM sales ORDER BY id DESC').all() as Record<string, unknown>[]
  return rows.map(r => ({
    id: r.id,
    bikeId: r.bike_id,
    bikeName: String(r.bike_name ?? ''),
    bikeNumber: String(r.bike_number ?? ''),
    buyerName: String(r.buyer_name ?? ''),
    buyerPhone: String(r.buyer_phone ?? ''),
    buyerAddress: String(r.buyer_address ?? ''),
    buyerAadhaar: String(r.buyer_aadhaar ?? ''),
    buyerPhoto: String(r.buyer_photo ?? ''),
    salePrice: String(r.sale_price ?? ''),
    saleDate: String(r.sale_date ?? ''),
    paymentMode: String(r.payment_mode ?? 'cash'),
    saleFinanceCompany: String(r.sale_finance_company ?? ''),
    saleDownPayment: String(r.sale_down_payment ?? ''),
    saleLoanAmount: String(r.sale_loan_amount ?? ''),
    saleBankName: String(r.sale_bank_name ?? ''),
    saleTxnRef: String(r.sale_txn_ref ?? ''),
    notes: String(r.notes ?? ''),
  }))
})

ipcMain.handle('sales:delete', (_event, id: number) => {
  const db = getDatabase()
  db.prepare('DELETE FROM sales WHERE id = ?').run(id)
  return { success: true }
})

// ─── Worker IPC Handlers ──────────────────────────────────────────────────────

ipcMain.handle('workers:getAll', () => {
  const db = getDatabase()
  const rows = db.prepare('SELECT * FROM workers ORDER BY id DESC').all() as Record<string, unknown>[]
  return rows.map(r => ({
    id: r.id,
    name: String(r.name ?? ''),
    role: String(r.role ?? 'Sales'),
    phone: String(r.phone ?? ''),
    address: String(r.address ?? ''),
    aadhaar: String(r.aadhaar ?? ''),
    joiningDate: String(r.joining_date ?? ''),
    salaryType: String(r.salary_type ?? 'monthly'),
    baseSalary: String(r.base_salary ?? '0'),
    dailyBatta: String(r.daily_batta ?? '0'),
    advanceAmount: String(r.advance_amount ?? '0'),
    status: String(r.status ?? 'active'),
    notes: String(r.notes ?? ''),
  }))
})

ipcMain.handle('workers:add', (_event, raw: any) => {
  const db = getDatabase()
  const w = {
    name: String(raw.name ?? ''),
    role: String(raw.role ?? 'Sales'),
    phone: String(raw.phone ?? ''),
    address: String(raw.address ?? ''),
    aadhaar: String(raw.aadhaar ?? ''),
    joiningDate: String(raw.joiningDate ?? new Date().toISOString().split('T')[0]),
    salaryType: String(raw.salaryType ?? 'monthly'),
    baseSalary: String(raw.baseSalary ?? '0'),
    dailyBatta: String(raw.dailyBatta ?? '0'),
    advanceAmount: String(raw.advanceAmount ?? '0'),
    status: String(raw.status ?? 'active'),
    notes: String(raw.notes ?? ''),
  }

  const result = db.prepare(`
    INSERT INTO workers (
      name, role, phone, address, aadhaar, joining_date,
      salary_type, base_salary, daily_batta, advance_amount, status, notes
    ) VALUES (
      @name, @role, @phone, @address, @aadhaar, @joiningDate,
      @salaryType, @baseSalary, @dailyBatta, @advanceAmount, @status, @notes
    )
  `).run(w)

  return { id: Number(result.lastInsertRowid), ...w }
})

ipcMain.handle('workers:update', (_event, raw: any) => {
  const db = getDatabase()
  const w = {
    id: Number(raw.id),
    name: String(raw.name ?? ''),
    role: String(raw.role ?? 'Sales'),
    phone: String(raw.phone ?? ''),
    address: String(raw.address ?? ''),
    aadhaar: String(raw.aadhaar ?? ''),
    joiningDate: String(raw.joiningDate ?? ''),
    salaryType: String(raw.salaryType ?? 'monthly'),
    baseSalary: String(raw.baseSalary ?? '0'),
    dailyBatta: String(raw.dailyBatta ?? '0'),
    advanceAmount: String(raw.advanceAmount ?? '0'),
    status: String(raw.status ?? 'active'),
    notes: String(raw.notes ?? ''),
  }

  db.prepare(`
    UPDATE workers SET
      name = @name, role = @role, phone = @phone, address = @address,
      aadhaar = @aadhaar, joining_date = @joiningDate, salary_type = @salaryType,
      base_salary = @baseSalary, daily_batta = @dailyBatta,
      advance_amount = @advanceAmount, status = @status, notes = @notes
    WHERE id = @id
  `).run(w)

  return w
})

ipcMain.handle('workers:delete', (_event, id: number) => {
  const db = getDatabase()
  db.prepare('DELETE FROM workers WHERE id = ?').run(id)
  db.prepare('DELETE FROM attendance WHERE worker_id = ?').run(id)
  return { success: true }
})

// ─── Attendance IPC Handlers ─────────────────────────────────────────────────

ipcMain.handle('attendance:getByMonth', (_event, yearMonth: string) => {
  const db = getDatabase()
  const rows = db.prepare(`
    SELECT * FROM attendance
    WHERE date LIKE ?
    ORDER BY date ASC
  `).all(`${yearMonth}%`) as Record<string, unknown>[]

  return rows.map(r => ({
    id: r.id,
    workerId: r.worker_id,
    date: String(r.date ?? ''),
    status: String(r.status ?? 'present'),
    notes: String(r.notes ?? ''),
  }))
})

ipcMain.handle('attendance:mark', (_event, rec: { workerId: number; date: string; status: string; notes?: string }) => {
  const db = getDatabase()
  db.prepare(`
    INSERT INTO attendance (worker_id, date, status, notes)
    VALUES (@workerId, @date, @status, @notes)
    ON CONFLICT(worker_id, date) DO UPDATE SET
      status = excluded.status,
      notes = excluded.notes
  `).run({
    workerId: Number(rec.workerId),
    date: String(rec.date),
    status: String(rec.status),
    notes: String(rec.notes ?? '')
  })

  return rec
})

// ─── Expenses IPC Handlers ───────────────────────────────────────────────────

ipcMain.handle('expenses:getAll', () => {
  const db = getDatabase()
  const rows = db.prepare('SELECT * FROM expenses ORDER BY date DESC, id DESC').all() as Record<string, unknown>[]
  return rows.map(r => ({
    id: r.id,
    title: String(r.title ?? ''),
    category: String(r.category ?? 'Others'),
    amount: String(r.amount ?? '0'),
    date: String(r.date ?? ''),
    paymentMode: String(r.payment_mode ?? 'cash'),
    vendorName: String(r.vendor_name ?? ''),
    bikeNumber: String(r.bike_number ?? ''),
    notes: String(r.notes ?? ''),
    receiptImage: String(r.receipt_image ?? ''),
  }))
})

ipcMain.handle('expenses:add', (_event, raw: any) => {
  const db = getDatabase()
  const exp = {
    title: String(raw.title ?? ''),
    category: String(raw.category ?? 'Others'),
    amount: String(raw.amount ?? '0'),
    date: String(raw.date ?? new Date().toISOString().split('T')[0]),
    paymentMode: String(raw.paymentMode ?? 'cash'),
    vendorName: String(raw.vendorName ?? ''),
    bikeNumber: String(raw.bikeNumber ?? ''),
    notes: String(raw.notes ?? ''),
    receiptImage: String(raw.receiptImage ?? ''),
  }

  const result = db.prepare(`
    INSERT INTO expenses (
      title, category, amount, date, payment_mode, vendor_name, bike_number, notes, receipt_image
    ) VALUES (
      @title, @category, @amount, @date, @paymentMode, @vendorName, @bikeNumber, @notes, @receiptImage
    )
  `).run(exp)

  syncAllBikeExpenses(db)

  return { id: Number(result.lastInsertRowid), ...exp }
})

ipcMain.handle('expenses:update', (_event, raw: any) => {
  const db = getDatabase()
  const exp = {
    id: Number(raw.id),
    title: String(raw.title ?? ''),
    category: String(raw.category ?? 'Others'),
    amount: String(raw.amount ?? '0'),
    date: String(raw.date ?? ''),
    paymentMode: String(raw.paymentMode ?? 'cash'),
    vendorName: String(raw.vendorName ?? ''),
    bikeNumber: String(raw.bikeNumber ?? ''),
    notes: String(raw.notes ?? ''),
    receiptImage: String(raw.receiptImage ?? ''),
  }

  db.prepare(`
    UPDATE expenses SET
      title = @title, category = @category, amount = @amount, date = @date,
      payment_mode = @paymentMode, vendor_name = @vendorName,
      bike_number = @bikeNumber, notes = @notes, receipt_image = @receiptImage
    WHERE id = @id
  `).run(exp)

  syncAllBikeExpenses(db)

  return exp
})

ipcMain.handle('expenses:delete', (_event, id: number) => {
  const db = getDatabase()
  db.prepare('DELETE FROM expenses WHERE id = ?').run(id)
  syncAllBikeExpenses(db)
  return { success: true }
})

// ── Settings IPC ─────────────────────────────────────────────────────────────
ipcMain.handle('settings:get', (_event, key: string) => {
  try {
    const db = getDatabase()
    const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key) as { value: string } | undefined
    return row ? row.value : ''
  } catch (err) {
    console.error('[DB] settings:get error:', err)
    return ''
  }
})

ipcMain.handle('settings:set', (_event, { key, value }: { key: string; value: string }) => {
  try {
    const db = getDatabase()
    db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)').run(key, value)
    return { success: true }
  } catch (err) {
    console.error('[DB] settings:set error:', err)
    return { success: false, error: String(err) }
  }
})

