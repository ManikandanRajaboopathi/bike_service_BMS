import Database from 'better-sqlite3'
import { app } from 'electron'
import { join } from 'path'
import { mkdirSync } from 'fs'

// ─── Database singleton ──────────────────────────────────────────────────────

let db: Database.Database | null = null

let initError: Error | null = null

/**
 * Returns the path where the SQLite database file is stored.
 * In development: inside the project root under `database/`.
 * In production:  inside the user's app data directory.
 */
function getDatabasePath(): string {
  if (app.isPackaged) {
    const userDataPath = app.getPath('userData')
    const dbDir = join(userDataPath, 'database')
    mkdirSync(dbDir, { recursive: true })
    return join(dbDir, 'second_hand_bike.db')
  }

  // Development — store next to source for easy inspection
  return join(process.cwd(), 'database', 'second_hand_bike.db')
}

/**
 * Opens (or creates) the SQLite database and runs all schema migrations.
 * Call this once from the Electron main process before creating any windows.
 */
export function initDatabase(): Database.Database {
  if (db) return db

  try {
    const dbPath = getDatabasePath()
    console.log(`[DB] Opening database at: ${dbPath}`)

    db = new Database(dbPath, {
      // verbose: console.log  // uncomment to log every SQL statement
    })

    // Performance pragmas
    db.pragma('journal_mode = WAL')   // faster writes, better concurrency
    db.pragma('foreign_keys = ON')    // enforce referential integrity
    db.pragma('synchronous = NORMAL') // safe and fast

    runMigrations(db)
    initError = null
    return db
  } catch (err: any) {
    initError = err
    console.error('[DB] Database initialization error:', err)
    throw err
  }
}

/**
 * Returns the already-opened database instance.
 * Throws if `initDatabase()` has not been called yet or failed.
 */
export function getDatabase(): Database.Database {
  if (!db) {
    try {
      return initDatabase()
    } catch (e: any) {
      const detail = initError ? initError.message : (e?.message || 'Call initDatabase() first.')
      throw new Error(`[DB] Database initialization failed: ${detail}`)
    }
  }
  return db
}

/**
 * Closes the database connection.
 * Should be called when the application is quitting.
 */
export function closeDatabase(): void {
  if (db) {
    db.close()
    db = null
    console.log('[DB] Database connection closed.')
  }
}

// ─── Migrations ──────────────────────────────────────────────────────────────

/**
 * Runs all schema migrations inside a single transaction.
 * Add new table definitions here as the application grows.
 */
