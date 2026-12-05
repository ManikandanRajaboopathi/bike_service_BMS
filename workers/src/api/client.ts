// API Client abstraction for Electron and Web

import type { Bike, BikeFormData, SaleRecord, Worker, AttendanceRecord, ExpenseRecord, Yard } from '../types'

// Type definitions for API responses
export interface ApiResponse<T> {
  data?: T
  error?: string
  success?: boolean
  message?: string
}

export interface BikeWithExpense extends Bike {
  expenseAmount: string
}

// Client interface
export interface ApiClient {
  // Auth
  login: (username: string, password: string) => Promise<ApiResponse<{ user: { username: string } }>>
  logout: () => Promise<ApiResponse<{ success: boolean }>>
  getMe: () => Promise<ApiResponse<{ user: { username: string } }>>
   
  // Yards
  getYards: () => Promise<ApiResponse<Yard[]>>
  createYard: (yard: Omit<Yard, 'id'>) => Promise<ApiResponse<Yard>>
  updateYard: (yard: Yard) => Promise<ApiResponse<Yard>>
  deleteYard: (id: number) => Promise<ApiResponse<{ success: boolean }>>
   
  // Bikes
  getBikes: () => Promise<ApiResponse<BikeWithExpense[]>>
  createBike: (bike: BikeFormData) => Promise<ApiResponse<Bike>>
  updateBike: (bike: Bike) => Promise<ApiResponse<Bike>>
  updateBikeStatus: (id: number, status: string) => Promise<ApiResponse<{ id: number; status: string }>>
  sellBike: (bikeId: number, sale: any) => Promise<ApiResponse<{ id: number }>>
  deleteBike: (id: number) => Promise<ApiResponse<{ success: boolean }>>
   
  // Sales
  getSales: () => Promise<ApiResponse<SaleRecord[]>>
  deleteSale: (id: number) => Promise<ApiResponse<{ success: boolean }>>
   
  // Workers
  getWorkers: () => Promise<ApiResponse<Worker[]>>
  createWorker: (worker: Omit<Worker, 'id'>) => Promise<ApiResponse<Worker>>
  updateWorker: (worker: Worker) => Promise<ApiResponse<Worker>>
  deleteWorker: (id: number) => Promise<ApiResponse<{ success: boolean }>>
   
  // Attendance
  getAttendance: (month: string) => Promise<ApiResponse<AttendanceRecord[]>>
  markAttendance: (attendance: AttendanceRecord) => Promise<ApiResponse<AttendanceRecord>>
   
  // Expenses
  getExpenses: () => Promise<ApiResponse<ExpenseRecord[]>>
  createExpense: (expense: Omit<ExpenseRecord, 'id'>) => Promise<ApiResponse<ExpenseRecord>>
  updateExpense: (expense: ExpenseRecord) => Promise<ApiResponse<ExpenseRecord>>
  deleteExpense: (id: number) => Promise<ApiResponse<{ success: boolean }>>
   
  // Settings
  getSetting: (key: string) => Promise<ApiResponse<{ key: string; value: string }>>
  setSetting: (key: string, value: string) => Promise<ApiResponse<{ key: string; value: string }>>
   
  // Backup/Restore
  backup: () => Promise<ApiResponse<any>>
  restore: (data: any) => Promise<ApiResponse<{ success: boolean }>>
   
  // Images
  uploadImage: (file: File, bikeId: number, position: 'front' | 'back' | 'left' | 'right') => Promise<ApiResponse<{ key: string; url: string; size: number }>>
  getImageUrl: (key: string) => string
  deleteImage: (key: string) => Promise<ApiResponse<{ success: boolean }>>
}

