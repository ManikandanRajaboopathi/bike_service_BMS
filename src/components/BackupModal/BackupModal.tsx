import { useState, useEffect, useCallback, useRef } from 'react'
import { createPortal } from 'react-dom'
import './BackupModal.css'

const ipc = <T = unknown>(channel: string, ...args: unknown[]): Promise<T> => {
  if (typeof window === 'undefined' || !window.electron) {
    return Promise.reject(new Error('Electron IPC is not available.'))
  }
  return window.electron.invoke<T>(channel, ...args)
}

interface LocalBackupFile {
  filename: string
  filePath: string
  sizeBytes: number
  createdAt: string
}

interface BackupModalProps {
  isOpen: boolean
  onClose: () => void
}

export default function BackupModal({ isOpen, onClose }: BackupModalProps) {
  const [localBackups, setLocalBackups] = useState<LocalBackupFile[]>([])
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null)
  const [loading, setLoading] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const fetchLocalBackups = useCallback(async () => {
    try {
      const list = await ipc<LocalBackupFile[]>('db:listLocalBackups')
      if (Array.isArray(list)) {
        setLocalBackups(list)
      } else {
        setLocalBackups([])
      }
    } catch (err) {
      console.warn('[BackupModal] listLocalBackups error:', err)
      setLocalBackups([])
    }
  }, [])

  useEffect(() => {
    if (isOpen) {
      fetchLocalBackups()
      setStatusMsg(null)
    }
  }, [isOpen, fetchLocalBackups])

  if (!isOpen) return null

  const handleExportBackup = async () => {
    try {
      setLoading(true)
      setStatusMsg({ type: 'info', text: 'Generating database backup file...' })
      
      let res: { success: boolean; filePath?: string; error?: string } | null = null
      try {
        res = await ipc<{ success: boolean; filePath?: string; error?: string }>('db:backup')
      } catch (ipcErr: any) {
        console.warn('IPC db:backup fallback triggered:', ipcErr)
      }

      if (res && res.success) {
        setStatusMsg({
          type: 'success',
          text: `✅ Backup successfully saved: ${res.filePath || 'Downloads/Backups'}`,
        })
        fetchLocalBackups()
      } else {
        // Fallback: Fetch all data and create browser download link
        const [yards, bikes, sales, workers, attendance, expenses] = await Promise.all([
          ipc('yards:getAll').catch(() => []),
          ipc('bikes:getAll').catch(() => []),
          ipc('sales:getAll').catch(() => []),
          ipc('workers:getAll').catch(() => []),
          ipc('attendance:getByMonth', new Date().toISOString().substring(0, 7)).catch(() => []),
          ipc('expenses:getAll').catch(() => []),
        ])

        const backupData = {
          version: 1,
          exportedAt: new Date().toISOString(),
          appName: 'Sri Natchiyar Bikes Management',
          yards,
          bikes,
          sales,
          workers,
          attendance,
          expenses,
        }

        const dateStr = new Date().toISOString().split('T')[0]
        const jsonStr = JSON.stringify(backupData, null, 2)
        const blob = new Blob([jsonStr], { type: 'application/json' })
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = `Sri_Natchiyar_Bikes_Backup_${dateStr}.json`
        document.body.appendChild(a)
        a.click()
        document.body.removeChild(a)
        URL.revokeObjectURL(url)

        setStatusMsg({
          type: 'success',
          text: `✅ Backup file downloaded: Sri_Natchiyar_Bikes_Backup_${dateStr}.json`,
        })
      }
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: `❌ Backup export failed: ${err.message || err}` })
    } finally {
      setLoading(false)
    }
  }

  const processRestoreJson = async (jsonText: string) => {
    try {
      const parsed = JSON.parse(jsonText)
      if (!parsed || typeof parsed !== 'object') {
        throw new Error('Invalid backup file format.')
      }

      // 1. Yards
      if (Array.isArray(parsed.yards)) {
        for (const y of parsed.yards) {
          await ipc('yards:add', {
            yardName: y.yard_name || y.yardName || '',
            phone: y.phone || '',
            address: y.address || '',
            email: y.email || '',
            totalBikes: y.total_bikes || 0,
            notes: y.notes || ''
          }).catch(() => {})
        }
      }

      // 2. Bikes
      if (Array.isArray(parsed.bikes)) {
        for (const b of parsed.bikes) {
          await ipc('bikes:add', {
            bikeName: b.bike_name || b.bikeName || '',
            brand: b.brand || '',
            modelYear: b.model_year || b.modelYear || '',
            bikeNumber: b.bike_number || b.bikeNumber || '',
            engineNumber: b.engine_number || b.engineNumber || '',
            frameNumber: b.frame_number || b.frameNumber || '',
            purchasePrice: b.purchase_price || b.purchasePrice || '0',
            salePrice: b.sale_price || b.salePrice || '0',
            customerName: b.customer_name || b.customerName || '',
            customerPhone: b.customer_phone || b.customerPhone || '',
            customerAddress: b.customer_address || b.customerAddress || '',
            status: b.status || 'available',
            rcStatus: b.rc_status || b.rcStatus || 'available',
            insuranceStatus: b.insurance_status || b.insuranceStatus || 'valid',
            yardId: b.yard_id || b.yardId || null,
            yardName: b.yard_name || b.yardName || '',
            notes: b.notes || '',
            images: Array.isArray(b.images) ? b.images : [],
            purchaseDate: b.purchase_date || b.purchaseDate || new Date().toISOString().split('T')[0],
          }).catch(() => {})
        }
      }

      // 3. Sales
      if (Array.isArray(parsed.sales)) {
        for (const s of parsed.sales) {
          await ipc('bikes:sell', {
            bikeId: s.bike_id || s.bikeId || 0,
            bikeName: s.bike_name || s.bikeName || '',
            bikeNumber: s.bike_number || s.bikeNumber || '',
            salePrice: s.sale_price || s.salePrice || '0',
            buyerName: s.buyer_name || s.buyerName || '',
            buyerPhone: s.buyer_phone || s.buyerPhone || '',
            buyerAddress: s.buyer_address || s.buyerAddress || '',
            buyerAadhaar: s.buyer_aadhaar || s.buyerAadhaar || '',
            buyerPhoto: s.buyer_photo || s.buyerPhoto || '',
            paymentMode: s.payment_mode || s.paymentMode || 'cash',
            saleDate: s.sale_date || s.saleDate || new Date().toISOString().split('T')[0],
            saleFinanceCompany: s.sale_finance_company || s.saleFinanceCompany || '',
            saleDownPayment: s.sale_down_payment || s.saleDownPayment || '',
            saleLoanAmount: s.sale_loan_amount || s.saleLoanAmount || '',
            saleBankName: s.sale_bank_name || s.saleBankName || '',
            saleTxnRef: s.sale_txn_ref || s.saleTxnRef || '',
            notes: s.notes || ''
          }).catch((err) => console.warn('[Restore] bikes:sell error:', err))
        }
      }

      // 4. Workers
      if (Array.isArray(parsed.workers)) {
        for (const w of parsed.workers) {
          await ipc('workers:add', {
            name: w.name || '',
            role: w.role || 'Mechanic',
            phone: w.phone || '',
            address: w.address || '',
            aadhaar: w.aadhaar || '',
            joiningDate: w.joining_date || w.joiningDate || new Date().toISOString().split('T')[0],
            salaryType: w.salary_type || w.salaryType || 'monthly',
            baseSalary: w.base_salary || w.baseSalary || '0',
            dailyBatta: w.daily_batta || w.dailyBatta || '0',
            advanceAmount: w.advance_amount || w.advanceAmount || '0',
            status: w.status || 'active',
            notes: w.notes || ''
          }).catch(() => {})
        }
      }

      // 5. Expenses
      if (Array.isArray(parsed.expenses)) {
        for (const exp of parsed.expenses) {
          await ipc('expenses:add', {
            title: exp.title || '',
            category: exp.category || 'Others',
            amount: exp.amount || '0',
            date: exp.date || new Date().toISOString().split('T')[0],
            paymentMode: exp.payment_mode || exp.paymentMode || 'cash',
            vendorName: exp.vendor_name || exp.vendorName || '',
            bikeNumber: exp.bike_number || exp.bikeNumber || '',
            notes: exp.notes || '',
            receiptImage: exp.receipt_image || exp.receiptImage || ''
          }).catch(() => {})
        }
      }

      setStatusMsg({
        type: 'success',
        text: '✅ Database restored successfully! Reloading application...',
      })
      setTimeout(() => {
        if (window.electron) {
          window.electron.invoke('app:reload').catch(() => window.location.reload())
        } else {
          window.location.reload()
        }
      }, 1500)
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: `❌ Restore failed: ${err.message || err}` })
    }
  }

  const handleRestoreBackup = async () => {
    if (!window.confirm('⚠️ Are you sure you want to restore database from backup? Existing records will be updated/restored.')) {
      return
    }

    try {
      setLoading(true)
      setStatusMsg({ type: 'info', text: 'Restoring database from backup file...' })
      
      let res: { success: boolean; canceled?: boolean; error?: string } | null = null
      try {
        res = await ipc<{ success: boolean; canceled?: boolean; error?: string }>('db:restore')
      } catch (ipcErr: any) {
        console.warn('IPC db:restore fallback triggered:', ipcErr)
      }

      if (res && res.success) {
        setStatusMsg({
          type: 'success',
          text: '✅ Database restored successfully! Reloading application...',
        })
        setTimeout(() => {
          if (window.electron) {
            window.electron.invoke('app:reload').catch(() => window.location.reload())
          } else {
            window.location.reload()
          }
        }, 1500)
      } else if (res && res.canceled) {
        setStatusMsg(null)
      } else if (res && res.error) {
        setStatusMsg({ type: 'error', text: `❌ Restore failed: ${res.error}` })
      } else {
        // Fallback: Trigger HTML5 file input picker!
        if (fileInputRef.current) {
          fileInputRef.current.click()
        }
      }
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: `❌ Restore failed: ${err.message || err}` })
    } finally {
      setLoading(false)
    }
  }

  const handleFilePicked = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = (event) => {
      const content = event.target?.result as string
      if (content) {
        processRestoreJson(content)
      }
    }
    reader.readAsText(file)
  }

  const modalContent = (
    <div className="backup-overlay" onClick={onClose}>
      <div className="backup-modal" onClick={e => e.stopPropagation()}>
        <div className="backup-modal__header">
          <h3 className="backup-modal__title">
            <i className="bi bi-database-gear" /> Database Backup & Local Data Restore
          </h3>
          <button className="invoice-btn invoice-btn--close" onClick={onClose}>
            <i className="bi bi-x-lg" />
          </button>
        </div>

        <div className="backup-modal__body">
          {statusMsg && (
            <div
              style={{
                padding: '10px 14px',
                borderRadius: '10px',
                marginBottom: '16px',
                fontSize: '0.84rem',
                fontWeight: 700,
                background: statusMsg.type === 'success' ? '#dcfce7' : statusMsg.type === 'error' ? '#fee2e2' : '#eff6ff',
                color: statusMsg.type === 'success' ? '#15803d' : statusMsg.type === 'error' ? '#b91c1c' : '#1d4ed8',
                border: `1px solid ${statusMsg.type === 'success' ? '#86efac' : statusMsg.type === 'error' ? '#fca5a5' : '#bfdbfe'}`,
              }}
            >
              {statusMsg.text}
            </div>
          )}

          <div className="backup-action-grid">
            {/* Export Backup Card */}
            <div className="backup-action-card">
              <div className="backup-action-icon" style={{ background: '#dcfce7', color: '#16a34a' }}>
                <i className="bi bi-cloud-arrow-down-fill" />
              </div>
              <div className="backup-action-title">Create New Backup</div>
              <p className="backup-action-desc">Save full database backup (.json) to your local disk or USB drive.</p>
              <button
                className="btn-primary-blue"
                style={{ width: '100%', marginTop: 8 }}
                disabled={loading}
                onClick={handleExportBackup}
              >
                <i className="bi bi-download" /> Export Backup Now
              </button>
            </div>

            {/* Restore Backup Card */}
            <div className="backup-action-card">
              <div className="backup-action-icon" style={{ background: '#eff6ff', color: '#2563eb' }}>
                <i className="bi bi-cloud-arrow-up-fill" />
              </div>
              <div className="backup-action-title">Restore from Backup</div>
              <p className="backup-action-desc">Select an existing (.json) backup file from disk to restore data.</p>
              <button
                className="att-btn"
                style={{ width: '100%', marginTop: 8, background: '#ffffff', borderColor: '#2563eb', color: '#2563eb' }}
                disabled={loading}
                onClick={handleRestoreBackup}
              >
                <i className="bi bi-upload" /> Select Backup File
              </button>
            </div>
          </div>

          {/* Local Backups List */}
          <div className="backup-list-title">
            <i className="bi bi-folder-symlink-fill" style={{ color: '#ea580c' }} /> Local Automatic Backups History
          </div>

          <div>
            {Array.isArray(localBackups) && localBackups.length > 0 ? (
              localBackups.map((file, idx) => {
                const sizeKb = file && typeof file.sizeBytes === 'number' ? (file.sizeBytes / 1024).toFixed(1) : '0'
                const dateStr = file && file.createdAt ? new Date(file.createdAt).toLocaleString('en-IN') : ''
                return (
                  <div key={file?.filename || idx} className="backup-file-item">
                    <div>
                      <div className="backup-file-name">📄 {file?.filename || 'Backup File'}</div>
                      <div className="backup-file-meta">
                        Size: {sizeKb} KB {dateStr ? `• Date: ${dateStr}` : ''}
                      </div>
                    </div>
                  </div>
                )
              })
            ) : (
              <div style={{ padding: 16, textAlign: 'center', color: '#64748b', fontSize: '0.82rem', background: '#f8fafc', borderRadius: 10 }}>
                No local automatic backups found yet. Click <strong>Export Backup Now</strong> to create a backup file.
              </div>
            )}
          </div>
        </div>
      </div>
      <input
        type="file"
        ref={fileInputRef}
        accept=".json"
        style={{ display: 'none' }}
        onChange={handleFilePicked}
      />
    </div>
  )

  if (typeof document !== 'undefined' && document.body) {
    return createPortal(modalContent, document.body)
  }
  return modalContent
}
