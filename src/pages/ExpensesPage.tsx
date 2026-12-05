import { useState, useEffect, useMemo, useCallback } from 'react'
import { createPortal } from 'react-dom'
import './ExpensesPage.css'
import {
  type ExpenseRecord,
  type ExpenseFormData,
  type ExpenseCategory,
  type Bike,
} from '../types'
import ExpensesPrintModal from '../components/ExpensesPrintModal/ExpensesPrintModal'

// Helper for IPC calls
const ipc = <T = unknown>(channel: string, ...args: unknown[]): Promise<T> => {
  if (typeof window === 'undefined' || !window.electron) {
    return Promise.reject(new Error('Electron IPC is not available.'))
  }
  return window.electron.invoke<T>(channel, ...args)
}

const PAYMENT_MODE_MAP: Record<string, { label: string; color: string; bg: string; icon: string }> = {
  cash: { label: 'Cash', color: '#15803d', bg: '#dcfce7', icon: 'bi-cash-stack' },
  upi: { label: 'UPI / GPay', color: '#0369a1', bg: '#e0f2fe', icon: 'bi-qr-code-scan' },
  bank_transfer: { label: 'Bank Transfer', color: '#7e22ce', bg: '#f3e8ff', icon: 'bi-bank' },
  card: { label: 'Card', color: '#c2410c', bg: '#fff7ed', icon: 'bi-credit-card-fill' },
}

export const EXPENSE_CATEGORIES: {
  key: ExpenseCategory
  label: string
  icon: string
  cls: string
  color: string
}[] = [
    { key: 'Bike Parts', label: '🔧 Bike Parts & Spares', icon: 'bi-wrench-adjustable-circle-fill', cls: 'exp-cat-badge--parts', color: '#ea580c' },
    { key: 'Tea & Refreshments', label: '☕ Tea & Refreshments', icon: 'bi-cup-hot-fill', cls: 'exp-cat-badge--tea', color: '#b45309' },
    { key: 'EB Bill', label: '⚡ EB Bill / Electricity', icon: 'bi-lightning-charge-fill', cls: 'exp-cat-badge--eb', color: '#1d4ed8' },
    { key: 'Store Rent', label: '🏢 Store / Showroom Rent', icon: 'bi-building-fill', cls: 'exp-cat-badge--rent', color: '#7e22ce' },
    { key: 'Fine Amount', label: '🚨 Traffic Fine / Penalty', icon: 'bi-exclamation-octagon-fill', cls: 'exp-cat-badge--fine', color: '#b91c1c' },
    { key: 'Store Renovation', label: '🔨 Store Renovation / Works', icon: 'bi-tools', cls: 'exp-cat-badge--renovation', color: '#15803d' },
    { key: 'Water Bill', label: '🚰 Water & Utility Bill', icon: 'bi-droplet-fill', cls: 'exp-cat-badge--water', color: '#0369a1' },
    { key: 'Others', label: '📦 Others / General', icon: 'bi-wallet-fill', cls: 'exp-cat-badge--others', color: '#475569' },
  ]