function runMigrations(database: Database.Database): void {
  const migrate = database.transaction(() => {
    // ── Meta table to track schema version ──
    database.exec(`
      CREATE TABLE IF NOT EXISTS schema_version (
        id      INTEGER PRIMARY KEY CHECK (id = 1),
        version INTEGER NOT NULL DEFAULT 0
      );

      INSERT OR IGNORE INTO schema_version (id, version) VALUES (1, 0);
    `)

    const row = database.prepare('SELECT version FROM schema_version WHERE id = 1').get() as
      | { version: number }
      | undefined

    const currentVersion = row?.version ?? 0
    console.log(`[DB] Current schema version: ${currentVersion}`)

    // ── v1: initial schema ───────────────────────────────────────────────────
    if (currentVersion < 1) {
      console.log('[DB] Applying migration v1...')
      database.prepare('UPDATE schema_version SET version = 1 WHERE id = 1').run()
      console.log('[DB] Migration v1 applied.')
    }

    // ── v2: yards table ──────────────────────────────────────────────────────
    if (currentVersion < 2) {
      console.log('[DB] Applying migration v2 (yards)...')
      database.exec(`
        CREATE TABLE IF NOT EXISTS yards (
          id          INTEGER PRIMARY KEY AUTOINCREMENT,
          yard_name   TEXT    NOT NULL,
          phone       TEXT    NOT NULL,
          address     TEXT    NOT NULL,
          email       TEXT    NOT NULL,
          total_bikes INTEGER NOT NULL DEFAULT 0,
          notes       TEXT    NOT NULL DEFAULT ''
        );
      `)
      database.prepare('UPDATE schema_version SET version = 2 WHERE id = 1').run()
      console.log('[DB] Migration v2 applied.')
    }

    // ── v3: bikes table ──────────────────────────────────────────────────────
    if (currentVersion < 3) {
      console.log('[DB] Applying migration v3 (bikes)...')
      database.exec(`
        CREATE TABLE IF NOT EXISTS bikes (
          id               INTEGER PRIMARY KEY AUTOINCREMENT,
          bike_name        TEXT    NOT NULL DEFAULT '',
          bike_number      TEXT    NOT NULL DEFAULT '',
          engine_number    TEXT    NOT NULL DEFAULT '',
          chassis_number   TEXT    NOT NULL DEFAULT '',
          model_year       TEXT    NOT NULL DEFAULT '',
          brand            TEXT    NOT NULL DEFAULT '',
          color            TEXT    NOT NULL DEFAULT '',
          owner_count      TEXT    NOT NULL DEFAULT '1',
          fine_amount      TEXT    NOT NULL DEFAULT '',
          fine_details     TEXT    NOT NULL DEFAULT '',
          finance_status   TEXT    NOT NULL DEFAULT 'no',
          finance_name     TEXT    NOT NULL DEFAULT '',
          finance_amount   TEXT    NOT NULL DEFAULT '',
          purchase_price   TEXT    NOT NULL DEFAULT '',
          selling_price    TEXT    NOT NULL DEFAULT '',
          condition        TEXT    NOT NULL DEFAULT 'good',
          km_reading       TEXT    NOT NULL DEFAULT '',
          insurance_expiry TEXT    NOT NULL DEFAULT '',
          rc_status        TEXT    NOT NULL DEFAULT 'available',
          yard_name        TEXT    NOT NULL DEFAULT '',
          notes            TEXT    NOT NULL DEFAULT ''
        );
      `)
      database.prepare('UPDATE schema_version SET version = 3 WHERE id = 1').run()
      console.log('[DB] Migration v3 applied.')
    }

    // ── v4: bike photos ──────────────────────────────────────────────────────
    if (currentVersion < 4) {
      console.log('[DB] Applying migration v4 (bike photos)...')
      database.exec(`
        ALTER TABLE bikes ADD COLUMN image_front  TEXT NOT NULL DEFAULT '';
        ALTER TABLE bikes ADD COLUMN image_back   TEXT NOT NULL DEFAULT '';
        ALTER TABLE bikes ADD COLUMN image_left   TEXT NOT NULL DEFAULT '';
        ALTER TABLE bikes ADD COLUMN image_right  TEXT NOT NULL DEFAULT '';
      `)
      database.prepare('UPDATE schema_version SET version = 4 WHERE id = 1').run()
      console.log('[DB] Migration v4 applied.')
    }

    // ── v5: seller / customer details ─────────────────────────────────────────
    if (currentVersion < 5) {
      console.log('[DB] Applying migration v5 (seller / customer purchase details)...')
      database.exec(`
        ALTER TABLE bikes ADD COLUMN seller_name    TEXT NOT NULL DEFAULT '';
        ALTER TABLE bikes ADD COLUMN seller_phone   TEXT NOT NULL DEFAULT '';
        ALTER TABLE bikes ADD COLUMN seller_address TEXT NOT NULL DEFAULT '';
        ALTER TABLE bikes ADD COLUMN seller_aadhaar TEXT NOT NULL DEFAULT '';
        ALTER TABLE bikes ADD COLUMN purchase_date  TEXT NOT NULL DEFAULT '';
      `)
      database.prepare('UPDATE schema_version SET version = 5 WHERE id = 1').run()
      console.log('[DB] Migration v5 applied.')
    }

    // ── v6: bike status & sales table ─────────────────────────────────────────
    if (currentVersion < 6) {
      console.log('[DB] Applying migration v6 (bike status & sales)...')
      database.exec(`
        ALTER TABLE bikes ADD COLUMN status           TEXT NOT NULL DEFAULT 'available';
        ALTER TABLE bikes ADD COLUMN buyer_name       TEXT NOT NULL DEFAULT '';
        ALTER TABLE bikes ADD COLUMN buyer_phone      TEXT NOT NULL DEFAULT '';
        ALTER TABLE bikes ADD COLUMN buyer_address    TEXT NOT NULL DEFAULT '';
        ALTER TABLE bikes ADD COLUMN buyer_aadhaar    TEXT NOT NULL DEFAULT '';
        ALTER TABLE bikes ADD COLUMN sale_date        TEXT NOT NULL DEFAULT '';
        ALTER TABLE bikes ADD COLUMN final_sale_price TEXT NOT NULL DEFAULT '';
        ALTER TABLE bikes ADD COLUMN payment_mode     TEXT NOT NULL DEFAULT 'cash';

        CREATE TABLE IF NOT EXISTS sales (
          id               INTEGER PRIMARY KEY AUTOINCREMENT,
          bike_id          INTEGER NOT NULL,
          bike_name        TEXT    NOT NULL DEFAULT '',
          bike_number      TEXT    NOT NULL DEFAULT '',
          buyer_name       TEXT    NOT NULL DEFAULT '',
          buyer_phone      TEXT    NOT NULL DEFAULT '',
          buyer_address    TEXT    NOT NULL DEFAULT '',
          buyer_aadhaar    TEXT    NOT NULL DEFAULT '',
          sale_price       TEXT    NOT NULL DEFAULT '',
          sale_date        TEXT    NOT NULL DEFAULT '',
          payment_mode     TEXT    NOT NULL DEFAULT 'cash',
          notes            TEXT    NOT NULL DEFAULT ''
        );
      `)
      database.prepare('UPDATE schema_version SET version = 6 WHERE id = 1').run()
      console.log('[DB] Migration v6 applied.')
    }

    // ── v7: sale finance & bank payment details ──────────────────────────────
    if (currentVersion < 7) {
      console.log('[DB] Applying migration v7 (sale finance & bank payment details)...')
      database.exec(`
        ALTER TABLE bikes ADD COLUMN sale_finance_company TEXT NOT NULL DEFAULT '';
        ALTER TABLE bikes ADD COLUMN sale_down_payment     TEXT NOT NULL DEFAULT '';
        ALTER TABLE bikes ADD COLUMN sale_loan_amount      TEXT NOT NULL DEFAULT '';
        ALTER TABLE bikes ADD COLUMN sale_bank_name        TEXT NOT NULL DEFAULT '';
        ALTER TABLE bikes ADD COLUMN sale_txn_ref          TEXT NOT NULL DEFAULT '';

        ALTER TABLE sales ADD COLUMN sale_finance_company TEXT NOT NULL DEFAULT '';
        ALTER TABLE sales ADD COLUMN sale_down_payment     TEXT NOT NULL DEFAULT '';
        ALTER TABLE sales ADD COLUMN sale_loan_amount      TEXT NOT NULL DEFAULT '';
        ALTER TABLE sales ADD COLUMN sale_bank_name        TEXT NOT NULL DEFAULT '';
        ALTER TABLE sales ADD COLUMN sale_txn_ref          TEXT NOT NULL DEFAULT '';
      `)
      database.prepare('UPDATE schema_version SET version = 7 WHERE id = 1').run()
      console.log('[DB] Migration v7 applied.')
    }

    // ── v8: customer buyer photo ──────────────────────────────────────────────
    if (currentVersion < 8) {
      console.log('[DB] Applying migration v8 (buyer_photo)...')
      database.exec(`
        ALTER TABLE bikes ADD COLUMN buyer_photo TEXT NOT NULL DEFAULT '';
        ALTER TABLE sales ADD COLUMN buyer_photo TEXT NOT NULL DEFAULT '';
      `)
      database.prepare('UPDATE schema_version SET version = 8 WHERE id = 1').run()
      console.log('[DB] Migration v8 applied.')
    }

    // ── v9: workers and attendance tables ────────────────────────────────────
    if (currentVersion < 9) {
      console.log('[DB] Applying migration v9 (workers & attendance tables)...')
      database.exec(`
        CREATE TABLE IF NOT EXISTS workers (
          id             INTEGER PRIMARY KEY AUTOINCREMENT,
          name           TEXT NOT NULL DEFAULT '',
          role           TEXT NOT NULL DEFAULT 'Sales',
          phone          TEXT NOT NULL DEFAULT '',
          address        TEXT NOT NULL DEFAULT '',
          aadhaar        TEXT NOT NULL DEFAULT '',
          joining_date   TEXT NOT NULL DEFAULT '',
          salary_type    TEXT NOT NULL DEFAULT 'monthly',
          base_salary    TEXT NOT NULL DEFAULT '0',
          daily_batta    TEXT NOT NULL DEFAULT '0',
          advance_amount TEXT NOT NULL DEFAULT '0',
          status         TEXT NOT NULL DEFAULT 'active',
          notes          TEXT NOT NULL DEFAULT ''
        );

        CREATE TABLE IF NOT EXISTS attendance (
          id        INTEGER PRIMARY KEY AUTOINCREMENT,
          worker_id INTEGER NOT NULL,
          date      TEXT NOT NULL,
          status    TEXT NOT NULL DEFAULT 'present',
          notes     TEXT NOT NULL DEFAULT '',
          UNIQUE(worker_id, date)
        );
      `)
      database.prepare('UPDATE schema_version SET version = 9 WHERE id = 1').run()
      console.log('[DB] Migration v9 applied.')
    }

    // ── v10: expenses table ──────────────────────────────────────────────────
    if (currentVersion < 10) {
      console.log('[DB] Applying migration v10 (expenses table)...')
      database.exec(`
        CREATE TABLE IF NOT EXISTS expenses (
          id            INTEGER PRIMARY KEY AUTOINCREMENT,
          title         TEXT NOT NULL DEFAULT '',
          category      TEXT NOT NULL DEFAULT 'Others',
          amount        TEXT NOT NULL DEFAULT '0',
          date          TEXT NOT NULL DEFAULT '',
          payment_mode  TEXT NOT NULL DEFAULT 'cash',
          vendor_name   TEXT NOT NULL DEFAULT '',
          bike_number   TEXT NOT NULL DEFAULT '',
          notes         TEXT NOT NULL DEFAULT '',
          receipt_image TEXT NOT NULL DEFAULT ''
        );
      `)
      database.prepare('UPDATE schema_version SET version = 10 WHERE id = 1').run()
      console.log('[DB] Migration v10 applied.')
    }

    // ── v11: expense amount for bikes ─────────────────────────────────────────
    if (currentVersion < 11) {
      console.log('[DB] Applying migration v11 (expense_amount for bikes)...')
      database.exec(`
        ALTER TABLE bikes ADD COLUMN expense_amount TEXT NOT NULL DEFAULT '';
      `)
      database.prepare('UPDATE schema_version SET version = 11 WHERE id = 1').run()
      console.log('[DB] Migration v11 applied.')
    }

    // ── v12: vendor_name & bike_number columns for expenses ─────────────────
    if (currentVersion < 12) {
      console.log('[DB] Applying migration v12 (vendor_name & bike_number for expenses)...')
      try { database.exec("ALTER TABLE expenses ADD COLUMN vendor_name TEXT NOT NULL DEFAULT '';") } catch { }
      try { database.exec("ALTER TABLE expenses ADD COLUMN bike_number TEXT NOT NULL DEFAULT '';") } catch { }
      database.prepare('UPDATE schema_version SET version = 12 WHERE id = 1').run()
      console.log('[DB] Migration v12 applied.')
    }

    // ── v13: settings table ──────────────────────────────────────────────────
    if (currentVersion < 13) {
      console.log('[DB] Applying migration v13 (settings table)...')
      database.exec(`
        CREATE TABLE IF NOT EXISTS settings (
          key   TEXT PRIMARY KEY,
          value TEXT NOT NULL DEFAULT ''
        );
        INSERT OR IGNORE INTO settings (key, value) VALUES ('asset_amount', '0');
      `)
      database.prepare('UPDATE schema_version SET version = 13 WHERE id = 1').run()
      console.log('[DB] Migration v13 applied.')
    }

  })

  migrate()
}