// Electron implementation using IPC
const electronClient: ApiClient = {
  // Auth - not used in Electron (uses localStorage)
  async login(username: string, password: string) {
    // Electron uses localStorage auth, but we can validate against the hardcoded config
    const { AUTH_CONFIG } = await import('../config/auth.config')
    if (username === AUTH_CONFIG.username && password === AUTH_CONFIG.password) {
      return { success: true, data: { user: { username } } }
    }
    return { success: false, error: 'Invalid credentials' }
  },
  
  async logout() {
    return { success: true }
  },
  
  async getMe() {
    return { success: true, data: { user: { username: 'admin' } } }
  },
  
  // Yards
  async getYards() {
    const data = await invoke<Yard[]>('yards:getAll')
    return { success: true, data }
  },
  
  async createYard(yard) {
    const data = await invoke<Yard>('yards:add', yard)
    return { success: true, data }
  },
  
  async updateYard(yard) {
    const data = await invoke<Yard>('yards:update', yard)
    return { success: true, data }
  },
  
  async deleteYard(id) {
    await invoke('yards:delete', id)
    return { success: true }
  },
  
  // Bikes
  async getBikes() {
    const data = await invoke<BikeWithExpense[]>('bikes:getAll')
    return { success: true, data }
  },
  
  async createBike(bike) {
    const data = await invoke<Bike>('bikes:add', bike)
    return { success: true, data }
  },
  
  async updateBike(bike) {
    const data = await invoke<Bike>('bikes:update', bike)
    return { success: true, data }
  },
  
  async updateBikeStatus(id, status) {
    const data = await invoke<{ id: number; status: string }>('bikes:updateStatus', { id, status })
    return { success: true, data }
  },
  
  async sellBike(bikeId, sale) {
    const data = await invoke<{ id: number }>('bikes:sell', { ...sale, bikeId })
    return { success: true, data }
  },
  
  async deleteBike(id) {
    await invoke('bikes:delete', id)
    return { success: true }
  },
  
  // Sales
  async getSales() {
    const data = await invoke<SaleRecord[]>('sales:getAll')
    return { success: true, data }
  },
  
  async deleteSale(id) {
    await invoke('sales:delete', id)
    return { success: true }
  },
  
  // Workers
  async getWorkers() {
    const data = await invoke<Worker[]>('workers:getAll')
    return { success: true, data }
  },
  
  async createWorker(worker) {
    const data = await invoke<Worker>('workers:add', worker)
    return { success: true, data }
  },
  
  async updateWorker(worker) {
    const data = await invoke<Worker>('workers:update', worker)
    return { success: true, data }
  },
  
  async deleteWorker(id) {
    await invoke('workers:delete', id)
    return { success: true }
  },
  
  // Attendance
  async getAttendance(month) {
    const data = await invoke<AttendanceRecord[]>('attendance:getByMonth', month)
    return { success: true, data }
  },
  
  async markAttendance(attendance) {
    const data = await invoke<AttendanceRecord>('attendance:mark', attendance)
    return { success: true, data }
  },
  
  // Expenses
  async getExpenses() {
    const data = await invoke<ExpenseRecord[]>('expenses:getAll')
    return { success: true, data }
  },
  
  async createExpense(expense) {
    const data = await invoke<ExpenseRecord>('expenses:add', expense)
    return { success: true, data }
  },
  
  async updateExpense(expense) {
    const data = await invoke<ExpenseRecord>('expenses:update', expense)
    return { success: true, data }
  },
  
  async deleteExpense(id) {
    await invoke('expenses:delete', id)
    return { success: true }
  },
  
  // Settings
  async getSetting(key) {
    const value = await invoke<string>('settings:get', key)
    return { success: true, data: { key, value } }
  },
  
  async setSetting(key, value) {
    await invoke('settings:set', { key, value })
    return { success: true, data: { key, value } }
  },
  
  // Backup/Restore
  async backup() {
    const data = await invoke<any>('db:backup')
    return { success: true, data }
  },
  
  async restore(data) {
    const result = await invoke('db:restore', data)
    return { success: true, data: result }
  },
  
  // Images - not applicable in Electron (base64 in DB)
  async uploadImage() {
    return { success: false, error: 'Image upload not supported in Electron mode' }
  },
  
  getImageUrl(key: string) {
    return `${this.getBaseUrl()}/v3/${process.env.CLOUDINARY_CLOUD_NAME}.cloudinary.com/v3/${process.env.IMAGES_CLOUDINARY || 'bike-images'}/files:get/${key}`
  },
  
  async deleteImage(key: string) {
    const cloudUrl = `https://${process.env.CLOUDINARY_CLOUD_NAME}.cloudinary.com/v3/${process.env.IMAGES_CLOUDINARY || 'bike-images'}/files/${key}?expiresIn=3600`
    return this.request<{ success: boolean }>(cloudUrl, { method: 'DELETE' })
  },
}

