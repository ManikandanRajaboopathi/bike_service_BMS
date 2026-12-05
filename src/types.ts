// ── Bike Status Type ────────────────────────────────────────────────────────
export type BikeStatus =
  | 'available'    // Available for sale
  | 'reserved'     // Reserved by customer
  | 'sold'         // Sale completed
  | 'scrapped'     // Moved to scrap
  | 'transferred'  // Transferred to another yard/shop
  | 'under_repair' // In service / repair
  | 'on_hold'      // Temporary hold on sale
  | 'returned'     // Customer returned bike

// ── Shared Bike type ──────────────────────────────────────────────────────────
export interface Bike {
  id: number
  bikeName: string
  bikeNumber: string
  engineNumber: string
  chassisNumber: string
  modelYear: string
  brand: string
  color: string
  ownerCount: string
  fineAmount: string
  fineDetails: string
  financeStatus: 'no' | 'yes' | 'cleared'
  financeName: string
  financeAmount: string
  purchasePrice: string
  expenseAmount?: string
  sellingPrice: string
  condition: 'excellent' | 'good' | 'fair' | 'poor'
  kmReading: string
  insuranceExpiry: string
  rcStatus: 'available' | 'missing' | 'pending'
  yardName: string
  notes: string
  // ── Status ─────────────────────────────────────────────────────────────────
  status: BikeStatus
  // ── Purchased Customer / Seller Details ────────────────────────────────────
  sellerName: string     // Customer / Seller name
  sellerPhone: string    // Customer / Seller phone
  sellerAddress: string  // Customer / Seller address
  sellerAadhaar: string  // Customer / Seller Aadhaar / ID proof
  purchaseDate: string   // Date bike was purchased from customer
  // ── Sale Details (when bike is sold or reserved) ──────────────────────────
  buyerName: string
  buyerPhone: string
  buyerAddress: string
  buyerAadhaar: string
  saleDate: string
  finalSalePrice: string
  paymentMode: 'cash' | 'upi' | 'bank_transfer' | 'finance' | string
  // ── Extended Finance & Payment details for Sale ────────────────────────────
  saleFinanceCompany?: string   // Finance Company Name (e.g. TVS Credit, Chola, HDFC)
  saleDownPayment?: string      // Down Payment Amount (₹)
  saleLoanAmount?: string       // Loan / Finance Amount (₹)
  saleBankName?: string         // Bank / App Name (e.g. SBI, GPay, PhonePe)
  saleTxnRef?: string           // Transaction / UTR / Reference No.
  buyerPhoto?: string           // Base64 customer photo URL
  // ── Bike photos ──────────────────────────────────────────────────────────
  imageFront: string     // base64 data URL or ''
  imageBack: string
  imageLeft: string
  imageRight: string
}

export type BikeFormData = Omit<Bike, 'id'>

// ── Sale Record ─────────────────────────────────────────────────────────────
export interface SaleRecord {
  id: number
  bikeId: number
  bikeName: string
  bikeNumber: string
  buyerName: string
  buyerPhone: string
  buyerAddress: string
  buyerAadhaar: string
  buyerPhoto?: string
  salePrice: string
  saleDate: string
  paymentMode: 'cash' | 'upi' | 'bank_transfer' | 'finance' | string
  saleFinanceCompany?: string
  saleDownPayment?: string
  saleLoanAmount?: string
  saleBankName?: string
  saleTxnRef?: string
  notes: string
}

export type SaleFormData = Omit<SaleRecord, 'id'>

// ── Worker & Staff Types ──────────────────────────────────────────────────
export type WorkerRole = 'Owner' | 'Sales' | 'Mechanic' | 'Yard Staff' | 'Driver' | 'Helper'
export type SalaryType = 'monthly' | 'weekly'
export type AttendanceStatus = 'present' | 'half_day' | 'absent' | 'permission'

export interface Worker {
  id: number
  name: string
  role: WorkerRole | string
  phone: string
  address: string
  aadhaar: string
  joiningDate: string
  salaryType: SalaryType
  baseSalary: string
  dailyBatta: string
  advanceAmount: string
  status: 'active' | 'inactive'
  notes: string
}

export type WorkerFormData = Omit<Worker, 'id'>

export interface AttendanceRecord {
  id?: number
  workerId: number
  date: string
  status: AttendanceStatus
  notes?: string
}

// ── Expense Types ──────────────────────────────────────────────────────────
export type ExpenseCategory =
  | 'Bike Parts'
  | 'Tea & Refreshments'
  | 'EB Bill'
  | 'Store Rent'
  | 'Fine Amount'
  | 'Store Renovation'
  | 'Water Bill'
  | 'Others'

export interface ExpenseRecord {
  id: number
  title: string
  category: ExpenseCategory | string
  amount: string
  date: string
  paymentMode: 'cash' | 'upi' | 'bank_transfer' | 'card' | string
  vendorName: string
  bikeNumber: string
  notes: string
  receiptImage?: string
}

export type ExpenseFormData = Omit<ExpenseRecord, 'id'>

