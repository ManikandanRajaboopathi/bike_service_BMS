import { createPortal } from 'react-dom'
import './InvoiceModal.css'
import { type Bike, type SaleRecord } from '../../types'

interface InvoiceModalProps {
  sale?: SaleRecord | null
  bike?: Bike | null
  onClose: () => void
  onPrintSuccess?: (msg?: string) => void
}

export default function InvoiceModal({ sale, bike, onClose, onPrintSuccess }: InvoiceModalProps) {
  if (!sale && !bike) return null

  // Merged values
  const bikeName = sale?.bikeName || bike?.bikeName || 'Two Wheeler'
  const bikeNumber = sale?.bikeNumber || bike?.bikeNumber || '—'
  const buyerName = sale?.buyerName || bike?.buyerName || 'Valued Customer'
  const buyerPhone = sale?.buyerPhone || bike?.buyerPhone || '—'
  const buyerAddress = sale?.buyerAddress || bike?.buyerAddress || '—'
  const buyerAadhaar = sale?.buyerAadhaar || bike?.buyerAadhaar || '—'
  const buyerPhoto = sale?.buyerPhoto || bike?.buyerPhoto || ''
  const salePrice = sale?.salePrice || bike?.finalSalePrice || bike?.sellingPrice || '0'
  const saleDate = sale?.saleDate || bike?.saleDate || new Date().toISOString().split('T')[0]
  const paymentMode = sale?.paymentMode || bike?.paymentMode || 'cash'

  const financeCompany = sale?.saleFinanceCompany || bike?.saleFinanceCompany || ''
  const downPayment = sale?.saleDownPayment || bike?.saleDownPayment || ''
  const loanAmount = sale?.saleLoanAmount || bike?.saleLoanAmount || ''
  const bankName = sale?.saleBankName || bike?.saleBankName || ''
  const txnRef = sale?.saleTxnRef || bike?.saleTxnRef || ''

  const invNo = (sale?.id || bike?.id || 1).toString().padStart(3, '0')
  const formattedAmount = Number(salePrice).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

  const handlePrint = () => {
    window.print()
    onPrintSuccess?.('✅ Sri Natchiyar Bikes Invoice Printed / Saved Successfully!')
  }

  return createPortal(
    <div className="invoice-overlay" onClick={onClose}>
      <div className="invoice-modal" onClick={e => e.stopPropagation()}>
        {/* Top Action Bar */}
        <div className="invoice-modal__header">
          <h3 className="invoice-modal__title">
            <img src="./images/logo.png" alt="Logo" style={{ height: 26, width: 'auto', objectFit: 'contain' }} /> Sri Natchiyar Bikes — Sales Invoice
          </h3>
          <div className="invoice-modal__actions">
            <button className="invoice-btn invoice-btn--print" onClick={handlePrint}>
              <i className="bi bi-printer-fill" /> Print / Save PDF
            </button>
            <button className="invoice-btn invoice-btn--close" onClick={onClose} aria-label="Close">
              <i className="bi bi-x-lg" />
            </button>
          </div>
        </div>

        {/* Printable Body */}
        <div className="invoice-modal__body">
          <div className="bill-paper">
            {/* Watermark DOM Element */}
            <div className="bill-watermark-bg">
              <img src="./images/logo.png" alt="Sri Natchiyar Watermark" className="bill-watermark-logo" />
              <div className="bill-watermark-text">SRI NATCHIYAR BIKES</div>
            </div>

            {/* Content Wrapper */}
            <div className="bill-paper-content">

              {/* 1. Header (Logo on Left, Receipts Title on Right) */}
              <div className="bill-top-head">
                <div>
                  <img
                    src="./images/logo.png"
                    alt="Sri Natchiyar Bikes Logo"
                    className="bill-top-logo"
                    onError={e => {
                      (e.target as HTMLElement).style.display = 'none'
                    }}
                  />
                </div>
                <div className="bill-meta-group">
                  <h1 className="bill-receipt-title">Receipts</h1>
                  <div className="bill-meta-row">
                    <span className="bill-meta-label">Receipt no:</span>
                    <span className="bill-meta-val">{invNo}</span>
                  </div>
                  <div className="bill-meta-row">
                    <span className="bill-meta-label">Receipt date:</span>
                    <span className="bill-meta-val">{saleDate}</span>
                  </div>
                  <div className="bill-meta-row">
                    <span className="bill-meta-label">Payment Mode:</span>
                    <span className="bill-meta-val" style={{ textTransform: 'uppercase' }}>{paymentMode}</span>
                  </div>
                </div>
              </div>

              {/* 2. From & Bill To Grid */}
              <div className="bill-party-grid">
                {/* Left: From (Seller) */}
                <div className="bill-party-col">
                  <div className="bill-party-label">From</div>
                  <div className="bill-party-name">Sri Natchiyar Bikes</div>
                  <div className="bill-party-sub">Multi Brand Two Wheeler Showroom</div>
                  <div className="bill-party-sub">Phone: +91 98765 43210</div>
                  <div className="bill-party-sub">Tamil Nadu, India</div>
                </div>

                {/* Right: Bill To (Customer) */}
                <div className="bill-party-col bill-party-col--right">
                  <div className="bill-party-label">Bill to</div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 10, marginBottom: 4 }}>
                    <div className="bill-party-name" style={{ margin: 0 }}>{buyerName}</div>
                    {buyerPhoto && (
                      <img
                        src={buyerPhoto}
                        alt="Customer"
                        style={{ width: 44, height: 44, borderRadius: '50%', objectFit: 'cover', border: '1.5px solid #2563eb', flexShrink: 0 }}
                      />
                    )}
                  </div>
                  <div className="bill-party-sub">Phone: {buyerPhone}</div>
                  {buyerAadhaar && <div className="bill-party-sub">Aadhaar / ID: {buyerAadhaar}</div>}
                  <div className="bill-party-sub">{buyerAddress || 'Tamil Nadu, India'}</div>
                </div>
              </div>

              {/* 3. Table with Vibrant Blue Header */}
              <div className="bill-table-wrap">
                <table className="bill-table">
                  <thead className="invoice-print-thead">
                    <tr>
                      <th style={{ width: '45%' }}>DESCRIPTION</th>
                      <th style={{ width: '20%' }}>REG NO</th>
                      <th style={{ width: '15%' }}>PAYMENT</th>
                      <th style={{ width: '20%', textAlign: 'right' }}>AMOUNT (₹)</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>
                        <div className="bill-item-desc">Sale of Used Vehicle — {bikeName}</div>
                        <div className="bill-item-sub">
                          {bike?.modelYear ? `Year: ${bike.modelYear} | ` : ''}
                          {bike?.engineNumber ? `Engine: ${bike.engineNumber} | ` : ''}
                          {bike?.chassisNumber ? `Chassis: ${bike.chassisNumber}` : ''}
                        </div>
                      </td>
                      <td style={{ fontWeight: 700, textTransform: 'uppercase' }}>{bikeNumber}</td>
                      <td style={{ fontWeight: 700, textTransform: 'uppercase' }}>{paymentMode}</td>
                      <td style={{ textAlign: 'right', fontWeight: 700 }}>₹ {formattedAmount}</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* 4. Bottom Section: Instruction & Totals */}
              <div className="bill-bottom-grid">
                {/* Left Column: Payment instruction & Notes */}
                <div className="bill-instruction-box">
                  <div className="bill-section-heading">Payment instruction</div>
                  {paymentMode === 'finance' && financeCompany ? (
                    <div className="bill-instruction-text">
                      Finance Provider: <strong>{financeCompany}</strong><br />
                      Down Payment: ₹{Number(downPayment || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })} | Loan Amount: ₹{Number(loanAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </div>
                  ) : (paymentMode === 'bank_transfer' || paymentMode === 'upi') && bankName ? (
                    <div className="bill-instruction-text">
                      Bank Transfer: <strong>{bankName}</strong><br />
                      Transaction / UTR Ref: <strong>{txnRef || '—'}</strong>
                    </div>
                  ) : (
                    <div className="bill-instruction-text">
                      Full Cash Payment Received on {saleDate}.
                    </div>
                  )}

                  <div className="bill-section-heading" style={{ marginTop: 12 }}>Notes</div>
                  <div className="bill-instruction-text">
                    Vehicle sold is accepted in 'as is where is' condition by the buyer.<br />
                    RC Name transfer to be completed within 30 days.
                  </div>
                </div>

                {/* Right Column: Totals */}
                <div className="bill-totals-box">
                  <div className="bill-summary-row">
                    <span className="bill-summary-label">Subtotal:</span>
                    <span className="bill-summary-val">₹ {formattedAmount}</span>
                  </div>
                  <div className="bill-summary-row">
                    <span className="bill-summary-label">Sales Tax (0%):</span>
                    <span className="bill-summary-val">₹ 0.00</span>
                  </div>
                  <div className="bill-summary-row">
                    <span className="bill-summary-label">Total:</span>
                    <span className="bill-summary-val">₹ {formattedAmount}</span>
                  </div>
                  <div className="bill-summary-row">
                    <span className="bill-summary-label">Amount paid:</span>
                    <span className="bill-summary-val">₹ {formattedAmount}</span>
                  </div>

                  {/* Highlight Balance Due Box */}
                  <div className="bill-balance-box">
                    <span className="bill-balance-label">Balance Due:</span>
                    <span className="bill-balance-val">₹ 0.00</span>
                  </div>
                  <div style={{ fontSize: '0.75rem', color: '#16a34a', fontWeight: 800, textAlign: 'right', marginTop: 4 }}>
                    <i className="bi bi-check-circle-fill me-1" /> FULLY PAID
                  </div>
                </div>
              </div>

              {/* Signature */}
              <div className="bill-signature-wrap">
                <div style={{ textAlignment: 'right', textAlign: 'right' }}>
                  <svg width="140" height="45" viewBox="0 0 200 60" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M10 40 C30 10, 50 50, 70 20 C90 60, 110 10, 130 40 C150 20, 170 50, 190 30" stroke="#0066ff" strokeWidth="3" strokeLinecap="round" />
                  </svg>
                  <div style={{ fontSize: '0.8rem', fontWeight: 800, color: '#0f172a', borderTop: '1.5px solid #0f172a', paddingTop: 6, width: 180, marginLeft: 'auto' }}>
                    Sri Natchiyar Bikes
                  </div>
                </div>
              </div>

            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  )
}
