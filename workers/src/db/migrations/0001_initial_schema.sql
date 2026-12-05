-- D1 Migration: Complete schema (v13 equivalent)
-- Run via: wrangler d1 migrations apply bike-management --local

-- Meta table to track schema version
CREATE TABLE IF NOT EXISTS schema_version (
  id      INTEGER PRIMARY KEY CHECK (id = 1),
  version INTEGER NOT NULL DEFAULT 0
);

INSERT OR IGNORE INTO schema_version (id, version) VALUES (1, 0);

-- yards table
CREATE TABLE IF NOT EXISTS yards (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  yard_name   TEXT    NOT NULL DEFAULT '',
  phone       TEXT    NOT NULL DEFAULT '',
  address     TEXT    NOT NULL DEFAULT '',
  email       TEXT    NOT NULL DEFAULT '',
  total_bikes INTEGER NOT NULL DEFAULT 0,
  notes       TEXT    NOT NULL DEFAULT ''
);

-- bikes table (all columns from migration v11)
CREATE TABLE IF NOT EXISTS bikes (
  id                  INTEGER PRIMARY KEY AUTOINCREMENT,
  bike_name           TEXT NOT NULL DEFAULT '',
  bike_number         TEXT NOT NULL DEFAULT '',
  engine_number       TEXT NOT NULL DEFAULT '',
  chassis_number      TEXT NOT NULL DEFAULT '',
  model_year          TEXT NOT NULL DEFAULT '',
  brand               TEXT NOT NULL DEFAULT '',
  color               TEXT NOT NULL DEFAULT '',
  owner_count         TEXT NOT NULL DEFAULT '1',
  fine_amount         TEXT NOT NULL DEFAULT '',
  fine_details        TEXT NOT NULL DEFAULT '',
  finance_status      TEXT NOT NULL DEFAULT 'no',
  finance_name        TEXT NOT NULL DEFAULT '',
  finance_amount      TEXT NOT NULL DEFAULT '',
  purchase_price      TEXT NOT NULL DEFAULT '',
  selling_price       TEXT NOT NULL DEFAULT '',
  expense_amount      TEXT NOT NULL DEFAULT '',
  condition           TEXT NOT NULL DEFAULT 'good',
  km_reading          TEXT NOT NULL DEFAULT '',
  insurance_expiry    TEXT NOT NULL DEFAULT '',
  rc_status           TEXT NOT NULL DEFAULT 'available',
  yard_name           TEXT NOT NULL DEFAULT '',
  notes               TEXT NOT NULL DEFAULT '',
  status              TEXT NOT NULL DEFAULT 'available',
  seller_name         TEXT NOT NULL DEFAULT '',
  seller_phone        TEXT NOT NULL DEFAULT '',
  seller_address      TEXT NOT NULL DEFAULT '',
  seller_aadhaar      TEXT NOT NULL DEFAULT '',
  purchase_date       TEXT NOT NULL DEFAULT '',
  buyer_name          TEXT NOT NULL DEFAULT '',
  buyer_phone         TEXT NOT NULL DEFAULT '',
  buyer_address       TEXT NOT NULL DEFAULT '',
  buyer_aadhaar       TEXT NOT NULL DEFAULT '',
  buyer_photo         TEXT NOT NULL DEFAULT '',
  sale_date           TEXT NOT NULL DEFAULT '',
  final_sale_price    TEXT NOT NULL DEFAULT '',
  payment_mode        TEXT NOT NULL DEFAULT 'cash',
  sale_finance_company TEXT NOT NULL DEFAULT '',
  sale_down_payment   TEXT NOT NULL DEFAULT '',
  sale_loan_amount    TEXT NOT NULL DEFAULT '',
  sale_bank_name      TEXT NOT NULL DEFAULT '',
  sale_txn_ref        TEXT NOT NULL DEFAULT '',
  image_front         TEXT NOT NULL DEFAULT '',
  image_back          TEXT NOT NULL DEFAULT '',
  image_left          TEXT NOT NULL DEFAULT '',
  image_right         TEXT NOT NULL DEFAULT ''
);

