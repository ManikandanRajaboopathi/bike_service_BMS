import { useState, useEffect, useMemo, useCallback } from 'react'
import { createPortal } from 'react-dom'
import './DashboardPage.css'
import {
  type Bike,
  type SaleRecord,
  type ExpenseRecord,
  type Worker,
  type Yard,
  type AttendanceRecord,
} from '../types'
import type { PageKey } from '../components/Layout/Sidebar'

// Helper for IPC calls
const ipc = <T = unknown>(channel: string, ...args: unknown[]): Promise<T> => {
  if (typeof window === 'undefined' || !window.electron) {
    return Promise.reject(new Error('Electron IPC is not available.'))
  }
  return window.electron.invoke<T>(channel, ...args)
}

function formatMonthName(ym: string) {
  if (!ym || ym.length < 7) return ym
  const [year, month] = ym.split('-')
  const date = new Date(Number(year), Number(month) - 1, 1)
  return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
}

interface DashboardPageProps {
  bikes?: Bike[]
  onNavigate?: (page: PageKey) => void
}

export default function DashboardPage({ bikes = [], onNavigate }: DashboardPageProps) {
  const [salesRecords, setSalesRecords] = useState<SaleRecord[]>([])
  const [expenses, setExpenses] = useState<ExpenseRecord[]>([])
  const [workers, setWorkers] = useState<Worker[]>([])
  const [yards, setYards] = useState<Yard[]>([])
  const [attendanceRecords, setAttendanceRecords] = useState<AttendanceRecord[]>([])
  const [loading, setLoading] = useState(true)

  // Cash in Hand / Asset Amount State
  const [cashInHand, setCashInHand] = useState<number>(0)
  const [editAssetModalOpen, setEditAssetModalOpen] = useState<boolean>(false)
  const [tempAssetInput, setTempAssetInput] = useState<string>('')
  const [toastMessage, setToastMessage] = useState<string | null>(null)

  const currentMonthStr = useMemo(() => new Date().toISOString().substring(0, 7), [])
  const todayStr = useMemo(() => new Date().toISOString().split('T')[0], [])
  const [selectedStockMonth, setSelectedStockMonth] = useState<string>(() => new Date().toISOString().substring(0, 7))
  const [filterMode, setFilterMode] = useState<'monthly' | 'all'>('monthly')

  const showToast = (msg: string) => {
    setToastMessage(msg)
    setTimeout(() => setToastMessage(null), 3500)
  }

  // Load all background records from SQLite
  const fetchDashboardData = useCallback(async () => {
    try {
      setLoading(true)
      const [salesData, expData, workerData, yardData, attData, savedAsset] = await Promise.all([
        ipc<SaleRecord[]>('sales:getAll').catch(() => []),
        ipc<ExpenseRecord[]>('expenses:getAll').catch(() => []),
        ipc<Worker[]>('workers:getAll').catch(() => []),
        ipc<Yard[]>('yards:getAll').catch(() => []),
        ipc<AttendanceRecord[]>('attendance:getByMonth', currentMonthStr).catch(() => []),
        ipc<string>('settings:get', 'asset_amount').catch(() => ''),
      ])
      setSalesRecords(salesData)
      setExpenses(expData)
      setWorkers(workerData)
      setYards(yardData)
      setAttendanceRecords(attData)

      const assetVal = savedAsset && savedAsset !== '' ? savedAsset : (localStorage.getItem('asset_amount') || '0')
      setCashInHand(Number(assetVal) || 0)
    } catch (err) {
      console.warn('[DashboardPage] fetch error:', err)
    } finally {
      setLoading(false)
    }
  }, [currentMonthStr])

  const handleSaveAsset = async () => {
    const numVal = Number(tempAssetInput) || 0
    setCashInHand(numVal)
    try {
      await ipc('settings:set', { key: 'asset_amount', value: String(numVal) })
    } catch (err) {
      console.warn('IPC settings:set fallback:', err)
    }
    localStorage.setItem('asset_amount', String(numVal))
    setEditAssetModalOpen(false)
    showToast('Cash in Hand (Iruppu Amount) updated successfully!')
  }

  useEffect(() => {
    fetchDashboardData()
  }, [fetchDashboardData])

  // Inventory Calculations
  const totalBikesCount = bikes.length
  const availableBikes = useMemo(() => bikes.filter(b => !b.status || b.status === 'available'), [bikes])
  const soldBikes = useMemo(() => bikes.filter(b => b.status === 'sold'), [bikes])
  const reservedBikes = useMemo(() => bikes.filter(b => b.status === 'reserved'), [bikes])
  const underRepairBikes = useMemo(() => bikes.filter(b => b.status === 'under_repair'), [bikes])

  // Monthly breakdown calculations for selected month
  const purchasedInMonthBikes = useMemo(() => {
    return bikes.filter(b => b.purchaseDate && b.purchaseDate.startsWith(selectedStockMonth))
  }, [bikes, selectedStockMonth])

  const soldInMonthBikes = useMemo(() => {
    return salesRecords.filter(s => s.saleDate && s.saleDate.startsWith(selectedStockMonth))
  }, [salesRecords, selectedStockMonth])

  const totalInventoryValuation = useMemo(() => {
    return availableBikes.reduce((sum, b) => sum + (Number(b.purchasePrice) || 0), 0)
  }, [availableBikes])

  // Sales Calculations
  const totalSalesRevenue = useMemo(() => {
    return salesRecords.reduce((sum, s) => sum + (Number(s.salePrice) || 0), 0)
  }, [salesRecords])

  const monthSalesRevenue = useMemo(() => {
    return salesRecords
      .filter(s => s.saleDate.startsWith(currentMonthStr))
      .reduce((sum, s) => sum + (Number(s.salePrice) || 0), 0)
  }, [salesRecords, currentMonthStr])

  // Expenses & Payroll Calculations
  const monthExpenses = useMemo(() => {
    return expenses
      .filter(e => e.date.startsWith(currentMonthStr))
      .reduce((sum, e) => sum + (Number(e.amount) || 0), 0)
  }, [expenses, currentMonthStr])

  const monthPayroll = useMemo(() => {
    return workers.filter(w => w.status === 'active').reduce((sum, w) => {
      const baseSal = Number(w.baseSalary) || 0
      const battaRate = Number(w.dailyBatta) || 0
      const monthRecs = attendanceRecords.filter(r => r.workerId === w.id && r.date.startsWith(currentMonthStr))
      const presentDays = monthRecs.filter(r => r.status === 'present').length
      const halfDays = monthRecs.filter(r => r.status === 'half_day').length
      const permissionDays = monthRecs.filter(r => r.status === 'permission').length
      const effectiveDays = presentDays + permissionDays + halfDays * 0.5

      const dailyRate = w.salaryType === 'monthly' ? baseSal / 30 : baseSal / 7
      return sum + (effectiveDays || 26) * dailyRate + (presentDays || 26) * battaRate
    }, 0)
  }, [workers, attendanceRecords, currentMonthStr])

  // Net Profit Current Month
  const monthNetProfit = monthSalesRevenue - (monthExpenses + monthPayroll)

  // Today Attendance
  const activeWorkersCount = workers.filter(w => w.status === 'active').length
  const todayPresentCount = useMemo(() => {
    return attendanceRecords.filter(r => r.date === todayStr && (r.status === 'present' || r.status === 'half_day' || r.status === 'permission')).length
  }, [attendanceRecords, todayStr])

  // Yard Stock Distribution
  const yardStockMap = useMemo(() => {
    const map: Record<string, number> = {}
    bikes.forEach(b => {
      const name = b.yardName && b.yardName.trim() ? b.yardName : 'Without Yard'
      map[name] = (map[name] || 0) + 1
    })
    return map
  }, [bikes])

  // Recent Sales (Latest 5)
  const recentSales = useMemo(() => {
    return [...salesRecords].slice(0, 5)
  }, [salesRecords])

  // Recent Bike Stock Additions (Latest 5)
  const recentBikes = useMemo(() => {
    return [...bikes].slice(-5).reverse()
  }, [bikes])

  return (
    <div className="dash-page">
      {/* ── Executive Greeting Banner ────────────────────────────────────────── */}
      <div className="dash-banner">
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <img
            src="./images/logo.png"
            alt="Sri Natchiyar Bikes Logo"
            style={{
              height: 120,
              width: 'auto',
              objectFit: 'contain'
            }}
          />
          <div>
            <h1 className="dash-banner__title">
              Sri Natchiyar Bikes Dashboard
            </h1>
            <p className="dash-banner__subtitle">
              Multi-Brand Two Wheeler Showroom & Yard Management System • {new Date().toLocaleDateString('en-IN', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 10, zIndex: 1 }}>
          {/* Top Row: Cash in Hand Display */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: "30px" }}>
            <div style={{
              color: '#ffffff',
              fontSize: '0.84rem',
              fontWeight: 500,
              letterSpacing: '0.06em',
              textTransform: 'uppercase',
              textShadow: '0 1px 3px rgba(0,0,0,0.3)'
            }}>
              CASH IN HAND
            </div>
            <div style={{
              color: '#fff',
              fontSize: '1.55rem',
              fontWeight: 800,
              borderRadius: 3,
              letterSpacing: '-0.01em'
            }}>
              ₹ {cashInHand.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
          </div>

          {/* Bottom Row: Quick Action Buttons */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <button className="dash-quick-btn dash-quick-btn--primary" onClick={fetchDashboardData} title="Refresh Dashboard Data">
              <i className={`bi bi-arrow-clockwise ${loading ? 'spin' : ''}`} /> Refresh Data
            </button>
            <button className="dash-quick-btn dash-quick-btn--secondary" onClick={() => onNavigate?.('workers')}>
              <i className="bi bi-person-check-fill" /> Attendance
            </button>
          </div>
        </div>
      </div>

      {/* ── Executive KPI Grid ────────────────────────────────────────────────── */}
      <div className="dash-kpi-grid">
        {/* Total Available Inventory & Valuation */}
        <div className="dash-kpi-card">
          <div className="dash-kpi-head">
            <span className="dash-kpi-label">Available Stock Valuation</span>
            <div className="dash-kpi-icon" style={{ color: '#2563eb' }}>
              <i className="bi bi-bicycle" />
            </div>
          </div>
          <div className="dash-kpi-val">₹ {totalInventoryValuation.toLocaleString('en-IN')}</div>
          <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: 4 }}>
            <strong>{availableBikes.length}</strong> Available for Sale ({totalBikesCount} Total)
          </div>
        </div>

        {/* Total Sales Revenue */}
        <div className="dash-kpi-card">
          <div className="dash-kpi-head">
            <span className="dash-kpi-label">Total Sales Revenue</span>
            <div className="dash-kpi-icon" style={{ color: '#16a34a' }}>
              <i className="bi bi-cash-coin" />
            </div>
          </div>
          <div className="dash-kpi-val">₹ {totalSalesRevenue.toLocaleString('en-IN')}</div>
          <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: 4 }}>
            From <strong>{soldBikes.length}</strong> Sold Bikes
          </div>
        </div>

        {/* Current Month Net Profit */}
        <div className="dash-kpi-card" style={{ borderColor: monthNetProfit >= 0 ? '#86efac' : '#fca5a5' }}>
          <div className="dash-kpi-head">
            <span className="dash-kpi-label">Monthly Net Profit</span>
            <div className="dash-kpi-icon" style={{ color: monthNetProfit >= 0 ? '#15803d' : '#b91c1c' }}>
              <i className={`bi ${monthNetProfit >= 0 ? 'bi-graph-up-arrow' : 'bi-graph-down-arrow'}`} />
            </div>
          </div>
          <div className="dash-kpi-val" style={{ color: monthNetProfit >= 0 ? '#15803d' : '#b91c1c' }}>
            ₹ {Math.abs(monthNetProfit).toLocaleString('en-IN')}
          </div>
          <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: 4 }}>
            Sales (₹{monthSalesRevenue.toLocaleString()}) minus Expenses & Payroll
          </div>
        </div>

        {/* Staff Attendance Today */}
        <div className="dash-kpi-card">
          <div className="dash-kpi-head">
            <span className="dash-kpi-label">Staff Present Today</span>
            <div className="dash-kpi-icon" style={{ color: '#9333ea' }}>
              <i className="bi bi-people-fill" />
            </div>
          </div>
          <div className="dash-kpi-val">{todayPresentCount} / {activeWorkersCount}</div>
          <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: 4 }}>
            Active Showroom & Yard Workers
          </div>
        </div>
      </div>

      {/* ── 2-Column Section 1: Inventory & Yard Analytics ───────────────────── */}
      <div className="dash-section-grid">
        {/* Inventory Status Breakdown */}
        <div className="dash-panel">
          <div className="dash-panel-title" style={{ flexWrap: 'wrap', gap: 10 }}>
            <div>
              <span>Bike Stock Status Breakdown</span>
            </div>

            <div className="dash-controls-group">
              <input
                type="month"
                className="dash-month-input"
                value={selectedStockMonth}
                onChange={(e) => {
                  if (e.target.value) {
                    setSelectedStockMonth(e.target.value)
                    setFilterMode('monthly')
                  }
                }}
                title="Select Month for Stock Breakdown"
              />
              <button
                className={`dash-filter-pill ${filterMode === 'monthly' ? 'dash-filter-pill--active' : ''}`}
                onClick={() => setFilterMode('monthly')}
              >
                📅 Monthly
              </button>
              <button
                className={`dash-filter-pill ${filterMode === 'all' ? 'dash-filter-pill--active' : ''}`}
                onClick={() => setFilterMode('all')}
              >
                🌐 All Time
              </button>
              <button
                className="dash-refresh-btn"
                onClick={fetchDashboardData}
                title="Refresh Monthly Data"
              >
                <i className={`bi bi-arrow-clockwise ${loading ? 'spin' : ''}`} />
                Refresh
              </button>
            </div>
          </div>

          {/* Month Indicator Banner */}
          <div style={{
            fontSize: '0.78rem',
            fontWeight: 700,
            color: '#475569',
            background: 'rgb(248 250 252)',
            padding: '12px',
            borderRadius: 3,
            marginBottom: 25,
            marginTop: 15,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            border: '1px solid #e2e8f0'
          }}>
            <span>
              {filterMode === 'monthly'
                ? `📅 Showing Stats for ${formatMonthName(selectedStockMonth)}`
                : '🌐 Showing All-Time Overall Stock Stats'}
            </span>
            <button className="att-btn" style={{ fontSize: '0.74rem' }} onClick={() => onNavigate?.('bikes')}>
              View All Bikes →
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {/* Purchased / Added */}
            <div className="dash-progress-row">
              <div className="dash-progress-meta">
                <span>Purchased / Stock Added:</span>
                <span>
                  {filterMode === 'monthly' ? `${purchasedInMonthBikes.length} Bikes in ${formatMonthName(selectedStockMonth)}` : `${totalBikesCount} Bikes Total`}
                </span>
              </div>
              <div className="dash-progress-bg">
                <div
                  className="dash-progress-fill"
                  style={{
                    width: `${totalBikesCount > 0 ? ((filterMode === 'monthly' ? purchasedInMonthBikes.length : totalBikesCount) / totalBikesCount) * 100 : 0}%`,
                    background: '#0284c7'
                  }}
                />
              </div>
            </div>

            {/* Sold */}
            <div className="dash-progress-row">
              <div className="dash-progress-meta">
                <span>Sold & Delivered:</span>
                <span>
                  {filterMode === 'monthly'
                    ? `${soldInMonthBikes.length} Bikes Sold in ${formatMonthName(selectedStockMonth)}`
                    : `${soldBikes.length} Bikes Sold (${totalBikesCount > 0 ? Math.round((soldBikes.length / totalBikesCount) * 100) : 0}%)`}
                </span>
              </div>
              <div className="dash-progress-bg">
                <div
                  className="dash-progress-fill"
                  style={{
                    width: `${totalBikesCount > 0 ? ((filterMode === 'monthly' ? soldInMonthBikes.length : soldBikes.length) / totalBikesCount) * 100 : 0}%`,
                    background: '#2563eb'
                  }}
                />
              </div>
            </div>

            {/* Available */}
            <div className="dash-progress-row">
              <div className="dash-progress-meta">
                <span>Available for Sale:</span>
                <span>{availableBikes.length} Bikes ({totalBikesCount > 0 ? Math.round((availableBikes.length / totalBikesCount) * 100) : 0}%)</span>
              </div>
              <div className="dash-progress-bg">
                <div className="dash-progress-fill" style={{ width: `${totalBikesCount > 0 ? (availableBikes.length / totalBikesCount) * 100 : 0}%`, background: '#16a34a' }} />
              </div>
            </div>

            {/* Reserved */}
            <div className="dash-progress-row">
              <div className="dash-progress-meta">
                <span>Reserved by Customer:</span>
                <span>{reservedBikes.length} Bikes</span>
              </div>
              <div className="dash-progress-bg">
                <div className="dash-progress-fill" style={{ width: `${totalBikesCount > 0 ? (reservedBikes.length / totalBikesCount) * 100 : 0}%`, background: '#ea580c' }} />
              </div>
            </div>

            {/* Under Repair */}
            <div className="dash-progress-row">
              <div className="dash-progress-meta">
                <span>Under Repair / Service:</span>
                <span>{underRepairBikes.length} Bikes</span>
              </div>
              <div className="dash-progress-bg">
                <div className="dash-progress-fill" style={{ width: `${totalBikesCount > 0 ? (underRepairBikes.length / totalBikesCount) * 100 : 0}%`, background: '#7e22ce' }} />
              </div>
            </div>
          </div>
        </div>

        {/* Yard Distribution */}
        <div className="dash-panel">
          <div className="dash-panel-title">
            <span>Yard Stock Distribution</span>
            <button className="att-btn" style={{ fontSize: '0.76rem' }} onClick={() => onNavigate?.('yard')}>
              Manage Yards →
            </button>
          </div>

          <div>
            {Object.keys(yardStockMap).length === 0 ? (
              <div style={{ padding: 24, textAlign: 'center', color: '#64748b', fontSize: '0.84rem' }}>
                No stock added yet.
              </div>
            ) : (
              Object.entries(yardStockMap).map(([yardName, count]) => (
                <div key={yardName} className="dash-yard-card">
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.92rem', color: '#0f172a' }}>
                      <i className="bi bi-geo-alt-fill me-1" style={{ color: '#2563eb' }} /> {yardName}
                    </div>
                    <div style={{ fontSize: '0.76rem', color: '#64748b' }}>
                      Storage Location
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <span style={{ fontSize: '1.1rem', fontWeight: 900, color: '#0f172a' }}>{count}</span>
                    <span style={{ fontSize: '0.76rem', color: '#64748b', display: 'block' }}>Bikes Stocked</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* ── 2-Column Section 2: Live Recent Feeds ───────────────────────────── */}
      <div className="dash-section-grid">
        {/* Recent Bike Sales Feed */}
        <div className="dash-panel">
          <div className="dash-panel-title">
            <span>Recent Bike Sales</span>
            <button className="att-btn" style={{ fontSize: '0.76rem' }} onClick={() => onNavigate?.('sales')}>
              View All Sales →
            </button>
          </div>

          <div className="dash-table-wrap">
            <table className="dash-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Bike Details</th>
                  <th>Customer Name</th>
                  <th style={{ textAlign: 'right' }}>Sale Price (₹)</th>
                </tr>
              </thead>
              <tbody>
                {recentSales.length === 0 ? (
                  <tr>
                    <td colSpan={4} style={{ textAlign: 'center', padding: 20, color: '#64748b' }}>
                      No recent sales recorded.
                    </td>
                  </tr>
                ) : (
                  recentSales.map(s => (
                    <tr key={s.id}>
                      <td style={{ fontWeight: 600 }}>{s.saleDate}</td>
                      <td>
                        <strong style={{ color: '#0f172a' }}>{s.bikeName}</strong>
                        <div style={{ fontSize: '0.72rem', color: '#64748b' }}>{s.bikeNumber}</div>
                      </td>
                      <td style={{ fontWeight: 600 }}>{s.buyerName}</td>
                      <td style={{ fontWeight: 700, color: '#15803d', textAlign: 'right' }}>
                        ₹ {Number(s.salePrice).toLocaleString('en-IN')}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Recent Stock Additions Feed */}
        <div className="dash-panel">
          <div className="dash-panel-title">
            <span>Recent Stock Additions</span>
            <button className="att-btn" style={{ fontSize: '0.76rem' }} onClick={() => onNavigate?.('bikes')}>
              All Inventory →
            </button>
          </div>

          <div className="dash-table-wrap">
            <table className="dash-table">
              <thead>
                <tr>
                  <th>Reg No</th>
                  <th>Bike Name</th>
                  <th>Yard</th>
                  <th style={{ textAlign: 'right' }}>Purchase Price (₹)</th>
                </tr>
              </thead>
              <tbody>
                {recentBikes.length === 0 ? (
                  <tr>
                    <td colSpan={4} style={{ textAlign: 'center', padding: 20, color: '#64748b' }}>
                      No bikes in stock.
                    </td>
                  </tr>
                ) : (
                  recentBikes.map(b => (
                    <tr key={b.id}>
                      <td style={{ fontWeight: 600, color: 'rgb(193 18 33)' }}>{b.bikeNumber || 'New'}</td>
                      <td style={{ fontWeight: 700, color: '#0f172a' }}>{b.bikeName}</td>
                      <td>{b.yardName || 'Without Yard'}</td>
                      <td style={{ fontWeight: 700, color: '#0f172a', textAlign: 'right' }}>
                        ₹ {Number(b.purchasePrice || 0).toLocaleString('en-IN')}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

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
                <div className="w-form-group">
                  <label className="w-form-label" style={{ fontWeight: 700, color: '#475569', marginBottom: 8, display: 'block' }}>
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
                  <p style={{ fontSize: '0.78rem', color: '#64748b', marginTop: 10, marginBottom: 0, lineHeight: 1.45 }}>
                    💡 Enter the available liquid cash balance / iruppu amount (கையில் இருக்கும் தொகை) in your shop. This value updates across Profit & Loss Analytics and Dashboard.
                  </p>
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
