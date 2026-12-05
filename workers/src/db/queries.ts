// Prepared SQL statements for D1

// Yards
export const YARDS_QUERIES = {
  getAll: 'SELECT * FROM yards ORDER BY id ASC',
  getById: 'SELECT * FROM yards WHERE id = ?',
  insert: `
    INSERT INTO yards (yard_name, phone, address, email, total_bikes, notes)
    VALUES (?, ?, ?, ?, ?, ?)
  `,
  update: `
    UPDATE yards
    SET yard_name = ?, phone = ?, address = ?, email = ?, total_bikes = ?, notes = ?
    WHERE id = ?
  `,
  delete: 'DELETE FROM yards WHERE id = ?',
  getRegisteredCount: `
    SELECT COUNT(*) as cnt FROM bikes WHERE LOWER(TRIM(yard_name)) = LOWER(TRIM(?))
  `,
}

// Bikes
export const BIKES_QUERIES = {
  getAll: 'SELECT * FROM bikes ORDER BY id DESC',
  getById: 'SELECT * FROM bikes WHERE id = ?',
  insert: `
    INSERT INTO bikes (
      bike_name, bike_number, engine_number, chassis_number, model_year,
      brand, color, owner_count, fine_amount, fine_details, finance_status,
      finance_name, finance_amount, purchase_price, expense_amount, selling_price,
      condition, km_reading, insurance_expiry, rc_status, yard_name, notes, status,
      seller_name, seller_phone, seller_address, seller_aadhaar, purchase_date,
      buyer_name, buyer_phone, buyer_address, buyer_aadhaar, buyer_photo,
      sale_date, final_sale_price, payment_mode, sale_finance_company,
      sale_down_payment, sale_loan_amount, sale_bank_name, sale_txn_ref,
      image_front, image_back, image_left, image_right
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `,
  update: `
    UPDATE bikes SET
      bike_name = ?, bike_number = ?, engine_number = ?, chassis_number = ?, model_year = ?,
      brand = ?, color = ?, owner_count = ?, fine_amount = ?, fine_details = ?,
      finance_status = ?, finance_name = ?, finance_amount = ?, purchase_price = ?,
      expense_amount = ?, selling_price = ?, condition = ?, km_reading = ?,
      insurance_expiry = ?, rc_status = ?, yard_name = ?, notes = ?, status = ?,
      seller_name = ?, seller_phone = ?, seller_address = ?, seller_aadhaar = ?,
      purchase_date = ?, buyer_name = ?, buyer_phone = ?, buyer_address = ?,
      buyer_aadhaar = ?, buyer_photo = ?, sale_date = ?, final_sale_price = ?,
      payment_mode = ?, sale_finance_company = ?, sale_down_payment = ?,
      sale_loan_amount = ?, sale_bank_name = ?, sale_txn_ref = ?,
      image_front = ?, image_back = ?, image_left = ?, image_right = ?
    WHERE id = ?
  `,
  updateStatus: 'UPDATE bikes SET status = ? WHERE id = ?',
  delete: 'DELETE FROM bikes WHERE id = ?',
  getExpensesForSync: 'SELECT amount, bike_number, title, notes, vendor_name FROM expenses',
  getAllForExpenseSync: 'SELECT id, bike_name, bike_number, expense_amount FROM bikes',
  updateExpenseAmount: 'UPDATE bikes SET expense_amount = ? WHERE id = ?',
}

// Sales
export const SALES_QUERIES = {
  getAll: 'SELECT * FROM sales ORDER BY id DESC',
  getById: 'SELECT * FROM sales WHERE id = ?',
  insert: `
    INSERT INTO sales (
      bike_id, bike_name, bike_number, buyer_name, buyer_phone,
      buyer_address, buyer_aadhaar, buyer_photo, sale_price, sale_date,
      payment_mode, sale_finance_company, sale_down_payment, sale_loan_amount,
      sale_bank_name, sale_txn_ref, notes
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `,
  delete: 'DELETE FROM sales WHERE id = ?',
}

// Workers
export const WORKERS_QUERIES = {
  getAll: 'SELECT * FROM workers ORDER BY id DESC',
  getById: 'SELECT * FROM workers WHERE id = ?',
  insert: `
    INSERT INTO workers (
      name, role, phone, address, aadhaar, joining_date,
      salary_type, base_salary, daily_batta, advance_amount, status, notes
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `,
  update: `
    UPDATE workers SET
      name = ?, role = ?, phone = ?, address = ?, aadhaar = ?,
      joining_date = ?, salary_type = ?, base_salary = ?, daily_batta = ?,
      advance_amount = ?, status = ?, notes = ?
    WHERE id = ?
  `,
  delete: 'DELETE FROM workers WHERE id = ?',
  deleteAttendance: 'DELETE FROM attendance WHERE worker_id = ?',
}

// Attendance
export const ATTENDANCE_QUERIES = {
  getByMonth: 'SELECT * FROM attendance WHERE date LIKE ? ORDER BY date ASC',
  upsert: `
    INSERT INTO attendance (worker_id, date, status, notes)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(worker_id, date) DO UPDATE SET
      status = excluded.status,
      notes = excluded.notes
  `,
}

// Expenses
export const EXPENSES_QUERIES = {
  getAll: 'SELECT * FROM expenses ORDER BY date DESC, id DESC',
  getById: 'SELECT * FROM expenses WHERE id = ?',
  insert: `
    INSERT INTO expenses (
      title, category, amount, date, payment_mode, vendor_name, bike_number, notes, receipt_image
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `,
  update: `
    UPDATE expenses SET
      title = ?, category = ?, amount = ?, date = ?, payment_mode = ?,
      vendor_name = ?, bike_number = ?, notes = ?, receipt_image = ?
    WHERE id = ?
  `,
  delete: 'DELETE FROM expenses WHERE id = ?',
}

// Settings
export const SETTINGS_QUERIES = {
  get: 'SELECT value FROM settings WHERE key = ?',
  set: 'INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)',
}

// Backup/Restore
export const BACKUP_QUERIES = {
  getYards: 'SELECT * FROM yards',
  getBikes: 'SELECT * FROM bikes',
  getSales: 'SELECT * FROM sales',
  getWorkers: 'SELECT * FROM workers',
  getAttendance: 'SELECT * FROM attendance',
  getExpenses: 'SELECT * FROM expenses',
}