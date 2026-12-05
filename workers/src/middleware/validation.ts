// Validation middleware with Zod schemas

import { z } from 'zod'

// Yard schemas
export const yardSchema = z.object({
  yardName: z.string().min(1, 'Yard name is required'),
  phone: z.string().min(1, 'Phone is required'),
  address: z.string().min(1, 'Address is required'),
  email: z.string().email().optional().or(z.literal('')),
  totalBikes: z.number().int().min(0).default(0),
  notes: z.string().optional().default(''),
})

export const yardUpdateSchema = yardSchema.extend({
  id: z.number().int().positive(),
})

// Bike schemas
export const bikeSchema = z.object({
  bikeName: z.string().default(''),
  bikeNumber: z.string().default(''),
  engineNumber: z.string().default(''),
  chassisNumber: z.string().default(''),
  modelYear: z.string().default(''),
  brand: z.string().default(''),
  color: z.string().default(''),
  ownerCount: z.string().default('1'),
  fineAmount: z.string().default(''),
  fineDetails: z.string().default(''),
  financeStatus: z.enum(['no', 'yes', 'cleared']).default('no'),
  financeName: z.string().default(''),
  financeAmount: z.string().default(''),
  purchasePrice: z.string().default(''),
  expenseAmount: z.string().default(''),
  sellingPrice: z.string().default(''),
  condition: z.enum(['excellent', 'good', 'fair', 'poor']).default('good'),
  kmReading: z.string().default(''),
  insuranceExpiry: z.string().default(''),
  rcStatus: z.enum(['available', 'missing', 'pending']).default('available'),
  yardName: z.string().default(''),
  notes: z.string().default(''),
  status: z.enum(['available', 'reserved', 'sold', 'scrapped', 'transferred', 'under_repair', 'on_hold', 'returned']).default('available'),
  sellerName: z.string().default(''),
  sellerPhone: z.string().default(''),
  sellerAddress: z.string().default(''),
  sellerAadhaar: z.string().default(''),
  purchaseDate: z.string().default(''),
  buyerName: z.string().default(''),
  buyerPhone: z.string().default(''),
  buyerAddress: z.string().default(''),
  buyerAadhaar: z.string().default(''),
  buyerPhoto: z.string().default(''),
  saleDate: z.string().default(''),
  finalSalePrice: z.string().default(''),
  paymentMode: z.string().default('cash'),
  saleFinanceCompany: z.string().default(''),
  saleDownPayment: z.string().default(''),
  saleLoanAmount: z.string().default(''),
  saleBankName: z.string().default(''),
  saleTxnRef: z.string().default(''),
  imageFront: z.string().default(''),
  imageBack: z.string().default(''),
  imageLeft: z.string().default(''),
  imageRight: z.string().default(''),
})

export const bikeUpdateSchema = bikeSchema.extend({
  id: z.number().int().positive(),
})

export const bikeStatusSchema = z.object({
  id: z.number().int().positive(),
  status: z.enum(['available', 'reserved', 'sold', 'scrapped', 'transferred', 'under_repair', 'on_hold', 'returned']),
})

export const bikeSellSchema = z.object({
  bikeId: z.number().int().positive(),
  bikeName: z.string().default(''),
  bikeNumber: z.string().default(''),
  buyerName: z.string().min(1, 'Buyer name is required'),
  buyerPhone: z.string().min(1, 'Buyer phone is required'),
  buyerAddress: z.string().min(1, 'Buyer address is required'),
  buyerAadhaar: z.string().default(''),
  buyerPhoto: z.string().default(''),
  salePrice: z.string().min(1, 'Sale price is required'),
  saleDate: z.string().min(1, 'Sale date is required'),
  paymentMode: z.string().default('cash'),
  saleFinanceCompany: z.string().default(''),
  saleDownPayment: z.string().default(''),
  saleLoanAmount: z.string().default(''),
  saleBankName: z.string().default(''),
  saleTxnRef: z.string().default(''),
  notes: z.string().default(''),
})