// Web implementation using fetch
const webClient: ApiClient = {
  getBaseUrl(): string {
    // Use environment variable or default to same origin
    return (process.env.VITE_API_BASE ?? '') || ''
  },
  
  async request<T>(path: string, options: RequestInit = {}): Promise<ApiResponse<T>> {
    const url = `${this.getBaseUrl()}${path}`
    
    const response = await fetch(url, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
      credentials: 'include', // Include cookies for session auth
    })
    
    const contentType = response.headers.get('Content-Type')
    const isJson = contentType?.includes('application/json')
    
    if (!response.ok) {
      const errorData = isJson ? await response.json() : { error: response.statusText }
      return { success: false, error: errorData.error || `HTTP ${response.status}` }
    }
    
    if (response.status === 204) {
      return { success: true }
    }
    
    const data = isJson ? await response.json() : await response.text()
    return { success: true, data }
  },
  
  // Auth
  async login(username: string, password: string) {
    return this.request<{ user: { username: string } }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    })
  },
  
  async logout() {
    return this.request<{ success: boolean }>('/api/auth/logout', { method: 'POST' })
  },
  
  async getMe() {
    return this.request<{ user: { username: string } }>('/api/auth/me')
  },
  
  // Yards
  async getYards() {
    return this.request<Yard[]>('/api/yards')
  },
  
  async createYard(yard) {
    return this.request<Yard>('/api/yards', {
      method: 'POST',
      body: JSON.stringify(yard),
    })
  },
  
  async updateYard(yard) {
    return this.request<Yard>(`/api/yards/${yard.id}`, {
      method: 'PUT',
      body: JSON.stringify(yard),
    })
  },
  
  async deleteYard(id) {
    return this.request<{ success: boolean }>(`/api/yards/${id}`, { method: 'DELETE' })
  },
  
  // Bikes
  async getBikes() {
    return this.request<BikeWithExpense[]>('/api/bikes')
  },
  
  async createBike(bike) {
    return this.request<Bike>('/api/bikes', {
      method: 'POST',
      body: JSON.stringify(bike),
    })
  },
  
  async updateBike(bike) {
    return this.request<Bike>(`/api/bikes/${bike.id}`, {
      method: 'PUT',
      body: JSON.stringify(bike),
    })
  },
  
  async updateBikeStatus(id, status) {
    return this.request<{ id: number; status: string }>(`/api/bikes/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ id, status }),
    })
  },
  
  async sellBike(bikeId, sale) {
    return this.request<{ id: number }>(`/api/bikes/${bikeId}/sell`, {
      method: 'POST',
      body: JSON.stringify(sale),
    })
  },
  
  async deleteBike(id) {
    return this.request<{ success: boolean }>(`/api/bikes/${id}`, { method: 'DELETE' })
  },
  
  // Sales
  async getSales() {
    return this.request<SaleRecord[]>('/api/sales')
  },
  
  async deleteSale(id) {
    return this.request<{ success: boolean }>(`/api/sales/${id}`, { method: 'DELETE' })
  },
  
  // Workers
  async getWorkers() {
    return this.request<Worker[]>('/api/workers')
  },
  
  async createWorker(worker) {
    return this.request<Worker>('/api/workers', {
      method: 'POST',
      body: JSON.stringify(worker),
    })
  },
  
  async updateWorker(worker) {
    return this.request<Worker>(`/api/workers/${worker.id}`, {
      method: 'PUT',
      body: JSON.stringify(worker),
    })
  },
  
  async deleteWorker(id) {
    return this.request<{ success: boolean }>(`/api/workers/${id}`, { method: 'DELETE' })
  },
  
  // Attendance
  async getAttendance(month) {
    return this.request<AttendanceRecord[]>(`/api/attendance?month=${month}`)
  },
  
  async markAttendance(attendance) {
    return this.request<AttendanceRecord>('/api/attendance', {
      method: 'POST',
      body: JSON.stringify(attendance),
    })
  },
  
  // Expenses
  async getExpenses() {
    return this.request<ExpenseRecord[]>('/api/expenses')
  },
  
  async createExpense(expense) {
    return this.request<ExpenseRecord>('/api/expenses', {
      method: 'POST',
      body: JSON.stringify(expense),
    })
  },
  
  async updateExpense(expense) {
    return this.request<ExpenseRecord>(`/api/expenses/${expense.id}`, {
      method: 'PUT',
      body: JSON.stringify(expense),
    })
  },
  
  async deleteExpense(id) {
    return this.request<{ success: boolean }>(`/api/expenses/${id}`, { method: 'DELETE' })
  },
  
  // Settings
  async getSetting(key) {
    return this.request<{ key: string; value: string }>(`/api/settings/${encodeURIComponent(key)}`)
  },
  
  async setSetting(key, value) {
    return this.request<{ key: string; value: string }>(`/api/settings/${encodeURIComponent(key)}`, {
      method: 'PUT',
      body: JSON.stringify({ key, value }),
    })
  },
  
  // Backup/Restore
  async backup() {
    return this.request<any>('/api/backup')
  },
  
  async restore(data) {
    return this.request<{ success: boolean }>('/api/restore', {
      method: 'POST',
      body: JSON.stringify(data),
    })
  },
  
  // Images
  async uploadImage(file, bikeId, position) {
    const formData = new FormData()
    formData.append('file', file)
    formData.append('bikeId', String(bikeId))
    formData.append('position', position)

    const cloudUrl = `https://${process.env.CLOUDINARY_CLOUD_NAME}.cloudinary.com/v3/${process.env.IMAGES_CLOUDINARY || 'bike-images'}/files/upload`
    const response = await fetch(cloudUrl, {
      method: 'POST',
      body: formData,
      credentials: 'include',
    })

    if (!response.ok) {
      const error = await response.json()
      return { success: false, error: error.error || 'Upload failed' }
    }

    const data = await response.json()
    return { success: true, data }
  },
  
  getImageUrl(key: string) {
    return `${this.getBaseUrl()}/v3/${process.env.CLOUDINARY_CLOUD_NAME}.cloudinary.com/v3/${process.env.IMAGES_CLOUDINARY || 'bike-images'}/files:get/${key}`
  },
  
  async deleteImage(key: string) {
    const cloudUrl = `https://${process.env.CLOUDINARY_CLOUD_NAME}.cloudinary.com/v3/${process.env.IMAGES_CLOUDINARY || 'bike-images'}/files/${key}?expiresIn=3600`
    return this.request<{ success: boolean }>(cloudUrl, { method: 'DELETE' })
  },
}

// Environment detection and export
export const isElectron = typeof window !== 'undefined' && !!window.electron

export const api: ApiClient = isElectron ? electronClient : webClient

// Export types
export type { Yard } from '../types'
