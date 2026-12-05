import { createPortal } from 'react-dom'
import './ProfitLossPrintModal.css'

interface ProfitLossPrintModalProps {
  timeframe: 'weekly' | 'monthly' | 'yearly'
  selectedMonth: string
  selectedYear: string
  selectedDate: string
  metrics: {
    totalSalesRevenue: number
    soldBikesCount: number
    soldBikesPurchaseCost: number
    soldBikesRepairCost: number
    cogs: number
    grossProfit: number
    totalShopYardExpenses: number
    totalPayrollCost: number
    totalOperatingExpenses: number
    netProfit: number
    assetBikesValue: number
    cashInHand?: number
    unsoldBikesCount: number
    netProfitMarginPct: number
    yardSalesBreakdown: Record<string, { totalRevenue: number; bikeCount: number }>
  }
  onClose: () => void
}

export default function ProfitLossPrintModal({
  timeframe,
  selectedMonth,
  selectedYear,
  selectedDate,
  metrics,
  onClose,
}: ProfitLossPrintModalProps) {
  const printDate = new Date().toLocaleDateString('en-IN', {
    weekday: 'short',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })

  const periodLabel =
    timeframe === 'monthly'
      ? `Month: ${selectedMonth}`
      : timeframe === 'yearly'
        ? `Year: ${selectedYear}`
        : `Week starting ${selectedDate}`

  const handlePrint = () => {
    window.print()
  }

  const {
    totalSalesRevenue,
    soldBikesCount,
    soldBikesPurchaseCost,
    soldBikesRepairCost,
    cogs,
    grossProfit,
    totalShopYardExpenses,
    totalPayrollCost,
    totalOperatingExpenses,
    netProfit,
    assetBikesValue,
    cashInHand = 0,
    unsoldBikesCount,
    yardSalesBreakdown,
  } = metrics

  return createPortal(
    <div className="pl-print-overlay" onClick={onClose}>
      <div className="pl-print-modal" onClick={e => e.stopPropagation()}>
        {/* Top Control Bar (Hidden during print) */}
        <div className="pl-print-header">
          <h3 className="pl-print-title">
            <i className="bi bi-printer-fill" /> Profit & Loss Statement ({timeframe.toUpperCase()} REPORT)
          </h3>
          <div className="pl-print-actions">
            <button className="pl-btn-print" onClick={handlePrint}>
              <i className="bi bi-printer-fill" /> Print / Save PDF
            </button>
            <button className="pl-btn-close" onClick={onClose} aria-label="Close">
              <i className="bi bi-x-lg" />
            </button>
          </div>
        </div>

        {/* Printable Body Sheet */}
        <div className="pl-print-body">
          <div className="pl-paper">
            {/* Header / Brand */}
            <div className="pl-paper-top">
              <div className="pl-paper-brand">
                <img
                  src="./images/logo.png"
                  alt="Sri Natchiyar Bikes"
                  className="pl-paper-logo"
                  onError={e => { (e.target as HTMLElement).style.display = 'none' }}
                />
                <div className="pl-paper-heading">
                  <h1>SRI NATCHIYAR BIKES</h1>
                  <p>Multi-Brand Two Wheeler Showroom — Profit & Loss Financial Statement & Analytics</p>
                </div>
              </div>

              <div className="pl-paper-meta">
                <div><strong>Document:</strong> P&L Statement</div>
                <div><strong>Timeframe:</strong> {timeframe.toUpperCase()} ({periodLabel})</div>
                <div><strong>Print Date:</strong> {printDate}</div>
              </div>
            </div>

            {/* Summary Bar */}
            <div className="pl-summary-bar">
              <div>Sales Revenue: <strong style={{ color: '#15803d' }}>₹ {totalSalesRevenue.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</strong></div>
              <div>COGS: <strong style={{ color: '#c2410c' }}>₹ {cogs.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</strong></div>
              <div>Gross Profit: <strong style={{ color: '#059669' }}>₹ {grossProfit.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</strong></div>
              <div>Operating Expenses: <strong style={{ color: '#d97706' }}>₹ {totalOperatingExpenses.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</strong></div>
              <div>
                Net Profit / Loss:{' '}
                <strong style={{ color: netProfit >= 0 ? '#15803d' : '#b91c1c', fontSize: '0.98rem' }}>
                  {netProfit >= 0 ? '▲ + ' : '▼ - '}
                  ₹ {Math.abs(netProfit).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </strong>
              </div>
            </div>

            {/* Financial P&L Statement Table */}
            <table className="pl-print-table">
              <thead className="pl-print-thead">
                <tr>
                  <th>Financial Line Item</th>
                  <th style={{ textAlign: 'right', width: '220px' }}>Amount (₹)</th>
                </tr>
              </thead>
              <tbody>
                {/* 1. REVENUE */}
                <tr style={{ background: '#f1f5f9', fontWeight: 700 }}>
                  <td colSpan={2} style={{ color: '#0f172a', textTransform: 'uppercase', letterSpacing: '0.04em', fontSize: '0.78rem' }}>
                    1. REVENUE / SALES INFLOWS
                  </td>
                </tr>
                <tr>
                  <td style={{ paddingLeft: 28 }}>● Bike Sales Revenue ({soldBikesCount} Bikes Sold)</td>
                  <td style={{ textAlign: 'right', fontWeight: 700, color: '#15803d' }}>
                    + ₹ {totalSalesRevenue.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                </tr>

                {/* 2. COST OF GOODS SOLD */}
                <tr style={{ background: '#f1f5f9', fontWeight: 700 }}>
                  <td colSpan={2} style={{ color: '#0f172a', textTransform: 'uppercase', letterSpacing: '0.04em', fontSize: '0.78rem' }}>
                    2. COST OF GOODS SOLD (COGS)
                  </td>
                </tr>
                <tr>
                  <td style={{ paddingLeft: 28 }}>● Sold Bikes Original Purchase Cost</td>
                  <td style={{ textAlign: 'right', fontWeight: 600, color: '#dc2626' }}>
                    - ₹ {soldBikesPurchaseCost.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                </tr>
                <tr>
                  <td style={{ paddingLeft: 28 }}>● Sold Bikes Repair & Spares Maintenance Cost</td>
                  <td style={{ textAlign: 'right', fontWeight: 600, color: '#ea580c' }}>
                    - ₹ {soldBikesRepairCost.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                </tr>

                {/* 3. GROSS PROFIT */}
                <tr style={{ background: grossProfit >= 0 ? '#f0fdf4' : '#fff1f1', fontWeight: 700 }}>
                  <td style={{ color: grossProfit >= 0 ? '#15803d' : '#b91c1c', fontSize: '0.88rem' }}>
                    3. GROSS PROFIT FOR THE PERIOD (Revenue - COGS)
                  </td>
                  <td style={{ textAlign: 'right', fontWeight: 700, color: grossProfit >= 0 ? '#15803d' : '#b91c1c', fontSize: '0.94rem' }}>
                    {grossProfit >= 0 ? '▲ + ' : '▼ - '}
                    ₹ {Math.abs(grossProfit).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                </tr>

                {/* 4. OPERATING EXPENSES */}
                <tr style={{ background: '#f1f5f9', fontWeight: 700 }}>
                  <td colSpan={2} style={{ color: '#0f172a', textTransform: 'uppercase', letterSpacing: '0.04em', fontSize: '0.78rem' }}>
                    4. OPERATING EXPENSES & OVERHEADS
                  </td>
                </tr>
                <tr>
                  <td style={{ paddingLeft: 28 }}>● Shop & Yard Operating Expenses (Tea, EB, Rent, Water, etc.)</td>
                  <td style={{ textAlign: 'right', fontWeight: 600, color: '#ea580c' }}>
                    - ₹ {totalShopYardExpenses.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                </tr>
                <tr>
                  <td style={{ paddingLeft: 28 }}>● Staff Salaries & Payroll Outflow</td>
                  <td style={{ textAlign: 'right', fontWeight: 600, color: '#7e22ce' }}>
                    - ₹ {Math.round(totalPayrollCost).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                </tr>

                {/* 5. NET PROFIT / LOSS */}
                <tr style={{ background: netProfit >= 0 ? '#dcfce7' : '#fee2e2', borderTop: '2px solid #0f172a', fontWeight: 800 }}>
                  <td style={{ fontSize: '0.95rem', color: netProfit >= 0 ? '#15803d' : '#b91c1c' }}>
                    5. NET {netProfit >= 0 ? 'PROFIT' : 'LOSS'} FOR THE PERIOD ({timeframe.toUpperCase()})
                  </td>
                  <td style={{ textAlign: 'right', fontSize: '1.05rem', fontWeight: 900, color: netProfit >= 0 ? '#15803d' : '#b91c1c' }}>
                    {netProfit >= 0 ? '▲ + ' : '▼ - '}
                    ₹ {Math.abs(netProfit).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                </tr>
              </tbody>
            </table>

            {/* Yard Sales Revenue Breakdown Table (If yards exist) */}
            {Object.keys(yardSalesBreakdown).length > 0 && (
              <div style={{ marginTop: 24 }}>
                <h4 style={{ margin: '0 0 10px', fontSize: '0.9rem', fontWeight: 700, color: '#0f172a' }}>
                  Yard-wise Sales Revenue Breakdown:
                </h4>
                <table className="pl-print-table" style={{ fontSize: '0.78rem' }}>
                  <thead className="pl-print-thead">
                    <tr>
                      <th>Yard / Showroom Location</th>
                      <th style={{ textAlign: 'center' }}>Bikes Sold</th>
                      <th style={{ textAlign: 'right' }}>Total Revenue (₹)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Object.entries(yardSalesBreakdown).map(([yardName, stats]) => (
                      <tr key={yardName}>
                        <td style={{ fontWeight: 600 }}>{yardName}</td>
                        <td style={{ textAlign: 'center' }}>{stats.bikeCount} Bikes</td>
                        <td style={{ textAlign: 'right', fontWeight: 700, color: '#15803d' }}>
                          ₹ {stats.totalRevenue.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Assets Summary (Unsold Stock + Cash in Hand) */}
            <div style={{ background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: 5, padding: '12px 16px', fontSize: '0.82rem', marginTop: 16, display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
              <div>
                ● Unsold Bike Stock Asset Value: <strong>₹ {assetBikesValue.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</strong> ({unsoldBikesCount} Bikes)
              </div>
              <div>
                ● Cash in Hand: <strong style={{ color: '#15803d' }}>₹ {cashInHand.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</strong>
              </div>
            </div>

            {/* Footer / Signature */}
            <div className="pl-paper-footer">
              <div>
                Report generated automatically by Sri Natchiyar Bikes Management System.
              </div>
              <div className="pl-signature-box">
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
