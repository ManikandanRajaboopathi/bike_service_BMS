import { useState, useEffect, useMemo, useCallback } from 'react'
import { createPortal } from 'react-dom'
import './SalesPage.css'
import './BikesPage.css'
import { type SaleRecord, type Bike } from '../types'
import InvoiceModal from '../components/InvoiceModal/InvoiceModal'
import SalesReportPrintModal from '../components/SalesReportPrintModal/SalesReportPrintModal'

const ipc = <T = unknown>(channel: string, ...args: unknown[]): Promise<T> => {
  if (typeof window === 'undefined' || !window.electron) {
    return Promise.reject(new Error('Electron IPC not available'))
  }
  return window.electron.invoke<T>(channel, ...args)
}

interface SalesPageProps {
  bikes?: Bike[]
}

const PAY_MAP: Record<string, { label: string; color: string; bg: string; icon: string }> = {
  cash: { label: 'Cash', color: '#15803d', bg: '#dcfce7', icon: 'bi-cash-stack' },
  upi: { label: 'UPI / GPay', color: '#0369a1', bg: '#e0f2fe', icon: 'bi-qr-code-scan' },
  bank_transfer: { label: 'Bank Transfer', color: '#7e22ce', bg: '#f3e8ff', icon: 'bi-bank' },
  finance: { label: 'Finance', color: '#b45309', bg: '#fef3c7', icon: 'bi-file-text' },
}