// Sales schemas
export const saleSchema = z.object({
  bikeId: z.number().int().positive(),
  bikeName: z.string().default(''),
  bikeNumber: z.string().default(''),
  buyerName: z.string().min(1, 'Buyer name is required'),
  buyerPhone: z.string().min(1, 'Buyer phone is required'),
  buyerAddress: z.string().min(1, 'Buyer address is required'),
  buyerAadhaar: z.string().default(''),
  buyerPhoto: z.string().default(''),
  salePrice: z.string().min(1, 'Sale price is required'),
  saleDate: z.string().min(1, 'Sale date is required'),
  paymentMode: z.string().default('cash'),
  saleFinanceCompany: z.string().default(''),
  saleDownPayment: z.string().default(''),
  saleLoanAmount: z.string().default(''),
  saleBankName: z.string().default(''),
  saleTxnRef: z.string().default(''),
  notes: z.string().default(''),
})

// Workers schemas
export const workerSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  role: z.string().default('Sales'),
  phone: z.string().default(''),
  address: z.string().default(''),
  aadhaar: z.string().default(''),
  joiningDate: z.string().default(() => new Date().toISOString().split('T')[0]),
  salaryType: z.enum(['monthly', 'weekly']).default('monthly'),
  baseSalary: z.string().default('0'),
  dailyBatta: z.string().default('0'),
  advanceAmount: z.string().default('0'),
  status: z.enum(['active', 'inactive']).default('active'),
  notes: z.string().default(''),
})

export const workerUpdateSchema = workerSchema.extend({
  id: z.number().int().positive(),
})

// Attendance schemas
export const attendanceSchema = z.object({
  workerId: z.number().int().positive(),
  date: z.string().min(1, 'Date is required'),
  status: z.enum(['present', 'half_day', 'absent', 'permission']).default('present'),
  notes: z.string().optional().default(''),
})

// Expenses schemas
export const expenseSchema = z.object({
  title: z.string().min(1, 'Title is required'),
  category: z.string().default('Others'),
  amount: z.string().default('0'),
  date: z.string().min(1, 'Date is required'),
  paymentMode: z.string().default('cash'),
  vendorName: z.string().default(''),
  bikeNumber: z.string().default(''),
  notes: z.string().default(''),
  receiptImage: z.string().default(''),
})

export const expenseUpdateSchema = expenseSchema.extend({
  id: z.number().int().positive(),
})

// Settings schemas
export const settingsSchema = z.object({
  key: z.string().min(1, 'Key is required'),
  value: z.string().default(''),
})

// Auth schemas
export const loginSchema = z.object({
  username: z.string().min(1, 'Username is required'),
  password: z.string().min(1, 'Password is required'),
})

// Validation helper
export function validateBody<T>(schema: z.ZodSchema<T>) {
  return async (request: Request): Promise<{ data: T; error: null } | { data: null; error: Response }> => {
    try {
      const body = await request.json()
      const result = schema.safeParse(body)
      if (!result.success) {
        return {
          data: null as any,
          error: new Response(JSON.stringify({ error: 'Validation failed', details: result.error.flatten() }), {
            status: 400,
            headers: { 'Content-Type': 'application/json' },
          }),
        }
      }
      return { data: result.data, error: null }
    } catch (err) {
      return {
        data: null as any,
        error: new Response(JSON.stringify({ error: 'Invalid JSON body' }), {
          status: 400,
          headers: { 'Content-Type': 'application/json' },
        }),
      }
    }
  }
}

// Query parameter validation
export function validateQuery<T>(schema: z.ZodSchema<T>) {
  return (request: Request): { data: T; error: null } | { data: null; error: Response } => {
    const url = new URL(request.url)
    const params: Record<string, string> = {}
    url.searchParams.forEach((value, key) => {
      params[key] = value
    })
    
    const result = schema.safeParse(params)
    if (!result.success) {
      return {
        data: null as any,
        error: new Response(JSON.stringify({ error: 'Invalid query parameters', details: result.error.flatten() }), {
          status: 400,
          headers: { 'Content-Type': 'application/json' },
        }),
      }
    }
    return { data: result.data, error: null }
  }
}