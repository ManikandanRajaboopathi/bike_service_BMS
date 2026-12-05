import { useState, useMemo, useEffect, useRef, useCallback } from 'react'
import { createPortal } from 'react-dom'
import './BikesPage.css'
import ImageGallery from '../components/ImageGallery'
import AddBikePage from './AddBikePage'
import { compressImage } from '../utils/compressImage'
import { type Bike, type BikeFormData } from '../types'
import InvoiceModal from '../components/InvoiceModal/InvoiceModal'
import StockPrintModal from '../components/StockPrintModal/StockPrintModal'

// Helper – safely call IPC only inside Electron
const ipc = <T = unknown>(channel: string, ...args: unknown[]): Promise<T> => {
  if (typeof window === 'undefined' || !window.electron) {
    return Promise.reject(new Error('Electron IPC not available'))
  }
  return window.electron.invoke<T>(channel, ...args)
}

type DrawerMode = 'view' | 'edit'

// ── Photo view config ───────────────────────────────────────────────────────────
type PhotoView = 'imageFront' | 'imageBack' | 'imageLeft' | 'imageRight'
const PHOTO_DEFS: { key: PhotoView; label: string; icon: string; color: string }[] = [
  { key: 'imageFront', label: 'Front', icon: 'bi-arrow-up-circle-fill', color: '#1d4ed8' },
  { key: 'imageBack', label: 'Back', icon: 'bi-arrow-down-circle-fill', color: '#7c3aed' },
  { key: 'imageLeft', label: 'Left', icon: 'bi-arrow-left-circle-fill', color: '#0891b2' },
  { key: 'imageRight', label: 'Right', icon: 'bi-arrow-right-circle-fill', color: '#b45309' },
]
const MAX_IMG_SIZE = 2 * 1024 * 1024 // 2 MB


// ── Helpers ──────────────────────────────────────────────────────────────────
const CONDITION_MAP = {
  excellent: { label: '⭐ Excellent', cls: 'bikes-condition--excellent' },
  good: { label: '👍 Good', cls: 'bikes-condition--good' },
  fair: { label: '⚠️ Fair', cls: 'bikes-condition--fair' },
  poor: { label: '🔧 Poor', cls: 'bikes-condition--poor' },
}
const FINANCE_MAP = {
  no: { label: '🚫 No Finance', cls: 'bikes-finance--no' },
  yes: { label: '🏦 Under Finance', cls: 'bikes-finance--yes' },
  cleared: { label: '✅ Cleared', cls: 'bikes-finance--cleared' },
}
const RC_MAP = {
  available: { label: '✅ Available', icon: 'bi-check-circle-fill', color: '#16a34a' },
  missing: { label: '❌ Missing', icon: 'bi-x-circle-fill', color: '#dc2626' },
  pending: { label: '⏳ Pending', icon: 'bi-hourglass-split', color: '#b45309' },
}
const OWNER_SUFFIX = ['', 'st', 'nd', 'rd', 'th', 'th']

export const STATUS_MAP: Record<Bike['status'], { label: string; cls: string; color: string; bg: string; icon: string }> = {
  available: { label: 'Available', cls: 'bikes-st--avail', color: '#15803d', bg: '#dcfce7', icon: 'bi-check-circle-fill' },
  reserved: { label: 'Reserved', cls: 'bikes-st--resv', color: '#b45309', bg: '#fef3c7', icon: 'bi-bookmark-star-fill' },
  sold: { label: 'Sold', cls: 'bikes-st--sold', color: '#1d4ed8', bg: '#dbeafe', icon: 'bi-bag-check-fill' },
  scrapped: { label: 'Scrapped', cls: 'bikes-st--scrap', color: '#dc2626', bg: '#fee2e2', icon: 'bi-trash3-fill' },
  transferred: { label: 'Transferred', cls: 'bikes-st--trans', color: '#7e22ce', bg: '#f3e8ff', icon: 'bi-arrow-left-right' },
  under_repair: { label: 'Under Repair', cls: 'bikes-st--repr', color: '#c2410c', bg: '#ffedd5', icon: 'bi-wrench-adjustable' },
  on_hold: { label: 'On Hold', cls: 'bikes-st--hold', color: '#475569', bg: '#f1f5f9', icon: 'bi-pause-circle-fill' },
  returned: { label: 'Returned', cls: 'bikes-st--retn', color: '#0f766e', bg: '#ccfbf1', icon: 'bi-arrow-return-left' },
}

const CURRENT_YEAR = new Date().getFullYear()
const YEARS = Array.from({ length: 30 }, (_, i) => String(CURRENT_YEAR - i))

function ownerLabel(count: string) {
  const n = parseInt(count) || 1
  if (n >= 5) return '5+ Owners'
  return `${n}${OWNER_SUFFIX[n] ?? 'th'} Owner`
}

function val(v?: string) {
  return v && v.trim() ? v : <span className="bk-view-value--empty">—</span>
}

// ─── Props ───────────────────────────────────────────────────────────────────
interface BikesPageProps {
  bikes?: Bike[]
  onAdd?: (data: BikeFormData) => void
  onUpdate?: (updated: Bike) => void
  onDelete?: (id: number) => void
  isWithoutYardPage?: boolean
  onAddDirectClick?: () => void
}

