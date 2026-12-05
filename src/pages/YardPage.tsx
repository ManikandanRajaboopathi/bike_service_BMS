import { useState, useMemo, useEffect, useCallback } from 'react'
import { createPortal } from 'react-dom'
import './YardPage.css'
import AddBikePage from './AddBikePage'
import { type BikeFormData } from '../types'
import { type PageKey } from '../components/Layout/Sidebar'

// -- Types --------------------------------------------------------------------
interface Yard {
  id: number
  yard_name: string
  phone: string
  address: string
  email: string
  total_bikes: number
  registered_bikes?: number
  pending_bikes?: number
  notes: string
}

type DrawerMode = 'add' | 'edit' | 'view'

const EMPTY_FORM = {
  yardName: '',
  phone: '',
  address: '',
  totalBikes: '',
  notes: '',
}

// Helper – safely call IPC only inside Electron
const ipc = <T = unknown>(channel: string, ...args: unknown[]): Promise<T> => {
  if (typeof window === 'undefined' || !window.electron) {
    return Promise.reject(new Error('Electron IPC is not available in this context.'))
  }
  return window.electron.invoke<T>(channel, ...args)
}

// ── Props ─────────────────────────────────────────────────────────────────
interface YardPageProps {
  onAddBike:  (data: BikeFormData) => void
  onNavigate: (page: PageKey) => void
}