export default function ExpensesPage() {
  const [expenses, setExpenses] = useState<ExpenseRecord[]>([])
  const [stockBikes, setStockBikes] = useState<Bike[]>([])
  const [loading, setLoading] = useState(true)

  // Filters & Search
  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('')
  const [monthFilter, setMonthFilter] = useState<string>(new Date().toISOString().substring(0, 7))
  const [paymentFilter, setPaymentFilter] = useState('')

  // Modals state
  const [addModalOpen, setAddModalOpen] = useState(false)
  const [editExpense, setEditExpense] = useState<ExpenseRecord | null>(null)
  const [deleteExpense, setDeleteExpense] = useState<ExpenseRecord | null>(null)
  const [viewExpense, setViewExpense] = useState<ExpenseRecord | null>(null)
  const [showPrintModal, setShowPrintModal] = useState(false)
  const [toastMessage, setToastMessage] = useState<string | null>(null)

  // Form State
  const initialForm: ExpenseFormData = {
    title: '',
    category: 'Bike Parts',
    amount: '',
    date: new Date().toISOString().split('T')[0],
    paymentMode: 'cash',
    vendorName: '',
    bikeNumber: '',
    notes: '',
    receiptImage: '',
  }
  const [form, setForm] = useState<ExpenseFormData>(initialForm)

  const showToast = (msg: string) => {
    setToastMessage(msg)
    setTimeout(() => setToastMessage(null), 3500)
  }

  // Load Expenses & Bikes
  const fetchExpenses = useCallback(async () => {
    try {
      setLoading(true)
      const data = await ipc<ExpenseRecord[]>('expenses:getAll')
      setExpenses(data)
      const bData = await ipc<Bike[]>('bikes:getAll')
      if (bData) setStockBikes(bData)
    } catch (err) {
      console.warn('[ExpensesPage] fetch error fallback:', err)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchExpenses()
  }, [fetchExpenses])

  // Filter stock bikes so only unsold/in-stock bikes appear in dropdown
  const availableStockBikes = useMemo(() => {
    return stockBikes.filter(b => b.status !== 'sold' || (!!form.bikeNumber && b.bikeNumber === form.bikeNumber))
  }, [stockBikes, form.bikeNumber])

  // Filtered Expenses
  const filteredExpenses = useMemo(() => {
    return expenses.filter(e => {
      const matchSearch =
        e.title.toLowerCase().includes(search.toLowerCase()) ||
        e.vendorName.toLowerCase().includes(search.toLowerCase()) ||
        e.bikeNumber.toLowerCase().includes(search.toLowerCase()) ||
        e.notes.toLowerCase().includes(search.toLowerCase())
      const matchCategory = !categoryFilter || e.category === categoryFilter
      const matchMonth = !monthFilter || e.date.startsWith(monthFilter)
      const matchPayment = !paymentFilter || e.paymentMode === paymentFilter
      return matchSearch && matchCategory && matchMonth && matchPayment
    })
  }, [expenses, search, categoryFilter, monthFilter, paymentFilter])

  // KPIs Calculations
  const totalAmount = useMemo(() => {
    return filteredExpenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0)
  }, [filteredExpenses])

  const totalCount = filteredExpenses.length

  const currentMonthTotal = useMemo(() => {
    const currentMonthStr = new Date().toISOString().substring(0, 7)
    return expenses
      .filter(e => e.date.startsWith(currentMonthStr))
      .reduce((sum, e) => sum + (Number(e.amount) || 0), 0)
  }, [expenses])

  // Category totals for month break down
  const categoryTotals = useMemo(() => {
    const map: Record<string, number> = {}
    EXPENSE_CATEGORIES.forEach(cat => { map[cat.key] = 0 })

    filteredExpenses.forEach(e => {
      const cat = e.category || 'Others'
      map[cat] = (map[cat] || 0) + (Number(e.amount) || 0)
    })
    return map
  }, [filteredExpenses])

  const highestCat = useMemo(() => {
    let topCat = 'None'
    let maxVal = 0
    Object.entries(categoryTotals).forEach(([cat, val]) => {
      if (val > maxVal) {
        maxVal = val
        topCat = cat
      }
    })
    return { name: topCat, amount: maxVal }
  }, [categoryTotals])

  // Handlers
  const handleCreateExpense = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.title.trim() || !form.amount) return

    try {
      const created = await ipc<ExpenseRecord>('expenses:add', form)
      setExpenses(prev => [created, ...prev])
      showToast('✅ Expense Recorded Successfully!')
    } catch (err) {
      console.warn('[ExpensesPage] add error:', err)
      const fallback: ExpenseRecord = { id: Date.now(), ...form }
      setExpenses(prev => [fallback, ...prev])
    }
    setAddModalOpen(false)
    setForm(initialForm)
  }

  const handleUpdateExpense = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editExpense || !form.title.trim()) return

    const updatedData = { ...editExpense, ...form }
    try {
      await ipc('expenses:update', updatedData)
      setExpenses(prev => prev.map(ex => ex.id === editExpense.id ? updatedData : ex))
      showToast('✅ Expense Details Updated!')
    } catch (err) {
      console.warn('[ExpensesPage] update error:', err)
      setExpenses(prev => prev.map(ex => ex.id === editExpense.id ? updatedData : ex))
    }
    setEditExpense(null)
  }

  const handleDeleteExpense = async () => {
    if (!deleteExpense) return
    try {
      await ipc('expenses:delete', deleteExpense.id)
      setExpenses(prev => prev.filter(ex => ex.id !== deleteExpense.id))
      showToast('🗑️ Expense Removed Successfully!')
    } catch (err) {
      console.warn('[ExpensesPage] delete error:', err)
      setExpenses(prev => prev.filter(ex => ex.id !== deleteExpense.id))
    }
    setDeleteExpense(null)
  }

  return (
    <div className="expenses-page">
      {/* ── Topbar ───────────────────────────────────────────────────────────── */}
      <div className="expenses-topbar">
        <h2 className="expenses-topbar__title">
          Shop & Yard Expenses Management
        </h2>
        <div className="expenses-topbar__actions">
          <button
            className="att-btn"
            style={{
              background: '#c11323',
              color: '#ffffff',
              fontWeight: 600,
              fontSize: '0.84rem',
              padding: '8px 16px',
              borderRadius: 3,
              border: 'none',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              cursor: 'pointer'
            }}
            onClick={() => setShowPrintModal(true)}
            title="Print Shop & Yard Expenses Statement"
          >
            <i className="bi bi-printer-fill" /> Print Expenses Statement ({filteredExpenses.length})
          </button>
          <button
            className="btn-primary-blue"
            onClick={() => {
              setForm(initialForm)
              setAddModalOpen(true)
            }}
          >
            <i className="bi bi-plus-circle-fill" /> Add New Expense
          </button>
        </div>
      </div>

      {/* ── KPI Grid ────────────────────────────────────────────────────────── */}
      <div className="expenses-kpi-grid">
        <div className="expenses-kpi-card">
          <div className="expenses-kpi-icon" style={{ background: '#fee2e2', color: '#dc2626' }}>
            <i className="bi bi-cash-coin" />
          </div>
          <div className="expenses-kpi-info">
            <span className="expenses-kpi-label">Filtered Expenses</span>
            <span className="expenses-kpi-val">₹ {totalAmount.toLocaleString('en-IN')}</span>
          </div>
        </div>

        <div className="expenses-kpi-card">
          <div className="expenses-kpi-icon" style={{ background: '#eff6ff', color: '#2563eb' }}>
            <i className="bi bi-calendar-month-fill" />
          </div>
          <div className="expenses-kpi-info">
            <span className="expenses-kpi-label">This Month Expenses</span>
            <span className="expenses-kpi-val">₹ {currentMonthTotal.toLocaleString('en-IN')}</span>
          </div>
        </div>

        <div className="expenses-kpi-card">
          <div className="expenses-kpi-icon" style={{ background: '#f0fdf4', color: '#16a34a' }}>
            <i className="bi bi-file-earmark-text-fill" />
          </div>
          <div className="expenses-kpi-info">
            <span className="expenses-kpi-label">Total Expense Records</span>
            <span className="expenses-kpi-val">{totalCount} Bills</span>
          </div>
        </div>

        <div className="expenses-kpi-card">
          <div className="expenses-kpi-icon" style={{ background: '#faf5ff', color: '#9333ea' }}>
            <i className="bi bi-pie-chart-fill" />
          </div>
          <div className="expenses-kpi-info">
            <span className="expenses-kpi-label">Top Expense Category</span>
            <span className="expenses-kpi-val" style={{ fontSize: '1.1rem' }}>
              {highestCat.name} (₹{highestCat.amount.toLocaleString()})
            </span>
          </div>
        </div>
      </div>

      {/* ── Category Breakdown Cards ────────────────────────────────────────── */}
      <div className="expenses-cat-grid">
        {EXPENSE_CATEGORIES.map(cat => {
          const amt = categoryTotals[cat.key] || 0
          const pct = totalAmount > 0 ? Math.round((amt / totalAmount) * 100) : 0
          return (
            <div key={cat.key} className="expenses-cat-card">
              <div className="expenses-cat-head">
                <span className="expenses-cat-name">
                  <i className={`bi ${cat.icon}`} style={{ color: cat.color }} /> {cat.key}
                </span>
                <span className="expenses-cat-val">₹ {amt.toLocaleString('en-IN')}</span>
              </div>
              <div className="expenses-cat-bar-bg">
                <div
                  className="expenses-cat-bar-fill"
                  style={{ width: `${pct}%`, background: cat.color }}
                />
              </div>
            </div>
          )
        })}
      </div>

      {/* ── Filter & Search Bar ────────────────────────────────────────────── */}
      <div style={{ display: 'flex', gap: 14, marginBottom: 20, flexWrap: 'wrap', background: '#ffffff', padding: '14px', borderRadius: 5, border: '1px solid #e2e8f0' }}>
        <input
          type="text"
          className="w-form-input"
          style={{ maxWidth: 280 }}
          placeholder="🔍 Search title, vendor, bike no..."
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
        <select
          className="w-form-select"
          style={{ maxWidth: 200 }}
          value={categoryFilter}
          onChange={e => setCategoryFilter(e.target.value)}
        >
          <option value="">All Categories</option>
          {EXPENSE_CATEGORIES.map(cat => (
            <option key={cat.key} value={cat.key}>{cat.label}</option>
          ))}
        </select>
        <input
          type="month"
          className="w-form-input"
          style={{ maxWidth: 180 }}
          value={monthFilter}
          onChange={e => setMonthFilter(e.target.value)}
        />
        <select
          className="w-form-select"
          style={{ maxWidth: 170 }}
          value={paymentFilter}
          onChange={e => setPaymentFilter(e.target.value)}
        >
          <option value="">All Payments</option>
          <option value="cash">Cash</option>
          <option value="upi">UPI / GPay</option>
          <option value="bank_transfer">Bank Transfer</option>
          <option value="card">Card Payment</option>
        </select>
        {(search || categoryFilter || monthFilter || paymentFilter) && (
          <button
            className="att-btn"
            onClick={() => {
              setSearch('')
              setCategoryFilter('')
              setMonthFilter('')
              setPaymentFilter('')
            }}
          >
            Clear Filters
          </button>
        )}
      </div>

      {/* ── Expenses Data Table ─────────────────────────────────────────────── */}
      <div className="expenses-table-wrap">
        <table className="expenses-table">
          <thead>
            <tr>
              <th>#</th>
              <th>Date</th>
              <th>Expense Description</th>
              <th>Category</th>
              <th style={{ textAlign: 'right' }}>Amount (₹)</th>
              <th>Payment Mode</th>
              <th>Paid To / Vendor</th>
              <th>Bike Reg No</th>
              <th>Notes / Remarks</th>
              <th style={{ textAlign: 'right' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={10} style={{ textAlign: 'center', padding: 30, color: '#64748b' }}>
                  Loading expense records…
                </td>
              </tr>
            ) : filteredExpenses.length === 0 ? (
              <tr>
                <td colSpan={10} style={{ textAlign: 'center', padding: 40, color: '#64748b' }}>
                  No expenses found. Click <strong>+ Add New Expense</strong> to record shop expenses.
                </td>
              </tr>
            ) : (
              filteredExpenses.map((exp, idx) => {
                const catDef = EXPENSE_CATEGORIES.find(c => c.key === exp.category) || EXPENSE_CATEGORIES[7]
                const payInfo = PAYMENT_MODE_MAP[exp.paymentMode] || PAYMENT_MODE_MAP.cash
                return (
                  <tr key={exp.id}>
                    <td style={{ fontWeight: 600, color: '#94a3b8' }}>{idx + 1}</td>
                    <td style={{ fontWeight: 700, color: '#0f172a' }}>{exp.date}</td>
                    <td>
                      <div style={{ fontWeight: 800, color: '#0f172a' }}>{exp.title}</div>
                    </td>
                    <td>
                      <span className={`exp-cat-badge ${catDef.cls}`}>
                        <i className={`bi ${catDef.icon}`} /> {exp.category}
                      </span>
                    </td>
                    <td style={{ fontWeight: 900, color: '#b91c1c', fontSize: '0.92rem', textAlign: 'right' }}>
                      ₹ {Number(exp.amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </td>
                    <td>
                      <span
                        className="sales-pay-badge"
                        style={{ color: payInfo.color, background: payInfo.bg }}
                      >
                        <i className={`bi ${payInfo.icon}`} /> {payInfo.label}
                      </span>
                    </td>
                    <td style={{ fontWeight: 600 }}>{exp.vendorName || '—'}</td>
                    <td>
                      {exp.bikeNumber ? (
                        <span style={{ fontWeight: 600, color: '#2563eb', background: '#eff6ff', padding: '2px 8px', borderRadius: 3, fontSize: '0.78rem' }}>
                          <i className="bi bi-bicycle me-1" /> {exp.bikeNumber}
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td style={{ color: '#64748b', fontSize: '0.8rem', maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {exp.notes || '—'}
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
                        <button
                          className="bikes-icon-btn bikes-icon-btn--edit"
                          title="Edit Expense"
                          onClick={() => {
                            setEditExpense(exp)
                            setForm({
                              title: exp.title,
                              category: exp.category as ExpenseCategory,
                              amount: exp.amount,
                              date: exp.date,
                              paymentMode: exp.paymentMode,
                              vendorName: exp.vendorName,
                              bikeNumber: exp.bikeNumber,
                              notes: exp.notes,
                              receiptImage: exp.receiptImage,
                            })
                          }}
                        >
                          <i className="bi bi-pencil" />
                        </button>
                        <button
                          className="bikes-icon-btn bikes-icon-btn--delete"
                          title="Delete Expense"
                          onClick={() => setDeleteExpense(exp)}
                        >
                          <i className="bi bi-trash" />
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>

      {/* ── ADD / EDIT EXPENSE MODAL ────────────────────────────────────────── */}
      {(addModalOpen || editExpense) && createPortal(
        <div className="w-modal-overlay" onClick={() => { setAddModalOpen(false); setEditExpense(null) }}>
          <div className="w-modal" style={{ maxWidth: 620 }} onClick={e => e.stopPropagation()}>
            <div className="w-modal__header">
              <h3 className="w-modal__title">
                <i className="bi bi-receipt-cutoff" /> {editExpense ? 'Edit Expense Record' : 'Record New Expense'}
              </h3>
              <button
                className="invoice-btn invoice-btn--close"
                onClick={() => { setAddModalOpen(false); setEditExpense(null) }}
              >
                <i className="bi bi-x-lg" />
              </button>
            </div>

            <form onSubmit={editExpense ? handleUpdateExpense : handleCreateExpense}>
              <div className="w-modal__body">
                {/* Category Preset Chips */}
                <div style={{ marginBottom: 16 }}>
                  <label className="w-form-label" style={{ marginBottom: 6, display: 'block' }}>Select Expense Category *</label>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {EXPENSE_CATEGORIES.map(cat => (
                      <button
                        key={cat.key}
                        type="button"
                        className={`exp-chip ${form.category === cat.key ? 'exp-chip--selected' : ''}`}
                        onClick={() => {
                          const catKey = cat.key
                          setForm(prev => {
                            const categoryDefaults: Record<string, string> = {
                              'Tea & Refreshments': 'Daily Tea & Refreshments',
                              'EB Bill': 'Shop EB Bill / Electricity',
                              'Store Rent': 'Shop / Showroom Rent',
                              'Water Bill': 'Water & Utility Bill',
                              'Fine Amount': 'Traffic Fine / Penalty',
                              'Store Renovation': 'Store Renovation & Works',
                            }
                            const isDefaultTitle = !prev.title || Object.values(categoryDefaults).includes(prev.title) || prev.title.startsWith('Bike Parts —')
                            const newTitle = isDefaultTitle ? (categoryDefaults[catKey] || '') : prev.title
                            const keepsBikeLink = catKey === 'Bike Parts' || catKey === 'Fine Amount' || catKey === 'Others'
                            return {
                              ...prev,
                              category: catKey,
                              title: newTitle,
                              bikeNumber: keepsBikeLink ? prev.bikeNumber : ''
                            }
                          })
                        }}
                      >
                        <i className={`bi ${cat.icon}`} /> {cat.key}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="w-form-grid">
                  {/* Expense Description / Title */}
                  <div className="w-form-group" style={{ gridColumn: 'span 2' }}>
                    <label className="w-form-label">Expense Description / Title *</label>
                    <input
                      required
                      type="text"
                      className="w-form-input"
                      placeholder={
                        form.category === 'Bike Parts'
                          ? 'e.g. Engine Oil, Brake Pads, Clutch Cable...'
                          : form.category === 'Tea & Refreshments'
                            ? 'e.g. Daily Tea, Coffee, Snacks...'
                            : form.category === 'EB Bill'
                              ? 'e.g. Shop EB Bill for September 2026...'
                              : form.category === 'Store Rent'
                                ? 'e.g. Monthly Showroom Rent - Sept 2026...'
                                : form.category === 'Fine Amount'
                                  ? 'e.g. Helmet Fine, Parking Penalty...'
                                  : 'e.g. Expense Title / Description...'
                      }
                      value={form.title}
                      onChange={e => setForm({ ...form, title: e.target.value })}
                    />
                  </div>

                  {/* Amount */}
                  <div className="w-form-group">
                    <label className="w-form-label">Amount (₹) *</label>
                    <input
                      required
                      type="number"
                      min="0"
                      step="any"
                      className="w-form-input"
                      placeholder="e.g. 1500"
                      value={form.amount}
                      onChange={e => setForm({ ...form, amount: e.target.value })}
                    />
                  </div>

                  {/* Date */}
                  <div className="w-form-group">
                    <label className="w-form-label">Date *</label>
                    <input
                      required
                      type="date"
                      className="w-form-input"
                      value={form.date}
                      onChange={e => setForm({ ...form, date: e.target.value })}
                    />
                  </div>

                  {/* Payment Mode */}
                  <div className="w-form-group" style={{ gridColumn: form.category === 'Tea & Refreshments' ? 'span 2' : 'span 1' }}>
                    <label className="w-form-label">Payment Mode</label>
                    <select
                      className="w-form-select"
                      value={form.paymentMode}
                      onChange={e => setForm({ ...form, paymentMode: e.target.value })}
                    >
                      <option value="cash">💵 Cash</option>
                      <option value="upi">📱 UPI / GPay / PhonePe</option>
                      <option value="bank_transfer">🏦 Bank Transfer</option>
                      <option value="card">💳 Credit / Debit Card</option>
                    </select>
                  </div>

                  {/* Paid To / Vendor Name (Hidden for Tea & Refreshments) */}
                  {form.category !== 'Tea & Refreshments' && (
                    <div className="w-form-group">
                      <label className="w-form-label">
                        {form.category === 'EB Bill'
                          ? 'EB Office / Consumer No'
                          : form.category === 'Store Rent'
                            ? 'Landlord / Owner Name'
                            : form.category === 'Fine Amount'
                              ? 'Authority / RTO Name'
                              : form.category === 'Store Renovation'
                                ? 'Contractor / Worker Name'
                                : 'Paid To / Vendor Name'}
                      </label>
                      <input
                        type="text"
                        className="w-form-input"
                        placeholder={
                          form.category === 'EB Bill'
                            ? 'e.g. TNEB, EB Consumer No...'
                            : form.category === 'Store Rent'
                              ? 'e.g. Shop Owner / Landlord Name...'
                              : form.category === 'Fine Amount'
                                ? 'e.g. Traffic Police, RTO...'
                                : 'e.g. Auto Spares, Vendor Name...'
                        }
                        value={form.vendorName}
                        onChange={e => setForm({ ...form, vendorName: e.target.value })}
                      />
                    </div>
                  )}

                  {/* Link Expense to Stock Bike (Shown for Bike Parts, Fine Amount, Others) */}
                  {(form.category === 'Bike Parts' || form.category === 'Fine Amount' || form.category === 'Others') && (
                    <div className="w-form-group" style={{ gridColumn: 'span 2' }}>
                      <label className="w-form-label" style={{ color: '#ea580c', fontWeight: 600 }}>
                        <i className="bi bi-bicycle me-1" /> Link Expense to Stock Bike {form.category === 'Bike Parts' ? '*' : '(Optional)'}
                      </label>
                      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                        <select
                          className="w-form-select"
                          style={{ flex: 1, minWidth: 220, borderColor: '#fdba74', fontWeight: 700, color: '#0f172a' }}
                          value={form.bikeNumber}
                          onChange={e => {
                            const selectedNo = e.target.value
                            const selectedBike = stockBikes.find(b => b.bikeNumber === selectedNo)
                            setForm(prev => ({
                              ...prev,
                              bikeNumber: selectedNo,
                              title: (prev.title && !prev.title.startsWith('Bike Parts —'))
                                ? prev.title
                                : (selectedBike ? `Bike Parts — ${selectedBike.bikeName}` : prev.title)
                            }))
                          }}
                        >
                          <option value="">-- Choose Bike from Stock --</option>
                          {availableStockBikes.map(b => (
                            <option key={b.id} value={b.bikeNumber}>
                              🏍️ {b.bikeName} — Reg No: {b.bikeNumber || 'N/A'} ({b.brand || 'Bike'})
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          className="w-form-input"
                          style={{ flex: 1, minWidth: 160 }}
                          placeholder="Or type Reg No (e.g. TN58BB0101)"
                          value={form.bikeNumber}
                          onChange={e => setForm({ ...form, bikeNumber: e.target.value })}
                        />
                      </div>
                    </div>
                  )}

                  {/* Notes / Bill Reference */}
                  <div className="w-form-group" style={{ gridColumn: 'span 2' }}>
                    <label className="w-form-label">Notes / Bill Reference</label>
                    <input
                      type="text"
                      className="w-form-input"
                      placeholder="Bill no, invoice details, remarks..."
                      value={form.notes}
                      onChange={e => setForm({ ...form, notes: e.target.value })}
                    />
                  </div>
                </div>
              </div>

              <div className="w-modal__footer">
                <button
                  type="button"
                  className="att-btn"
                  onClick={() => { setAddModalOpen(false); setEditExpense(null) }}
                >
                  Cancel
                </button>
                <button type="submit" className="btn-primary-blue">
                  <i className="bi bi-check-lg" /> {editExpense ? 'Update Expense' : 'Save Expense Record'}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* ── DELETE CONFIRMATION MODAL ───────────────────────────────────────── */}
      {deleteExpense && createPortal(
        <div className="w-modal-overlay" onClick={() => setDeleteExpense(null)}>
          <div className="w-modal" style={{ maxWidth: 440 }} onClick={e => e.stopPropagation()}>
            <div className="w-modal__header">
              <h3 className="w-modal__title"><i className="bi bi-exclamation-triangle-fill" /> Delete Expense Record</h3>
            </div>
            <div className="w-modal__body" style={{ textAlign: 'center', padding: 28 }}>
              <p style={{ fontSize: '1rem', color: '#0f172a', fontWeight: 700, margin: '0 0 10px' }}>
                Are you sure you want to delete <strong>{deleteExpense.title}</strong>?
              </p>
              <p style={{ fontSize: '0.84rem', color: '#64748b', margin: 0 }}>
                Amount: ₹{Number(deleteExpense.amount).toLocaleString()} | Date: {deleteExpense.date}
              </p>
            </div>
            <div className="w-modal__footer">
              <button className="att-btn" onClick={() => setDeleteExpense(null)}>Cancel</button>
              <button className="att-btn att-btn--absent" style={{ background: '#dc2626', color: '#fff' }} onClick={handleDeleteExpense}>
                <i className="bi bi-trash-fill me-1" /> Delete Permanently
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* ── Printable Expenses Statement Modal ─────────────────────────────── */}
      {showPrintModal && (
        <ExpensesPrintModal
          expenses={filteredExpenses}
          onClose={() => setShowPrintModal(false)}
        />
      )}

      {/* Floating Toast */}
      {toastMessage && createPortal(
        <div className="add-bike-toast add-bike-toast--success" style={{ position: 'fixed', bottom: 28, right: 28, zIndex: 9999999 }}>
          <i className="bi bi-check-circle-fill" />
          <span>{toastMessage}</span>
        </div>,
        document.body
      )}
    </div>
  )
}
