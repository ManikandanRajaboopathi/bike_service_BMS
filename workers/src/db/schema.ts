// D1 Database Types - matches the schema in migrations
export interface Yard {
  id: number
  yard_name: string
  phone: string
  address: string
  email: string
  total_bikes: number
  notes: string
}

export interface Bike {
  id: number
  bike_name: string
  bike_number: string
  engine_number: string
  chassis_number: string
  model_year: string
  brand: string
  color: string
  owner_count: string
  fine_amount: string
  fine_details: string
  finance_status: string
  finance_name: string
  finance_amount: string
  purchase_price: string
  selling_price: string
  expense_amount: string
  condition: string
  km_reading: string
  insurance_expiry: string
  rc_status: string
  yard_name: string
  notes: string
  status: string
  seller_name: string
  seller_phone: string
  seller_address: string
  seller_aadhaar: string
  purchase_date: string
  buyer_name: string
  buyer_phone: string
  buyer_address: string
  buyer_aadhaar: string
  buyer_photo: string
  sale_date: string
  final_sale_price: string
  payment_mode: string
  sale_finance_company: string
  sale_down_payment: string
  sale_loan_amount: string
  sale_bank_name: string
  sale_txn_ref: string
  image_front: string
  image_back: string
  image_left: string
  image_right: string
}

export interface SaleRecord {
  id: number
  bike_id: number
  bike_name: string
  bike_number: string
  buyer_name: string
  buyer_phone: string
  buyer_address: string
  buyer_aadhaar: string
  buyer_photo: string
  sale_price: string
  sale_date: string
  payment_mode: string
  sale_finance_company: string
  sale_down_payment: string
  sale_loan_amount: string
  sale_bank_name: string
  sale_txn_ref: string
  notes: string
}

export interface Worker {
  id: number
  name: string
  role: string
  phone: string
  address: string
  aadhaar: string
  joining_date: string
  salary_type: string
  base_salary: string
  daily_batta: string
  advance_amount: string
  status: string
  notes: string
}

export interface AttendanceRecord {
  id: number
  worker_id: number
  date: string
  status: string
  notes: string
}

export interface ExpenseRecord {
  id: number
  title: string
  category: string
  amount: string
  date: string
  payment_mode: string
  vendor_name: string
  bike_number: string
  notes: string
  receipt_image: string
}

export interface Setting {
  key: string
  value: string
}

// Type for database results
export type DbResult<T> = T & { lastInsertRowid?: number; changes?: number }