export default function SalesPage({ bikes = [] }: SalesPageProps) {
  const [sales, setSales] = useState<SaleRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [payFilter, setPayFilter] = useState('')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [quickDate, setQuickDate] = useState<'' | 'today' | 'this_month'>('')

  // Invoice & View Modal State
  const [viewSale, setViewSale] = useState<SaleRecord | null>(null)
  const [invoiceSale, setInvoiceSale] = useState<SaleRecord | null>(null)
  const [showReportPrintModal, setShowReportPrintModal] = useState(false)
  const [toastMessage, setToastMessage] = useState<string | null>(null)

  const showToast = (msg: string) => {
    setToastMessage(msg)
    setTimeout(() => setToastMessage(null), 3500)
  }

  const handleQuickDate = (type: '' | 'today' | 'this_month') => {
    setQuickDate(type)
    const today = new Date()
    const todayStr = today.toISOString().split('T')[0]

    if (type === 'today') {
      setFromDate(todayStr)
      setToDate(todayStr)
    } else if (type === 'this_month') {
      const year = today.getFullYear()
      const month = String(today.getMonth() + 1).padStart(2, '0')
      setFromDate(`${year}-${month}-01`)
      setToDate(todayStr)
    } else {
      setFromDate('')
      setToDate('')
    }
  }

  const loadSales = useCallback(async () => {
    try {
      const data = await ipc<SaleRecord[]>('sales:getAll')
      if (data && data.length > 0) {
        setSales(data)
      } else {
        // Fallback build sales list from sold bikes
        const soldBikes = bikes.filter(b => b.status === 'sold' || b.buyerName)
        const mapped: SaleRecord[] = soldBikes.map(b => ({
          id: b.id,
          bikeId: b.id,
          bikeName: b.bikeName,
          bikeNumber: b.bikeNumber,
          buyerName: b.buyerName || 'Customer',
          buyerPhone: b.buyerPhone || '—',
          buyerAddress: b.buyerAddress || '—',
          buyerAadhaar: b.buyerAadhaar || '—',
          salePrice: b.finalSalePrice || b.sellingPrice || '0',
          saleDate: b.saleDate || '—',
          paymentMode: b.paymentMode || 'cash',
          saleFinanceCompany: b.saleFinanceCompany,
          saleDownPayment: b.saleDownPayment,
          saleLoanAmount: b.saleLoanAmount,
          saleBankName: b.saleBankName,
          saleTxnRef: b.saleTxnRef,
          notes: b.notes || '',
        }))
        setSales(mapped)
      }
    } catch {
      // Fallback
      const soldBikes = bikes.filter(b => b.status === 'sold' || b.buyerName)
      setSales(soldBikes.map(b => ({
        id: b.id,
        bikeId: b.id,
        bikeName: b.bikeName,
        bikeNumber: b.bikeNumber,
        buyerName: b.buyerName || 'Customer',
        buyerPhone: b.buyerPhone || '—',
        buyerAddress: b.buyerAddress || '—',
        buyerAadhaar: b.buyerAadhaar || '—',
        salePrice: b.finalSalePrice || b.sellingPrice || '0',
        saleDate: b.saleDate || '—',
        paymentMode: b.paymentMode || 'cash',
        saleFinanceCompany: b.saleFinanceCompany,
        saleDownPayment: b.saleDownPayment,
        saleLoanAmount: b.saleLoanAmount,
        saleBankName: b.saleBankName,
        saleTxnRef: b.saleTxnRef,
        notes: b.notes || '',
      })))
    } finally {
      setLoading(false)
    }
  }, [bikes])

  useEffect(() => {
    loadSales()
  }, [loadSales])

  const ITEMS_PER_PAGE = 10
  const [currentPage, setCurrentPage] = useState(1)

  useEffect(() => {
    setCurrentPage(1)
  }, [search, payFilter, fromDate, toDate])

  const filteredSales = useMemo(() => {
    return sales.filter(s => {
      const q = search.toLowerCase()
      const matchSearch =
        !q ||
        s.bikeName.toLowerCase().includes(q) ||
        s.bikeNumber.toLowerCase().includes(q) ||
        s.buyerName.toLowerCase().includes(q) ||
        s.buyerPhone.toLowerCase().includes(q)

      const matchPay = !payFilter || s.paymentMode === payFilter

      let matchDate = true
      if (fromDate && s.saleDate) {
        matchDate = matchDate && s.saleDate >= fromDate
      }
      if (toDate && s.saleDate) {
        matchDate = matchDate && s.saleDate <= toDate
      }

      return matchSearch && matchPay && matchDate
    })
  }, [sales, search, payFilter, fromDate, toDate])

  const totalPages = Math.ceil(filteredSales.length / ITEMS_PER_PAGE) || 1

  const paginatedSales = useMemo(() => {
    if (filteredSales.length <= ITEMS_PER_PAGE) return filteredSales
    const startIndex = (currentPage - 1) * ITEMS_PER_PAGE
    return filteredSales.slice(startIndex, startIndex + ITEMS_PER_PAGE)
  }, [filteredSales, currentPage])

  const totalRevenue = useMemo(() => {
    return filteredSales.reduce((acc, s) => acc + (parseFloat(s.salePrice) || 0), 0)
  }, [filteredSales])

  const cashSalesCount = useMemo(() => filteredSales.filter(s => s.paymentMode === 'cash').length, [filteredSales])
  const onlineSalesCount = useMemo(() => filteredSales.filter(s => s.paymentMode !== 'cash').length, [filteredSales])

  const handleDelete = async (id: number) => {
    if (!confirm('Are you sure you want to remove this sales record?')) return
    try {
      await ipc('sales:delete', id)
    } catch {
      // fallback
    }
    setSales(prev => prev.filter(s => s.id !== id))
  }

  // Find matching full Bike object for View Modal
  const matchedBikeForView = useMemo(() => {
    if (!viewSale) return null
    return bikes.find(b => b.id === viewSale.bikeId) || null
  }, [viewSale, bikes])

  return (
    <div className="sales-page">
      {/* Top bar */}
      <div className="sales-topbar" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <h2 className="sales-topbar__title">
          Sri Natchiyar Bikes — Sales & Invoice Management
        </h2>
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
          onClick={() => setShowReportPrintModal(true)}
          title="Print Sales Register Report"
        >
          <i className="bi bi-printer-fill" /> Print Sales Report ({filteredSales.length})
        </button>
      </div>

      {/* KPI Cards */}
      <div className="sales-kpi-grid">
        <div className="sales-kpi-card">
          <div className="sales-kpi-icon" style={{ background: '#f0fdf4', color: '#16a34a' }}>
            <i className="bi bi-bag-check-fill" />
          </div>
          <div className="sales-kpi-info">
            <span className="sales-kpi-label">Total Bikes Sold</span>
            <span className="sales-kpi-val">{filteredSales.length}</span>
          </div>
        </div>

        <div className="sales-kpi-card">
          <div className="sales-kpi-icon" style={{ background: '#eff6ff', color: '#2563eb' }}>
            <i className="bi bi-currency-rupee" />
          </div>
          <div className="sales-kpi-info">
            <span className="sales-kpi-label">Total Sales Revenue</span>
            <span className="sales-kpi-val">₹ {totalRevenue.toLocaleString()}</span>
          </div>
        </div>

        <div className="sales-kpi-card">
          <div className="sales-kpi-icon" style={{ background: '#f5f3ff', color: '#7c3aed' }}>
            <i className="bi bi-cash-stack" />
          </div>
          <div className="sales-kpi-info">
            <span className="sales-kpi-label">Cash Transactions</span>
            <span className="sales-kpi-val">{cashSalesCount}</span>
          </div>
        </div>

        <div className="sales-kpi-card">
          <div className="sales-kpi-icon" style={{ background: '#fff7ed', color: '#ea580c' }}>
            <i className="bi bi-qr-code-scan" />
          </div>
          <div className="sales-kpi-info">
            <span className="sales-kpi-label">UPI / Bank / Finance</span>
            <span className="sales-kpi-val">{onlineSalesCount}</span>
          </div>
        </div>
      </div>

      {/* Filter bar */}
      <div className="sales-filterbar">
        <div className="bikes-search-wrap">
          <i className="bi bi-search bikes-search-icon" />
          <input
            className="bikes-search"
            type="text"
            placeholder="Search sale, buyer name, phone…"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
          {search && (
            <button className="bikes-search-clear" onClick={() => setSearch('')}>
              <i className="bi bi-x" />
            </button>
          )}
        </div>

        <select className="bikes-filter-select" value={payFilter} onChange={e => setPayFilter(e.target.value)}>
          <option value="">All Payment Modes</option>
          <option value="cash">💵 Cash</option>
          <option value="upi">📱 UPI / GPay</option>
          <option value="bank_transfer">🏦 Bank Transfer</option>
          <option value="finance">📄 Finance</option>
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

        {/* Date Range Inputs */}
        <div className="sales-date-wrap">
          <span className="sales-date-label">From:</span>
          <input
            type="date"
            className="bikes-filter-select sales-date-input"
            value={fromDate}
            onChange={e => { setFromDate(e.target.value); setQuickDate(''); }}
          />
          <span className="sales-date-label">To:</span>
          <input
            type="date"
            className="bikes-filter-select sales-date-input"
            value={toDate}
            onChange={e => { setToDate(e.target.value); setQuickDate(''); }}
          />
        </div>

        {/* Reset button */}
        {(search || payFilter || fromDate || toDate) && (
          <button
            className="bikes-filter-reset"
            onClick={() => { setSearch(''); setPayFilter(''); setFromDate(''); setToDate(''); setQuickDate(''); }}
          >
            <i className="bi bi-x-circle" /> Reset
          </button>
        )}
      </div>

      {/* Table */}
      <div className="sales-table-wrap">
        {loading ? (
          <div className="bikes-empty">
            <i className="bi bi-arrow-repeat bikes-empty__icon" style={{ animation: 'spin 1s linear infinite' }} />
            <p className="bikes-empty__text">Loading sales records…</p>
          </div>
        ) : filteredSales.length === 0 ? (
          <div className="bikes-empty">
            <i className="bi bi-receipt bikes-empty__icon" />
            <p className="bikes-empty__text">No sales records found.</p>
          </div>
        ) : (
          <table className="bikes-table">
            <thead>
              <tr>
                <th className="bikes-th bikes-th--num">#</th>
                <th className="bikes-th">Bike Details</th>
                <th className="bikes-th">Reg. Number</th>
                <th className="bikes-th">Buyer Name</th>
                <th className="bikes-th">Contact Phone</th>
                <th className="bikes-th">Sale Date</th>
                <th className="bikes-th">Payment Mode</th>
                <th className="bikes-th bikes-th--right">Sale Price</th>
                <th className="bikes-th bikes-th--right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {paginatedSales.map((s, idx) => {
                const payInfo = PAY_MAP[s.paymentMode] || PAY_MAP.cash
                const rowNum = (currentPage - 1) * ITEMS_PER_PAGE + idx + 1
                return (
                  <tr key={s.id} className="bikes-tr">
                    <td className="bikes-td bikes-td--num">{rowNum}</td>
                    <td className="bikes-td" style={{ fontWeight: 700, color: '#0f172a' }}>
                      <i className="bi bi-bicycle me-2" style={{ color: '#16a34a' }} />
                      {s.bikeName}
                    </td>
                    <td className="bikes-td bikes-td--mono" style={{ textTransform: 'uppercase', fontWeight: 700, color: '#0f172a' }}>{s.bikeNumber}</td>
                    <td className="bikes-td" style={{ fontWeight: 700, color: '#0f172a' }}>{s.buyerName}</td>
                    <td className="bikes-td">{s.buyerPhone}</td>
                    <td className="bikes-td">{s.saleDate}</td>
                    <td className="bikes-td">
                      <span className="sales-pay-badge" style={{ color: payInfo.color, background: payInfo.bg }}>
                        <i className={`bi ${payInfo.icon}`} /> {payInfo.label}
                      </span>
                    </td>
                    <td className="bikes-td bikes-td--right" style={{ fontWeight: 700, color: '#15803d' }}>
                      ₹ {Number(s.salePrice).toLocaleString()}
                    </td>
                    <td className="bikes-td bikes-td--right">
                      <div className="bikes-actions">
                        <button className="bikes-icon-btn bikes-icon-btn--view" title="View Sale Details" onClick={() => setViewSale(s)}>
                          <i className="bi bi-eye" />
                        </button>
                        <button className="bikes-icon-btn" style={{ background: '#dbeafe', color: '#1d4ed8', border: 'none' }} title="Print Sri Natchiyar Bikes Bill" onClick={() => setInvoiceSale(s)}>
                          <i className="bi bi-printer-fill" />
                        </button>
                        <button className="bikes-icon-btn bikes-icon-btn--delete" title="Delete Record" onClick={() => handleDelete(s.id)}>
                          <i className="bi bi-trash" />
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
      {filteredSales.length > ITEMS_PER_PAGE && (
        <div className="sales-pagination-wrap">
          <div className="sales-pagination-info">
            Showing <strong>{(currentPage - 1) * ITEMS_PER_PAGE + 1}</strong> to <strong>{Math.min(currentPage * ITEMS_PER_PAGE, filteredSales.length)}</strong> of <strong>{filteredSales.length}</strong> Sales Records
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

      {/* ── View Sale Details Modal (Portaled) ────────────────────────────────── */}
      {viewSale && createPortal(
        <div className="invoice-overlay" onClick={() => setViewSale(null)}>
          <div className="invoice-modal" style={{ maxWidth: 640 }} onClick={e => e.stopPropagation()}>
            <div className="invoice-modal__header">
              <h3 className="invoice-modal__title"><i className="bi bi-receipt-cutoff" /> Sri Natchiyar Bikes — Sale Record</h3>
              <button className="invoice-btn invoice-btn--close" onClick={() => setViewSale(null)} aria-label="Close"><i className="bi bi-x-lg" /></button>
            </div>
            <div className="invoice-modal__body">
              <div className="bk-view-section">
                <p className="bk-view-section__title"><i className="bi bi-bicycle" /> Vehicle Information</p>
                <div className="bk-view-grid">
                  <div className="bk-view-item">
                    <span className="bk-view-label">Bike Name</span>
                    <span className="bk-view-value" style={{ fontWeight: 700 }}>{viewSale.bikeName}</span>
                  </div>
                  <div className="bk-view-item">
                    <span className="bk-view-label">Reg Number</span>
                    <span className="bk-view-value bk-view-value--mono" style={{ textTransform: 'uppercase' }}>{viewSale.bikeNumber}</span>
                  </div>
                </div>
              </div>

              <div className="bk-view-section">
                <p className="bk-view-section__title"><i className="bi bi-person-fill" /> Customer / Buyer Details</p>
                <div className="bk-view-grid">
                  <div className="bk-view-item">
                    <span className="bk-view-label">Customer Name</span>
                    <span className="bk-view-value">{viewSale.buyerName}</span>
                  </div>
                  <div className="bk-view-item">
                    <span className="bk-view-label">Contact Phone</span>
                    <span className="bk-view-value">{viewSale.buyerPhone}</span>
                  </div>
                  <div className="bk-view-item">
                    <span className="bk-view-label">Aadhaar / ID</span>
                    <span className="bk-view-value bk-view-value--mono">{viewSale.buyerAadhaar || '—'}</span>
                  </div>
                  <div className="bk-view-item" style={{ gridColumn: 'span 2' }}>
                    <span className="bk-view-label">Address</span>
                    <span className="bk-view-value">{viewSale.buyerAddress || '—'}</span>
                  </div>
                  {viewSale.buyerPhoto && (
                    <div className="bk-view-item" style={{ gridColumn: 'span 2', marginTop: 6 }}>
                      <span className="bk-view-label" style={{ display: 'block', marginBottom: 4 }}>Customer Photo</span>
                      <img
                        src={viewSale.buyerPhoto}
                        alt="Customer"
                        style={{ width: 84, height: 84, objectFit: 'cover', borderRadius: 10, border: '2px solid #cbd5e1' }}
                      />
                    </div>
                  )}
                </div>
              </div>

              <div className="bk-view-section">
                <p className="bk-view-section__title"><i className="bi bi-currency-rupee" /> Financial & Payment Details</p>
                <div className="bk-view-grid">
                  <div className="bk-view-item">
                    <span className="bk-view-label">Final Sale Price</span>
                    <span className="bk-view-value" style={{ fontWeight: 800, color: '#16a34a', fontSize: '1.1rem' }}>₹ {Number(viewSale.salePrice).toLocaleString()}</span>
                  </div>
                  <div className="bk-view-item">
                    <span className="bk-view-label">Sale Date</span>
                    <span className="bk-view-value">{viewSale.saleDate}</span>
                  </div>
                  <div className="bk-view-item">
                    <span className="bk-view-label">Payment Mode</span>
                    <span className="bk-view-value" style={{ textTransform: 'uppercase', fontWeight: 700 }}>{viewSale.paymentMode}</span>
                  </div>

                  {viewSale.paymentMode === 'finance' && (
                    <>
                      <div className="bk-view-item">
                        <span className="bk-view-label">Finance Company</span>
                        <span className="bk-view-value" style={{ fontWeight: 700, color: '#b45309' }}>{viewSale.saleFinanceCompany || '—'}</span>
                      </div>
                      <div className="bk-view-item">
                        <span className="bk-view-label">Down Payment</span>
                        <span className="bk-view-value">{viewSale.saleDownPayment ? `₹ ${Number(viewSale.saleDownPayment).toLocaleString()}` : '—'}</span>
                      </div>
                      <div className="bk-view-item">
                        <span className="bk-view-label">Loan Amount</span>
                        <span className="bk-view-value">{viewSale.saleLoanAmount ? `₹ ${Number(viewSale.saleLoanAmount).toLocaleString()}` : '—'}</span>
                      </div>
                    </>
                  )}

                  {(viewSale.paymentMode === 'bank_transfer' || viewSale.paymentMode === 'upi') && (
                    <>
                      <div className="bk-view-item">
                        <span className="bk-view-label">Bank / App Name</span>
                        <span className="bk-view-value" style={{ fontWeight: 700, color: '#0369a1' }}>{viewSale.saleBankName || '—'}</span>
                      </div>
                      <div className="bk-view-item">
                        <span className="bk-view-label">Transaction / UTR</span>
                        <span className="bk-view-value bk-view-value--mono">{viewSale.saleTxnRef || '—'}</span>
                      </div>
                    </>
                  )}
                </div>
              </div>

              <div style={{ marginTop: 24, display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
                <button
                  className="invoice-btn invoice-btn--print"
                  onClick={() => {
                    setInvoiceSale(viewSale)
                    setViewSale(null)
                  }}
                >
                  <i className="bi bi-printer-fill" /> Generate Sri Natchiyar Bikes Bill
                </button>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* ── Printable Sales Register Report Modal ──────────────────────────── */}
      {showReportPrintModal && (
        <SalesReportPrintModal
          sales={filteredSales}
          onClose={() => setShowReportPrintModal(false)}
        />
      )}

      {/* ── Printable Invoice Bill Modal ────────────────────────────────────── */}
      {invoiceSale && (
        <InvoiceModal
          sale={invoiceSale}
          bike={matchedBikeForView}
          onClose={() => setInvoiceSale(null)}
          onPrintSuccess={msg => showToast(msg || '✅ Sri Natchiyar Bikes Invoice Printed / Saved Successfully!')}
        />
      )}

      {/* Floating Toast Notification */}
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
