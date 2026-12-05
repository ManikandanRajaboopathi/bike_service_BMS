import { useState, useEffect, useMemo, useCallback } from 'react'
import { createPortal } from 'react-dom'
import './ProfitLossPage.css'
import {
  type Bike,
  type SaleRecord,
  type ExpenseRecord,
  type Worker,
  type AttendanceRecord,
} from '../types'
import ProfitLossPrintModal from '../components/ProfitLossPrintModal/ProfitLossPrintModal'

// Helper for IPC calls
const ipc = <T = unknown>(channel: string, ...args: unknown[]): Promise<T> => {
  if (typeof window === 'undefined' || !window.electron) {
    return Promise.reject(new Error('Electron IPC is not available.'))
  }
  return window.electron.invoke<T>(channel, ...args)
}

interface ProfitLossPageProps {
  bikes?: Bike[]
}

type TimeframeMode = 'monthly' | 'weekly' | 'yearly'

export default function ProfitLossPage({ bikes: bikesProp = [] }: ProfitLossPageProps) {
  // Loaded Data
  const [salesRecords, setSalesRecords] = useState<SaleRecord[]>([])
  const [expenses, setExpenses] = useState<ExpenseRecord[]>([])
  const [workers, setWorkers] = useState<Worker[]>([])
  const [attendanceRecords, setAttendanceRecords] = useState<AttendanceRecord[]>([])
  const [fetchedBikes, setFetchedBikes] = useState<Bike[]>([])
  const [loading, setLoading] = useState(true)
  const [showPrintModal, setShowPrintModal] = useState(false)

  // Cash in Hand / Asset Amount State
  const [cashInHand, setCashInHand] = useState<number>(0)
  const [editAssetModalOpen, setEditAssetModalOpen] = useState<boolean>(false)
  const [tempAssetInput, setTempAssetInput] = useState<string>('')
  const [authUsername, setAuthUsername] = useState<string>('')
  const [authPassword, setAuthPassword] = useState<string>('')
  const [authError, setAuthError] = useState<string | null>(null)
  const [toastMessage, setToastMessage] = useState<string | null>(null)

  // Timeframe Selection
  const [timeframe, setTimeframe] = useState<TimeframeMode>('monthly')
  const [selectedMonth, setSelectedMonth] = useState<string>(new Date().toISOString().substring(0, 7)) // YYYY-MM
  const [selectedYear, setSelectedYear] = useState<string>(new Date().getFullYear().toString()) // YYYY
  const [selectedDate, setSelectedDate] = useState<string>(new Date().toISOString().split('T')[0]) // YYYY-MM-DD for week start

  // Combine bikesProp and fetchedBikes for accurate matching
  const allBikes = useMemo(() => {
    return bikesProp && bikesProp.length > 0 ? bikesProp : fetchedBikes
  }, [bikesProp, fetchedBikes])

  const showToast = (msg: string) => {
    setToastMessage(msg)
    setTimeout(() => setToastMessage(null), 3500)
  }

  // Load all records from SQLite
  const fetchData = useCallback(async () => {
    try {
      setLoading(true)
      const [salesData, expData, workerData, attData, bikesData, savedAsset] = await Promise.all([
        ipc<SaleRecord[]>('sales:getAll').catch(() => []),
        ipc<ExpenseRecord[]>('expenses:getAll').catch(() => []),
        ipc<Worker[]>('workers:getAll').catch(() => []),
        ipc<AttendanceRecord[]>('attendance:getByMonth', selectedMonth).catch(() => []),
        ipc<Bike[]>('bikes:getAll').catch(() => []),
        ipc<string>('settings:get', 'asset_amount').catch(() => ''),
      ])
      setSalesRecords(salesData)
      setExpenses(expData)
      setWorkers(workerData)
      setAttendanceRecords(attData)
      setFetchedBikes(bikesData)

      const assetVal = savedAsset && savedAsset !== '' ? savedAsset : (localStorage.getItem('asset_amount') || '0')
      setCashInHand(Number(assetVal) || 0)
    } catch (err) {
      console.warn('[ProfitLossPage] fetch error:', err)
    } finally {
      setLoading(false)
    }
  }, [selectedMonth])

  const handleOpenEditAssetModal = () => {
    setTempAssetInput(String(cashInHand || ''))
    setAuthUsername('')
    setAuthPassword('')
    setAuthError(null)
    setEditAssetModalOpen(true)
  }

  const handleSaveAsset = async () => {
    if (authUsername.trim().toLowerCase() !== 'anbu' || authPassword !== 'Anbu@2024') {
      setAuthError('Invalid Security Username or Password! Access Denied.')
      return
    }
    setAuthError(null)

    const numVal = Number(tempAssetInput) || 0
    setCashInHand(numVal)
    try {
      await ipc('settings:set', { key: 'asset_amount', value: String(numVal) })
    } catch (err) {
      console.warn('IPC settings:set fallback:', err)
    }
    localStorage.setItem('asset_amount', String(numVal))
    setEditAssetModalOpen(false)
    showToast('Cash in Hand updated successfully!')
  }

  useEffect(() => {
    fetchData()
  }, [fetchData])

  // Helper date checker for timeframe matching
  const isDateInTimeframe = useCallback((dateStr: string) => {
    if (!dateStr) return false
    if (timeframe === 'monthly') {
      return dateStr.startsWith(selectedMonth)
    }
    if (timeframe === 'yearly') {
      return dateStr.startsWith(selectedYear)
    }
    if (timeframe === 'weekly') {
      const target = new Date(dateStr).getTime()
      const start = new Date(selectedDate).getTime()
      const end = start + 7 * 24 * 60 * 60 * 1000
      return target >= start && target < end
    }
    return true
  }, [timeframe, selectedMonth, selectedYear, selectedDate])

  // 1. TOTAL SALES REVENUE (Bike Sales Income for Selected Period)
  const filteredSales = useMemo(() => {
    return salesRecords.filter(s => isDateInTimeframe(s.saleDate))
  }, [salesRecords, isDateInTimeframe])

  const totalSalesRevenue = useMemo(() => {
    return filteredSales.reduce((sum, s) => sum + (Number(s.salePrice) || 0), 0)
  }, [filteredSales])

  // 2. COGS (COST OF GOODS SOLD) = Purchase Amount + Repair Cost of ONLY Sold Bikes
  const soldBikesPurchaseCost = useMemo(() => {
    return filteredSales.reduce((sum, s) => {
      const matchedBike = allBikes.find(
        b => b.id === s.bikeId || (b.bikeNumber && s.bikeNumber && b.bikeNumber.trim().toLowerCase() === s.bikeNumber.trim().toLowerCase())
      )
      return sum + (Number(matchedBike?.purchasePrice) || 0)
    }, 0)
  }, [filteredSales, allBikes])

  const soldBikesRepairCost = useMemo(() => {
    return filteredSales.reduce((sum, s) => {
      const matchedBike = allBikes.find(
        b => b.id === s.bikeId || (b.bikeNumber && s.bikeNumber && b.bikeNumber.trim().toLowerCase() === s.bikeNumber.trim().toLowerCase())
      )
      return sum + (Number(matchedBike?.expenseAmount) || 0)
    }, 0)
  }, [filteredSales, allBikes])

  // Total COGS = Purchase Cost + Repair Cost of Sold Bikes
  const cogs = soldBikesPurchaseCost + soldBikesRepairCost

  // 3. GROSS PROFIT & MARGIN
  const grossProfit = totalSalesRevenue - cogs
  const grossProfitMarginPct = totalSalesRevenue > 0 ? (grossProfit / totalSalesRevenue) * 100 : 0

  // 4. OPERATING EXPENSES (Tea, EB, Rent, Fuel, Food, etc. EXCLUDING Bike Repair/Parts)
  const filteredExpenses = useMemo(() => {
    return expenses.filter(e => isDateInTimeframe(e.date))
  }, [expenses, isDateInTimeframe])

  // Separate General Operating Expenses (Tea, EB, Rent, etc.) from Bike Repairs
  const generalOperatingExpensesList = useMemo(() => {
    return filteredExpenses.filter(e => {
      const cat = (e.category || '').toLowerCase().trim()
      const isRepairCat = cat.includes('repair') || cat.includes('parts') || cat.includes('spare')
      const hasBikeNo = Boolean(e.bikeNumber && e.bikeNumber.trim())
      return !(isRepairCat || hasBikeNo) // EXCLUDE repair costs already in COGS
    })
  }, [filteredExpenses])

  const totalShopYardExpenses = useMemo(() => {
    return generalOperatingExpensesList.reduce((sum, e) => sum + (Number(e.amount) || 0), 0)
  }, [generalOperatingExpensesList])

  // Category Breakdown for General Operating Expenses (Tea, EB, Rent, etc.)
  const operatingExpenseBreakdown = useMemo(() => {
    const map: Record<string, number> = {}
    generalOperatingExpensesList.forEach(e => {
      const cat = e.category && e.category.trim() ? e.category.trim() : 'General Expenses'
      map[cat] = (map[cat] || 0) + (Number(e.amount) || 0)
    })
    return map
  }, [generalOperatingExpensesList])

  // 5. STAFF SALARIES & PAYROLL
  const totalPayrollCost = useMemo(() => {
    return workers.filter(w => w.status === 'active').reduce((sum, w) => {
      const baseSal = Number(w.baseSalary) || 0
      const battaRate = Number(w.dailyBatta) || 0

      // Calculate days attended in selected month
      const monthRecs = attendanceRecords.filter(r => r.workerId === w.id && r.date.startsWith(selectedMonth))
      const presentDays = monthRecs.filter(r => r.status === 'present').length
      const halfDays = monthRecs.filter(r => r.status === 'half_day').length
      const permissionDays = monthRecs.filter(r => r.status === 'permission').length
      const effectiveDays = presentDays + permissionDays + halfDays * 0.5

      const dailyRate = w.salaryType === 'monthly' ? baseSal / 30 : baseSal / 7
      const earnedSalary = (effectiveDays || 26) * dailyRate
      const totalBatta = (presentDays || 26) * battaRate

      return sum + earnedSalary + totalBatta
    }, 0)
  }, [workers, attendanceRecords, selectedMonth])

  // TOTAL OPERATING EXPENSES (Tea, EB, Rent + Staff Salaries)
  const totalOperatingExpenses = totalShopYardExpenses + totalPayrollCost

  // 6. NET PROFIT & NET MARGIN
  const netProfit = grossProfit - totalOperatingExpenses
  const netProfitMarginPct = totalSalesRevenue > 0 ? (netProfit / totalSalesRevenue) * 100 : 0

  // 7. ASSET BIKES AMOUNT (Unsold Stock Investment Value)
  const unsoldBikes = useMemo(() => {
    return allBikes.filter(b => b.status !== 'sold')
  }, [allBikes])

  const assetBikesValue = useMemo(() => {
    return unsoldBikes.reduce((sum, b) => {
      const pCost = Number(b.purchasePrice) || 0
      const rCost = Number(b.expenseAmount) || 0
      return sum + pCost + rCost
    }, 0)
  }, [unsoldBikes])

  // TOTAL OUTFLOWS FOR DISTRIBUTION CHART
  const totalOutflows = cogs + totalShopYardExpenses + totalPayrollCost

  // Yard-wise Sales Revenue Breakdown (Sales Revenue only)
  const yardSalesBreakdown = useMemo(() => {
    const map: Record<string, { totalRevenue: number; bikeCount: number }> = {}

    filteredSales.forEach(s => {
      const matchedBike = allBikes.find(
        b => b.id === s.bikeId || (b.bikeNumber && s.bikeNumber && b.bikeNumber.trim().toLowerCase() === s.bikeNumber.trim().toLowerCase())
      )
      const yardName = matchedBike?.yardName && matchedBike.yardName.trim() ? matchedBike.yardName : 'Without Yard / Direct'

      if (!map[yardName]) {
        map[yardName] = { totalRevenue: 0, bikeCount: 0 }
      }
      map[yardName].totalRevenue += Number(s.salePrice) || 0
      map[yardName].bikeCount += 1
    })

    return map
  }, [filteredSales, allBikes])

  return (
    <div className="pl-page">
      {/* ── Topbar ───────────────────────────────────────────────────────────── */}
      <div className="pl-topbar">
        <h2 className="pl-topbar__title">
          Profit & Loss Statement & Analytics
        </h2>
        <div className="pl-topbar__actions">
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
            title="Print Profit & Loss Financial Statement"
          >
            <i className="bi bi-printer-fill" /> Print P&L Statement
          </button>
        </div>
      </div>

      {/* ── Timeframe Switcher Bar ────────────────────────────────────────────── */}
      <div className="pl-timeframe-bar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ fontWeight: 800, fontSize: '0.88rem', color: '#475569' }}>Timeframe:</span>
          <div className="pl-time-toggle">
            <button
              className={`pl-time-btn ${timeframe === 'weekly' ? 'pl-time-btn--active' : ''}`}
              onClick={() => setTimeframe('weekly')}
            >
              Weekly
            </button>
            <button
              className={`pl-time-btn ${timeframe === 'monthly' ? 'pl-time-btn--active' : ''}`}
              onClick={() => setTimeframe('monthly')}
            >
              Monthly
            </button>
            <button
              className={`pl-time-btn ${timeframe === 'yearly' ? 'pl-time-btn--active' : ''}`}
              onClick={() => setTimeframe('yearly')}
            >
              Yearly
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          {timeframe === 'monthly' && (
            <input
              type="month"
              className="w-form-input"
              style={{ width: 170 }}
              value={selectedMonth}
              onChange={e => setSelectedMonth(e.target.value)}
            />
          )}

          {timeframe === 'yearly' && (
            <select
              className="w-form-select"
              style={{ width: 130 }}
              value={selectedYear}
              onChange={e => setSelectedYear(e.target.value)}
            >
              <option value="2026">2026</option>
              <option value="2025">2025</option>
              <option value="2024">2024</option>
            </select>
          )}

          {timeframe === 'weekly' && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ fontSize: '0.8rem', color: '#64748b', fontWeight: 600 }}>Week Starting:</span>
              <input
                type="date"
                className="w-form-input"
                value={selectedDate}
                onChange={e => setSelectedDate(e.target.value)}
              />
            </div>
          )}
        </div>
      </div>

      {/* ── Top Summary KPI Cards (7 Key Metrics) ─────────────────────────────── */}
      <div className="pl-kpi-grid">
        {/* 1. Total Sales Revenue */}
        <div className="pl-kpi-card">
          <div className="pl-kpi-head">
            <span className="pl-kpi-label">Sales Revenue</span>
            <div className="pl-kpi-icon" style={{ background: '#dcfce7', color: '#16a34a' }}>
              <i className="bi bi-arrow-up-right-circle-fill" />
            </div>
          </div>
          <div className="pl-kpi-val">₹ {totalSalesRevenue.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
          <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: 4 }}>
            {filteredSales.length} Bikes Sold
          </div>
        </div>

        {/* 2. COGS (Purchase Cost + Repair Cost of Sold Bikes) */}
        <div className="pl-kpi-card">
          <div className="pl-kpi-head">
            <span className="pl-kpi-label">COGS (Sold Bikes Cost)</span>
            <div className="pl-kpi-icon" style={{ background: '#ffedd5', color: '#c2410c' }}>
              <i className="bi bi-bag-dash-fill" />
            </div>
          </div>
          <div className="pl-kpi-val" style={{ color: '#c2410c' }}>
            ₹ {cogs.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: 4 }}>
            Purchase (₹{soldBikesPurchaseCost.toLocaleString()}) + Repair (₹{soldBikesRepairCost.toLocaleString()})
          </div>
        </div>

        {/* 3. Gross Profit */}
        <div className="pl-kpi-card" style={{ borderColor: grossProfit >= 0 ? '#bbf7d0' : '#fecaca' }}>
          <div className="pl-kpi-head">
            <span className="pl-kpi-label">Gross Profit</span>
            <div className="pl-kpi-icon" style={{ background: grossProfit >= 0 ? '#ecfdf5' : '#fef2f2', color: grossProfit >= 0 ? '#059669' : '#dc2626' }}>
              <i className="bi bi-cash-coin" />
            </div>
          </div>
          <div className="pl-kpi-val" style={{ color: grossProfit >= 0 ? '#059669' : '#dc2626' }}>
            ₹ {Math.abs(grossProfit).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: 4 }}>
            Sales Revenue minus COGS
          </div>
        </div>

        {/* 4. Operating Expenses (Tea, EB, Rent, Payroll) */}
        <div className="pl-kpi-card">
          <div className="pl-kpi-head">
            <span className="pl-kpi-label">Operating Expenses</span>
            <div className="pl-kpi-icon" style={{ background: '#fef3c7', color: '#d97706' }}>
              <i className="bi bi-wallet-fill" />
            </div>
          </div>
          <div className="pl-kpi-val" style={{ color: '#d97706' }}>
            ₹ {totalOperatingExpenses.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: 4 }}>
            Tea, EB, Rent + Staff Salary
          </div>
        </div>

        {/* 5. Net Profit / Loss */}
        <div className="pl-kpi-card" style={{ borderColor: netProfit >= 0 ? '#86efac' : '#fca5a5' }}>
          <div className="pl-kpi-head">
            <span className="pl-kpi-label">Net Profit / Loss</span>
            <span className={`pl-profit-badge ${netProfit >= 0 ? 'pl-profit-badge--gain' : 'pl-profit-badge--loss'}`}>
              {netProfit >= 0 ? '▲ NET PROFIT' : '▼ NET LOSS'}
            </span>
          </div>
          <div className="pl-kpi-val" style={{ color: netProfit >= 0 ? '#15803d' : '#b91c1c' }}>
            ₹ {Math.abs(netProfit).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: 4 }}>
            Gross Profit minus Operating Expenses
          </div>
        </div>

        {/* 6. Asset Bikes Amount (Unsold Stock Value) */}
        <div className="pl-kpi-card" style={{ borderColor: '#bfdbfe' }}>
          <div className="pl-kpi-head">
            <span className="pl-kpi-label">Asset Bikes Amount</span>
            <div className="pl-kpi-icon" style={{ background: '#eff6ff', color: '#2563eb' }}>
              <i className="bi bi-box-seam-fill" />
            </div>
          </div>
          <div className="pl-kpi-val" style={{ color: '#2563eb' }}>
            ₹ {assetBikesValue.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: 4 }}>
            {unsoldBikes.length} Unsold Bikes in Stock
          </div>
        </div>

        {/* 7. Net Profit Margin % */}
        <div className="pl-kpi-card">
          <div className="pl-kpi-head">
            <span className="pl-kpi-label">Net Profit Margin</span>
            <div className="pl-kpi-icon" style={{ background: '#f3e8ff', color: '#7e22ce' }}>
              <i className="bi bi-pie-chart-fill" />
            </div>
          </div>
          <div className="pl-kpi-val" style={{ color: netProfitMarginPct >= 0 ? '#15803d' : '#b91c1c' }}>
            {netProfitMarginPct.toFixed(2)} %
          </div>
          <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: 4 }}>
            (Net Profit / Revenue) × 100
          </div>
        </div>

        {/* 8. Cash in Hand (Iruppu Amount / Liquid Asset) */}
        <div className="pl-kpi-card" style={{ borderColor: '#86efac', background: '#ffffff' }}>
          <div className="pl-kpi-head">
            <span className="pl-kpi-label" style={{ color: '#64748b', fontWeight: 700 }}>CASH IN HAND</span>
            <div className="pl-kpi-icon" style={{ background: '#dcfce7', color: '#16a34a' }}>
              <i className="bi bi-arrow-up-right-circle-fill" />
            </div>
          </div>
          <div className="pl-kpi-val" style={{ color: '#0f172a' }}>
            ₹ {cashInHand.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 6 }}>
            <span style={{ fontSize: '0.78rem', color: '#64748b' }}>
              Liquid Cash Balance (இருப்பு)
            </span>
            <button
              type="button"
              style={{
                background: '#16a34a',
                color: '#ffffff',
                fontSize: '0.72rem',
                fontWeight: 700,
                padding: '4px 10px',
                borderRadius: 3,
                border: 'none',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4
              }}
              onClick={handleOpenEditAssetModal}
              title="Edit Cash in Hand / Asset Amount"
            >
              <i className="bi bi-pencil-square" /> Edit
            </button>
          </div>
        </div>
      </div>

      {/* ── Section Grid: Yard Revenue & Cost Distribution ─────────────────────── */}
      <div className="pl-section-grid">
        {/* Yard-wise Revenue Breakdown */}
        <div className="pl-panel">
          <h3 className="pl-panel-title">
            Yard-wise Sales Revenue Breakdown
          </h3>
          {Object.keys(yardSalesBreakdown).length === 0 ? (
            <div style={{ padding: 24, textAlign: 'center', color: '#64748b', fontSize: '0.86rem' }}>
              No bike sales recorded for this timeframe.
            </div>
          ) : (
            Object.entries(yardSalesBreakdown).map(([yardName, stats]) => (
              <div key={yardName} className="pl-yard-item">
                <div>
                  <div className="pl-yard-name">
                    <i className="bi bi-geo-alt-fill" style={{ color: '#2563eb' }} /> {yardName}
                  </div>
                  <div style={{ fontSize: '0.78rem', color: '#64748b' }}>
                    {stats.bikeCount} Bike{stats.bikeCount > 1 ? 's' : ''} Sold
                  </div>
                </div>
                <div className="pl-yard-stats">
                  <div style={{ fontWeight: 900, color: '#15803d', fontSize: '1.05rem' }}>
                    ₹ {stats.totalRevenue.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </div>
                  <div style={{ fontSize: '0.74rem', color: '#64748b', fontWeight: 600 }}>Sales Revenue</div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Cost & Outflow Distribution */}
        <div className="pl-panel">
          <h3 className="pl-panel-title">
            Cost & Outflow Distribution
          </h3>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.84rem', fontWeight: 700, marginBottom: 4 }}>
                <span>🏍️ COGS (Sold Bike Purchase + Repair Cost):</span>
                <strong style={{ color: '#b91c1c' }}>₹ {cogs.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>
              </div>
              <div style={{ height: 5, background: '#f1f5f9', borderRadius: 4, overflow: 'hidden' }}>
                <div
                  style={{
                    height: '100%',
                    background: '#dc2626',
                    width: `${totalOutflows > 0 ? (cogs / totalOutflows) * 100 : 0}%`,
                  }}
                />
              </div>
            </div>

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.84rem', fontWeight: 700, marginBottom: 4 }}>
                <span>🏪 Shop & Yard Expenses (Tea, EB, Rent, etc.):</span>
                <strong style={{ color: '#ea580c' }}>₹ {totalShopYardExpenses.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>
              </div>
              <div style={{ height: 5, background: '#f1f5f9', borderRadius: 4, overflow: 'hidden' }}>
                <div
                  style={{
                    height: '100%',
                    background: '#ea580c',
                    width: `${totalOutflows > 0 ? (totalShopYardExpenses / totalOutflows) * 100 : 0}%`,
                  }}
                />
              </div>
            </div>

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.84rem', fontWeight: 700, marginBottom: 4 }}>
                <span>👥 Staff Salaries & Payroll:</span>
                <strong style={{ color: '#7e22ce' }}>₹ {Math.round(totalPayrollCost).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>
              </div>
              <div style={{ height: 5, background: '#f1f5f9', borderRadius: 4, overflow: 'hidden' }}>
                <div
                  style={{
                    height: '100%',
                    background: '#7e22ce',
                    width: `${totalOutflows > 0 ? (totalPayrollCost / totalOutflows) * 100 : 0}%`,
                  }}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ── Itemized Financial Statement Table ───────────────────────────────── */}
      <div className="pl-table-wrap">
        <table className="pl-table">
          <thead>
            <tr>
              <th style={{ width: '65%' }}>P&L FINANCIAL STATEMENT PARTICULARS</th>
              <th style={{ width: '35%', textAlign: 'right' }}>AMOUNT (₹)</th>
            </tr>
          </thead>
          <tbody>
            {/* 1. REVENUE & INCOME */}
            <tr className="pl-tr-section-head">
              <td>1. REVENUE & INCOME</td>
              <td style={{ textAlign: 'right' }}>₹ {totalSalesRevenue.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
            </tr>
            <tr>
              <td style={{ paddingLeft: 32 }}>● Bike Sales Income ({filteredSales.length} bikes sold)</td>
              <td style={{ textAlign: 'right', fontWeight: 700, color: '#15803d' }}>
                ₹ {totalSalesRevenue.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </td>
            </tr>

            {/* 2. DIRECT COSTS & ACQUISITIONS (COGS) */}
            <tr className="pl-tr-section-head">
              <td>2. COST OF GOODS SOLD (COGS — ONLY SOLD BIKES)</td>
              <td style={{ textAlign: 'right' }}>- ₹ {cogs.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
            </tr>
            <tr>
              <td style={{ paddingLeft: 32 }}>● Sold Bikes Purchase Acquisition Cost</td>
              <td style={{ textAlign: 'right', fontWeight: 700, color: '#b91c1c' }}>
                - ₹ {soldBikesPurchaseCost.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </td>
            </tr>
            {soldBikesRepairCost > 0 && (
              <tr>
                <td style={{ paddingLeft: 32 }}>● Sold Bikes Repair & Parts Cost</td>
                <td style={{ textAlign: 'right', fontWeight: 700, color: '#c2410c' }}>
                  - ₹ {soldBikesRepairCost.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </td>
              </tr>
            )}

            {/* 3. GROSS PROFIT */}
            <tr className="pl-tr-section-subhead" style={{ background: grossProfit >= 0 ? '#f0fdf4' : '#fff1f1', fontWeight: 900 }}>
              <td style={{ color: grossProfit >= 0 ? '#15803d' : '#b91c1c', fontWeight: 700, fontSize: '0.92rem' }}>
                3. GROSS PROFIT FOR THE PERIOD (Revenue - COGS)
              </td>
              <td style={{ textAlign: 'right', fontWeight: 700, color: grossProfit >= 0 ? '#15803d' : '#b91c1c', fontSize: '0.98rem' }}>
                {grossProfit >= 0 ? '▲ + ' : '▼ - '}
                ₹ {Math.abs(grossProfit).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </td>
            </tr>

            {/* 4. OPERATING EXPENSES & PAYROLL */}
            <tr className="pl-tr-section-head">
              <td>4. OPERATING EXPENSES & PAYROLL (TEA, EB, RENT + SALARIES)</td>
              <td style={{ textAlign: 'right' }}>- ₹ {totalOperatingExpenses.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
            </tr>
            {Object.keys(operatingExpenseBreakdown).length > 0 ? (
              Object.entries(operatingExpenseBreakdown).map(([cat, amt]) => (
                <tr key={cat}>
                  <td style={{ paddingLeft: 32 }}>● {cat} Expense (Tea, EB, Rent, etc.)</td>
                  <td style={{ textAlign: 'right', fontWeight: 700, color: '#ea580c' }}>
                    - ₹ {amt.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td style={{ paddingLeft: 32 }}>● General Operating Expenses (Tea, EB, Rent, etc.)</td>
                <td style={{ textAlign: 'right', fontWeight: 700, color: '#ea580c' }}>- ₹ 0.00</td>
              </tr>
            )}
            <tr>
              <td style={{ paddingLeft: 32 }}>● Staff Salaries & Payroll</td>
              <td style={{ textAlign: 'right', fontWeight: 700, color: '#7e22ce' }}>
                - ₹ {Math.round(totalPayrollCost).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </td>
            </tr>

            {/* 5. NET PROFIT FOR THE PERIOD */}
            <tr className={netProfit >= 0 ? 'pl-tr-net-total' : 'pl-tr-net-total pl-tr-net-total--loss'}>
              <td style={{ fontWeight: 700 }}>
                5. NET {netProfit >= 0 ? 'PROFIT' : 'LOSS'} FOR THE PERIOD ({timeframe.toUpperCase()})
              </td>
              <td style={{ textAlign: 'right', fontWeight: 700, color: netProfit >= 0 ? '#15803d' : '#b91c1c' }}>
                {netProfit >= 0 ? '▲ + ' : '▼ - '}
                ₹ {Math.abs(netProfit).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* ── Printable P&L Statement Modal ────────────────────────────────────── */}
      {showPrintModal && (
        <ProfitLossPrintModal
          timeframe={timeframe}
          selectedMonth={selectedMonth}
          selectedYear={selectedYear}
          selectedDate={selectedDate}
          metrics={{
            totalSalesRevenue,
            soldBikesCount: filteredSales.length,
            soldBikesPurchaseCost,
            soldBikesRepairCost,
            cogs,
            grossProfit,
            totalShopYardExpenses,
            totalPayrollCost,
            totalOperatingExpenses,
            netProfit,
            assetBikesValue,
            cashInHand,
            unsoldBikesCount: unsoldBikes.length,
            netProfitMarginPct,
            yardSalesBreakdown,
          }}
          onClose={() => setShowPrintModal(false)}
        />
      )}

      {/* ── Edit Asset / Cash in Hand Modal ──────────────────────────────────── */}
      {editAssetModalOpen && createPortal(
        <div className="w-modal-overlay" onClick={() => setEditAssetModalOpen(false)}>
          <div className="w-modal" style={{ maxWidth: 480 }} onClick={e => e.stopPropagation()}>
            <div className="w-modal__header">
              <h3 className="w-modal__title">
                <i className="bi bi-wallet2" /> Edit Cash in Hand (Iruppu Amount)
              </h3>
              <button
                type="button"
                className="invoice-btn invoice-btn--close"
                onClick={() => setEditAssetModalOpen(false)}
              >
                <i className="bi bi-x-lg" />
              </button>
            </div>

            <form onSubmit={(e) => { e.preventDefault(); handleSaveAsset(); }}>
              <div className="w-modal__body" style={{ padding: '20px 24px' }}>
                <div className="w-form-group" style={{ marginBottom: 16 }}>
                  <label className="w-form-label" style={{ fontWeight: 700, color: '#475569', marginBottom: 6, display: 'block' }}>
                    Asset Amount / Cash in Hand (₹) *
                  </label>
                  <div style={{ position: 'relative' }}>
                    <span style={{ position: 'absolute', left: 14, top: 11, fontWeight: 800, color: '#64748b' }}>₹</span>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      className="w-form-input"
                      style={{ paddingLeft: 34, fontSize: '1.1rem', fontWeight: 700, borderRadius: 3 }}
                      placeholder="e.g. 150000"
                      value={tempAssetInput}
                      onChange={e => setTempAssetInput(e.target.value)}
                      autoFocus
                      required
                    />
                  </div>
                  <p style={{ fontSize: '0.76rem', color: '#64748b', marginTop: 6, marginBottom: 0, lineHeight: 1.45 }}>
                    💡 Enter the available liquid cash balance / iruppu amount (கையில் இருக்கும் தொகை) in your shop.
                  </p>
                </div>

                {/* Security Verification Box */}
                <div style={{ background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: 5, padding: '14px 16px' }}>
                  <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#0f172a', marginBottom: 10, display: 'flex', alignItems: 'center', gap: 6 }}>
                    <i className="bi bi-shield-lock-fill" style={{ color: '#c11323' }} /> Security Authorization Required
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                    <div>
                      <label className="w-form-label" style={{ marginBottom: 4, display: 'block' }}>Security Username *</label>
                      <input
                        type="text"
                        className="w-form-input"
                        style={{ borderRadius: 3 }}
                        placeholder="Enter username"
                        value={authUsername}
                        onChange={e => { setAuthUsername(e.target.value); setAuthError(null); }}
                        required
                      />
                    </div>
                    <div>
                      <label className="w-form-label" style={{ marginBottom: 4, display: 'block' }}>Security Password *</label>
                      <input
                        type="password"
                        className="w-form-input"
                        style={{ borderRadius: 3 }}
                        placeholder="Enter password"
                        value={authPassword}
                        onChange={e => { setAuthPassword(e.target.value); setAuthError(null); }}
                        required
                      />
                    </div>
                  </div>

                  {authError && (
                    <div style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#b91c1c', padding: '8px 12px', borderRadius: 3, fontSize: '0.78rem', fontWeight: 700, marginTop: 10, display: 'flex', alignItems: 'center', gap: 6 }}>
                      <i className="bi bi-exclamation-triangle-fill" /> {authError}
                    </div>
                  )}
                </div>
              </div>

              <div className="w-modal__footer" style={{ padding: '14px 24px', background: '#f8fafc', borderTop: '1px solid #e2e8f0', display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button
                  type="button"
                  className="att-btn"
                  style={{ background: '#ffffff', color: '#475569', border: '1px solid #cbd5e1', padding: '8px 18px', borderRadius: 3, fontWeight: 600, cursor: 'pointer' }}
                  onClick={() => setEditAssetModalOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="att-btn"
                  style={{ background: '#c11323', color: '#ffffff', border: 'none', padding: '8px 20px', borderRadius: 3, fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6 }}
                >
                  <i className="bi bi-check-circle-fill" /> Save Asset Amount
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* Toast Popup */}
      {toastMessage && (
        <div className="w-toast w-toast--success">
          <i className="bi bi-check-circle-fill me-2" /> {toastMessage}
        </div>
      )}
    </div>
  )
}
