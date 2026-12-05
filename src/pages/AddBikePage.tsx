import { useState, useRef, useCallback } from 'react'
import { createPortal } from 'react-dom'
import './AddBikePage.css'
import { type BikeFormData } from '../types'
import { compressImage } from '../utils/compressImage'

// ─── Types ──────────────────────────────────────────────────────────────────
interface AddBikePageProps {
  yardName?: string
  yardsList?: string[]
  onBack: () => void
  onSave: (data: BikeFormData) => void
}

interface BikeForm {
  bikeName: string
  bikeNumber: string
  engineNumber: string
  chassisNumber: string
  modelYear: string
  brand: string
  color: string
  ownerCount: string
  fineAmount: string
  fineDetails: string
  financeStatus: string
  financeName: string
  financeAmount: string
  purchasePrice: string
  expenseAmount: string
  sellingPrice: string
  condition: string
  kmReading: string
  insuranceExpiry: string
  rcStatus: string
  yardName: string
  notes: string
  status: string
  sellerName: string
  sellerPhone: string
  sellerAddress: string
  sellerAadhaar: string
  purchaseDate: string
}

// ── Bike photo views ─────────────────────────────────────────────────────────
type PhotoView = 'front' | 'back' | 'left' | 'right'
const PHOTO_VIEWS: { key: PhotoView; label: string; icon: string; color: string }[] = [
  { key: 'front', label: 'Front View',  icon: 'bi-arrow-up-circle-fill',    color: '#1d4ed8' },
  { key: 'back',  label: 'Back View',   icon: 'bi-arrow-down-circle-fill',  color: '#7c3aed' },
  { key: 'left',  label: 'Left View',   icon: 'bi-arrow-left-circle-fill',  color: '#0891b2' },
  { key: 'right', label: 'Right View',  icon: 'bi-arrow-right-circle-fill', color: '#b45309' },
]

const MAX_IMAGE_SIZE = 2 * 1024 * 1024 // 2 MB


// ─── Helpers ─────────────────────────────────────────────────────────────────
const EMPTY_FORM: BikeForm = {
  bikeName: '',
  bikeNumber: '',
  engineNumber: '',
  chassisNumber: '',
  modelYear: '',
  brand: '',
  color: '',
  ownerCount: '1',
  fineAmount: '',
  fineDetails: '',
  financeStatus: 'no',
  financeName: '',
  financeAmount: '',
  purchasePrice: '',
  expenseAmount: '',
  sellingPrice: '',
  condition: 'good',
  kmReading: '',
  insuranceExpiry: '',
  rcStatus: 'available',
  yardName: '',
  notes: '',
  status: 'available',
  sellerName: '',
  sellerPhone: '',
  sellerAddress: '',
  sellerAadhaar: '',
  purchaseDate: '',
}



// ─── Current year helper ──────────────────────────────────────────────────────
const CURRENT_YEAR = new Date().getFullYear()
const YEARS = Array.from({ length: 30 }, (_, i) => String(CURRENT_YEAR - i))

