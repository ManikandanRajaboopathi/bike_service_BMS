import { createPortal } from 'react-dom'
import './StockPrintModal.css'
import { type Bike } from '../../types'

interface StockPrintModalProps {
  bikes: Bike[]
  onClose: () => void
}

export default function StockPrintModal({ bikes, onClose }: StockPrintModalProps) {
  if (!bikes || bikes.length === 0) return null

  const printDate = new Date().toLocaleDateString('en-IN', {
    weekday: 'short',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })

  const totalValuation = bikes.reduce((sum, b) => sum + (Number(b.purchasePrice || b.sellingPrice) || 0), 0)
  const availableCount = bikes.filter(b => !b.status || b.status === 'available').length
  const reservedCount = bikes.filter(b => b.status === 'reserved').length
  const soldCount = bikes.filter(b => b.status === 'sold').length
  const repairCount = bikes.filter(b => b.status === 'under_repair').length

  const handlePrint = () => {
    window.print()
  }

  return createPortal(
    <div className="stock-print-overlay" onClick={onClose}>
      <div className="stock-print-modal" onClick={e => e.stopPropagation()}>
        {/* Top Control Bar (Hidden on print) */}
        <div className="stock-print-header">
          <h3 className="stock-print-title">
            <i className="bi bi-printer-fill" /> Stock Details Printable Sheet ({bikes.length} Bikes Selected)
          </h3>
          <div className="stock-print-actions">
            <button className="stock-btn-print" onClick={handlePrint}>
              <i className="bi bi-printer-fill" /> Print / Save PDF
            </button>
            <button className="stock-btn-close" onClick={onClose} aria-label="Close">
              <i className="bi bi-x-lg" />
            </button>
          </div>
        </div>

        {/* Printable Sheet */}
        <div className="stock-print-body">
          <div className="stock-paper">
            {/* Header */}
            <div className="stock-paper-top">
              <div className="stock-paper-brand">
                <img
                  src="./images/logo.png"
                  alt="Sri Natchiyar Bikes"
                  className="stock-paper-logo"
                  onError={e => { (e.target as HTMLElement).style.display = 'none' }}
                />
                <div className="stock-paper-heading">
                  <h1>SRI NATCHIYAR BIKES</h1>
                  <p>Multi-Brand Two Wheeler Showroom & Stock Inventory Details</p>
                </div>
              </div>

              <div className="stock-paper-meta">
                <div><strong>Document:</strong> Stock Inventory Sheet</div>
                <div><strong>Date:</strong> {printDate}</div>
                <div><strong>Total Items:</strong> {bikes.length} Bikes</div>
              </div>
            </div>

            {/* Summary KPI Bar */}
            <div className="stock-summary-bar">
              <div>Selected Bikes: <strong>{bikes.length}</strong></div>
              <div>Available: <strong style={{ color: '#16a34a' }}>{availableCount}</strong></div>
              <div>Reserved: <strong style={{ color: '#d97706' }}>{reservedCount}</strong></div>
              <div>Under Repair: <strong style={{ color: '#ea580c' }}>{repairCount}</strong></div>
              {soldCount > 0 && <div>Sold: <strong style={{ color: '#2563eb' }}>{soldCount}</strong></div>}
              <div>Total Valuation: <strong style={{ color: '#0284c7' }}>₹ {totalValuation.toLocaleString('en-IN')}</strong></div>
            </div>

            {/* Bikes Table */}
            <table className="stock-print-table">
              <thead className="stock-print-thead">
                <tr>
                  <th style={{ width: '40px' }}>#</th>
                  <th>Reg Number</th>
                  <th>Bike Name & Brand</th>
                  <th>Year</th>
                  <th>Purchase Date</th>
                  <th>Purchase Price (₹)</th>
                  <th>Yard / Location</th>
                  <th>Condition / Status</th>
                </tr>
              </thead>
              <tbody>
                {bikes.map((b, index) => (
                  <tr key={b.id || index}>
                    <td style={{ textAlign: 'center', fontWeight: 'bold' }}>{index + 1}</td>
                    <td style={{ fontWeight: 800, fontFamily: 'monospace', color: '#1e293b' }}>
                      {b.bikeNumber || '—'}
                    </td>
                    <td>
                      <strong style={{ color: '#0f172a' }}>{b.bikeName}</strong>
                      {b.brand && <div style={{ fontSize: '0.74rem', color: '#64748b' }}>{b.brand}</div>}
                    </td>
                    <td>{b.modelYear || '—'}</td>
                    <td>{b.purchaseDate || '—'}</td>
                    <td style={{ fontWeight: 800, color: '#0f172a' }}>
                      ₹ {Number(b.purchasePrice || b.sellingPrice || 0).toLocaleString('en-IN')}
                    </td>
                    <td>{b.yardName || 'Without Yard'}</td>
                    <td style={{ textTransform: 'capitalize', fontWeight: 600 }}>
                      {b.status ? b.status.replace('_', ' ') : 'Available'}
                      {b.condition && <span style={{ color: '#64748b', fontSize: '0.74rem', display: 'block' }}>Cond: {b.condition}</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Footer / Signature */}
            <div className="stock-paper-footer">
              <div>
                Report generated automatically by Sri Natchiyar Bikes Management System.
              </div>
              <div className="stock-signature-box">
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