// ═════════════════════════════════════════════════════════════════════════════
export default function BikesPage({ bikes: bikesProp, onAdd, onUpdate, onDelete, isWithoutYardPage = false, onAddDirectClick }: BikesPageProps) {
  // ── Own state (self-loading fallback when no prop provided) ──────────────────────
  const [ownBikes, setOwnBikes] = useState<Bike[]>([])
  const [loading, setLoading] = useState(!bikesProp)
  const [showAddPage, setShowAddPage] = useState(false)

  useEffect(() => {
    if (bikesProp && bikesProp.length > 0) {
      setOwnBikes(bikesProp)
    }
  }, [bikesProp])

  const bikes = useMemo(() => {
    const raw = (bikesProp && bikesProp.length > 0) ? bikesProp : ownBikes
    if (isWithoutYardPage) {
      return raw.filter(b => !b.yardName || b.yardName.trim() === '' || b.yardName.toLowerCase() === 'without yard')
    }
    return raw
  }, [bikesProp, ownBikes, isWithoutYardPage])

  const fetchBikes = useCallback(async () => {
    try {
      const data = await ipc<Bike[]>('bikes:getAll')
      setOwnBikes(data)
    } catch (err) {
      console.error('[BikesPage] load error:', err)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchBikes()
  }, [fetchBikes])

  const [search, setSearch] = useState('')
  const [filterBrand, setFilterBrand] = useState('')
  const [filterCondition, setFilterCondition] = useState('')
  const [filterFinance, setFilterFinance] = useState('')
  const [filterYard, setFilterYard] = useState('')
  const [filterStatus, setFilterStatus] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [quickDate, setQuickDate] = useState<'' | 'today' | 'this_month'>('')

  // ── Multi-select & Print State & Pagination ──────────────────────────────────
  const ITEMS_PER_PAGE = 10
  const [currentPage, setCurrentPage] = useState(1)

  useEffect(() => {
    setCurrentPage(1)
  }, [search, filterBrand, filterCondition, filterFinance, filterYard, filterStatus, startDate, endDate])

  const [selectedBikeIds, setSelectedBikeIds] = useState<Set<number>>(new Set())
  const [showPrintModal, setShowPrintModal] = useState(false)

  const toggleSelectBike = useCallback((id: number) => {
    setSelectedBikeIds(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }, [])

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

  const [drawerOpen, setDrawerOpen] = useState(false)
  const [drawerMode, setDrawerMode] = useState<DrawerMode>('view')
  const [activeBike, setActiveBike] = useState<Bike | null>(null)

  const currentActiveBike = useMemo(() => {
    if (!activeBike) return null
    return bikes.find(b => b.id === activeBike.id) || activeBike
  }, [activeBike, bikes])
  const [editForm, setEditForm] = useState<Bike | null>(null)
  const [editPhotoErrors, setEditPhotoErrors] = useState<Record<PhotoView, string>>({ imageFront: '', imageBack: '', imageLeft: '', imageRight: '' })
  const [deleteConfirm, setDeleteConfirm] = useState<Bike | null>(null)
  const [toastMessage, setToastMessage] = useState<string | null>(null)
  const editPhotoRefs = useRef<Record<PhotoView, HTMLInputElement | null>>({ imageFront: null, imageBack: null, imageLeft: null, imageRight: null })

  const showToast = (msg: string) => {
    setToastMessage(msg)
    setTimeout(() => setToastMessage(null), 3500)
  }

  // ── Sell Modal State ──────────────────────────────────────────────────────
  const [sellModalBike, setSellModalBike] = useState<Bike | null>(null)
  const [sellForm, setSellForm] = useState({
    buyerName: '',
    buyerPhone: '',
    buyerAddress: '',
    buyerAadhaar: '',
    buyerPhoto: '',
    salePrice: '',
    saleDate: new Date().toISOString().split('T')[0],
    paymentMode: 'cash',
    saleFinanceCompany: '',
    saleDownPayment: '',
    saleLoanAmount: '',
    saleBankName: '',
    saleTxnRef: '',
    notes: '',
  })

  const openSellModal = (b: Bike) => {
    setSellModalBike(b)
    setSellForm({
      buyerName: b.buyerName || '',
      buyerPhone: b.buyerPhone || '',
      buyerAddress: b.buyerAddress || '',
      buyerAadhaar: b.buyerAadhaar || '',
      buyerPhoto: b.buyerPhoto || '',
      salePrice: b.finalSalePrice || b.sellingPrice || '',
      saleDate: b.saleDate || new Date().toISOString().split('T')[0],
      paymentMode: b.paymentMode || 'cash',
      saleFinanceCompany: b.saleFinanceCompany || '',
      saleDownPayment: b.saleDownPayment || '',
      saleLoanAmount: b.saleLoanAmount || '',
      saleBankName: b.saleBankName || '',
      saleTxnRef: b.saleTxnRef || '',
      notes: '',
    })
  }

  const handleStatusChange = async (bike: Bike, newStatus: Bike['status']) => {
    if (newStatus === 'sold') {
      openSellModal(bike)
      return
    }
    const updated = { ...bike, status: newStatus }
    try {
      await ipc('bikes:updateStatus', { id: bike.id, status: newStatus })
    } catch {
      // fallback
    }
    setOwnBikes(prev => prev.map(b => b.id === bike.id ? updated : b))
    if (activeBike && activeBike.id === bike.id) setActiveBike(updated)
    if (onUpdate) onUpdate(updated)
  }

  const handleCompleteSale = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!sellModalBike) return
    const salePayload = {
      bikeId: sellModalBike.id,
      bikeName: sellModalBike.bikeName,
      bikeNumber: sellModalBike.bikeNumber,
      buyerName: sellForm.buyerName,
      buyerPhone: sellForm.buyerPhone,
      buyerAddress: sellForm.buyerAddress,
      buyerAadhaar: sellForm.buyerAadhaar,
      buyerPhoto: sellForm.buyerPhoto,
      salePrice: sellForm.salePrice || sellModalBike.sellingPrice || '0',
      saleDate: sellForm.saleDate || new Date().toISOString().split('T')[0],
      paymentMode: sellForm.paymentMode,
      saleFinanceCompany: sellForm.saleFinanceCompany,
      saleDownPayment: sellForm.saleDownPayment,
      saleLoanAmount: sellForm.saleLoanAmount,
      saleBankName: sellForm.saleBankName,
      saleTxnRef: sellForm.saleTxnRef,
      notes: sellForm.notes,
    }

    try {
      await ipc('bikes:sell', salePayload)
    } catch (err) {
      console.warn('[BikesPage] sell error fallback:', err)
    }

    const updatedBike: Bike = {
      ...sellModalBike,
      status: 'sold',
      buyerName: sellForm.buyerName,
      buyerPhone: sellForm.buyerPhone,
      buyerAddress: sellForm.buyerAddress,
      buyerAadhaar: sellForm.buyerAadhaar,
      buyerPhoto: sellForm.buyerPhoto,
      saleDate: sellForm.saleDate,
      finalSalePrice: sellForm.salePrice || sellModalBike.sellingPrice,
      paymentMode: sellForm.paymentMode,
      saleFinanceCompany: sellForm.saleFinanceCompany,
      saleDownPayment: sellForm.saleDownPayment,
      saleLoanAmount: sellForm.saleLoanAmount,
      saleBankName: sellForm.saleBankName,
      saleTxnRef: sellForm.saleTxnRef,
    }

    if (onUpdate) onUpdate(updatedBike)
    setOwnBikes(prev => prev.map(b => b.id === sellModalBike.id ? updatedBike : b))
    setSellModalBike(null)
    setInvoiceBike(updatedBike)
  }

  // ── Invoice Modal state ───────────────────────────────────────────────────
  const [invoiceBike, setInvoiceBike] = useState<Bike | null>(null)


  // ── Derived filter options ─────────────────────────────────────────────────
  const brands = useMemo(() => [...new Set(bikes.map(b => b.brand).filter(Boolean))].sort(), [bikes])
  const yards = useMemo(() => [...new Set(bikes.map(b => b.yardName).filter(Boolean))].sort(), [bikes])

  // ── Filtered list ──────────────────────────────────────────────────────────
  const filtered = useMemo(() => bikes.filter(b => {
    const q = search.toLowerCase()
    const matchSearch =
      !q ||
      b.bikeName.toLowerCase().includes(q) ||
      b.bikeNumber.toLowerCase().includes(q) ||
      b.engineNumber.toLowerCase().includes(q) ||
      b.brand.toLowerCase().includes(q) ||
      b.yardName.toLowerCase().includes(q) ||
      b.sellerName.toLowerCase().includes(q) ||
      b.sellerPhone.toLowerCase().includes(q)

    const matchStatus = filterStatus ? b.status === filterStatus : b.status !== 'sold'

    let matchDate = true
    if (startDate && b.purchaseDate) {
      matchDate = matchDate && b.purchaseDate >= startDate
    }
    if (endDate && b.purchaseDate) {
      matchDate = matchDate && b.purchaseDate <= endDate
    }

    return (
      matchSearch &&
      matchStatus &&
      matchDate &&
      (!filterBrand || b.brand === filterBrand) &&
      (!filterCondition || b.condition === filterCondition) &&
      (!filterFinance || b.financeStatus === filterFinance) &&
      (!filterYard || b.yardName === filterYard)
    )
  }), [bikes, search, filterBrand, filterCondition, filterFinance, filterYard, filterStatus, startDate, endDate])

  const hasFilters = search || filterBrand || filterCondition || filterFinance || filterYard || filterStatus || startDate || endDate

  const totalPages = Math.ceil(filtered.length / ITEMS_PER_PAGE) || 1

  const paginatedBikes = useMemo(() => {
    if (filtered.length <= ITEMS_PER_PAGE) return filtered
    const startIndex = (currentPage - 1) * ITEMS_PER_PAGE
    return filtered.slice(startIndex, startIndex + ITEMS_PER_PAGE)
  }, [filtered, currentPage])

  const toggleSelectAll = useCallback(() => {
    if (filtered.length > 0 && selectedBikeIds.size === filtered.length) {
      setSelectedBikeIds(new Set())
    } else {
      setSelectedBikeIds(new Set(filtered.map(b => b.id)))
    }
  }, [filtered, selectedBikeIds])

  const bikesToPrint = useMemo(() => {
    if (selectedBikeIds.size === 0) return filtered
    return filtered.filter(b => selectedBikeIds.has(b.id))
  }, [filtered, selectedBikeIds])

  const openView = (b: Bike) => { setActiveBike(b); setDrawerMode('view'); setDrawerOpen(true) }
  const openEdit = (b: Bike) => { setActiveBike(b); setEditForm({ ...b }); setDrawerMode('edit'); setDrawerOpen(true) }
  const closeDrawer = () => { setDrawerOpen(false); setActiveBike(null); setEditForm(null); setEditPhotoErrors({ imageFront: '', imageBack: '', imageLeft: '', imageRight: '' }) }

  const handleEditChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    setEditForm(prev => prev ? { ...prev, [e.target.name]: e.target.value } : prev)
  }

  // ── Edit photo handler ──────────────────────────────────────────────────────
  const handleEditPhoto = useCallback((key: PhotoView, file: File) => {
    if (!file.type.startsWith('image/')) {
      setEditPhotoErrors(prev => ({ ...prev, [key]: 'Only image files are allowed.' }))
      return
    }
    if (file.size > MAX_IMG_SIZE) {
      setEditPhotoErrors(prev => ({ ...prev, [key]: `Image too large (${(file.size / (1024 * 1024)).toFixed(1)} MB). Max 2 MB.` }))
      return
    }
    setEditPhotoErrors(prev => ({ ...prev, [key]: '' }))
    compressImage(file)
      .then(dataUrl => {
        setEditForm(prev => prev ? { ...prev, [key]: dataUrl } : prev)
      })
      .catch(() => {
        setEditPhotoErrors(prev => ({ ...prev, [key]: 'Failed to process image. Try a different file.' }))
      })
  }, [])

  const removeEditPhoto = (key: PhotoView) => {
    setEditForm(prev => prev ? { ...prev, [key]: '' } : prev)
    setEditPhotoErrors(prev => ({ ...prev, [key]: '' }))
    if (editPhotoRefs.current[key]) editPhotoRefs.current[key]!.value = ''
  }

  const handleSave = async () => {
    if (!editForm) return
    try {
      if (onUpdate) {
        await onUpdate(editForm)
      } else {
        await ipc('bikes:update', editForm)
      }
      await fetchBikes()
      showToast('✅ Bike details updated successfully!')
    } catch (err) {
      console.error('[BikesPage] handleSave error:', err)
    }
    closeDrawer()
  }

  const handleSaveNewBike = async (data: BikeFormData) => {
    try {
      if (onAdd) {
        await onAdd(data)
      } else {
        await ipc('bikes:add', data)
      }
      await fetchBikes()
      showToast('✅ New bike added successfully!')
    } catch (err) {
      console.error('[BikesPage] handleSaveNewBike error:', err)
    }
    setShowAddPage(false)
  }

  const confirmDelete = async () => {
    if (!deleteConfirm) return
    try {
      if (onDelete) {
        await onDelete(deleteConfirm.id)
      } else {
        await ipc('bikes:delete', deleteConfirm.id)
      }
      await fetchBikes()
      showToast('🗑️ Bike removed successfully!')
    } catch (err) {
      console.error('[BikesPage] confirmDelete error:', err)
    }
    setDeleteConfirm(null)
    if (activeBike?.id === deleteConfirm.id) closeDrawer()
  }

  const resetFilters = () => {
    setSearch(''); setFilterBrand(''); setFilterCondition(''); setFilterFinance(''); setFilterYard(''); setFilterStatus(''); setStartDate(''); setEndDate(''); setQuickDate('')
  }

  if (showAddPage) {
    return (
      <AddBikePage
        yardsList={yards}
        onBack={() => setShowAddPage(false)}
        onSave={handleSaveNewBike}
      />
    )
  }

  return (
    <>
      <div className="bikes-page">

        {/* ── Top bar ──────────────────────────────────────────────────────────── */}
        {!isWithoutYardPage ? (
          <div className="bikes-topbar">
            <div className="bikes-topbar__left">
              <h2 className="bikes-topbar__title">
                Stock Details
              </h2>
              <span className="bikes-topbar__count">{loading ? '…' : `${filtered.length} bikes`}</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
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
                  cursor: 'pointer',
                }}
                onClick={() => setShowPrintModal(true)}
                title="Print Selected / Filtered Stock Sheet"
              >
                <i className="bi bi-printer-fill" />
                Print Stock Details {selectedBikeIds.size > 0 ? `(${selectedBikeIds.size} Selected)` : `All (${filtered.length})`}
              </button>
            </div>
          </div>
        ) : (
          <div className="bikes-topbar">
            <div className="bikes-topbar__left">
              <h2 className="bikes-topbar__title" style={{ fontSize: '1.35rem', fontWeight: 700, color: '#0f172a', margin: 0, letterSpacing: '-0.03em' }}>
                Without Yard Stock (Direct Purchase)
              </h2>
              <span className="bikes-topbar__count">{loading ? '…' : `${filtered.length} bikes`}</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <button
                className="yard-btn-add"
                onClick={onAddDirectClick}
              >
                <i className="bi bi-plus-lg" />
                Add Direct Purchase Bike
              </button>
            </div>
          </div>
        )}

        {/* ── Filter bar ─────────────────────────────────────────────────────── */}
        <div className="bikes-filterbar">
          {/* Search */}
          <div className="bikes-search-wrap">
            <i className="bi bi-search bikes-search-icon" />
            <input
              className="bikes-search"
              type="text"
              placeholder="Search bikes, reg number, brand…"
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
            {search && (
              <button className="bikes-search-clear" onClick={() => setSearch('')}>
                <i className="bi bi-x" />
              </button>
            )}
          </div>

          {/* Brand filter */}
          <select className="bikes-filter-select" value={filterBrand} onChange={e => setFilterBrand(e.target.value)}>
            <option value="">All Brands</option>
            {brands.map(b => <option key={b}>{b}</option>)}
          </select>

          {/* Render extra filters ONLY when NOT on WithoutYardPage */}
          {!isWithoutYardPage && (
            <>
              {/* Condition filter */}
              <select className="bikes-filter-select" value={filterCondition} onChange={e => setFilterCondition(e.target.value)}>
                <option value="">All Conditions</option>
                <option value="excellent">⭐ Excellent</option>
                <option value="good">👍 Good</option>
                <option value="fair">⚠️ Fair</option>
                <option value="poor">🔧 Poor</option>
              </select>

              {/* Finance filter */}
              <select className="bikes-filter-select" value={filterFinance} onChange={e => setFilterFinance(e.target.value)}>
                <option value="">All Finance</option>
                <option value="no">🚫 No Finance</option>
                <option value="yes">🏦 Under Finance</option>
                <option value="cleared">✅ Cleared</option>
              </select>

              {/* Yard filter */}
              <select className="bikes-filter-select" value={filterYard} onChange={e => setFilterYard(e.target.value)}>
                <option value="">All Yards</option>
                {yards.map(y => <option key={y}>{y}</option>)}
              </select>

              {/* Status filter */}
              <select className="bikes-filter-select" value={filterStatus} onChange={e => setFilterStatus(e.target.value)}>
                <option value="">All Statuses</option>
                {Object.entries(STATUS_MAP).map(([stKey, stInfo]) => (
                  <option key={stKey} value={stKey}>{stInfo.label}</option>
                ))}
              </select>
            </>
          )}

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

          {/* Purchase Date Range */}
          <div className="sales-date-wrap">
            <span className="sales-date-label">From:</span>
            <input
              type="date"
              className="bikes-filter-select sales-date-input"
              value={startDate}
              onChange={e => { setStartDate(e.target.value); setQuickDate(''); }}
            />
            <span className="sales-date-label">To:</span>
            <input
              type="date"
              className="bikes-filter-select sales-date-input"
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

        {/* ── Table ────────────────────────────────────────────────────────────────────── */}
        <div className="bikes-table-wrap">
          {loading ? (
            <div className="bikes-empty">
              <i className="bi bi-arrow-repeat bikes-empty__icon" style={{ animation: 'spin 1s linear infinite' }} />
              <p className="bikes-empty__text">Loading bikes…</p>
            </div>
          ) : filtered.length === 0 ? (
            <div className="bikes-empty">
              <i className="bi bi-bicycle bikes-empty__icon" />
              <p className="bikes-empty__text">
                {hasFilters ? 'No bikes match your search / filter.' : 'No bikes added yet.'}
              </p>
            </div>
          ) : (
            <table className="bikes-table">
              <thead>
                <tr>
                  <th className="bikes-th" style={{ width: '36px', textAlign: 'center' }}>
                    <input
                      type="checkbox"
                      checked={filtered.length > 0 && selectedBikeIds.size === filtered.length}
                      onChange={toggleSelectAll}
                      title="Select All Bikes to Print"
                      style={{ cursor: 'pointer', width: 16, height: 16 }}
                    />
                  </th>
                  <th className="bikes-th bikes-th--num">#</th>
                  <th className="bikes-th">Bike Name</th>
                  <th className="bikes-th">Reg. Number</th>
                  <th className="bikes-th">Purchase Date</th>
                  <th className="bikes-th bikes-th--right">Expense / Repair (₹)</th>
                  <th className="bikes-th">Purchased From</th>
                  <th className="bikes-th">Brand</th>
                  <th className="bikes-th">Year</th>
                  <th className="bikes-th">Status</th>
                  <th className="bikes-th">Owners</th>
                  <th className="bikes-th">Condition</th>
                  <th className="bikes-th">Finance</th>
                  <th className="bikes-th">Yard</th>
                  <th className="bikes-th bikes-th--right bikes-th--actions">Actions</th>
                </tr>
              </thead>
              <tbody>
                {paginatedBikes.map((b, idx) => {
                  const rowNum = (currentPage - 1) * ITEMS_PER_PAGE + idx + 1
                  return (
                    <tr key={b.id} className={`bikes-tr ${selectedBikeIds.has(b.id) ? 'bikes-tr--selected' : ''}`} style={selectedBikeIds.has(b.id) ? { background: '#eff6ff' } : undefined}>
                      <td className="bikes-td" style={{ textAlign: 'center' }}>
                        <input
                          type="checkbox"
                          checked={selectedBikeIds.has(b.id)}
                          onChange={() => toggleSelectBike(b.id)}
                          style={{ cursor: 'pointer', width: 16, height: 16 }}
                        />
                      </td>
                      <td className="bikes-td bikes-td--num">{rowNum}</td>

                      <td className="bikes-td">
                        <span className="bikes-name-badge">
                          <i className="bi bi-bicycle" />
                          {b.bikeName}
                        </span>
                      </td>

                      <td className="bikes-td bikes-td--mono">{b.bikeNumber}</td>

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
                        ) : <span style={{ color: '#b0bec5' }}>—</span>}
                      </td>

                      <td className="bikes-td">
                        {b.brand ? <span className="bikes-brand-pill">{b.brand}</span> : <span style={{ color: '#b0bec5' }}>—</span>}
                      </td>

                      <td className="bikes-td">{b.modelYear || '—'}</td>

                      <td className="bikes-td">
                        <select
                          className="bikes-status-select"
                          value={b.status || 'available'}
                          style={{
                            color: STATUS_MAP[b.status || 'available']?.color,
                            backgroundColor: STATUS_MAP[b.status || 'available']?.bg,
                          }}
                          onChange={e => handleStatusChange(b, e.target.value as Bike['status'])}
                        >
                          {Object.entries(STATUS_MAP).map(([stKey, stInfo]) => (
                            <option key={stKey} value={stKey}>{stInfo.label}</option>
                          ))}
                        </select>
                      </td>

                      <td className="bikes-td">
                        <span className="bikes-owner-pill">{ownerLabel(b.ownerCount)}</span>
                      </td>

                      <td className="bikes-td">
                        {CONDITION_MAP[b.condition] ? (
                          <span className={`bikes-cond-badge ${CONDITION_MAP[b.condition].cls}`}>
                            {CONDITION_MAP[b.condition].label}
                          </span>
                        ) : <span style={{ color: '#b0bec5' }}>—</span>}
                      </td>

                      <td className="bikes-td">
                        {FINANCE_MAP[b.financeStatus] ? (
                          <span className={`bikes-fin-badge ${FINANCE_MAP[b.financeStatus].cls}`}>
                            {FINANCE_MAP[b.financeStatus].label}
                          </span>
                        ) : <span style={{ color: '#b0bec5' }}>—</span>}
                      </td>

                      <td className="bikes-td">
                        {b.yardName ? (
                          <span className="bikes-yard-pill"><i className="bi bi-building me-1" />{b.yardName}</span>
                        ) : (
                          <span style={{ color: '#94a3b8', fontSize: '0.78rem' }}>Without Yard</span>
                        )}
                      </td>

                      <td className="bikes-td bikes-td--right bikes-td--actions">
                        <div className="bikes-actions">
                          {b.status !== 'sold' && (
                            <button className="bikes-icon-btn bikes-action-btn--sell" title="Sell Bike" onClick={() => openSellModal(b)}>
                              <i className="bi bi-currency-rupee" />
                            </button>
                          )}
                          <button className="bikes-icon-btn bikes-icon-btn--view" title="View" onClick={() => openView(b)}><i className="bi bi-eye" /></button>
                          <button className="bikes-icon-btn bikes-icon-btn--edit" title="Edit" onClick={() => openEdit(b)}><i className="bi bi-pencil" /></button>
                          <button className="bikes-icon-btn bikes-icon-btn--delete" title="Delete" onClick={() => setDeleteConfirm(b)}><i className="bi bi-trash" /></button>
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
      </div>

      {/* ════════════════════════════════════════════════════════════════════════
          DRAWER PORTAL
          ════════════════════════════════════════════════════════════════════ */}
      {createPortal(
        <>
          {drawerOpen && <div className="bikes-drawer-overlay" onClick={closeDrawer} />}

          <div className={`bikes-drawer${drawerOpen ? ' bikes-drawer--open' : ''}`}>

            {/* Header */}
            <div className="bikes-drawer__header">
              <h3 className="bikes-drawer__title">
                <i className={`bi ${drawerMode === 'view' ? 'bi-eye' : 'bi-pencil-square'}`} />
                {drawerMode === 'view' ? 'Bike Details' : 'Edit Bike'}
              </h3>
              <button className="bikes-drawer__close" onClick={closeDrawer} aria-label="Close">
                <i className="bi bi-x-lg" />
              </button>
            </div>

            {/* Body */}
            <div className="bikes-drawer__body">
              {drawerMode === 'view' && currentActiveBike && <ViewBody bike={currentActiveBike} onPrintBill={setInvoiceBike} />}
              {drawerMode === 'edit' && editForm && (
                <EditBody
                  form={editForm}
                  onChange={handleEditChange}
                  onPhotoChange={handleEditPhoto}
                  onPhotoRemove={removeEditPhoto}
                  photoErrors={editPhotoErrors}
                  photoRefs={editPhotoRefs}
                />
              )}
            </div>

            {/* Footer */}
            {drawerMode === 'edit' && (
              <div className="bikes-drawer__footer">
                <button className="bikes-drawer__btn-cancel" onClick={closeDrawer}>Cancel</button>
                <button className="bikes-drawer__btn-save" onClick={handleSave}>
                  <i className="bi bi-check-circle-fill" /> Save Changes
                </button>
              </div>
            )}
          </div>

          {/* Delete confirm modal */}
          {deleteConfirm && (
            <div className="bikes-confirm-overlay" onClick={() => setDeleteConfirm(null)}>
              <div className="bikes-confirm-modal" onClick={e => e.stopPropagation()}>
                <div className="bikes-confirm-icon"><i className="bi bi-exclamation-triangle-fill" /></div>
                <h4 className="bikes-confirm-title">Delete Bike?</h4>
                <p className="bikes-confirm-desc">
                  Are you sure you want to delete <strong>{deleteConfirm.bikeName}</strong> ({deleteConfirm.bikeNumber})? This action cannot be undone.
                </p>
                <div className="bikes-confirm-actions">
                  <button className="bikes-confirm-cancel" onClick={() => setDeleteConfirm(null)}>Cancel</button>
                  <button className="bikes-confirm-delete" onClick={confirmDelete}>
                    <i className="bi bi-trash me-1" /> Delete
                  </button>
                </div>
              </div>
            </div>
          )}
        </>,
        document.body
      )}

      {/* ── Sell Modal ────────────────────────────────────────────────────────── */}
      {sellModalBike && createPortal(
        <div className="sell-modal-overlay" onClick={() => setSellModalBike(null)}>
          <div className="sell-modal" onClick={e => e.stopPropagation()}>
            <div className="sell-modal__header">
              <h3 className="sell-modal__title"><i className="bi bi-bag-check-fill" /> Sell Bike</h3>
              <button className="sell-modal__close" onClick={() => setSellModalBike(null)} aria-label="Close"><i className="bi bi-x-lg" /></button>
            </div>
            <form onSubmit={handleCompleteSale}>
              <div className="sell-modal__body">
                <div className="sell-bike-info">
                  <div>
                    <div className="sell-bike-info__name">{sellModalBike.bikeName}</div>
                    <div className="sell-bike-info__num">{sellModalBike.bikeNumber}</div>
                  </div>
                  {sellModalBike.sellingPrice && (
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontSize: '0.75rem', color: '#64748b' }}>Expected Price</div>
                      <div style={{ fontWeight: 800, color: '#1d4ed8' }}>₹ {Number(sellModalBike.sellingPrice).toLocaleString()}</div>
                    </div>
                  )}
                </div>

                <div className="sell-form-grid">
                  <div className="bk-form-group">
                    <label className="bk-form-label">Buyer / Customer Name *</label>
                    <input
                      className="bk-form-input"
                      type="text"
                      placeholder="Customer name"
                      value={sellForm.buyerName}
                      onChange={e => setSellForm({ ...sellForm, buyerName: e.target.value })}
                      required
                    />
                  </div>
                  <div className="bk-form-group">
                    <label className="bk-form-label">Buyer Contact Number *</label>
                    <input
                      className="bk-form-input"
                      type="tel"
                      placeholder="Contact number"
                      value={sellForm.buyerPhone}
                      onChange={e => setSellForm({ ...sellForm, buyerPhone: e.target.value })}
                      required
                    />
                  </div>
                  <div className="bk-form-group">
                    <label className="bk-form-label">Final Sale Price (₹) *</label>
                    <input
                      className="bk-form-input"
                      type="number"
                      placeholder="Amount"
                      value={sellForm.salePrice}
                      onChange={e => setSellForm({ ...sellForm, salePrice: e.target.value })}
                      required
                    />
                  </div>
                  <div className="bk-form-group">
                    <label className="bk-form-label">Sale Date</label>
                    <input
                      className="bk-form-input"
                      type="date"
                      value={sellForm.saleDate}
                      onChange={e => setSellForm({ ...sellForm, saleDate: e.target.value })}
                    />
                  </div>
                  <div className="bk-form-group">
                    <label className="bk-form-label">Payment Mode</label>
                    <select
                      className="bk-form-select"
                      value={sellForm.paymentMode}
                      onChange={e => setSellForm({ ...sellForm, paymentMode: e.target.value })}
                    >
                      <option value="cash">💵 Cash</option>
                      <option value="upi">📱 UPI / GPay</option>
                      <option value="bank_transfer">🏦 Bank Transfer</option>
                      <option value="finance">📄 Finance</option>
                    </select>
                  </div>

                  {/* ── Conditional Finance Inputs ──────────────────────────── */}
                  {sellForm.paymentMode === 'finance' && (
                    <div style={{ gridColumn: 'span 2', background: '#fffbeb', border: '1.5px solid #fde68a', borderRadius: '12px', padding: '14px' }}>
                      <p style={{ fontWeight: 800, color: '#b45309', margin: '0 0 12px', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <i className="bi bi-bank" /> Finance Details
                      </p>
                      <div className="sell-form-grid">
                        <div className="bk-form-group">
                          <label className="bk-form-label">Finance Company Name *</label>
                          <input
                            className="bk-form-input"
                            type="text"
                            placeholder="e.g. TVS Credit, Chola, HDFC"
                            value={sellForm.saleFinanceCompany}
                            onChange={e => setSellForm({ ...sellForm, saleFinanceCompany: e.target.value })}
                            required
                          />
                        </div>
                        <div className="bk-form-group">
                          <label className="bk-form-label">Down Payment Amount (₹)</label>
                          <input
                            className="bk-form-input"
                            type="number"
                            placeholder="e.g. 20000"
                            value={sellForm.saleDownPayment}
                            onChange={e => setSellForm({ ...sellForm, saleDownPayment: e.target.value })}
                          />
                        </div>
                        <div className="bk-form-group" style={{ gridColumn: 'span 2' }}>
                          <label className="bk-form-label">Loan / Finance Amount (₹)</label>
                          <input
                            className="bk-form-input"
                            type="number"
                            placeholder="e.g. 60000"
                            value={sellForm.saleLoanAmount}
                            onChange={e => setSellForm({ ...sellForm, saleLoanAmount: e.target.value })}
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* ── Conditional Bank / UPI Inputs ────────────────────────── */}
                  {(sellForm.paymentMode === 'bank_transfer' || sellForm.paymentMode === 'upi') && (
                    <div style={{ gridColumn: 'span 2', background: '#f0f9ff', border: '1.5px solid #bae6fd', borderRadius: '12px', padding: '14px' }}>
                      <p style={{ fontWeight: 800, color: '#0369a1', margin: '0 0 12px', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <i className="bi bi-qr-code-scan" /> Bank & Payment Transfer Details
                      </p>
                      <div className="sell-form-grid">
                        <div className="bk-form-group">
                          <label className="bk-form-label">Bank / App Name</label>
                          <input
                            className="bk-form-input"
                            type="text"
                            placeholder="e.g. GPay, PhonePe, SBI Bank"
                            value={sellForm.saleBankName}
                            onChange={e => setSellForm({ ...sellForm, saleBankName: e.target.value })}
                          />
                        </div>
                        <div className="bk-form-group">
                          <label className="bk-form-label">Transaction / UTR Ref No.</label>
                          <input
                            className="bk-form-input"
                            type="text"
                            placeholder="e.g. UTR123456789"
                            value={sellForm.saleTxnRef}
                            onChange={e => setSellForm({ ...sellForm, saleTxnRef: e.target.value })}
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="bk-form-group">
                    <label className="bk-form-label">Aadhaar / ID Proof</label>
                    <input
                      className="bk-form-input"
                      type="text"
                      placeholder="Aadhaar / ID"
                      value={sellForm.buyerAadhaar}
                      onChange={e => setSellForm({ ...sellForm, buyerAadhaar: e.target.value })}
                    />
                  </div>
                  <div className="bk-form-group" style={{ gridColumn: 'span 2' }}>
                    <label className="bk-form-label">Buyer Address</label>
                    <input
                      className="bk-form-input"
                      type="text"
                      placeholder="Buyer address / location"
                      value={sellForm.buyerAddress}
                      onChange={e => setSellForm({ ...sellForm, buyerAddress: e.target.value })}
                    />
                  </div>
                  <div className="bk-form-group" style={{ gridColumn: 'span 2' }}>
                    <label className="bk-form-label"><i className="bi bi-camera me-1" /> Customer Photo (Optional)</label>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginTop: 4 }}>
                      {sellForm.buyerPhoto ? (
                        <div style={{ position: 'relative', width: 72, height: 72, borderRadius: 10, overflow: 'hidden', border: '2px solid #2563eb' }}>
                          <img src={sellForm.buyerPhoto} alt="Customer" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                          <button
                            type="button"
                            onClick={() => setSellForm({ ...sellForm, buyerPhoto: '' })}
                            style={{ position: 'absolute', top: 2, right: 2, background: 'rgba(220, 38, 38, 0.9)', color: '#fff', border: 'none', borderRadius: '50%', width: 22, height: 22, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                            title="Remove Photo"
                          >
                            <i className="bi bi-x" />
                          </button>
                        </div>
                      ) : (
                        <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '9px 18px', background: '#f1f5f9', border: '1.5px dashed #94a3b8', borderRadius: 10, cursor: 'pointer', fontSize: '0.84rem', fontWeight: 600, color: '#475569' }}>
                          <i className="bi bi-upload" /> Upload Customer Photo
                          <input
                            type="file"
                            accept="image/*"
                            style={{ display: 'none' }}
                            onChange={e => {
                              const file = e.target.files?.[0]
                              if (file) {
                                const reader = new FileReader()
                                reader.onload = ev => {
                                  if (ev.target?.result) {
                                    setSellForm({ ...sellForm, buyerPhoto: String(ev.target.result) })
                                  }
                                }
                                reader.readAsDataURL(file)
                              }
                            }}
                          />
                        </label>
                      )}
                    </div>
                  </div>
                </div>
              </div>
              <div className="sell-modal__footer">
                <button type="button" className="sell-btn-cancel" onClick={() => setSellModalBike(null)}>Cancel</button>
                <button type="submit" className="sell-btn-submit"><i className="bi bi-check-lg" /> Complete Sale</button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* Stock Printable Sheet Modal */}
      {showPrintModal && (
        <StockPrintModal
          bikes={bikesToPrint}
          onClose={() => setShowPrintModal(false)}
        />
      )}

      {/* Printable Invoice Modal */}
      {invoiceBike && (
        <InvoiceModal
          bike={invoiceBike}
          onClose={() => setInvoiceBike(null)}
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
    </>
  )
}

function isValidDataUrl(src?: string): boolean {
  if (!src || typeof src !== 'string') return false
  const s = src.trim()
  return s.startsWith('data:image/') || s.startsWith('http://') || s.startsWith('https://') || s.startsWith('file://')
}

// ── VIEW BODY ──────────────────────────────────────────────────────────────────
function ViewBody({ bike, onPrintBill }: { bike: Bike; onPrintBill?: (bike: Bike) => void }) {
  return (
    <>
      {/* ── Bike Photos ── */}
      <ImageGallery
        title="Bike Photos"
        items={PHOTO_DEFS.map(({ key, label, icon, color }) => ({
          src: isValidDataUrl(bike[key]) ? bike[key] : undefined,
          label,
          icon,
          color,
        }))}
      />

      {/* Basic */}
      <div className="bk-view-section">
        <p className="bk-view-section__title"><i className="bi bi-info-circle" /> Basic Information</p>
        <div className="bk-view-grid">
          <div className="bk-view-item">
            <span className="bk-view-label">Bike Name</span>
            <span className="bk-view-value">{val(bike.bikeName)}</span>
          </div>
          <div className="bk-view-item">
            <span className="bk-view-label">Brand</span>
            <span className="bk-view-value">{val(bike.brand)}</span>
          </div>
          <div className="bk-view-item">
            <span className="bk-view-label">Reg. Number</span>
            <span className="bk-view-value bk-view-value--mono">{val(bike.bikeNumber)}</span>
          </div>
          <div className="bk-view-item">
            <span className="bk-view-label">Color</span>
            <span className="bk-view-value">{val(bike.color)}</span>
          </div>
          <div className="bk-view-item">
            <span className="bk-view-label">Engine Number</span>
            <span className="bk-view-value bk-view-value--mono">{val(bike.engineNumber)}</span>
          </div>
          <div className="bk-view-item">
            <span className="bk-view-label">Chassis Number</span>
            <span className="bk-view-value bk-view-value--mono">{val(bike.chassisNumber)}</span>
          </div>
          <div className="bk-view-item">
            <span className="bk-view-label">Model Year</span>
            <span className="bk-view-value">{val(bike.modelYear)}</span>
          </div>
          <div className="bk-view-item">
            <span className="bk-view-label">KM Reading</span>
            <span className="bk-view-value">{bike.kmReading ? `${Number(bike.kmReading).toLocaleString()} km` : <span className="bk-view-value--empty">—</span>}</span>
          </div>
        </div>
      </div>

      {/* Purchased Customer Details */}
      <div className="bk-view-section">
        <p className="bk-view-section__title"><i className="bi bi-person-down" /> Purchased Customer / Seller Details</p>
        <div className="bk-view-grid">
          <div className="bk-view-item">
            <span className="bk-view-label">Customer Name</span>
            <span className="bk-view-value">{val(bike.sellerName)}</span>
          </div>
          <div className="bk-view-item">
            <span className="bk-view-label">Contact Number</span>
            <span className="bk-view-value">{val(bike.sellerPhone)}</span>
          </div>
          <div className="bk-view-item">
            <span className="bk-view-label">Purchase Date</span>
            <span className="bk-view-value">{val(bike.purchaseDate)}</span>
          </div>
          <div className="bk-view-item">
            <span className="bk-view-label">Aadhaar / ID Proof</span>
            <span className="bk-view-value bk-view-value--mono">{val(bike.sellerAadhaar)}</span>
          </div>
          <div className="bk-view-item" style={{ gridColumn: 'span 2' }}>
            <span className="bk-view-label">Customer Address</span>
            <span className="bk-view-value">{val(bike.sellerAddress)}</span>
          </div>
        </div>
      </div>

      {/* Ownership */}
      <div className="bk-view-section">
        <p className="bk-view-section__title"><i className="bi bi-person-badge" /> Ownership & Status</p>
        <div className="bk-view-grid">
          <div className="bk-view-item">
            <span className="bk-view-label">Owners</span>
            <span className="bk-view-value">{ownerLabel(bike.ownerCount)}</span>
          </div>
          <div className="bk-view-item">
            <span className="bk-view-label">Condition</span>
            <span className={`bikes-condition ${CONDITION_MAP[bike.condition]?.cls}`} style={{ marginTop: 2 }}>
              {CONDITION_MAP[bike.condition]?.label}
            </span>
          </div>
          <div className="bk-view-item">
            <span className="bk-view-label">RC Status</span>
            <span className="bk-view-value" style={{ color: RC_MAP[bike.rcStatus]?.color }}>
              {RC_MAP[bike.rcStatus]?.label}
            </span>
          </div>
          <div className="bk-view-item">
            <span className="bk-view-label">Insurance Expiry</span>
            <span className="bk-view-value">{val(bike.insuranceExpiry)}</span>
          </div>
          <div className="bk-view-item">
            <span className="bk-view-label">Yard</span>
            <span className="bk-view-value">{val(bike.yardName)}</span>
          </div>
        </div>
      </div>

      {/* Fine */}
      <div className="bk-view-section">
        <p className="bk-view-section__title"><i className="bi bi-exclamation-triangle" /> Fine</p>
        <div className="bk-view-grid">
          <div className="bk-view-item">
            <span className="bk-view-label">Fine Amount</span>
            <span className="bk-view-value">{bike.fineAmount ? `₹ ${Number(bike.fineAmount).toLocaleString()}` : <span className="bk-view-value--empty">No fine</span>}</span>
          </div>
          <div className="bk-view-item">
            <span className="bk-view-label">Fine Description</span>
            <span className="bk-view-value">{val(bike.fineDetails)}</span>
          </div>
        </div>
      </div>

      {/* Finance */}
      <div className="bk-view-section">
        <p className="bk-view-section__title"><i className="bi bi-bank" /> Finance</p>
        <div className="bk-view-grid">
          <div className="bk-view-item">
            <span className="bk-view-label">Finance Status</span>
            <span className={`bikes-finance ${FINANCE_MAP[bike.financeStatus]?.cls}`} style={{ marginTop: 2 }}>
              {FINANCE_MAP[bike.financeStatus]?.label}
            </span>
          </div>
          {bike.financeStatus === 'yes' && (
            <>
              <div className="bk-view-item">
                <span className="bk-view-label">Finance Company</span>
                <span className="bk-view-value">{val(bike.financeName)}</span>
              </div>
              <div className="bk-view-item">
                <span className="bk-view-label">Pending Amount</span>
                <span className="bk-view-value">{bike.financeAmount ? `₹ ${Number(bike.financeAmount).toLocaleString()}` : <span className="bk-view-value--empty">—</span>}</span>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Pricing & Expenses */}
      <div className="bk-view-section">
        <p className="bk-view-section__title"><i className="bi bi-currency-rupee" /> Pricing & Expenses</p>
        <div className="bk-view-grid">
          <div className="bk-view-item">
            <span className="bk-view-label">Purchase Price</span>
            <span className="bk-view-value">{bike.purchasePrice ? `₹ ${Number(bike.purchasePrice).toLocaleString()}` : <span className="bk-view-value--empty">—</span>}</span>
          </div>
          <div className="bk-view-item">
            <span className="bk-view-label">Expense / Repair Price</span>
            <span className="bk-view-value">{bike.expenseAmount ? `₹ ${Number(bike.expenseAmount).toLocaleString()}` : <span className="bk-view-value--empty">—</span>}</span>
          </div>
          <div className="bk-view-item">
            <span className="bk-view-label">Selling Price</span>
            <span className="bk-view-value">{bike.sellingPrice ? `₹ ${Number(bike.sellingPrice).toLocaleString()}` : <span className="bk-view-value--empty">—</span>}</span>
          </div>
        </div>
      </div>

      {/* Sale & Buyer Details */}
      {(bike.status === 'sold' || bike.buyerName) && (
        <div className="bk-view-section">
          <p className="bk-view-section__title"><i className="bi bi-bag-check-fill" style={{ color: '#16a34a' }} /> Sale & Buyer Details</p>
          <div className="bk-view-grid">
            <div className="bk-view-item">
              <span className="bk-view-label">Buyer Name</span>
              <span className="bk-view-value">{val(bike.buyerName)}</span>
            </div>
            <div className="bk-view-item">
              <span className="bk-view-label">Buyer Phone</span>
              <span className="bk-view-value">{val(bike.buyerPhone)}</span>
            </div>
            <div className="bk-view-item">
              <span className="bk-view-label">Final Sale Price</span>
              <span className="bk-view-value" style={{ fontWeight: 800, color: '#16a34a' }}>
                {bike.finalSalePrice ? `₹ ${Number(bike.finalSalePrice).toLocaleString()}` : <span className="bk-view-value--empty">—</span>}
              </span>
            </div>
            <div className="bk-view-item">
              <span className="bk-view-label">Sale Date</span>
              <span className="bk-view-value">{val(bike.saleDate)}</span>
            </div>
            <div className="bk-view-item">
              <span className="bk-view-label">Payment Mode</span>
              <span className="bk-view-value" style={{ textTransform: 'uppercase', fontWeight: 700 }}>{val(bike.paymentMode)}</span>
            </div>

            {bike.paymentMode === 'finance' && (
              <>
                <div className="bk-view-item">
                  <span className="bk-view-label">Finance Company</span>
                  <span className="bk-view-value" style={{ fontWeight: 700, color: '#b45309' }}>{val(bike.saleFinanceCompany)}</span>
                </div>
                <div className="bk-view-item">
                  <span className="bk-view-label">Down Payment</span>
                  <span className="bk-view-value">{bike.saleDownPayment ? `₹ ${Number(bike.saleDownPayment).toLocaleString()}` : <span className="bk-view-value--empty">—</span>}</span>
                </div>
                <div className="bk-view-item">
                  <span className="bk-view-label">Loan Amount</span>
                  <span className="bk-view-value">{bike.saleLoanAmount ? `₹ ${Number(bike.saleLoanAmount).toLocaleString()}` : <span className="bk-view-value--empty">—</span>}</span>
                </div>
              </>
            )}

            {(bike.paymentMode === 'bank_transfer' || bike.paymentMode === 'upi') && (
              <>
                <div className="bk-view-item">
                  <span className="bk-view-label">Bank / App Name</span>
                  <span className="bk-view-value" style={{ fontWeight: 700, color: '#0369a1' }}>{val(bike.saleBankName)}</span>
                </div>
                <div className="bk-view-item">
                  <span className="bk-view-label">Transaction / UTR Ref</span>
                  <span className="bk-view-value bk-view-value--mono">{val(bike.saleTxnRef)}</span>
                </div>
              </>
            )}

            <div className="bk-view-item">
              <span className="bk-view-label">Aadhaar / ID</span>
              <span className="bk-view-value bk-view-value--mono">{val(bike.buyerAadhaar)}</span>
            </div>
            <div className="bk-view-item" style={{ gridColumn: 'span 2' }}>
              <span className="bk-view-label">Buyer Address</span>
              <span className="bk-view-value">{val(bike.buyerAddress)}</span>
            </div>
            {bike.buyerPhoto && (
              <div className="bk-view-item" style={{ gridColumn: 'span 2', marginTop: 8 }}>
                <span className="bk-view-label" style={{ display: 'block', marginBottom: 6 }}>Customer Photo</span>
                <img
                  src={bike.buyerPhoto}
                  alt="Customer"
                  style={{ width: 90, height: 90, objectFit: 'cover', borderRadius: 12, border: '2px solid #cbd5e1', boxShadow: '0 4px 10px rgba(0,0,0,0.08)' }}
                />
              </div>
            )}
          </div>

          <div style={{ marginTop: 16, textAlign: 'right' }}>
            <button className="invoice-btn invoice-btn--print" onClick={() => onPrintBill?.(bike)}>
              <i className="bi bi-printer-fill" /> Generate Bill / Print Invoice
            </button>
          </div>
        </div>
      )}

      {/* Notes */}
      {bike.notes && (
        <div className="bk-view-section">
          <p className="bk-view-section__title"><i className="bi bi-journal-text" /> Notes</p>
          <div className="bk-view-item">
            <span className="bk-view-value" style={{ whiteSpace: 'pre-wrap', lineHeight: 1.6 }}>{bike.notes}</span>
          </div>
        </div>
      )}
    </>
  )
}

// ── EDIT BODY ────────────────────────────────────────────────────────────────
function EditBody({
  form,
  onChange,
  onPhotoChange,
  onPhotoRemove,
  photoErrors,
  photoRefs,
}: {
  form: Bike
  onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => void
  onPhotoChange: (key: PhotoView, file: File) => void
  onPhotoRemove: (key: PhotoView) => void
  photoErrors: Record<PhotoView, string>
  photoRefs: React.MutableRefObject<Record<PhotoView, HTMLInputElement | null>>
}) {
  return (
    <>
      {/* Basic */}
      <div className="bk-form-section">
        <p className="bk-form-section__title"><i className="bi bi-info-circle" /> Basic Information</p>
        <div className="bk-form-grid">
          <div className="bk-form-group">
            <label className="bk-form-label">Bike Name *</label>
            <input name="bikeName" className="bk-form-input" value={form.bikeName} onChange={onChange} placeholder="Bike name" required />
          </div>
          <div className="bk-form-group">
            <label className="bk-form-label">Brand</label>
            <select name="brand" className="bk-form-select" value={form.brand} onChange={onChange}>
              <option value="">Select brand</option>
              {['Honda', 'TVS', 'Bajaj', 'Royal Enfield', 'Yamaha', 'Hero', 'Suzuki', 'KTM', 'Kawasaki', 'Other'].map(b => <option key={b}>{b}</option>)}
            </select>
          </div>
          <div className="bk-form-group">
            <label className="bk-form-label">Reg. Number *</label>
            <input name="bikeNumber" className="bk-form-input" value={form.bikeNumber} onChange={onChange} placeholder="e.g. TN01AB1234" style={{ textTransform: 'uppercase' }} required />
          </div>
          <div className="bk-form-group">
            <label className="bk-form-label">Color</label>
            <input name="color" className="bk-form-input" value={form.color} onChange={onChange} placeholder="Color" />
          </div>
          <div className="bk-form-group">
            <label className="bk-form-label">Engine Number *</label>
            <input name="engineNumber" className="bk-form-input" value={form.engineNumber} onChange={onChange} placeholder="Engine number" required />
          </div>
          <div className="bk-form-group">
            <label className="bk-form-label">Chassis Number</label>
            <input name="chassisNumber" className="bk-form-input" value={form.chassisNumber} onChange={onChange} placeholder="Chassis number" />
          </div>
          <div className="bk-form-group">
            <label className="bk-form-label">Model Year *</label>
            <select name="modelYear" className="bk-form-select" value={form.modelYear} onChange={onChange}>
              <option value="">Select year</option>
              {YEARS.map(y => <option key={y}>{y}</option>)}
            </select>
          </div>
          <div className="bk-form-group">
            <label className="bk-form-label">KM Reading</label>
            <input name="kmReading" type="number" min="0" className="bk-form-input" value={form.kmReading} onChange={onChange} placeholder="e.g. 15000" />
          </div>
        </div>
      </div>

      {/* Purchased Customer Details */}
      <div className="bk-form-section">
        <p className="bk-form-section__title"><i className="bi bi-person-down" /> Purchased Customer / Seller Details</p>
        <div className="bk-form-grid">
          <div className="bk-form-group">
            <label className="bk-form-label">Customer / Seller Name</label>
            <input name="sellerName" className="bk-form-input" value={form.sellerName} onChange={onChange} placeholder="Customer name" />
          </div>
          <div className="bk-form-group">
            <label className="bk-form-label">Contact Number</label>
            <input name="sellerPhone" className="bk-form-input" value={form.sellerPhone} onChange={onChange} placeholder="Contact number" />
          </div>
          <div className="bk-form-group">
            <label className="bk-form-label">Purchase Date</label>
            <input name="purchaseDate" type="date" className="bk-form-input" value={form.purchaseDate} onChange={onChange} />
          </div>
          <div className="bk-form-group">
            <label className="bk-form-label">Aadhaar / ID Proof</label>
            <input name="sellerAadhaar" className="bk-form-input" value={form.sellerAadhaar} onChange={onChange} placeholder="Aadhaar / ID proof" />
          </div>
          <div className="bk-form-group" style={{ gridColumn: 'span 2' }}>
            <label className="bk-form-label">Customer Address</label>
            <input name="sellerAddress" className="bk-form-input" value={form.sellerAddress} onChange={onChange} placeholder="Customer address" />
          </div>
        </div>
      </div>

      {/* Ownership */}
      <div className="bk-form-section">
        <p className="bk-form-section__title"><i className="bi bi-person-badge" /> Ownership & Status</p>
        <div className="bk-form-grid">
          <div className="bk-form-group">
            <label className="bk-form-label">Bike Status</label>
            <select name="status" className="bk-form-select" value={form.status || 'available'} onChange={onChange}>
              {Object.entries(STATUS_MAP).map(([stKey, stInfo]) => (
                <option key={stKey} value={stKey}>{stInfo.label}</option>
              ))}
            </select>
          </div>
          <div className="bk-form-group">
            <label className="bk-form-label">How Many Owners</label>
            <select name="ownerCount" className="bk-form-select" value={form.ownerCount} onChange={onChange}>
              <option value="1">1st Owner</option>
              <option value="2">2nd Owner</option>
              <option value="3">3rd Owner</option>
              <option value="4">4th Owner</option>
              <option value="5">5+ Owners</option>
            </select>
          </div>
          <div className="bk-form-group">
            <label className="bk-form-label">Insurance Expiry</label>
            <input name="insuranceExpiry" type="date" className="bk-form-input" value={form.insuranceExpiry} onChange={onChange} />
          </div>
        </div>
        <div className="bk-form-group" style={{ marginTop: 12 }}>
          <label className="bk-form-label">RC Status</label>
          <div className="bk-radio-group">
            {(['available', 'missing', 'pending'] as const).map(v => (
              <label key={v} className="bk-radio-label">
                <input type="radio" name="rcStatus" value={v} checked={form.rcStatus === v} onChange={onChange} />
                {RC_MAP[v].label}
              </label>
            ))}
          </div>
        </div>
        <div className="bk-form-group" style={{ marginTop: 12 }}>
          <label className="bk-form-label">Condition</label>
          <div className="bk-radio-group">
            {(['excellent', 'good', 'fair', 'poor'] as const).map(v => (
              <label key={v} className="bk-radio-label">
                <input type="radio" name="condition" value={v} checked={form.condition === v} onChange={onChange} />
                {CONDITION_MAP[v].label}
              </label>
            ))}
          </div>
        </div>
      </div>

      {/* Fine */}
      <div className="bk-form-section">
        <p className="bk-form-section__title"><i className="bi bi-exclamation-triangle" /> Fine</p>
        <div className="bk-form-grid">
          <div className="bk-form-group">
            <label className="bk-form-label">Fine Amount (₹)</label>
            <input name="fineAmount" type="number" min="0" className="bk-form-input" value={form.fineAmount} onChange={onChange} placeholder="0.00" />
          </div>
          <div className="bk-form-group">
            <label className="bk-form-label">Fine Description</label>
            <input name="fineDetails" className="bk-form-input" value={form.fineDetails} onChange={onChange} placeholder="e.g. Over-speed" />
          </div>
        </div>
      </div>

      {/* Finance */}
      <div className="bk-form-section">
        <p className="bk-form-section__title"><i className="bi bi-bank" /> Finance</p>
        <div className="bk-form-group" style={{ marginBottom: 12 }}>
          <label className="bk-form-label">Finance Status</label>
          <div className="bk-radio-group">
            {(['no', 'yes', 'cleared'] as const).map(v => (
              <label key={v} className="bk-radio-label">
                <input type="radio" name="financeStatus" value={v} checked={form.financeStatus === v} onChange={onChange} />
                {FINANCE_MAP[v].label}
              </label>
            ))}
          </div>
        </div>
        {form.financeStatus === 'yes' && (
          <div className="bk-form-grid">
            <div className="bk-form-group">
              <label className="bk-form-label">Finance Company</label>
              <input name="financeName" className="bk-form-input" value={form.financeName} onChange={onChange} placeholder="e.g. Bajaj Finance" />
            </div>
            <div className="bk-form-group">
              <label className="bk-form-label">Pending Amount (₹)</label>
              <input name="financeAmount" type="number" min="0" className="bk-form-input" value={form.financeAmount} onChange={onChange} placeholder="0.00" />
            </div>
          </div>
        )}
      </div>

      {/* Pricing & Expenses */}
      <div className="bk-form-section">
        <p className="bk-form-section__title"><i className="bi bi-currency-rupee" /> Pricing & Expenses</p>
        <div className="bk-form-grid">
          <div className="bk-form-group">
            <label className="bk-form-label">Purchase Price (₹)</label>
            <input name="purchasePrice" type="number" min="0" className="bk-form-input" value={form.purchasePrice} onChange={onChange} placeholder="0.00" />
          </div>
          <div className="bk-form-group">
            <label className="bk-form-label">Expense / Repair Price (₹)</label>
            <input name="expenseAmount" type="number" min="0" className="bk-form-input" value={form.expenseAmount} onChange={onChange} placeholder="0.00" />
          </div>
          <div className="bk-form-group">
            <label className="bk-form-label">Selling Price (₹)</label>
            <input name="sellingPrice" type="number" min="0" className="bk-form-input" value={form.sellingPrice} onChange={onChange} placeholder="0.00" />
          </div>
        </div>
      </div>

      {/* Notes */}
      <div className="bk-form-section">
        <p className="bk-form-section__title"><i className="bi bi-journal-text" /> Notes</p>
        <div className="bk-form-group">
          <label className="bk-form-label">Remarks</label>
          <textarea name="notes" className="bk-form-textarea bk-form-input" rows={3} value={form.notes} onChange={onChange} placeholder="Any additional notes…" />
        </div>
      </div>

      {/* Photos */}
      <div className="bk-form-section">
        <p className="bk-form-section__title"><i className="bi bi-camera" /> Bike Photos</p>
        <p className="bk-photo-edit-hint"><i className="bi bi-info-circle" /> Max 2 MB per image. JPG, PNG, WEBP.</p>
        <div className="bk-photo-edit-grid">
          {PHOTO_DEFS.map(({ key, label, icon, color }) => (
            <div key={key} className="bk-photo-edit-slot">
              <input
                ref={el => { photoRefs.current[key] = el }}
                type="file"
                accept="image/*"
                style={{ display: 'none' }}
                onChange={e => { const f = e.target.files?.[0]; if (f) onPhotoChange(key, f) }}
              />
              <div className="bk-photo-edit-slot__label" style={{ color }}>
                <i className={`bi ${icon}`} /> {label}
              </div>
              {form[key] ? (
                <div className="bk-photo-edit-preview">
                  <img src={form[key] as string} alt={label} className="bk-photo-edit-preview__img" />
                  <div className="bk-photo-edit-preview__actions">
                    <button type="button" className="bk-photo-edit-btn bk-photo-edit-btn--change" onClick={() => photoRefs.current[key]?.click()}>
                      <i className="bi bi-arrow-repeat" /> Change
                    </button>
                    <button type="button" className="bk-photo-edit-btn bk-photo-edit-btn--remove" onClick={() => onPhotoRemove(key)}>
                      <i className="bi bi-trash" />
                    </button>
                  </div>
                </div>
              ) : (
                <div className="bk-photo-edit-drop" onClick={() => photoRefs.current[key]?.click()}>
                  <div className="bk-photo-edit-drop__icon" style={{ background: `${color}18`, color }}>
                    <i className="bi bi-camera" />
                  </div>
                  <p className="bk-photo-edit-drop__text">Click to upload</p>
                </div>
              )}
              {photoErrors[key] && (
                <div className="bk-photo-edit-error">
                  <i className="bi bi-exclamation-triangle-fill" /> {photoErrors[key]}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </>
  )
}