export function clearAllDatabaseTables(database: ReturnType<typeof getDatabase>) {
  const tables = ['bikes', 'sales', 'expenses', 'workers', 'attendance', 'yards']
  database.transaction(() => {
    for (const t of tables) {
      database.prepare(`DELETE FROM ${t}`).run()
    }
    try { database.prepare('DELETE FROM sqlite_sequence').run() } catch (e) { }
  })()
  console.log('[DB] All database tables cleared successfully.')
  return { success: true }
}

export function exportDatabaseData() {
  const db = getDatabase()
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    appName: 'Sri Natchiyar Bikes Management',
    yards: db.prepare('SELECT * FROM yards').all(),
    bikes: db.prepare('SELECT * FROM bikes').all(),
    sales: db.prepare('SELECT * FROM sales').all(),
    workers: db.prepare('SELECT * FROM workers').all(),
    attendance: db.prepare('SELECT * FROM attendance').all(),
    expenses: db.prepare('SELECT * FROM expenses').all(),
  }
}

export function importDatabaseData(data: any) {
  const db = getDatabase()

  const runTransaction = db.transaction(() => {
    // 1. Yards
    if (Array.isArray(data.yards)) {
      db.prepare('DELETE FROM yards').run()
      const insertYard = db.prepare(`
        INSERT INTO yards (id, yard_name, phone, address, email, total_bikes, notes)
        VALUES (@id, @yard_name, @phone, @address, @email, @total_bikes, @notes)
      `)
      for (const r of data.yards) {
        insertYard.run({
          id: r.id,
          yard_name: r.yard_name ?? r.yardName ?? '',
          phone: r.phone ?? '',
          address: r.address ?? '',
          email: r.email ?? '',
          total_bikes: Number(r.total_bikes ?? r.totalBikes ?? 0),
          notes: r.notes ?? ''
        })
      }
    }

    // 2. Bikes
    if (Array.isArray(data.bikes)) {
      db.prepare('DELETE FROM bikes').run()
      const insertBike = db.prepare(`
        INSERT INTO bikes (
          id, bike_name, bike_number, engine_number, chassis_number, model_year, brand, color,
          owner_count, fine_amount, fine_details, finance_status, finance_name, finance_amount,
          purchase_price, selling_price, expense_amount, condition, km_reading, insurance_expiry,
          rc_status, yard_name, notes, image_front, image_back, image_left, image_right,
          seller_name, seller_phone, seller_address, seller_aadhaar, purchase_date, status,
          buyer_name, buyer_phone, buyer_address, buyer_aadhaar, buyer_photo, sale_date,
          final_sale_price, payment_mode, sale_finance_company, sale_down_payment,
          sale_loan_amount, sale_bank_name, sale_txn_ref
        ) VALUES (
          @id, @bike_name, @bike_number, @engine_number, @chassis_number, @model_year, @brand, @color,
          @owner_count, @fine_amount, @fine_details, @finance_status, @finance_name, @finance_amount,
          @purchase_price, @selling_price, @expense_amount, @condition, @km_reading, @insurance_expiry,
          @rc_status, @yard_name, @notes, @image_front, @image_back, @image_left, @image_right,
          @seller_name, @seller_phone, @seller_address, @seller_aadhaar, @purchase_date, @status,
          @buyer_name, @buyer_phone, @buyer_address, @buyer_aadhaar, @buyer_photo, @sale_date,
          @final_sale_price, @payment_mode, @sale_finance_company, @sale_down_payment,
          @sale_loan_amount, @sale_bank_name, @sale_txn_ref
        )
      `)
      for (const r of data.bikes) {
        insertBike.run({
          id: r.id,
          bike_name: r.bike_name ?? r.bikeName ?? '',
          bike_number: r.bike_number ?? r.bikeNumber ?? '',
          engine_number: r.engine_number ?? r.engineNumber ?? '',
          chassis_number: r.chassis_number ?? r.chassisNumber ?? r.frame_number ?? r.frameNumber ?? '',
          model_year: r.model_year ?? r.modelYear ?? '',
          brand: r.brand ?? '',
          color: r.color ?? '',
          owner_count: String(r.owner_count ?? r.ownerCount ?? '1'),
          fine_amount: String(r.fine_amount ?? r.fineAmount ?? ''),
          fine_details: r.fine_details ?? r.fineDetails ?? '',
          finance_status: r.finance_status ?? r.financeStatus ?? 'no',
          finance_name: r.finance_name ?? r.financeName ?? '',
          finance_amount: String(r.finance_amount ?? r.financeAmount ?? ''),
          purchase_price: String(r.purchase_price ?? r.purchasePrice ?? '0'),
          selling_price: String(r.selling_price ?? r.sellingPrice ?? r.sale_price ?? r.salePrice ?? '0'),
          expense_amount: String(r.expense_amount ?? r.expenseAmount ?? r.total_expenses ?? r.totalExpenses ?? ''),
          condition: r.condition ?? 'good',
          km_reading: String(r.km_reading ?? r.kmReading ?? ''),
          insurance_expiry: r.insurance_expiry ?? r.insuranceExpiry ?? r.insurance_status ?? r.insuranceStatus ?? '',
          rc_status: r.rc_status ?? r.rcStatus ?? 'available',
          yard_name: r.yard_name ?? r.yardName ?? '',
          notes: r.notes ?? '',
          image_front: r.image_front ?? r.imageFront ?? (Array.isArray(r.images) ? r.images[0] ?? '' : ''),
          image_back: r.image_back ?? r.imageBack ?? (Array.isArray(r.images) ? r.images[1] ?? '' : ''),
          image_left: r.image_left ?? r.imageLeft ?? (Array.isArray(r.images) ? r.images[2] ?? '' : ''),
          image_right: r.image_right ?? r.imageRight ?? (Array.isArray(r.images) ? r.images[3] ?? '' : ''),
          seller_name: r.seller_name ?? r.sellerName ?? r.customer_name ?? r.customerName ?? '',
          seller_phone: r.seller_phone ?? r.sellerPhone ?? r.customer_phone ?? r.customerPhone ?? '',
          seller_address: r.seller_address ?? r.sellerAddress ?? r.customer_address ?? r.customerAddress ?? '',
          seller_aadhaar: r.seller_aadhaar ?? r.sellerAadhaar ?? '',
          purchase_date: r.purchase_date ?? r.purchaseDate ?? '',
          status: r.status ?? 'available',
          buyer_name: r.buyer_name ?? r.buyerName ?? '',
          buyer_phone: r.buyer_phone ?? r.buyerPhone ?? '',
          buyer_address: r.buyer_address ?? r.buyerAddress ?? '',
          buyer_aadhaar: r.buyer_aadhaar ?? r.buyerAadhaar ?? '',
          buyer_photo: r.buyer_photo ?? r.buyerPhoto ?? '',
          sale_date: r.sale_date ?? r.saleDate ?? r.sold_date ?? r.soldDate ?? '',
          final_sale_price: String(r.final_sale_price ?? r.finalSalePrice ?? r.sale_price ?? r.salePrice ?? ''),
          payment_mode: r.payment_mode ?? r.paymentMode ?? 'cash',
          sale_finance_company: r.sale_finance_company ?? r.saleFinanceCompany ?? '',
          sale_down_payment: String(r.sale_down_payment ?? r.saleDownPayment ?? ''),
          sale_loan_amount: String(r.sale_loan_amount ?? r.saleLoanAmount ?? ''),
          sale_bank_name: r.sale_bank_name ?? r.saleBankName ?? '',
          sale_txn_ref: r.sale_txn_ref ?? r.saleTxnRef ?? ''
        })
      }
    }

    // 3. Sales
    if (Array.isArray(data.sales)) {
      db.prepare('DELETE FROM sales').run()
      const insertSale = db.prepare(`
        INSERT INTO sales (
          id, bike_id, bike_name, bike_number, buyer_name, buyer_phone, buyer_address,
          buyer_aadhaar, buyer_photo, sale_price, sale_date, payment_mode,
          sale_finance_company, sale_down_payment, sale_loan_amount, sale_bank_name, sale_txn_ref, notes
        ) VALUES (
          @id, @bike_id, @bike_name, @bike_number, @buyer_name, @buyer_phone, @buyer_address,
          @buyer_aadhaar, @buyer_photo, @sale_price, @sale_date, @payment_mode,
          @sale_finance_company, @sale_down_payment, @sale_loan_amount, @sale_bank_name, @sale_txn_ref, @notes
        )
      `)
      for (const r of data.sales) {
        insertSale.run({
          id: r.id,
          bike_id: Number(r.bike_id ?? r.bikeId ?? 0),
          bike_name: r.bike_name ?? r.bikeName ?? '',
          bike_number: r.bike_number ?? r.bikeNumber ?? '',
          buyer_name: r.buyer_name ?? r.buyerName ?? '',
          buyer_phone: r.buyer_phone ?? r.buyerPhone ?? '',
          buyer_address: r.buyer_address ?? r.buyerAddress ?? '',
          buyer_aadhaar: r.buyer_aadhaar ?? r.buyerAadhaar ?? '',
          buyer_photo: r.buyer_photo ?? r.buyerPhoto ?? '',
          sale_price: String(r.sale_price ?? r.salePrice ?? '0'),
          sale_date: r.sale_date ?? r.saleDate ?? '',
          payment_mode: r.payment_mode ?? r.paymentMode ?? 'cash',
          sale_finance_company: r.sale_finance_company ?? r.saleFinanceCompany ?? '',
          sale_down_payment: String(r.sale_down_payment ?? r.saleDownPayment ?? ''),
          sale_loan_amount: String(r.sale_loan_amount ?? r.saleLoanAmount ?? ''),
          sale_bank_name: r.sale_bank_name ?? r.saleBankName ?? '',
          sale_txn_ref: r.sale_txn_ref ?? r.saleTxnRef ?? '',
          notes: r.notes ?? ''
        })
      }
    }

    // 4. Workers
    if (Array.isArray(data.workers)) {
      db.prepare('DELETE FROM workers').run()
      const insertWorker = db.prepare(`
        INSERT INTO workers (
          id, name, role, phone, address, aadhaar, joining_date, salary_type,
          base_salary, daily_batta, advance_amount, status, notes
        ) VALUES (
          @id, @name, @role, @phone, @address, @aadhaar, @joining_date, @salary_type,
          @base_salary, @daily_batta, @advance_amount, @status, @notes
        )
      `)
      for (const r of data.workers) {
        insertWorker.run({
          id: r.id,
          name: r.name ?? '',
          role: r.role ?? 'Sales',
          phone: r.phone ?? '',
          address: r.address ?? '',
          aadhaar: r.aadhaar ?? '',
          joining_date: r.joining_date ?? r.joiningDate ?? '',
          salary_type: r.salary_type ?? r.salaryType ?? 'monthly',
          base_salary: String(r.base_salary ?? r.baseSalary ?? '0'),
          daily_batta: String(r.daily_batta ?? r.dailyBatta ?? '0'),
          advance_amount: String(r.advance_amount ?? r.advanceAmount ?? '0'),
          status: r.status ?? 'active',
          notes: r.notes ?? ''
        })
      }
    }

    // 5. Attendance
    if (Array.isArray(data.attendance)) {
      db.prepare('DELETE FROM attendance').run()
      const insertAtt = db.prepare(`
        INSERT INTO attendance (id, worker_id, date, status, notes)
        VALUES (@id, @worker_id, @date, @status, @notes)
      `)
      for (const r of data.attendance) {
        insertAtt.run({
          id: r.id,
          worker_id: Number(r.worker_id ?? r.workerId ?? 0),
          date: r.date ?? '',
          status: r.status ?? 'present',
          notes: r.notes ?? ''
        })
      }
    }

    // 6. Expenses
    if (Array.isArray(data.expenses)) {
      db.prepare('DELETE FROM expenses').run()
      const insertExp = db.prepare(`
        INSERT INTO expenses (
          id, title, category, amount, date, payment_mode, vendor_name, bike_number, notes, receipt_image
        ) VALUES (
          @id, @title, @category, @amount, @date, @payment_mode, @vendor_name, @bike_number, @notes, @receipt_image
        )
      `)
      for (const r of data.expenses) {
        insertExp.run({
          id: r.id,
          title: r.title ?? '',
          category: r.category ?? 'Others',
          amount: String(r.amount ?? '0'),
          date: r.date ?? '',
          payment_mode: r.payment_mode ?? r.paymentMode ?? 'cash',
          vendor_name: r.vendor_name ?? r.vendorName ?? '',
          bike_number: r.bike_number ?? r.bikeNumber ?? '',
          notes: r.notes ?? '',
          receipt_image: r.receipt_image ?? r.receiptImage ?? ''
        })
      }
    }

    syncYardBikeCounts(db)
  })

  runTransaction()
  return { success: true }
}

