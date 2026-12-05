import { useState, useEffect, useMemo, useCallback } from 'react'
import { createPortal } from 'react-dom'
import './AllBikesPage.css'
import './BikesPage.css'
import { type Bike, type BikeFormData } from '../types'

const ipc = <T = unknown>(channel: string, ...args: unknown[]): Promise<T> => {
  if (typeof window === 'undefined' || !window.electron) {
    return Promise.reject(new Error('Electron IPC is not available.'))
  }
  return window.electron.invoke<T>(channel, ...args)
}

interface AllBikesPageProps {
  bikes?: Bike[]
  onUpdate?: (updated: Bike) => void
  onDelete?: (id: number) => void
}

export default function AllBikesPage({ bikes: bikesProp = [], onUpdate, onDelete }: AllBikesPageProps) {
  const [ownBikes, setOwnBikes] = useState<Bike[]>([])
  const [loading, setLoading] = useState(true)

  // Filters
  const [search, setSearch] = useState('')
  const [filterSource, setFilterSource] = useState('') // '' | 'without_yard' | yardName
  const [filterStatus, setFilterStatus] = useState('') // '' | 'available' | 'sold'
  const [filterBrand, setFilterBrand] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [quickDate, setQuickDate] = useState<'' | 'today' | 'this_month'>('')

  // Pagination State
  const ITEMS_PER_PAGE = 10
  const [currentPage, setCurrentPage] = useState(1)

  useEffect(() => {
    setCurrentPage(1)
  }, [search, filterSource, filterStatus, filterBrand, startDate, endDate])

  // View Drawer State
  const [viewBike, setViewBike] = useState<Bike | null>(null)

  const fetchBikes = useCallback(async () => {
    try {
      setLoading(true)
      const data = await ipc<Bike[]>('bikes:getAll')
      setOwnBikes(data)
    } catch (err) {
      console.error('[AllBikesPage] fetch error:', err)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchBikes()
  }, [fetchBikes])

  const bikes = useMemo(() => {
    return ownBikes.length > 0 ? ownBikes : (bikesProp ?? [])
  }, [ownBikes, bikesProp])

  // Unique yard names & brands for filter dropdowns
  const yardsList = useMemo(() => {
    return [...new Set(bikes.map(b => b.yardName).filter(Boolean))].sort()
  }, [bikes])

  const brandsList = useMemo(() => {
    return [...new Set(bikes.map(b => b.brand).filter(Boolean))].sort()
  }, [bikes])

  const handleQuickDate = (type: '' | 'today' | 'this_month') => {
    setQuickDate(type)
    const today = new Date()
    const todayStr = today.toISOString().split('T')[0]

    if (type === 'today') {
      setStartDate(todayStr)
      setEndDate(todayStr)
    } else if (type === 'this_month') {
      const year = today.getFullYear()
      const month = String(today.getMonth() + 1).padStart(2, '0')
      setStartDate(`${year}-${month}-01`)
      setEndDate(todayStr)
    } else {
      setStartDate('')
      setEndDate('')
    }
  }

  // Filtered List
  const filtered = useMemo(() => {
    return bikes.filter(b => {
      const q = search.toLowerCase().trim()
      const matchSearch =
        !q ||
        b.bikeName.toLowerCase().includes(q) ||
        b.bikeNumber.toLowerCase().includes(q) ||
        b.brand.toLowerCase().includes(q) ||
        (b.yardName && b.yardName.toLowerCase().includes(q)) ||
        (b.sellerName && b.sellerName.toLowerCase().includes(q))

      let matchSource = true
      if (filterSource === 'without_yard') {
        matchSource = !b.yardName || b.yardName.trim() === '' || b.yardName.toLowerCase() === 'without yard'
      } else if (filterSource) {
        matchSource = b.yardName === filterSource
      }

      let matchStatus = true
      if (filterStatus === 'available') {
        matchStatus = b.status !== 'sold'
      } else if (filterStatus === 'sold') {
        matchStatus = b.status === 'sold'
      }

      let matchDate = true
      if (startDate && b.purchaseDate) {
        matchDate = matchDate && b.purchaseDate >= startDate
      }
      if (endDate && b.purchaseDate) {
        matchDate = matchDate && b.purchaseDate <= endDate
      }

      return (
        matchSearch &&
        matchSource &&
        matchStatus &&
        matchDate &&
        (!filterBrand || b.brand === filterBrand)
      )
    })
  }, [bikes, search, filterSource, filterStatus, filterBrand, startDate, endDate])

  const totalPages = Math.ceil(filtered.length / ITEMS_PER_PAGE) || 1

  const paginatedBikes = useMemo(() => {
    if (filtered.length <= ITEMS_PER_PAGE) return filtered
    const startIndex = (currentPage - 1) * ITEMS_PER_PAGE
    return filtered.slice(startIndex, startIndex + ITEMS_PER_PAGE)
  }, [filtered, currentPage])

  // Summary Metrics
  const totalCount = bikes.length
  const availableCount = useMemo(() => bikes.filter(b => b.status !== 'sold').length, [bikes])
  const soldCount = useMemo(() => bikes.filter(b => b.status === 'sold').length, [bikes])
  const yardCount = useMemo(() => bikes.filter(b => b.yardName && b.yardName.trim() && b.yardName.toLowerCase() !== 'without yard').length, [bikes])
  const withoutYardCount = useMemo(() => bikes.filter(b => !b.yardName || b.yardName.trim() === '' || b.yardName.toLowerCase() === 'without yard').length, [bikes])

  const hasFilters = search || filterSource || filterStatus || filterBrand || startDate || endDate

  const resetFilters = () => {
    setSearch(''); setFilterSource(''); setFilterStatus(''); setFilterBrand(''); setStartDate(''); setEndDate(''); setQuickDate('')
  }

  return (
    <div className="all-bikes-page">
      {/* ── Topbar ───────────────────────────────────────────────────────────── */}
      <div className="all-bikes-topbar">
        <div className="all-bikes-topbar__left">
          <h2 className="all-bikes-topbar__title">
            All Purchased Bikes Master List
          </h2>
          <span className="all-bikes-topbar__count">{filtered.length} Bikes</span>
        </div>
      </div>

      {/* ── Summary KPI Grid ─────────────────────────────────────────────────── */}
      <div className="all-bikes-kpi-grid">
        <div className="all-bikes-kpi-card">
          <div className="all-bikes-kpi-icon" style={{ background: '#eff6ff', color: '#2563eb' }}>
            <i className="bi bi-bicycle" />
          </div>
          <div className="all-bikes-kpi-info">
            <span className="all-bikes-kpi-label">Total Purchased</span>
            <span className="all-bikes-kpi-val">{totalCount} Bikes</span>
          </div>
        </div>

        <div className="all-bikes-kpi-card">
          <div className="all-bikes-kpi-icon" style={{ background: '#dcfce7', color: '#16a34a' }}>
            <i className="bi bi-check-circle-fill" />
          </div>
          <div className="all-bikes-kpi-info">
            <span className="all-bikes-kpi-label">Available In Stock</span>
            <span className="all-bikes-kpi-val" style={{ color: '#16a34a' }}>{availableCount} Bikes</span>
          </div>
        </div>

        <div className="all-bikes-kpi-card">
          <div className="all-bikes-kpi-icon" style={{ background: '#fee2e2', color: '#dc2626' }}>
            <i className="bi bi-receipt" />
          </div>
          <div className="all-bikes-kpi-info">
            <span className="all-bikes-kpi-label">Total Sold</span>
            <span className="all-bikes-kpi-val" style={{ color: '#dc2626' }}>{soldCount} Bikes</span>
          </div>
        </div>

        <div className="all-bikes-kpi-card">
          <div className="all-bikes-kpi-icon" style={{ background: '#faf5ff', color: '#9333ea' }}>
            <i className="bi bi-geo-alt-fill" />
          </div>
          <div className="all-bikes-kpi-info">
            <span className="all-bikes-kpi-label">Yard vs Direct Stock</span>
            <span className="all-bikes-kpi-val" style={{ fontSize: '0.98rem' }}>
              📍{yardCount} Yard | 🏠{withoutYardCount} Direct
            </span>
          </div>
        </div>
      </div>

      {/* ── Filter Bar ───────────────────────────────────────────────────────── */}
      <div className="all-bikes-filterbar">
        {/* Search */}
        <div className="all-bikes-search-wrap">
          <i className="bi bi-search all-bikes-search-icon" />
          <input
            className="all-bikes-search"
            type="text"
            placeholder="Search bike, number, brand…"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
          {search && (
            <button className="yard-search-clear" onClick={() => setSearch('')}>
              <i className="bi bi-x" />
            </button>
          )}
        </div>

        {/* Source Filter (Yard / Without Yard) */}
        <select className="all-bikes-select" value={filterSource} onChange={e => setFilterSource(e.target.value)}>
          <option value="">All Sources (Yard & Direct)</option>
          <option value="without_yard">🏠 Without Yard (Direct Purchase)</option>
          {yardsList.map(y => (
            <option key={y} value={y}>📍 {y}</option>
          ))}
        </select>

        {/* Status Filter (Available vs Sold) */}
        <select className="all-bikes-select" value={filterStatus} onChange={e => setFilterStatus(e.target.value)}>
          <option value="">All Statuses (Stock & Sold)</option>
          <option value="available">🟢 Available in Stock</option>
          <option value="sold">🔴 Sold Bikes</option>
        </select>

        {/* Brand Filter */}
        <select className="all-bikes-select" value={filterBrand} onChange={e => setFilterBrand(e.target.value)}>
          <option value="">All Brands</option>
          {brandsList.map(b => <option key={b}>{b}</option>)}
        </select>

        {/* Quick Date Shortcuts */}
        <div className="sales-date-shortcuts">
          <button
            type="button"
            className={`sales-date-btn ${quickDate === 'today' ? 'active' : ''}`}
            onClick={() => handleQuickDate(quickDate === 'today' ? '' : 'today')}
          >
            📅 Today
          </button>
          <button
            type="button"
            className={`sales-date-btn ${quickDate === 'this_month' ? 'active' : ''}`}
            onClick={() => handleQuickDate(quickDate === 'this_month' ? '' : 'this_month')}
          >
            📆 This Month
          </button>
        </div>

        {/* Date Pickers */}
        <div className="sales-date-wrap">
          <span className="sales-date-label">From:</span>
          <input
            type="date"
            className="all-bikes-select sales-date-input"
            value={startDate}
            onChange={e => { setStartDate(e.target.value); setQuickDate(''); }}
          />
          <span className="sales-date-label">To:</span>
          <input
            type="date"
            className="all-bikes-select sales-date-input"
            value={endDate}
            onChange={e => { setEndDate(e.target.value); setQuickDate(''); }}
          />
        </div>

        {/* Reset */}
        {hasFilters && (
          <button className="bikes-filter-reset" onClick={resetFilters}>
            <i className="bi bi-x-circle" /> Reset
          </button>
        )}
      </div>

      {/* ── Table ────────────────────────────────────────────────────────────── */}
      <div className="all-bikes-table-wrap">
        {loading ? (
          <div className="yard-empty">
            <i className="bi bi-arrow-repeat yard-empty__icon" style={{ animation: 'spin 1s linear infinite' }} />
            <p className="yard-empty__text">Loading all purchased bikes…</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="yard-empty">
            <i className="bi bi-bicycle yard-empty__icon" />
            <p className="yard-empty__text">
              {hasFilters ? 'No bikes match your search / filters.' : 'No bikes added yet.'}
            </p>
          </div>
        ) : (
          <table className="all-bikes-table">
            <thead>
              <tr>
                <th className="bikes-th bikes-th--num">#</th>
                <th className="bikes-th">Bike Name</th>
                <th className="bikes-th">Reg. Number</th>
                <th className="bikes-th">Source / Yard</th>
                <th className="bikes-th">Purchase Date</th>
                <th className="bikes-th bikes-th--right">Expense / Repair (₹)</th>
                <th className="bikes-th">Purchased From</th>
                <th className="bikes-th">Brand</th>
                <th className="bikes-th">Status</th>
                <th className="bikes-th bikes-th--right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {paginatedBikes.map((b, idx) => {
                const isYard = Boolean(b.yardName && b.yardName.trim() && b.yardName.toLowerCase() !== 'without yard')
                const isSold = b.status === 'sold'
                const rowNum = (currentPage - 1) * ITEMS_PER_PAGE + idx + 1

                return (
                  <tr key={b.id} className="bikes-tr">
                    <td className="bikes-td bikes-td--num">{rowNum}</td>

                    <td className="bikes-td">
                      <span className="bikes-name-badge">
                        <i className="bi bi-bicycle" />
                        {b.bikeName}
                      </span>
                    </td>

                    <td className="bikes-td bikes-td--mono">{b.bikeNumber}</td>

                    <td className="bikes-td">
                      {isYard ? (
                        <span className="all-bikes-yard-badge all-bikes-yard-badge--yard">
                          <i className="bi bi-geo-alt-fill" /> {b.yardName}
                        </span>
                      ) : (
                        <span className="all-bikes-yard-badge all-bikes-yard-badge--direct">
                          <i className="bi bi-house-door-fill" /> Without Yard (Direct)
                        </span>
                      )}
                    </td>

                    <td className="bikes-td" style={{ fontWeight: 600, color: '#0f172a' }}>
                      {b.purchaseDate ? (
                        <span>
                          <i className="bi bi-calendar-event me-1" style={{ color: '#2563eb' }} />
                          {b.purchaseDate}
                        </span>
                      ) : (
                        <span style={{ color: '#b0bec5' }}>—</span>
                      )}
                    </td>

                    <td className="bikes-td bikes-td--right">
                      {b.expenseAmount ? (
                        <span style={{ fontWeight: 700, color: '#ea580c', background: '#fde6db', border: '0', padding: '3px 8px', borderRadius: 3, fontSize: '0.82rem' }}>
                          ₹ {Number(b.expenseAmount).toLocaleString()}
                        </span>
                      ) : (
                        <span style={{ color: '#b0bec5' }}>—</span>
                      )}
                    </td>

                    <td className="bikes-td">
                      {b.sellerName ? (
                        <div>
                          <div style={{ fontWeight: 600, color: '#0f172a' }}>{b.sellerName}</div>
                          {b.sellerPhone && <div style={{ fontSize: '0.72rem', color: '#64748b' }}><i className="bi bi-telephone me-1" />{b.sellerPhone}</div>}
                        </div>
                      ) : (
                        <span style={{ color: '#b0bec5' }}>—</span>
                      )}
                    </td>

                    <td className="bikes-td">
                      {b.brand ? <span className="bikes-brand-pill">{b.brand}</span> : <span style={{ color: '#b0bec5' }}>—</span>}
                    </td>

                    <td className="bikes-td">
                      {isSold ? (
                        <span className="all-bikes-status-badge--sold">Sold</span>
                      ) : (
                        <span className="all-bikes-status-badge--available">Available</span>
                      )}
                    </td>

                    <td className="bikes-td bikes-td--right">
                      <div className="bikes-actions">
                        <button
                          className="bikes-icon-btn bikes-icon-btn--view"
                          title="View Details"
                          onClick={() => setViewBike(b)}
                        >
                          <i className="bi bi-eye" />
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Automatic Pagination Controls Bar (Active when > 10 items) */}
      {filtered.length > ITEMS_PER_PAGE && (
        <div className="sales-pagination-wrap" style={{ marginTop: 12 }}>
          <div className="sales-pagination-info">
            Showing <strong>{(currentPage - 1) * ITEMS_PER_PAGE + 1}</strong> to <strong>{Math.min(currentPage * ITEMS_PER_PAGE, filtered.length)}</strong> of <strong>{filtered.length}</strong> Bikes
          </div>

          <div className="sales-pagination-btns">
            <button
              type="button"
              className="sales-page-btn"
              onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
              disabled={currentPage === 1}
            >
              ◄ Prev
            </button>

            {Array.from({ length: totalPages }, (_, i) => i + 1).map(pNum => (
              <button
                key={pNum}
                type="button"
                className={`sales-page-btn ${currentPage === pNum ? 'sales-page-btn--active' : ''}`}
                onClick={() => setCurrentPage(pNum)}
              >
                {pNum}
              </button>
            ))}

            <button
              type="button"
              className="sales-page-btn"
              onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
            >
              Next ►
            </button>
          </div>
        </div>
      )}

      {/* ── View Details Modal ──────────────────────────────────────────────── */}
      {viewBike && createPortal(
        <div className="yard-drawer-overlay" onClick={() => setViewBike(null)}>
          <div className="yard-drawer yard-drawer--open" onClick={e => e.stopPropagation()}>
            <div className="yard-drawer__header">
              <h3 className="yard-drawer__title">
                <i className="bi bi-bicycle me-2" style={{ color: '#2563eb' }} />
                {viewBike.bikeName} ({viewBike.bikeNumber})
              </h3>
              <button className="yard-drawer__close" onClick={() => setViewBike(null)}>
                <i className="bi bi-x-lg" />
              </button>
            </div>

            <div className="yard-drawer__form">
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div><strong>Brand:</strong> {viewBike.brand || '—'}</div>
                <div><strong>Model Year:</strong> {viewBike.modelYear || '—'}</div>
                <div><strong>Reg Number:</strong> {viewBike.bikeNumber || '—'}</div>
                <div><strong>Engine No:</strong> {viewBike.engineNumber || '—'}</div>
                <div><strong>Chassis No:</strong> {viewBike.chassisNumber || '—'}</div>
                <div><strong>Color:</strong> {viewBike.color || '—'}</div>
                <div><strong>Source / Yard:</strong> {viewBike.yardName || 'Without Yard (Direct)'}</div>
                <div><strong>Status:</strong> {viewBike.status === 'sold' ? '🔴 SOLD' : '🟢 AVAILABLE'}</div>
                <div><strong>Purchase Price:</strong> ₹{Number(viewBike.purchasePrice || 0).toLocaleString()}</div>
                <div><strong>Expense / Repair:</strong> ₹{Number(viewBike.expenseAmount || 0).toLocaleString()}</div>
                <div><strong>Purchase Date:</strong> {viewBike.purchaseDate || '—'}</div>
                <div><strong>Seller Name:</strong> {viewBike.sellerName || '—'}</div>
              </div>

              {viewBike.status === 'sold' && (
                <div style={{ background: '#fef2f2', padding: 14, borderRadius: 10, border: '1px solid #fecaca', marginTop: 12 }}>
                  <h4 style={{ margin: '0 0 8px 0', fontSize: '0.9rem', color: '#b91c1c' }}>Sale Details</h4>
                  <div><strong>Buyer Name:</strong> {viewBike.buyerName || '—'}</div>
                  <div><strong>Buyer Phone:</strong> {viewBike.buyerPhone || '—'}</div>
                  <div><strong>Final Sale Price:</strong> ₹{Number(viewBike.finalSalePrice || viewBike.sellingPrice || 0).toLocaleString()}</div>
                  <div><strong>Sale Date:</strong> {viewBike.saleDate || '—'}</div>
                  <div><strong>Payment Mode:</strong> {viewBike.paymentMode || 'cash'}</div>
                </div>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  )
}