-- sales table
CREATE TABLE IF NOT EXISTS sales (
  id                    INTEGER PRIMARY KEY AUTOINCREMENT,
  bike_id               INTEGER NOT NULL,
  bike_name             TEXT NOT NULL DEFAULT '',
  bike_number           TEXT NOT NULL DEFAULT '',
  buyer_name            TEXT NOT NULL DEFAULT '',
  buyer_phone           TEXT NOT NULL DEFAULT '',
  buyer_address         TEXT NOT NULL DEFAULT '',
  buyer_aadhaar         TEXT NOT NULL DEFAULT '',
  buyer_photo           TEXT NOT NULL DEFAULT '',
  sale_price            TEXT NOT NULL DEFAULT '',
  sale_date             TEXT NOT NULL DEFAULT '',
  payment_mode          TEXT NOT NULL DEFAULT 'cash',
  sale_finance_company  TEXT NOT NULL DEFAULT '',
  sale_down_payment     TEXT NOT NULL DEFAULT '',
  sale_loan_amount      TEXT NOT NULL DEFAULT '',
  sale_bank_name        TEXT NOT NULL DEFAULT '',
  sale_txn_ref          TEXT NOT NULL DEFAULT '',
  notes                 TEXT NOT NULL DEFAULT ''
);

-- workers table
CREATE TABLE IF NOT EXISTS workers (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  name            TEXT NOT NULL DEFAULT '',
  role            TEXT NOT NULL DEFAULT 'Sales',
  phone           TEXT NOT NULL DEFAULT '',
  address         TEXT NOT NULL DEFAULT '',
  aadhaar         TEXT NOT NULL DEFAULT '',
  joining_date    TEXT NOT NULL DEFAULT '',
  salary_type     TEXT NOT NULL DEFAULT 'monthly',
  base_salary     TEXT NOT NULL DEFAULT '0',
  daily_batta     TEXT NOT NULL DEFAULT '0',
  advance_amount  TEXT NOT NULL DEFAULT '0',
  status          TEXT NOT NULL DEFAULT 'active',
  notes           TEXT NOT NULL DEFAULT ''
);

-- attendance table
CREATE TABLE IF NOT EXISTS attendance (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  worker_id INTEGER NOT NULL,
  date      TEXT NOT NULL,
  status    TEXT NOT NULL DEFAULT 'present',
  notes     TEXT NOT NULL DEFAULT '',
  UNIQUE(worker_id, date)
);

-- expenses table
CREATE TABLE IF NOT EXISTS expenses (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  title           TEXT NOT NULL DEFAULT '',
  category        TEXT NOT NULL DEFAULT 'Others',
  amount          TEXT NOT NULL DEFAULT '0',
  date            TEXT NOT NULL DEFAULT '',
  payment_mode    TEXT NOT NULL DEFAULT 'cash',
  vendor_name     TEXT NOT NULL DEFAULT '',
  bike_number     TEXT NOT NULL DEFAULT '',
  notes           TEXT NOT NULL DEFAULT '',
  receipt_image   TEXT NOT NULL DEFAULT ''
);

-- settings table
CREATE TABLE IF NOT EXISTS settings (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL DEFAULT ''
);
INSERT OR IGNORE INTO settings (key, value) VALUES ('asset_amount', '0');

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_bikes_bike_number ON bikes(bike_number);
CREATE INDEX IF NOT EXISTS idx_bikes_yard_name ON bikes(yard_name);
CREATE INDEX IF NOT EXISTS idx_bikes_status ON bikes(status);
CREATE INDEX IF NOT EXISTS idx_expenses_bike_number ON expenses(bike_number);
CREATE INDEX IF NOT EXISTS idx_sales_bike_id ON sales(bike_id);
CREATE INDEX IF NOT EXISTS idx_attendance_worker_date ON attendance(worker_id, date);

-- Update schema version
UPDATE schema_version SET version = 13 WHERE id = 1;