export default function YardPage({ onAddBike, onNavigate }: YardPageProps) {
  const [yards, setYards]               = useState<Yard[]>([])
  const [search, setSearch]             = useState('')
  const [drawerOpen, setDrawerOpen]     = useState(false)
  const [drawerMode, setDrawerMode]     = useState<DrawerMode>('add')
  const [activeYard, setActiveYard]     = useState<Yard | null>(null)
  const [form, setForm]                 = useState({ ...EMPTY_FORM })
  const [deleteConfirm, setDeleteConfirm] = useState<Yard | null>(null)
  const [loading, setLoading]           = useState(true)
  const [ipcError, setIpcError]         = useState<string | null>(null)
  const [activeYardForBikes, setActiveYardForBikes] = useState<Yard | null>(null)

  // ── Pagination State ───────────────────────────────────────────────────────
  const ITEMS_PER_PAGE = 10
  const [currentPage, setCurrentPage] = useState(1)

  useEffect(() => {
    setCurrentPage(1)
  }, [search])

  const refreshYards = useCallback(async () => {
    try {
      setLoading(true)
      const data = await ipc<Yard[]>('yards:getAll')
      setYards(data)
    } catch (err: any) {
      setIpcError(err.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    refreshYards()
  }, [refreshYards])

  const filtered = useMemo(() =>
    yards.filter(y =>
      y.yard_name.toLowerCase().includes(search.toLowerCase()) ||
      y.address.toLowerCase().includes(search.toLowerCase()) ||
      y.phone.includes(search)
    ),
    [yards, search]
  )

  const totalPages = Math.ceil(filtered.length / ITEMS_PER_PAGE) || 1

  const paginatedYards = useMemo(() => {
    if (filtered.length <= ITEMS_PER_PAGE) return filtered
    const startIndex = (currentPage - 1) * ITEMS_PER_PAGE
    return filtered.slice(startIndex, startIndex + ITEMS_PER_PAGE)
  }, [filtered, currentPage])

  // KPI Calculations
  const totalPhysicalBikes = useMemo(() => yards.reduce((sum, y) => sum + (y.total_bikes || 0), 0), [yards])
  const totalRegisteredBikes = useMemo(() => yards.reduce((sum, y) => sum + (y.registered_bikes || 0), 0), [yards])
  const totalPendingBikes = useMemo(() => yards.reduce((sum, y) => sum + (y.pending_bikes || 0), 0), [yards])

  const openAdd = () => {
    setForm({ ...EMPTY_FORM })
    setActiveYard(null)
    setDrawerMode('add')
    setDrawerOpen(true)
  }

  const openEdit = (y: Yard) => {
    setForm({ yardName: y.yard_name, phone: y.phone, address: y.address, totalBikes: String(y.total_bikes), notes: y.notes })
    setActiveYard(y)
    setDrawerMode('edit')
    setDrawerOpen(true)
  }

  const openView = (y: Yard) => {
    setForm({ yardName: y.yard_name, phone: y.phone, address: y.address, totalBikes: String(y.total_bikes), notes: y.notes })
    setActiveYard(y)
    setDrawerMode('view')
    setDrawerOpen(true)
  }

  const closeDrawer = () => { setDrawerOpen(false); setActiveYard(null) }

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setForm(prev => ({ ...prev, [e.target.name]: e.target.value }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      if (drawerMode === 'add') {
        await ipc('yards:add', {
          yardName: form.yardName,
          phone: form.phone,
          address: form.address,
          totalBikes: Number(form.totalBikes),
          notes: form.notes,
        })
      } else if (drawerMode === 'edit' && activeYard) {
        await ipc('yards:update', {
          id: activeYard.id,
          yardName: form.yardName,
          phone: form.phone,
          address: form.address,
          totalBikes: Number(form.totalBikes),
          notes: form.notes,
        })
      }
      await refreshYards()
      closeDrawer()
    } catch (err) {
      console.error('[YardPage] submit error:', err)
    }
  }

  const handleDelete = (y: Yard) => setDeleteConfirm(y)

  const confirmDelete = async () => {
    if (deleteConfirm) {
      try {
        await ipc('yards:delete', deleteConfirm.id)
        await refreshYards()
      } catch (err) {
        console.error('[YardPage] delete error:', err)
      } finally {
        setDeleteConfirm(null)
      }
    }
  }

  const handleAddBikes = (y: Yard) => setActiveYardForBikes(y)

  const drawerTitle =
    drawerMode === 'add'  ? 'Add Yard Details' :
    drawerMode === 'edit' ? 'Edit Yard Details' : 'View Yard Details'

  const isReadonly = drawerMode === 'view'

  // ── Render AddBikePage when a yard is selected ────────────────────────────
  if (activeYardForBikes) {
    return (
      <AddBikePage
        yardName={activeYardForBikes.yard_name}
        onBack={() => {
          setActiveYardForBikes(null)
          refreshYards()
        }}
        onSave={(data) => {
          setActiveYardForBikes(null)
          onAddBike(data)
          refreshYards()
        }}
      />
    )
  }

  return (
    <>
      <div className="yard-page">
        <div className="yard-topbar">
          <div className="yard-topbar__left">
            <h2 className="yard-topbar__title">
              Yard Management
            </h2>
            <span className="yard-topbar__count">{yards.length} yards</span>
          </div>
          <div className="yard-topbar__right">
            <div className="yard-search-wrap">
              <i className="bi bi-search yard-search-icon" />
              <input
                className="yard-search"
                type="text"
                placeholder="Search yards..."
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
              {search && (
                <button className="yard-search-clear" onClick={() => setSearch('')}>
                  <i className="bi bi-x" />
                </button>
              )}
            </div>
            <button className="yard-btn-add" onClick={openAdd}>
              <i className="bi bi-plus-lg" />
              Add Yard
            </button>
          </div>
        </div>

        {/* ── KPI Grid ─────────────────────────────────────────────────── */}
        <div className="yard-kpi-grid">
          <div className="yard-kpi-card">
            <div className="yard-kpi-icon" style={{ background: '#eff6ff', color: '#2563eb' }}>
              <i className="bi bi-geo-alt-fill" />
            </div>
            <div className="yard-kpi-info">
              <span className="yard-kpi-label">Active Yards</span>
              <span className="yard-kpi-val">{yards.length} Yards</span>
            </div>
          </div>

          <div className="yard-kpi-card">
            <div className="yard-kpi-icon" style={{ background: '#faf5ff', color: '#9333ea' }}>
              <i className="bi bi-[#1d4ed8] bi-boxes" />
            </div>
            <div className="yard-kpi-info">
              <span className="yard-kpi-label">Total Incoming Lot</span>
              <span className="yard-kpi-val">{totalPhysicalBikes} Bikes</span>
            </div>
          </div>

          <div className="yard-kpi-card">
            <div className="yard-kpi-icon" style={{ background: '#f0fdf4', color: '#16a34a' }}>
              <i className="bi bi-check-circle-fill" />
            </div>
            <div className="yard-kpi-info">
              <span className="yard-kpi-label">Details Registered</span>
              <span className="yard-kpi-val" style={{ color: '#16a34a' }}>{totalRegisteredBikes} Bikes</span>
            </div>
          </div>

          <div className="yard-kpi-card">
            <div className="yard-kpi-icon" style={{ background: '#fff7ed', color: '#ea580c' }}>
              <i className="bi bi-hourglass-split" />
            </div>
            <div className="yard-kpi-info">
              <span className="yard-kpi-label">Pending Details</span>
              <span className="yard-kpi-val" style={{ color: '#ea580c' }}>{totalPendingBikes} Left</span>
            </div>
          </div>
        </div>

        <div className="yard-table-wrap">
          {ipcError ? (
            <div className="yard-empty">
              <i className="bi bi-exclamation-triangle-fill yard-empty__icon" style={{ color: '#ef4444' }} />
              <p className="yard-empty__text" style={{ color: '#ef4444' }}>
                {typeof window !== 'undefined' && !window.electron ? (
                  <>
                    Cannot connect to the database.<br />
                    <small>Please open this app through Electron, not a web browser.</small>
                  </>
                ) : (
                  <>
                    Database Connection Error<br />
                    <small>Failed to initialize SQLite database connection.</small>
                  </>
                )}
              </p>
              <p className="yard-empty__text" style={{ fontSize: '0.75rem', opacity: 0.6 }}>{ipcError}</p>
            </div>
          ) : loading ? (
            <div className="yard-empty">
              <i className="bi bi-arrow-repeat yard-empty__icon" />
              <p className="yard-empty__text">Loading...</p>
            </div>
          ) : filtered.length === 0 ? (
            <div className="yard-empty">
              <i className="bi bi-geo-alt yard-empty__icon" />
              <p className="yard-empty__text">
                {search ? 'No yards match your search.' : 'No yards added yet. Click "Add Yard" to get started.'}
              </p>
            </div>
          ) : (
            <table className="yard-table">
              <thead>
                <tr>
                  <th className="yard-th yard-th--num">#</th>
                  <th className="yard-th">Yard Name</th>
                  <th className="yard-th">Phone</th>
                  <th className="yard-th">Address</th>
                  <th className="yard-th">Incoming Lot</th>
                  <th className="yard-th">Details Registered</th>
                  <th className="yard-th">Pending Details</th>
                  <th className="yard-th">Register Bike</th>
                  <th className="yard-th yard-th--right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {paginatedYards.map((y, idx) => {
                  const rowNum = (currentPage - 1) * ITEMS_PER_PAGE + idx + 1
                  return (
                    <tr key={y.id} className="yard-tr">
                      <td className="yard-td yard-td--num">{rowNum}</td>
                      <td className="yard-td">
                        <span className="yard-name-badge">
                          <i className="bi bi-geo-alt" />
                          {y.yard_name}
                        </span>
                      </td>
                      <td className="yard-td yard-td--mono">{y.phone}</td>
                      <td className="yard-td yard-td--address">{y.address}</td>
                      <td className="yard-td">
                        <span className="yard-badge--total">📦 {y.total_bikes} Bikes</span>
                      </td>
                      <td className="yard-td">
                        <span className="yard-badge--registered">🟢 {y.registered_bikes || 0} Registered</span>
                      </td>
                      <td className="yard-td">
                        <span className="yard-badge--pending">⏳ {y.pending_bikes || 0} Pending</span>
                      </td>
                      <td className="yard-td">
                        <button
                          className="yard-action-btn yard-action-btn--bikes"
                          onClick={() => handleAddBikes(y)}
                        >
                          <i className="bi bi-plus-circle-fill" />
                          Register Bike ({(y.pending_bikes || 0)} Left)
                        </button>
                      </td>
                      <td className="yard-td yard-td--right">
                        <div className="yard-actions">
                          <button className="yard-icon-btn yard-icon-btn--view"   title="View"   onClick={() => openView(y)}><i className="bi bi-eye" /></button>
                          <button className="yard-icon-btn yard-icon-btn--edit"   title="Edit"   onClick={() => openEdit(y)}><i className="bi bi-pencil" /></button>
                          <button className="yard-icon-btn yard-icon-btn--delete" title="Delete" onClick={() => handleDelete(y)}><i className="bi bi-trash" /></button>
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
              Showing <strong>{(currentPage - 1) * ITEMS_PER_PAGE + 1}</strong> to <strong>{Math.min(currentPage * ITEMS_PER_PAGE, filtered.length)}</strong> of <strong>{filtered.length}</strong> Yards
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
      </div>

      {createPortal(
        <>
          {drawerOpen && <div className="yard-drawer-overlay" onClick={closeDrawer} />}

          <div className={`yard-drawer${drawerOpen ? ' yard-drawer--open' : ''}`}>
            <div className="yard-drawer__header">
              <h3 className="yard-drawer__title">{drawerTitle}</h3>
              <button className="yard-drawer__close" onClick={closeDrawer} aria-label="Close">
                <i className="bi bi-x-lg" />
              </button>
            </div>

            <form className="yard-drawer__form" onSubmit={handleSubmit}>
              <div className="yard-form-group">
                <label htmlFor="yardName" className="yard-form-label">Yard Name</label>
                <input id="yardName" name="yardName" type="text" className="yard-form-input" placeholder="Enter yard name" value={form.yardName} onChange={handleChange} required readOnly={isReadonly} />
              </div>
              <div className="yard-form-group">
                <label htmlFor="phone" className="yard-form-label">Phone Number</label>
                <input id="phone" name="phone" type="tel" className="yard-form-input" placeholder="Enter phone number" value={form.phone} onChange={handleChange} required readOnly={isReadonly} />
              </div>
              <div className="yard-form-group">
                <label htmlFor="address" className="yard-form-label">Address</label>
                <input id="address" name="address" type="text" className="yard-form-input" placeholder="Enter address" value={form.address} onChange={handleChange} required readOnly={isReadonly} />
              </div>
              <div className="yard-form-group">
                <label htmlFor="totalBikes" className="yard-form-label">Total Incoming Lot (Physical Bikes)</label>
                <input id="totalBikes" name="totalBikes" type="number" min="0" className="yard-form-input" placeholder="Enter total physical bikes in lot" value={form.totalBikes} onChange={handleChange} required readOnly={isReadonly} />
                {!isReadonly && (
                  <div style={{ display: 'flex', gap: 6, marginTop: 4, alignItems: 'center' }}>
                    <span style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 600 }}>Quick Add Lot:</span>
                    <button type="button" className="sales-date-btn" onClick={() => setForm(f => ({ ...f, totalBikes: String((Number(f.totalBikes) || 0) + 5) }))}>+5 Bikes</button>
                    <button type="button" className="sales-date-btn" onClick={() => setForm(f => ({ ...f, totalBikes: String((Number(f.totalBikes) || 0) + 10) }))}>+10 Bikes</button>
                    <button type="button" className="sales-date-btn" onClick={() => setForm(f => ({ ...f, totalBikes: String((Number(f.totalBikes) || 0) + 15) }))}>+15 Bikes</button>
                  </div>
                )}
              </div>
              <div className="yard-form-group">
                <label htmlFor="notes" className="yard-form-label">Notes</label>
                <textarea id="notes" name="notes" className="yard-form-input yard-form-textarea" placeholder="Additional notes..." rows={4} value={form.notes} onChange={handleChange} readOnly={isReadonly} />
              </div>
              {!isReadonly && (
                <button type="submit" className="yard-drawer__submit">
                  <i className={`bi ${drawerMode === 'add' ? 'bi-check-circle' : 'bi-pencil-square'} me-2`} />
                  {drawerMode === 'add' ? 'Submit' : 'Update'}
                </button>
              )}
            </form>
          </div>

          {deleteConfirm && (
            <div className="yard-confirm-overlay" onClick={() => setDeleteConfirm(null)}>
              <div className="yard-confirm-modal" onClick={e => e.stopPropagation()}>
                <div className="yard-confirm-icon"><i className="bi bi-exclamation-triangle-fill" /></div>
                <h4 className="yard-confirm-title">Delete Yard?</h4>
                <p className="yard-confirm-desc">
                  Are you sure you want to delete <strong>{deleteConfirm.yard_name}</strong>? This action cannot be undone.
                </p>
                <div className="yard-confirm-actions">
                  <button className="yard-confirm-cancel" onClick={() => setDeleteConfirm(null)}>Cancel</button>
                  <button className="yard-confirm-delete" onClick={confirmDelete}><i className="bi bi-trash me-1" /> Delete</button>
                </div>
              </div>
            </div>
          )}
        </>,
        document.body
      )}
    </>
  )
}
