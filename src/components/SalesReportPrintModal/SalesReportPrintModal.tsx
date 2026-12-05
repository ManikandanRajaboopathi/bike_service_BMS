import { createPortal } from 'react-dom'
import './SalesReportPrintModal.css'
import { type SaleRecord } from '../../types'

interface SalesReportPrintModalProps {
  sales: SaleRecord[]
  onClose: () => void
}

export default function SalesReportPrintModal({ sales, onClose }: SalesReportPrintModalProps) {
  if (!sales) return null

  const printDate = new Date().toLocaleDateString('en-IN', {
    weekday: 'short',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })

  const totalRevenue = sales.reduce((sum, s) => sum + (parseFloat(s.salePrice) || 0), 0)
  const cashCount = sales.filter(s => s.paymentMode === 'cash').length
  const onlineCount = sales.filter(s => s.paymentMode !== 'cash').length

  const handlePrint = () => {
    window.print()
  }

  return createPortal(
    <div className="sales-print-overlay" onClick={onClose}>
      <div className="sales-print-modal" onClick={e => e.stopPropagation()}>
        {/* Top Header Control Bar */}
        <div className="sales-print-header">
          <h3 className="sales-print-title">
            <i className="bi bi-printer-fill" /> Sales Register Printable Report ({sales.length} Records)
          </h3>
          <div className="sales-print-actions">
            <button className="sales-btn-print" onClick={handlePrint}>
              <i className="bi bi-printer-fill" /> Print / Save PDF
            </button>
            <button className="sales-btn-close" onClick={onClose} aria-label="Close">
              <i className="bi bi-x-lg" />
            </button>
          </div>
        </div>

        {/* Printable Body */}
        <div className="sales-print-body">
          <div className="sales-paper">
            {/* Paper Top */}
            <div className="sales-paper-top">
              <div className="sales-paper-brand">
                <img
                  src="./images/logo.png"
                  alt="Sri Natchiyar Bikes"
                  className="sales-paper-logo"
                  onError={e => { (e.target as HTMLElement).style.display = 'none' }}
                />
                <div className="sales-paper-heading">
                  <h1>SRI NATCHIYAR BIKES</h1>
                  <p>Multi-Brand Two Wheeler Showroom — Sales Register & Revenue Report</p>
                </div>
              </div>

              <div className="sales-paper-meta">
                <div><strong>Report:</strong> Sales Register Report</div>
                <div><strong>Date:</strong> {printDate}</div>
                <div><strong>Total Sales:</strong> {sales.length} Bikes</div>
              </div>
            </div>

            {/* Summary Bar */}
            <div className="sales-summary-bar">
              <div>Total Bikes Sold: <strong>{sales.length}</strong></div>
              <div>Cash Sales: <strong style={{ color: '#15803d' }}>{cashCount}</strong></div>
              <div>UPI / Finance / Bank: <strong style={{ color: '#0284c7' }}>{onlineCount}</strong></div>
              <div>Total Sales Revenue: <strong style={{ color: '#16a34a', fontSize: '1rem' }}>₹ {totalRevenue.toLocaleString('en-IN')}</strong></div>
            </div>

            {/* Sales Table */}
            <table className="sales-print-table">
              <thead className="sales-print-thead">
                <tr>
                  <th style={{ width: '38px' }}>#</th>
                  <th>Sale Date</th>
                  <th>Bike Details</th>
                  <th>Reg Number</th>
                  <th>Buyer Name</th>
                  <th>Contact Phone</th>
                  <th>Payment Mode</th>
                  <th style={{ textAlign: 'right' }}>Sale Price (₹)</th>
                </tr>
              </thead>
              <tbody>
                {sales.length === 0 ? (
                  <tr>
                    <td colSpan={8} style={{ textAlign: 'center', padding: 20, color: '#64748b' }}>
                      No sales records to print.
                    </td>
                  </tr>
                ) : (
                  sales.map((s, idx) => (
                    <tr key={s.id || idx}>
                      <td style={{ textAlign: 'center', fontWeight: 'bold' }}>{idx + 1}</td>
                      <td style={{ fontWeight: 600 }}>{s.saleDate || '—'}</td>
                      <td><strong style={{ color: '#0f172a' }}>{s.bikeName}</strong></td>
                      <td style={{ fontWeight: 800, fontFamily: 'monospace', textTransform: 'uppercase' }}>
                        {s.bikeNumber || '—'}
                      </td>
                      <td style={{ fontWeight: 600 }}>{s.buyerName || '—'}</td>
                      <td>{s.buyerPhone || '—'}</td>
                      <td style={{ textTransform: 'uppercase', fontWeight: 700, fontSize: '0.76rem' }}>
                        {s.paymentMode || 'cash'}
                      </td>
                      <td style={{ textAlign: 'right', fontWeight: 800, color: '#16a34a' }}>
                        ₹ {Number(s.salePrice || 0).toLocaleString('en-IN')}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>

            {/* Footer / Signature */}
            <div className="sales-paper-footer">
              <div>
                Sales report automatically generated by Sri Natchiyar Bikes Management System.
              </div>
              <div className="sales-signature-box">
                Authorized Signature
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  )
}