// ═════════════════════════════════════════════════════════════════════════════
export default function AddBikePage({ yardName = '', yardsList = [], onBack, onSave }: AddBikePageProps) {
  const [form, setForm]           = useState<BikeForm>({ ...EMPTY_FORM, yardName: yardName || (yardsList[0] ?? '') })
  const [photos, setPhotos]       = useState<Record<PhotoView, string>>({ front: '', back: '', left: '', right: '' })
  const [photoErrors, setPhotoErrors] = useState<Record<PhotoView, string>>({ front: '', back: '', left: '', right: '' })
  const [dragOver, setDragOver]   = useState<PhotoView | null>(null)
  const [toast, setToast]         = useState<string | null>(null)
  const [showSuccess, setShowSuccess] = useState(false)
  const [savedData, setSavedData] = useState<BikeFormData | null>(null)
  const photoInputRefs            = useRef<Record<PhotoView, HTMLInputElement | null>>({ front: null, back: null, left: null, right: null })

  // ── Build payload helper ───────────────────────────────────────────────────
  function buildPayload() {
    return {
      bikeName:        form.bikeName,
      bikeNumber:      form.bikeNumber,
      engineNumber:    form.engineNumber,
      chassisNumber:   form.chassisNumber,
      modelYear:       form.modelYear,
      brand:           form.brand,
      color:           form.color,
      ownerCount:      form.ownerCount,
      fineAmount:      form.fineAmount,
      fineDetails:     form.fineDetails,
      financeStatus:   form.financeStatus as BikeFormData['financeStatus'],
      financeName:     form.financeName,
      financeAmount:   form.financeAmount,
      purchasePrice:   form.purchasePrice,
      expenseAmount:   form.expenseAmount,
      sellingPrice:    form.sellingPrice,
      condition:       form.condition as BikeFormData['condition'],
      kmReading:       form.kmReading,
      insuranceExpiry: form.insuranceExpiry,
      rcStatus:        form.rcStatus as BikeFormData['rcStatus'],
      yardName:        form.yardName || yardName,
      notes:           form.notes,
      status:          (form.status as BikeFormData['status']) || 'available',
      sellerName:      form.sellerName,
      sellerPhone:     form.sellerPhone,
      sellerAddress:   form.sellerAddress,
      sellerAadhaar:   form.sellerAadhaar,
      purchaseDate:    form.purchaseDate,
      buyerName:       '',
      buyerPhone:      '',
      buyerAddress:    '',
      buyerAadhaar:    '',
      saleDate:        '',
      finalSalePrice:  '',
      paymentMode:     'cash',
      imageFront:      photos.front,
      imageBack:       photos.back,
      imageLeft:       photos.left,
      imageRight:      photos.right,
    }
  }

  // ── Form change handler ────────────────────────────────────────────────────
  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    setForm(prev => ({ ...prev, [e.target.name]: e.target.value }))
  }

  // ── Photo handling ─────────────────────────────────────────────────────────
  const handlePhotoFile = useCallback((view: PhotoView, file: File) => {
    // Validate: must be an image
    if (!file.type.startsWith('image/')) {
      setPhotoErrors(prev => ({ ...prev, [view]: 'Only image files are allowed.' }))
      return
    }
    // Validate: must be ≤ 2 MB
    if (file.size > MAX_IMAGE_SIZE) {
      setPhotoErrors(prev => ({ ...prev, [view]: `Image too large (${(file.size / (1024*1024)).toFixed(1)} MB). Max allowed: 2 MB.` }))
      return
    }
    // Clear error and compress + read as base64
    setPhotoErrors(prev => ({ ...prev, [view]: '' }))
    compressImage(file)
      .then(dataUrl => {
        setPhotos(prev => ({ ...prev, [view]: dataUrl }))
      })
      .catch(() => {
        setPhotoErrors(prev => ({ ...prev, [view]: 'Failed to process image. Try a different file.' }))
      })
  }, [])

  const removePhoto = (view: PhotoView) => {
    setPhotos(prev => ({ ...prev, [view]: '' }))
    setPhotoErrors(prev => ({ ...prev, [view]: '' }))
    if (photoInputRefs.current[view]) photoInputRefs.current[view]!.value = ''
  }

  const handlePhotoDrop = (view: PhotoView, e: React.DragEvent) => {
    e.preventDefault()
    setDragOver(null)
    const file = e.dataTransfer.files?.[0]
    if (file) handlePhotoFile(view, file)
  }

  // ── Submit ─────────────────────────────────────────────────────────────────
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const payload = buildPayload()
    onSave(payload)
    setSavedData(payload)
    setShowSuccess(true)
  }

  // ── OK button on success modal ─────────────────────────────────────────────
  const handleSuccessOk = () => {
    setShowSuccess(false)
  }

  // ── Reset ──────────────────────────────────────────────────────────────────
  const handleReset = () => {
    setForm({ ...EMPTY_FORM })
    setPhotos({ front: '', back: '', left: '', right: '' })
    setPhotoErrors({ front: '', back: '', left: '', right: '' })
    Object.values(photoInputRefs.current).forEach(ref => { if (ref) ref.value = '' })
  }

  return (
    <>
      <div className="add-bike-page">

        {/* ── Top bar ────────────────────────────────────────────────────── */}
        <div className="add-bike-topbar">
          <button className="add-bike-back-btn" onClick={onBack} title="Back">
            <i className="bi bi-arrow-left" />
          </button>
          <div className="add-bike-topbar__info">
            <h2 className="add-bike-topbar__title">
              Add Bike Details
            </h2>
            <span className="add-bike-topbar__yard">
              <i className="bi bi-geo-alt-fill" />
              {form.yardName || yardName || 'No Yard Selected'}
            </span>
          </div>
        </div>

        {/* ── Form Card ──────────────────────────────────────────────────── */}
        <div className="add-bike-card">
          <div className="add-bike-card__header">
            <div className="add-bike-card__header-icon">
              <i className="bi bi-bicycle" />
            </div>
            <div className="add-bike-card__header-text">
              <h3>Bike Information Form</h3>
              <p>Fill in all the required details for the bike</p>
            </div>
          </div>

          <form className="add-bike-form" onSubmit={handleSubmit} onReset={handleReset}>

            {/* ══ Section 1: Basic Info ══════════════════════════════════════ */}
            <div className="add-bike-section">
              <p className="add-bike-section__title"><i className="bi bi-info-circle" /> Basic Information</p>
              <div className="add-bike-grid">

                <div className="add-bike-form-group">
                  <label htmlFor="status" className="add-bike-form-label">Bike Status</label>
                  <select id="status" name="status" className="add-bike-form-select" value={form.status || 'available'} onChange={handleChange}>
                    <option value="available">🟢 Available for Sale</option>
                    <option value="reserved">🟡 Reserved</option>
                    <option value="sold">🔵 Sold</option>
                    <option value="scrapped">🔴 Scrapped</option>
                    <option value="transferred">🟣 Transferred</option>
                    <option value="under_repair">🟠 Under Repair</option>
                    <option value="on_hold">⚪ On Hold</option>
                    <option value="returned">🟤 Returned</option>
                  </select>
                </div>

                <div className="add-bike-form-group">
                  <label htmlFor="bikeName" className="add-bike-form-label">
                    Bike Name <span className="required">*</span>
                  </label>
                  <input
                    id="bikeName" name="bikeName" type="text"
                    className="add-bike-form-input"
                    placeholder="e.g. Honda Shine, TVS Apache"
                    value={form.bikeName} onChange={handleChange} required
                  />
                </div>

                <div className="add-bike-form-group">
                  <label htmlFor="brand" className="add-bike-form-label">Brand / Company</label>
                  <select id="brand" name="brand" className="add-bike-form-select" value={form.brand} onChange={handleChange}>
                    <option value="">Select brand</option>
                    <option>Honda</option>
                    <option>TVS</option>
                    <option>Bajaj</option>
                    <option>Royal Enfield</option>
                    <option>Yamaha</option>
                    <option>Hero</option>
                    <option>Suzuki</option>
                    <option>KTM</option>
                    <option>Kawasaki</option>
                    <option>Other</option>
                  </select>
                </div>

                <div className="add-bike-form-group">
                  <label htmlFor="bikeNumber" className="add-bike-form-label">
                    Bike Number (Registration) <span className="required">*</span>
                  </label>
                  <input
                    id="bikeNumber" name="bikeNumber" type="text"
                    className="add-bike-form-input"
                    placeholder="e.g. TN01AB1234"
                    value={form.bikeNumber} onChange={handleChange}
                    style={{ textTransform: 'uppercase' }} required
                  />
                </div>

                <div className="add-bike-form-group">
                  <label htmlFor="color" className="add-bike-form-label">Color</label>
                  <input
                    id="color" name="color" type="text"
                    className="add-bike-form-input"
                    placeholder="e.g. Red, Black, Blue"
                    value={form.color} onChange={handleChange}
                  />
                </div>

                <div className="add-bike-form-group">
                  <label htmlFor="engineNumber" className="add-bike-form-label">
                    Engine Number
                  </label>
                  <input
                    id="engineNumber" name="engineNumber" type="text"
                    className="add-bike-form-input"
                    placeholder="Enter engine number"
                    value={form.engineNumber} onChange={handleChange}
                  />
                </div>

                <div className="add-bike-form-group">
                  <label htmlFor="chassisNumber" className="add-bike-form-label">Chassis Number</label>
                  <input
                    id="chassisNumber" name="chassisNumber" type="text"
                    className="add-bike-form-input"
                    placeholder="Enter chassis number"
                    value={form.chassisNumber} onChange={handleChange}
                  />
                </div>

                <div className="add-bike-form-group">
                  <label htmlFor="modelYear" className="add-bike-form-label">
                    Model Year
                  </label>
                  <select id="modelYear" name="modelYear" className="add-bike-form-select" value={form.modelYear} onChange={handleChange}>
                    <option value="">Select year</option>
                    {YEARS.map(y => <option key={y}>{y}</option>)}
                  </select>
                </div>

                <div className="add-bike-form-group">
                  <label htmlFor="kmReading" className="add-bike-form-label">KM Reading</label>
                  <input
                    id="kmReading" name="kmReading" type="number" min="0"
                    className="add-bike-form-input"
                    placeholder="e.g. 15000"
                    value={form.kmReading} onChange={handleChange}
                  />
                </div>

              </div>
            </div>

            {/* ══ Section: Purchased Customer Details ════════════════════════ */}
            <div className="add-bike-section">
              <p className="add-bike-section__title"><i className="bi bi-person-down" /> Purchased Customer / Seller Details</p>
              <div className="add-bike-grid">

                <div className="add-bike-form-group">
                  <label htmlFor="sellerName" className="add-bike-form-label">Customer / Seller Name</label>
                  <input
                    id="sellerName" name="sellerName" type="text"
                    className="add-bike-form-input"
                    placeholder="e.g. Ramesh Kumar"
                    value={form.sellerName} onChange={handleChange}
                  />
                </div>

                <div className="add-bike-form-group">
                  <label htmlFor="sellerPhone" className="add-bike-form-label">Customer Contact Number</label>
                  <input
                    id="sellerPhone" name="sellerPhone" type="tel"
                    className="add-bike-form-input"
                    placeholder="e.g. 9876543210"
                    value={form.sellerPhone} onChange={handleChange}
                  />
                </div>

                <div className="add-bike-form-group">
                  <label htmlFor="purchaseDate" className="add-bike-form-label">Purchase Date</label>
                  <input
                    id="purchaseDate" name="purchaseDate" type="date"
                    className="add-bike-form-input"
                    value={form.purchaseDate} onChange={handleChange}
                  />
                </div>

                <div className="add-bike-form-group">
                  <label htmlFor="sellerAadhaar" className="add-bike-form-label">Aadhaar / ID Proof No.</label>
                  <input
                    id="sellerAadhaar" name="sellerAadhaar" type="text"
                    className="add-bike-form-input"
                    placeholder="e.g. 1234 5678 9012"
                    value={form.sellerAadhaar} onChange={handleChange}
                  />
                </div>

                <div className="add-bike-form-group" style={{ gridColumn: 'span 2' }}>
                  <label htmlFor="sellerAddress" className="add-bike-form-label">Customer Address / City</label>
                  <input
                    id="sellerAddress" name="sellerAddress" type="text"
                    className="add-bike-form-input"
                    placeholder="e.g. 123 Main St, Chennai"
                    value={form.sellerAddress} onChange={handleChange}
                  />
                </div>

              </div>
            </div>

            {/* ══ Section 2: Ownership ══════════════════════════════════════ */}
            <div className="add-bike-section">
              <p className="add-bike-section__title"><i className="bi bi-person-badge" /> Ownership & Status</p>
              <div className="add-bike-grid--3 add-bike-grid" style={{ marginBottom: '16px' }}>

                <div className="add-bike-form-group">
                  <label htmlFor="ownerCount" className="add-bike-form-label">
                    How Many Owners <span className="required">*</span>
                  </label>
                  <select id="ownerCount" name="ownerCount" className="add-bike-form-select" value={form.ownerCount} onChange={handleChange} required>
                    <option value="1">1st Owner</option>
                    <option value="2">2nd Owner</option>
                    <option value="3">3rd Owner</option>
                    <option value="4">4th Owner</option>
                    <option value="5">5+ Owners</option>
                  </select>
                </div>

                <div className="add-bike-form-group">
                  <label htmlFor="insuranceExpiry" className="add-bike-form-label">Insurance Expiry</label>
                  <input
                    id="insuranceExpiry" name="insuranceExpiry" type="date"
                    className="add-bike-form-input"
                    value={form.insuranceExpiry} onChange={handleChange}
                  />
                </div>

                <div className="add-bike-form-group">
                  <label className="add-bike-form-label">RC Status</label>
                  <div className="add-bike-radio-group">
                    {(['available', 'missing', 'pending'] as const).map(v => (
                      <label key={v} className="add-bike-radio-label">
                        <input type="radio" name="rcStatus" value={v} checked={form.rcStatus === v} onChange={handleChange} />
                        {v === 'available' ? '✅ Available' : v === 'missing' ? '❌ Missing' : '⏳ Pending'}
                      </label>
                    ))}
                  </div>
                </div>

              </div>

              <div className="add-bike-form-group">
                <label className="add-bike-form-label">Bike Condition</label>
                <div className="add-bike-radio-group">
                  {(['excellent', 'good', 'fair', 'poor'] as const).map(v => (
                    <label key={v} className="add-bike-radio-label">
                      <input type="radio" name="condition" value={v} checked={form.condition === v} onChange={handleChange} />
                      {v === 'excellent' ? '⭐ Excellent' : v === 'good' ? '👍 Good' : v === 'fair' ? '⚠️ Fair' : '🔧 Poor'}
                    </label>
                  ))}
                </div>
              </div>
            </div>

            {/* ══ Section 3: Fine ═══════════════════════════════════════════ */}
            <div className="add-bike-section">
              <p className="add-bike-section__title"><i className="bi bi-exclamation-triangle" /> Fine Details</p>
              <div className="add-bike-grid">

                <div className="add-bike-form-group">
                  <label htmlFor="fineAmount" className="add-bike-form-label">Fine Amount (₹)</label>
                  <div className="add-bike-input-wrap">
                    <span className="add-bike-input-prefix">₹</span>
                    <input
                      id="fineAmount" name="fineAmount" type="number" min="0"
                      className="add-bike-form-input"
                      placeholder="0.00"
                      value={form.fineAmount} onChange={handleChange}
                    />
                  </div>
                </div>

                <div className="add-bike-form-group">
                  <label htmlFor="fineDetails" className="add-bike-form-label">Fine Description</label>
                  <input
                    id="fineDetails" name="fineDetails" type="text"
                    className="add-bike-form-input"
                    placeholder="e.g. Over-speed, No helmet, etc."
                    value={form.fineDetails} onChange={handleChange}
                  />
                </div>

              </div>
            </div>

            {/* ══ Section 4: Finance ════════════════════════════════════════ */}
            <div className="add-bike-section">
              <p className="add-bike-section__title"><i className="bi bi-bank" /> Finance Details</p>

              <div className="add-bike-form-group" style={{ marginBottom: '14px' }}>
                <label className="add-bike-form-label">Finance Status</label>
                <div className="add-bike-radio-group">
                  <label className="add-bike-radio-label">
                    <input type="radio" name="financeStatus" value="no" checked={form.financeStatus === 'no'} onChange={handleChange} />
                    🚫 No Finance
                  </label>
                  <label className="add-bike-radio-label">
                    <input type="radio" name="financeStatus" value="yes" checked={form.financeStatus === 'yes'} onChange={handleChange} />
                    🏦 Under Finance
                  </label>
                  <label className="add-bike-radio-label">
                    <input type="radio" name="financeStatus" value="cleared" checked={form.financeStatus === 'cleared'} onChange={handleChange} />
                    ✅ Finance Cleared
                  </label>
                </div>
              </div>

              {form.financeStatus === 'yes' && (
                <div className="add-bike-grid">
                  <div className="add-bike-form-group">
                    <label htmlFor="financeName" className="add-bike-form-label">Finance Company Name</label>
                    <input
                      id="financeName" name="financeName" type="text"
                      className="add-bike-form-input"
                      placeholder="e.g. Bajaj Finance, HDFC"
                      value={form.financeName} onChange={handleChange}
                    />
                  </div>
                  <div className="add-bike-form-group">
                    <label htmlFor="financeAmount" className="add-bike-form-label">Pending Amount (₹)</label>
                    <div className="add-bike-input-wrap">
                      <span className="add-bike-input-prefix">₹</span>
                      <input
                        id="financeAmount" name="financeAmount" type="number" min="0"
                        className="add-bike-form-input"
                        placeholder="0.00"
                        value={form.financeAmount} onChange={handleChange}
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* ══ Section 5: Pricing & Expenses ══════════════════════════════ */}
            <div className="add-bike-section">
              <p className="add-bike-section__title"><i className="bi bi-currency-rupee" /> Pricing & Expenses</p>
              <div className="add-bike-grid">

                <div className="add-bike-form-group">
                  <label htmlFor="purchasePrice" className="add-bike-form-label">Purchase Price (₹)</label>
                  <div className="add-bike-input-wrap">
                    <span className="add-bike-input-prefix">₹</span>
                    <input
                      id="purchasePrice" name="purchasePrice" type="number" min="0"
                      className="add-bike-form-input"
                      placeholder="0.00"
                      value={form.purchasePrice} onChange={handleChange}
                    />
                  </div>
                </div>

                <div className="add-bike-form-group">
                  <label htmlFor="expenseAmount" className="add-bike-form-label">Expense / Repair Price (₹)</label>
                  <div className="add-bike-input-wrap">
                    <span className="add-bike-input-prefix">₹</span>
                    <input
                      id="expenseAmount" name="expenseAmount" type="number" min="0"
                      className="add-bike-form-input"
                      placeholder="0.00"
                      value={form.expenseAmount} onChange={handleChange}
                    />
                  </div>
                </div>

                <div className="add-bike-form-group">
                  <label htmlFor="sellingPrice" className="add-bike-form-label">Expected Selling Price (₹)</label>
                  <div className="add-bike-input-wrap">
                    <span className="add-bike-input-prefix">₹</span>
                    <input
                      id="sellingPrice" name="sellingPrice" type="number" min="0"
                      className="add-bike-form-input"
                      placeholder="0.00"
                      value={form.sellingPrice} onChange={handleChange}
                    />
                  </div>
                </div>

              </div>
            </div>

            {/* ══ Section 6: Bike Photos ════════════════════════════════════ */}
            <div className="add-bike-section">
              <p className="add-bike-section__title"><i className="bi bi-camera" /> Bike Photos</p>
              <p className="add-bike-photos-hint">
                <i className="bi bi-info-circle" />
                Upload up to 4 photos — Front, Back, Left, Right. Max size: <strong>2 MB</strong> per image.
              </p>

              <div className="add-bike-photos-grid">
                {PHOTO_VIEWS.map(({ key, label, icon, color }) => (
                  <div key={key} className="add-bike-photo-slot">
                    {/* Hidden file input */}
                    <input
                      ref={el => { photoInputRefs.current[key] = el }}
                      type="file"
                      accept="image/*"
                      className="add-bike-file-input"
                      onChange={e => { const f = e.target.files?.[0]; if (f) handlePhotoFile(key, f) }}
                    />

                    <div className="add-bike-photo-slot__label" style={{ color }}>
                      <i className={`bi ${icon}`} /> {label}
                    </div>

                    {photos[key] ? (
                      /* ── Preview ── */
                      <div className="add-bike-photo-preview">
                        <img src={photos[key]} alt={label} className="add-bike-photo-preview__img" />
                        <button
                          type="button"
                          className="add-bike-photo-preview__remove"
                          onClick={() => removePhoto(key)}
                          title="Remove photo"
                        >
                          <i className="bi bi-x-lg" />
                        </button>
                        <div className="add-bike-photo-preview__badge">
                          <i className="bi bi-check-circle-fill" /> Uploaded
                        </div>
                      </div>
                    ) : (
                      /* ── Drop zone ── */
                      <div
                        className={`add-bike-photo-drop${dragOver === key ? ' drag-over' : ''}`}
                        style={{ borderColor: dragOver === key ? color : undefined }}
                        onClick={() => photoInputRefs.current[key]?.click()}
                        onDragOver={e => { e.preventDefault(); setDragOver(key) }}
                        onDragLeave={() => setDragOver(null)}
                        onDrop={e => handlePhotoDrop(key, e)}
                      >
                        <div className="add-bike-photo-drop__icon" style={{ background: `${color}18`, color }}>
                          <i className="bi bi-camera" />
                        </div>
                        <p className="add-bike-photo-drop__text">Click or drag to upload</p>
                        <p className="add-bike-photo-drop__sub">Max 2 MB · JPG, PNG, WEBP</p>
                      </div>
                    )}

                    {/* Error message */}
                    {photoErrors[key] && (
                      <div className="add-bike-photo-error">
                        <i className="bi bi-exclamation-triangle-fill" /> {photoErrors[key]}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* ══ Section 7: Notes ══════════════════════════════════════════ */}
            <div className="add-bike-section">
              <p className="add-bike-section__title"><i className="bi bi-journal-text" /> Additional Notes</p>
              <div className="add-bike-form-group">
                <label htmlFor="notes" className="add-bike-form-label">Notes / Remarks</label>
                <textarea
                  id="notes" name="notes"
                  className="add-bike-form-textarea add-bike-form-input"
                  placeholder="Any additional information about this bike..."
                  rows={4}
                  value={form.notes} onChange={handleChange}
                />
              </div>
            </div>

            {/* ── Actions ────────────────────────────────────────────────── */}
            <div className="add-bike-actions">
              <button type="reset" className="add-bike-btn-cancel">
                <i className="bi bi-arrow-counterclockwise" /> Reset
              </button>
              <button type="button" className="add-bike-btn-cancel" onClick={onBack}>
                <i className="bi bi-x-circle" /> Cancel
              </button>
              <button type="submit" className="add-bike-btn-submit">
                <i className="bi bi-check-circle-fill" /> Save Bike Details
              </button>
            </div>

          </form>
        </div>
      </div>

      {/* ── Toast ──────────────────────────────────────────────────────────── */}
      {toast && createPortal(
        <div className="add-bike-toast add-bike-toast--success">
          <i className="bi bi-check-circle-fill" />
          {toast}
        </div>,
        document.body
      )}

      {/* ── Success Alert Modal ─────────────────────────────────────────────── */}
      {showSuccess && createPortal(
        <div className="bike-success-overlay">
          <div className="bike-success-modal">
            <div className="bike-success-icon-ring">
              <i className="bi bi-check-lg" />
            </div>
            <h3 className="bike-success-title">Bike Added Successfully!</h3>
            <p className="bike-success-subtitle">
              <strong>{form.bikeName || 'The bike'}</strong> has been saved to the yard.<br />
              Click OK to continue.
            </p>
            <button className="bike-success-ok-btn" onClick={handleSuccessOk}>
              <i className="bi bi-check-circle-fill" />
              OK
            </button>
          </div>
        </div>,
        document.body
      )}
    </>
  )
}
