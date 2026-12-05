import { createPortal } from 'react-dom'
import './ExpensesPrintModal.css'
import { type ExpenseRecord } from '../../types'

interface ExpensesPrintModalProps {
  expenses: ExpenseRecord[]
  onClose: () => void
}

const PAYMENT_LABEL_MAP: Record<string, string> = {
  cash: 'Cash',
  upi: 'UPI / GPay',
  bank_transfer: 'Bank Transfer',
  card: 'Card',
}

export default function ExpensesPrintModal({ expenses, onClose }: ExpensesPrintModalProps) {
  // Exclude 'Bike Parts' category as repair & parts costs are already tracked in Stock Bikes
  const printableExpenses = (expenses || []).filter(e => e.category !== 'Bike Parts')

  if (!printableExpenses) return null

  const printDate = new Date().toLocaleDateString('en-IN', {
    weekday: 'short',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })

  const totalAmount = printableExpenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0)
  const cashAmount = printableExpenses.filter(e => e.paymentMode === 'cash').reduce((sum, e) => sum + (Number(e.amount) || 0), 0)
  const onlineAmount = printableExpenses.filter(e => e.paymentMode !== 'cash').reduce((sum, e) => sum + (Number(e.amount) || 0), 0)

  const handlePrint = () => {
    window.print()
  }

  return createPortal(
    <div className="expenses-print-overlay" onClick={onClose}>
      <div className="expenses-print-modal" onClick={e => e.stopPropagation()}>
        {/* Top Header Control Bar */}
        <div className="expenses-print-header">
          <h3 className="expenses-print-title">
            <i className="bi bi-printer-fill" /> Shop & Yard Expenses Printable Statement ({printableExpenses.length} Records)
          </h3>
          <div className="expenses-print-actions">
            <button className="expenses-btn-print" onClick={handlePrint}>
              <i className="bi bi-printer-fill" /> Print / Save PDF
            </button>
            <button className="expenses-btn-close" onClick={onClose} aria-label="Close">
              <i className="bi bi-x-lg" />
            </button>
          </div>
        </div>

        {/* Printable Body Sheet */}
        <div className="expenses-print-body">
          <div className="expenses-paper">
            {/* Header / Brand */}
            <div className="expenses-paper-top">
              <div className="expenses-paper-brand">
                <img
                  src="./images/logo.png"
                  alt="Sri Natchiyar Bikes"
                  className="expenses-paper-logo"
                  onError={e => { (e.target as HTMLElement).style.display = 'none' }}
                />
                <div className="expenses-paper-heading">
                  <h1>SRI NATCHIYAR BIKES</h1>
                  <p>Multi-Brand Two Wheeler Showroom — Shop & Yard Expenses Statement</p>
                </div>
              </div>

              <div className="expenses-paper-meta">
                <div><strong>Document:</strong> Expenses Statement</div>
                <div><strong>Print Date:</strong> {printDate}</div>
                <div><strong>Total Bills:</strong> {printableExpenses.length} Records</div>
              </div>
            </div>

            {/* Summary Bar */}
            <div className="expenses-summary-bar">
              <div>Total Records: <strong>{printableExpenses.length} Bills</strong></div>
              <div>Cash Outflow: <strong style={{ color: '#15803d' }}>₹ {cashAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</strong></div>
              <div>UPI / Bank / Card: <strong style={{ color: '#0284c7' }}>₹ {onlineAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</strong></div>
              <div>Total Expense Outflow: <strong style={{ color: '#b91c1c', fontSize: '0.98rem' }}>₹ {totalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</strong></div>
            </div>

            {/* Expenses Table */}
            <table className="expenses-print-table">
              <thead className="expenses-print-thead">
                <tr>
                  <th style={{ width: '38px', textAlign: 'center' }}>#</th>
                  <th style={{ width: '90px' }}>Date</th>
                  <th>Expense Title / Description</th>
                  <th>Category</th>
                  <th>Payment Mode</th>
                  <th>Paid To / Vendor</th>
                  <th>Linked Stock Bike</th>
                  <th style={{ textAlign: 'right', width: '110px' }}>Amount (₹)</th>
                </tr>
              </thead>
              <tbody>
                {printableExpenses.length === 0 ? (
                  <tr>
                    <td colSpan={8} style={{ textAlign: 'center', padding: 20, color: '#64748b' }}>
                      No shop/yard expenses records to print.
                    </td>
                  </tr>
                ) : (
                  printableExpenses.map((exp, index) => (
                    <tr key={exp.id || index}>
                      <td style={{ textAlign: 'center', fontWeight: 'bold' }}>{index + 1}</td>
                      <td>{exp.date}</td>
                      <td>
                        <strong style={{ color: '#0f172a' }}>{exp.title}</strong>
                        {exp.notes && <div style={{ fontSize: '0.72rem', color: '#64748b' }}>Ref: {exp.notes}</div>}
                      </td>
                      <td>
                        <span style={{ fontWeight: 600, color: '#334155' }}>{exp.category}</span>
                      </td>
                      <td style={{ textTransform: 'capitalize', fontWeight: 600 }}>
                        {PAYMENT_LABEL_MAP[exp.paymentMode] || exp.paymentMode}
                      </td>
                      <td>{exp.vendorName || '—'}</td>
                      <td>{exp.bikeNumber ? `🏍️ ${exp.bikeNumber}` : '—'}</td>
                      <td style={{ textAlign: 'right', fontWeight: 800, color: '#b91c1c' }}>
                        ₹ {Number(exp.amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              <tfoot>
                <tr style={{ background: '#fff1f1', fontWeight: 800 }}>
                  <td colSpan={7} style={{ textAlign: 'right', padding: '10px 12px', fontSize: '0.85rem', color: '#991b1b' }}>
                    TOTAL EXPENSE OUTFLOW:
                  </td>
                  <td style={{ textAlign: 'right', padding: '10px 12px', fontSize: '0.95rem', color: '#b91c1c', fontWeight: 900 }}>
                    ₹ {totalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                </tr>
              </tfoot>
            </table>

            {/* Footer / Signature */}
            <div className="expenses-paper-footer">
              <div>
                Report generated automatically by Sri Natchiyar Bikes Management System.
              </div>
              <div className="expenses-signature-box">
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
