import { useState, useEffect, useMemo, useCallback } from 'react'
import { createPortal } from 'react-dom'
import './WorkersPage.css'
import {
  type Worker,
  type WorkerFormData,
  type WorkerRole,
  type SalaryType,
  type AttendanceRecord,
  type AttendanceStatus,
} from '../types'

// Helper for IPC calls
const ipc = <T = unknown>(channel: string, ...args: unknown[]): Promise<T> => {
  if (typeof window === 'undefined' || !window.electron) {
    return Promise.reject(new Error('Electron IPC is not available.'))
  }
  return window.electron.invoke<T>(channel, ...args)
}

const ROLES: { key: WorkerRole; label: string; icon: string; cls: string }[] = [
  { key: 'Owner', label: '👑 Owner', icon: 'bi-person-badge-fill', cls: 'role-badge--owner' },
  { key: 'Sales', label: '📊 Sales', icon: 'bi-bag-check-fill', cls: 'role-badge--sales' },
  { key: 'Mechanic', label: '🔧 Mechanic', icon: 'bi-wrench', cls: 'role-badge--mechanic' },
  { key: 'Yard Staff', label: '🏬 Yard Staff', icon: 'bi-building', cls: 'role-badge--yard' },
  { key: 'Driver', label: '🚚 Driver', icon: 'bi-truck', cls: 'role-badge--driver' },
  { key: 'Helper', label: '🤝 Helper', icon: 'bi-people', cls: 'role-badge--helper' },
]

const getTodayDateString = () => {
  const d = new Date()
  const year = d.getFullYear()
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

const getTodayMonthString = () => {
  const d = new Date()
  const year = d.getFullYear()
  const month = String(d.getMonth() + 1).padStart(2, '0')
  return `${year}-${month}`
}

export default function WorkersPage() {
  const [workers, setWorkers] = useState<Worker[]>([])
  const [loading, setLoading] = useState(true)

  // Tabs: 'directory' | 'attendance' | 'salary'
  const [activeTab, setActiveTab] = useState<'directory' | 'attendance' | 'salary'>('directory')

  // Search & Filters
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState('')

  // Selected Date for Attendance
  const [selectedDate, setSelectedDate] = useState<string>(getTodayDateString())
  const [attendanceRecords, setAttendanceRecords] = useState<AttendanceRecord[]>([])

  // Selected Month for Salary Calc (YYYY-MM)
  const [selectedMonth, setSelectedMonth] = useState<string>(getTodayMonthString())

  // Modals state
  const [addModalOpen, setAddModalOpen] = useState(false)
  const [editWorker, setEditWorker] = useState<Worker | null>(null)
  const [deleteWorker, setDeleteWorker] = useState<Worker | null>(null)
  const [payslipWorker, setPayslipWorker] = useState<Worker | null>(null)
  const [toastMessage, setToastMessage] = useState<string | null>(null)

  // Reason Entry Modal state
  const [reasonModal, setReasonModal] = useState<{
    workerId: number
    workerName: string
    status: AttendanceStatus
    date: string
    reason: string
  } | null>(null)

  // Form State
  const initialForm: WorkerFormData = {
    name: '',
    role: 'Sales',
    phone: '',
    address: '',
    aadhaar: '',
    joiningDate: getTodayDateString(),
    salaryType: 'monthly',
    baseSalary: '',
    dailyBatta: '',
    advanceAmount: '',
    status: 'active',
    notes: '',
  }
  const [workerForm, setWorkerForm] = useState<WorkerFormData>(initialForm)

  const showToast = (msg: string) => {
    setToastMessage(msg)
    setTimeout(() => setToastMessage(null), 3500)
  }

  // Load Workers
  const fetchWorkers = useCallback(async () => {
    try {
      setLoading(true)
      const data = await ipc<Worker[]>('workers:getAll')
      setWorkers(data)
    } catch (err) {
      console.warn('[WorkersPage] fetch error fallback:', err)
    } finally {
      setLoading(false)
    }
  }, [])

  // Load Month Attendance
  const fetchAttendance = useCallback(async (yearMonth: string) => {
    try {
      const data = await ipc<AttendanceRecord[]>('attendance:getByMonth', yearMonth)
      setAttendanceRecords(data)
    } catch (err) {
      console.warn('[WorkersPage] fetch attendance fallback:', err)
    }
  }, [])

  useEffect(() => {
    fetchWorkers()
  }, [fetchWorkers])

  useEffect(() => {
    const month = selectedDate.substring(0, 7)
    fetchAttendance(month)
  }, [selectedDate, fetchAttendance])

  useEffect(() => {
    fetchAttendance(selectedMonth)
  }, [selectedMonth, fetchAttendance])

  // Filtered workers list
  const filteredWorkers = useMemo(() => {
    return workers.filter(w => {
      const matchSearch =
        w.name.toLowerCase().includes(search.toLowerCase()) ||
        w.phone.includes(search) ||
        w.role.toLowerCase().includes(search.toLowerCase())
      const matchRole = !roleFilter || w.role === roleFilter
      return matchSearch && matchRole
    })
  }, [workers, search, roleFilter])

  // Today Attendance map: workerId -> AttendanceRecord
  const dateAttendanceMap = useMemo(() => {
    const map = new Map<number, AttendanceRecord>()
    attendanceRecords.forEach(r => {
      if (r.date === selectedDate) {
        map.set(r.workerId, r)
      }
    })
    return map
  }, [attendanceRecords, selectedDate])

  // KPI Calculations
  const totalWorkers = workers.length
  const activeWorkers = workers.filter(w => w.status === 'active').length
  const totalMonthlyPayroll = workers
    .filter(w => w.status === 'active')
    .reduce((sum, w) => sum + (Number(w.baseSalary) || 0), 0)
  const todayPresentCount = Array.from(dateAttendanceMap.values()).filter(r => r.status === 'present' || r.status === 'half_day' || r.status === 'permission').length

  // Handlers
  const handleCreateWorker = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!workerForm.name.trim()) return

    try {
      const created = await ipc<Worker>('workers:add', workerForm)
      setWorkers(prev => [created, ...prev])
      showToast('✅ New Worker Added Successfully!')
    } catch (err) {
      console.warn('[WorkersPage] add error:', err)
      const fallback: Worker = { id: Date.now(), ...workerForm }
      setWorkers(prev => [fallback, ...prev])
    }
    setAddModalOpen(false)
    setWorkerForm(initialForm)
  }

  const handleUpdateWorker = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editWorker || !workerForm.name.trim()) return

    const updatedData = { ...editWorker, ...workerForm }
    try {
      await ipc('workers:update', updatedData)
      setWorkers(prev => prev.map(w => w.id === editWorker.id ? updatedData : w))
      showToast('✅ Worker Details Updated!')
    } catch (err) {
      console.warn('[WorkersPage] update error:', err)
      setWorkers(prev => prev.map(w => w.id === editWorker.id ? updatedData : w))
    }
    setEditWorker(null)
  }

  const handleDeleteWorker = async () => {
    if (!deleteWorker) return
    try {
      await ipc('workers:delete', deleteWorker.id)
      setWorkers(prev => prev.filter(w => w.id !== deleteWorker.id))
      showToast('🗑️ Worker Removed Successfully!')
    } catch (err) {
      console.warn('[WorkersPage] delete error:', err)
      setWorkers(prev => prev.filter(w => w.id !== deleteWorker.id))
    }
    setDeleteWorker(null)
  }

  const handleMarkAttendance = async (workerId: number, status: AttendanceStatus, notes: string = '') => {
    const rec: AttendanceRecord = { workerId, date: selectedDate, status, notes }
    // Update local state immediately for 0ms instant UI response
    setAttendanceRecords(prev => {
      const filtered = prev.filter(r => !(r.workerId === workerId && r.date === selectedDate))
      return [...filtered, rec]
    })
    const statusLabel =
      status === 'present'
        ? 'Full Day Present'
        : status === 'half_day'
          ? 'Half Day'
          : status === 'permission'
            ? 'Permission Granted'
            : 'Absent / Leave'
    showToast(`✅ Attendance marked as ${statusLabel}`)

    try {
      await ipc('attendance:mark', rec)
    } catch (err) {
      console.warn('[WorkersPage] mark attendance error:', err)
    }
  }

  const handleOpenReasonModal = (workerId: number, workerName: string, status: AttendanceStatus, existingNotes: string = '') => {
    setReasonModal({
      workerId,
      workerName,
      status,
      date: selectedDate,
      reason: existingNotes,
    })
  }

  const handleMarkAllPresent = async () => {
    const activeList = workers.filter(w => w.status === 'active' && (!w.joiningDate || selectedDate >= w.joiningDate))
    const newRecords = activeList.map(w => ({ workerId: w.id, date: selectedDate, status: 'present' as AttendanceStatus, notes: '' }))

    setAttendanceRecords(prev => {
      const activeIds = new Set(activeList.map(w => w.id))
      const filtered = prev.filter(r => !(activeIds.has(r.workerId) && r.date === selectedDate))
      return [...filtered, ...newRecords]
    })

    showToast('✅ All Active Workers Marked Present for Today!')

    for (const w of activeList) {
      try {
        await ipc('attendance:mark', { workerId: w.id, date: selectedDate, status: 'present', notes: '' })
      } catch (err) {
        console.warn('[WorkersPage] mark all present error:', err)
      }
    }
  }

  // Attendance stats for selected month
  const getWorkerMonthStats = (workerId: number) => {
    const monthRecs = attendanceRecords.filter(r => r.workerId === workerId && r.date.startsWith(selectedMonth))
    const presentDays = monthRecs.filter(r => r.status === 'present').length
    const halfDays = monthRecs.filter(r => r.status === 'half_day').length
    const permissionDays = monthRecs.filter(r => r.status === 'permission').length
    const absentDays = monthRecs.filter(r => r.status === 'absent').length
    const effectiveDays = presentDays + permissionDays + halfDays * 0.5

    return { presentDays, halfDays, permissionDays, absentDays, effectiveDays, monthRecs }
  }

  return (
    <div className="workers-page">
      {/* ── Topbar ───────────────────────────────────────────────────────────── */}
      <div className="workers-topbar">
        <h2 className="workers-topbar__title">
          Workers & Staff Management
        </h2>
        <div className="workers-topbar__actions">
          <button
            className="btn-primary-blue"
            onClick={() => {
              setWorkerForm(initialForm)
              setAddModalOpen(true)
            }}
          >
            <i className="bi bi-person-plus-fill" /> Add New Worker
          </button>
        </div>
      </div>

      {/* ── KPI Grid ────────────────────────────────────────────────────────── */}
      <div className="workers-kpi-grid">
        <div className="workers-kpi-card">
          <div className="workers-kpi-icon" style={{ background: '#eff6ff', color: '#2563eb' }}>
            <i className="bi bi-people-fill" />
          </div>
          <div className="workers-kpi-info">
            <span className="workers-kpi-label">Total Staff</span>
            <span className="workers-kpi-val">{totalWorkers} Workers</span>
          </div>
        </div>

        <div className="workers-kpi-card">
          <div className="workers-kpi-icon" style={{ background: '#f0fdf4', color: '#16a34a' }}>
            <i className="bi bi-person-check-fill" />
          </div>
          <div className="workers-kpi-info">
            <span className="workers-kpi-label">Active Staff</span>
            <span className="workers-kpi-val">{activeWorkers} Active</span>
          </div>
        </div>

        <div className="workers-kpi-card">
          <div className="workers-kpi-icon" style={{ background: '#fff7ed', color: '#ea580c' }}>
            <i className="bi bi-calendar-check-fill" />
          </div>
          <div className="workers-kpi-info">
            <span className="workers-kpi-label">Today Present</span>
            <span className="workers-kpi-val">{todayPresentCount} / {activeWorkers}</span>
          </div>
        </div>

        <div className="workers-kpi-card">
          <div className="workers-kpi-icon" style={{ background: '#faf5ff', color: '#9333ea' }}>
            <i className="bi bi-wallet-fill" />
          </div>
          <div className="workers-kpi-info">
            <span className="workers-kpi-label">Monthly Payroll</span>
            <span className="workers-kpi-val">₹ {totalMonthlyPayroll.toLocaleString()}</span>
          </div>
        </div>
      </div>

      {/* ── Tabs Navigation ─────────────────────────────────────────────────── */}
      <div className="workers-tabs">
        <button
          className={`workers-tab-btn ${activeTab === 'directory' ? 'workers-tab-btn--active' : ''}`}
          onClick={() => setActiveTab('directory')}
        >
          <i className="bi bi-person-lines-fill" /> Worker Directory
        </button>
        <button
          className={`workers-tab-btn ${activeTab === 'attendance' ? 'workers-tab-btn--active' : ''}`}
          onClick={() => setActiveTab('attendance')}
        >
          <i className="bi bi-calendar-check-fill" /> Daily Attendance
        </button>
        <button
          className={`workers-tab-btn ${activeTab === 'salary' ? 'workers-tab-btn--active' : ''}`}
          onClick={() => setActiveTab('salary')}
        >
          <i className="bi bi-wallet-fill" /> Salary & Leave Calculator
        </button>
      </div>

      {/* ── TAB 1: WORKERS DIRECTORY ────────────────────────────────────────── */}
      {activeTab === 'directory' && (
        <div>
          {/* Search & Role Filters */}
          <div style={{ display: 'flex', gap: 14, marginBottom: 18 }}>
            <input
              type="text"
              className="w-form-input"
              style={{ maxWidth: 300 }}
              placeholder="🔍 Search name, phone, role..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
            <select
              className="w-form-select"
              style={{ maxWidth: 200 }}
              value={roleFilter}
              onChange={e => setRoleFilter(e.target.value)}
            >
              <option value="">All Roles</option>
              {ROLES.map(r => (
                <option key={r.key} value={r.key}>{r.label}</option>
              ))}
            </select>
          </div>

          <div className="workers-table-wrap">
            <table className="workers-table">
              <thead>
                <tr>
                  <th className="workers-th--sticky-left">#</th>
                  <th className="workers-th--sticky-left" style={{ left: 44 }}>Worker Name</th>
                  <th>Role</th>
                  <th>Contact Phone</th>
                  <th>Salary Type</th>
                  <th style={{ textAlign: 'right' }}>Base Salary (₹)</th>
                  <th style={{ textAlign: 'right' }}>Daily Batta (₹)</th>
                  <th style={{ textAlign: 'right' }}>Advance Given (₹)</th>
                  <th>Status</th>
                  <th className="workers-th--actions" style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={10} style={{ textAlign: 'center', padding: 30, color: '#64748b' }}>
                      Loading worker records…
                    </td>
                  </tr>
                ) : filteredWorkers.length === 0 ? (
                  <tr>
                    <td colSpan={10} style={{ textAlign: 'center', padding: 40, color: '#64748b' }}>
                      No workers found. Click <strong>+ Add New Worker</strong> to add one.
                    </td>
                  </tr>
                ) : (
                  filteredWorkers.map((w, idx) => {
                    const roleDef = ROLES.find(r => r.key === w.role) || ROLES[1]
                    return (
                      <tr key={w.id}>
                        <td className="workers-td--sticky-left" style={{ fontWeight: 600, color: '#94a3b8', textAlign: 'center' }}>{idx + 1}</td>
                        <td className="workers-td--sticky-left" style={{ left: 44 }}>
                          <div style={{ fontWeight: 800, color: '#0f172a' }}>{w.name}</div>
                          {w.joiningDate && <div style={{ fontSize: '0.76rem', color: '#64748b' }}>Joined: {w.joiningDate}</div>}
                        </td>
                        <td>
                          <span className={`role-badge ${roleDef.cls}`}>
                            {roleDef.label}
                          </span>
                        </td>
                        <td style={{ fontWeight: 600 }}>{w.phone || '—'}</td>
                        <td style={{ textTransform: 'capitalize', fontWeight: 600 }}>{w.salaryType}</td>
                        <td style={{ fontWeight: 800, color: '#15803d', textAlign: 'right' }}>
                          ₹ {Number(w.baseSalary || 0).toLocaleString()}
                        </td>
                        <td style={{ fontWeight: 700, color: '#ea580c', textAlign: 'right' }}>
                          ₹ {Number(w.dailyBatta || 0).toLocaleString()}
                        </td>
                        <td style={{ fontWeight: 700, color: '#b91c1c', textAlign: 'right' }}>
                          ₹ {Number(w.advanceAmount || 0).toLocaleString()}
                        </td>
                        <td>
                          <span className={`status-pill ${w.status === 'active' ? 'status-pill--active' : 'status-pill--inactive'}`}>
                            {w.status === 'active' ? '● Active' : '○ Left / Inactive'}
                          </span>
                        </td>
                        <td className="workers-td--actions" style={{ textAlign: 'right' }}>
                          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                            <button
                              className="workers-icon-btn workers-icon-btn--payslip"
                              title="Generate Payslip"
                              onClick={() => setPayslipWorker(w)}
                            >
                              <i className="bi bi-eye" />
                            </button>
                            <button
                              className="workers-icon-btn workers-icon-btn--edit"
                              title="Edit Worker"
                              onClick={() => {
                                setEditWorker(w)
                                setWorkerForm({
                                  name: w.name,
                                  role: w.role,
                                  phone: w.phone,
                                  address: w.address,
                                  aadhaar: w.aadhaar,
                                  joiningDate: w.joiningDate,
                                  salaryType: w.salaryType,
                                  baseSalary: w.baseSalary,
                                  dailyBatta: w.dailyBatta,
                                  advanceAmount: w.advanceAmount,
                                  status: w.status,
                                  notes: w.notes,
                                })
                              }}
                            >
                              <i className="bi bi-pencil" />
                            </button>
                            <button
                              className="workers-icon-btn workers-icon-btn--delete"
                              title="Remove Worker"
                              onClick={() => setDeleteWorker(w)}
                            >
                              <i className="bi bi-trash" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── TAB 2: DAILY ATTENDANCE ────────────────────────────────────────── */}
      {activeTab === 'attendance' && (
        <div>
          {/* Date Selector bar */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20, background: '#ffffff', padding: '14px 20px', borderRadius: 5, border: '1px solid #e2e8f0' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <label style={{ fontWeight: 800, color: '#0f172a', fontSize: '0.9rem', display: 'flex', alignItems: 'center', gap: 6 }}>
                Attendance Date:
              </label>
              <input
                type="date"
                className="w-form-input"
                value={selectedDate}
                max={getTodayDateString()}
                onChange={e => {
                  const val = e.target.value
                  const today = getTodayDateString()
                  if (val && val > today) {
                    setSelectedDate(today)
                  } else {
                    setSelectedDate(val)
                  }
                }}
              />
              <button
                type="button"
                className={`sales-date-btn ${selectedDate === getTodayDateString() ? 'active' : ''}`}
                style={{ padding: '6px 12px', borderRadius: 3, fontWeight: 700, fontSize: '0.82rem', cursor: 'pointer' }}
                onClick={() => setSelectedDate(getTodayDateString())}
              >
                📅 Today ({getTodayDateString()})
              </button>
            </div>
            <button className="btn-primary-blue" onClick={handleMarkAllPresent}>
              <i className="bi bi-check-all" /> Mark All Active Workers Present for {selectedDate}
            </button>
          </div>

          {/* Attendance Marking Table */}
          <div className="workers-table-wrap">
            <table className="workers-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Worker Name</th>
                  <th>Role</th>
                  <th>Salary Type</th>
                  <th>Daily Batta (₹)</th>
                  <th>Attendance Status for {selectedDate}</th>
                </tr>
              </thead>
              <tbody>
                {workers.filter(w => w.status === 'active' && (!w.joiningDate || selectedDate >= w.joiningDate)).length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ textAlign: 'center', padding: 40, color: '#64748b' }}>
                      No active workers found for {selectedDate}.
                    </td>
                  </tr>
                ) : (
                  workers.filter(w => w.status === 'active' && (!w.joiningDate || selectedDate >= w.joiningDate)).map((w, idx) => {
                    const currentRec = dateAttendanceMap.get(w.id)
                    const currentStatus = currentRec?.status || 'present'
                    const currentNotes = currentRec?.notes || ''
                    const roleDef = ROLES.find(r => r.key === w.role) || ROLES[1]
                    return (
                      <tr key={w.id}>
                        <td style={{ fontWeight: 600, color: '#94a3b8' }}>{idx + 1}</td>
                        <td>
                          <div style={{ fontWeight: 800, color: '#0f172a' }}>{w.name}</div>
                          <div style={{ fontSize: '0.76rem', color: '#64748b' }}>Phone: {w.phone || '—'}</div>
                        </td>
                        <td>
                          <span className={`role-badge ${roleDef.cls}`}>
                            {roleDef.label}
                          </span>
                        </td>
                        <td style={{ textTransform: 'capitalize', fontWeight: 600 }}>{w.salaryType}</td>
                        <td style={{ fontWeight: 700, color: '#ea580c' }}>₹ {Number(w.dailyBatta || 0).toLocaleString()}</td>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'nowrap', whiteSpace: 'nowrap' }}>
                            <button
                              className={`att-btn ${currentStatus === 'present' ? 'att-btn--present' : ''}`}
                              onClick={() => handleMarkAttendance(w.id, 'present', '')}
                            >
                              <i className="bi bi-check-circle-fill me-1" /> Present
                            </button>
                            <button
                              className={`att-btn ${currentStatus === 'half_day' ? 'att-btn--half' : ''}`}
                              onClick={() => handleMarkAttendance(w.id, 'half_day', '')}
                            >
                              <i className="bi bi-circle-half me-1" /> Half Day
                            </button>

                            {/* Permission Button + Tooltip Icon right next to it */}
                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                              <button
                                className={`att-btn ${currentStatus === 'permission' ? 'att-btn--permission' : ''}`}
                                onClick={() => handleOpenReasonModal(w.id, w.name, 'permission', currentNotes)}
                              >
                                <i className="bi bi-clock-history me-1" /> Permission
                              </button>
                              {currentStatus === 'permission' && currentNotes && (
                                <div className="reason-tooltip-wrap">
                                  <span className="reason-tooltip-icon">
                                    <i className="bi bi-info-circle-fill" style={{ fontSize: '1.15rem', color: '#7e22ce' }} />
                                  </span>
                                  <div className="reason-tooltip-popup">
                                    <div style={{ fontSize: '0.72rem', color: '#94a3b8', textTransform: 'uppercase', marginBottom: 2 }}>
                                      Permission Reason
                                    </div>
                                    <div>"{currentNotes}"</div>
                                  </div>
                                </div>
                              )}
                            </div>

                            {/* Leave / Absent Button + Tooltip Icon right next to it */}
                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                              <button
                                className={`att-btn ${currentStatus === 'absent' ? 'att-btn--absent' : ''}`}
                                onClick={() => handleOpenReasonModal(w.id, w.name, 'absent', currentNotes)}
                              >
                                <i className="bi bi-x-circle-fill me-1" /> Leave / Absent
                              </button>
                              {currentStatus === 'absent' && currentNotes && (
                                <div className="reason-tooltip-wrap">
                                  <span className="reason-tooltip-icon">
                                    <i className="bi bi-info-circle-fill" style={{ fontSize: '1.15rem', color: '#dc2626' }} />
                                  </span>
                                  <div className="reason-tooltip-popup">
                                    <div style={{ fontSize: '0.72rem', color: '#94a3b8', textTransform: 'uppercase', marginBottom: 2 }}>
                                      Leave Reason
                                    </div>
                                    <div>"{currentNotes}"</div>
                                  </div>
                                </div>
                              )}
                            </div>

                            {/* Fallback tooltip icon if status is not permission/absent but has notes */}
                            {currentStatus !== 'permission' && currentStatus !== 'absent' && currentNotes && (
                              <div className="reason-tooltip-wrap">
                                <span className="reason-tooltip-icon">
                                  <i className="bi bi-info-circle-fill" style={{ fontSize: '1.15rem', color: '#ea580c' }} />
                                </span>
                                <div className="reason-tooltip-popup">
                                  <div style={{ fontSize: '0.72rem', color: '#94a3b8', textTransform: 'uppercase', marginBottom: 2 }}>
                                    Reason ({currentStatus})
                                  </div>
                                  <div>"{currentNotes}"</div>
                                </div>
                              </div>
                            )}
                          </div>
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── TAB 3: SALARY & LEAVE CALCULATOR ────────────────────────────────── */}
      {activeTab === 'salary' && (
        <div>
          {/* Month Selector */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 20, background: '#ffffff', padding: '14px 20px', borderRadius: 5, border: '1px solid #e2e8f0' }}>
            <label style={{ fontWeight: 800, color: '#0f172a', fontSize: '0.9rem' }}>
              Select Month for Payroll:
            </label>
            <input
              type="month"
              className="w-form-input"
              value={selectedMonth}
              max={getTodayMonthString()}
              onChange={e => {
                const val = e.target.value
                const todayMonth = getTodayMonthString()
                if (val && val > todayMonth) {
                  setSelectedMonth(todayMonth)
                } else {
                  setSelectedMonth(val)
                }
              }}
            />
          </div>

          {/* Salary Calculations Grid */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(360px, 1fr))', gap: 20 }}>
            {workers.filter(w => w.status === 'active').map(w => {
              const stats = getWorkerMonthStats(w.id)
              const baseSal = Number(w.baseSalary) || 0
              const battaRate = Number(w.dailyBatta) || 0
              const advAmount = Number(w.advanceAmount) || 0

              // Calculate daily rate assuming 30 days per month
              const dailyRate = w.salaryType === 'monthly' ? baseSal / 30 : baseSal / 7
              const earnedSalary = stats.effectiveDays * dailyRate
              const totalBatta = stats.presentDays * battaRate
              const grossTotal = earnedSalary + totalBatta
              const netPayable = Math.max(0, grossTotal - advAmount)

              return (
                <div key={w.id} style={{ background: '#ffffff', borderRadius: 5, border: '1.5px solid #cbd5e1', padding: 20, boxShadow: '0 4px 16px rgba(0,0,0,0.04)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12, paddingBottom: 10, borderBottom: '1.5px solid #f1f5f9' }}>
                    <div>
                      <h3 style={{ margin: '0 0 2px', fontSize: '1.1rem', fontWeight: 800, color: '#0f172a' }}>{w.name}</h3>
                      <span style={{ fontSize: '0.8rem', color: '#64748b', fontWeight: 600 }}>{w.role} ({w.salaryType})</span>
                    </div>
                    <button
                      className="workers-icon-btn workers-icon-btn--payslip"
                      title="Payslip"
                      onClick={() => setPayslipWorker(w)}
                    >
                      <i className="bi bi-eye" />
                    </button>
                  </div>

                  {/* Attendance Stats breakdown */}
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: 6, textAlign: 'center', marginBottom: 14, background: '#f8fafc', padding: '10px 6px', borderRadius: 5, border: '1px solid #e2e8f0' }}>
                    <div>
                      <div style={{ fontSize: '0.72rem', color: '#15803d', fontWeight: 600, letterSpacing: '0.02em', marginBottom: 2 }}>PRESENT</div>
                      <div style={{ fontSize: '1.05rem', fontWeight: 700, color: '#15803d' }}>{stats.presentDays} Days</div>
                    </div>
                    <div>
                      <div style={{ fontSize: '0.72rem', color: '#b45309', fontWeight: 600, letterSpacing: '0.02em', marginBottom: 2 }}>HALF DAY</div>
                      <div style={{ fontSize: '1.05rem', fontWeight: 700, color: '#b45309' }}>{stats.halfDays} Days</div>
                    </div>
                    <div>
                      <div style={{ fontSize: '0.72rem', color: '#7e22ce', fontWeight: 600, letterSpacing: '0.02em', marginBottom: 2 }}>PERMISSION</div>
                      <div style={{ fontSize: '1.05rem', fontWeight: 700, color: '#7e22ce' }}>{stats.permissionDays} Days</div>
                    </div>
                    <div>
                      <div style={{ fontSize: '0.72rem', color: '#b91c1c', fontWeight: 600, letterSpacing: '0.02em', marginBottom: 2 }}>ABSENT</div>
                      <div style={{ fontSize: '1.05rem', fontWeight: 700, color: '#b91c1c' }}>{stats.absentDays} Days</div>
                    </div>
                  </div>

                  {/* Reasons log with Hover Tooltip */}
                  {stats.monthRecs.some(r => r.notes && r.notes.trim()) && (
                    <div style={{ marginBottom: 12, padding: '8px 12px', background: '#fff7ed', borderRadius: 3, border: '1px solid #ffedd5' }}>
                      <div style={{ fontSize: '0.74rem', fontWeight: 600, color: '#ea580c', marginBottom: 6, display: 'flex', alignItems: 'center', gap: 4 }}>
                        Recorded Reasons ({selectedMonth}):
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                        {stats.monthRecs.filter(r => r.notes && r.notes.trim()).map(r => (
                          <div key={r.date} className="reason-tooltip-wrap">
                            <span
                              className="att-btn"
                              style={{
                                fontSize: '0.72rem',
                                padding: '2px 8px',
                                background: r.status === 'absent' ? '#fee2e2' : r.status === 'permission' ? '#f3e8ff' : '#fef3c7',
                                color: r.status === 'absent' ? '#b91c1c' : r.status === 'permission' ? '#7e22ce' : '#b45309',
                                borderColor: 'transparent',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 4,
                              }}
                            >
                              <i className="bi bi-calendar-day" /> {r.date.slice(8)}: {r.status} <i className="bi bi-info-circle-fill ms-1" />
                            </span>
                            <div className="reason-tooltip-popup">
                              <div style={{ fontSize: '0.72rem', color: '#94a3b8', textTransform: 'uppercase', marginBottom: 2 }}>
                                {r.date} ({r.status})
                              </div>
                              <div>"{r.notes}"</div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Financial Breakdown */}
                  <div style={{ fontSize: '0.84rem', color: '#475569', display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>Base Salary:</span>
                      <strong style={{ color: '#0f172a' }}>₹ {baseSal.toLocaleString()}</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>Earned Salary ({stats.effectiveDays} Days):</span>
                      <strong style={{ color: '#15803d' }}>₹ {Math.round(earnedSalary).toLocaleString()}</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>Daily Batta (₹{battaRate} × {stats.presentDays}):</span>
                      <strong style={{ color: '#ea580c' }}>+ ₹ {totalBatta.toLocaleString()}</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>Advance Amount Deduction:</span>
                      <strong style={{ color: '#b91c1c' }}>- ₹ {advAmount.toLocaleString()}</strong>
                    </div>
                  </div>

                  {/* Net Total Box */}
                  <div style={{ background: '#f0fdf4', border: '1.5px solid #86efac', borderRadius: 3, padding: '10px 14px', marginTop: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '0.88rem', fontWeight: 600, color: '#14532d' }}>Net Payable Amount:</span>
                    <span style={{ fontSize: '1.2rem', fontWeight: 900, color: '#15803d' }}>₹ {Math.round(netPayable).toLocaleString()}</span>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* ── ADD / EDIT WORKER MODAL ─────────────────────────────────────────── */}
      {(addModalOpen || editWorker) && createPortal(
        <div className="w-modal-overlay" onClick={() => { setAddModalOpen(false); setEditWorker(null) }}>
          <div className="w-modal" onClick={e => e.stopPropagation()}>
            <div className="w-modal__header">
              <h3 className="w-modal__title">
                <i className="bi bi-person-fill" /> {editWorker ? 'Edit Worker Details' : 'Add New Worker'}
              </h3>
              <button
                className="invoice-btn invoice-btn--close"
                onClick={() => { setAddModalOpen(false); setEditWorker(null) }}
              >
                <i className="bi bi-x-lg" />
              </button>
            </div>

            <form onSubmit={editWorker ? handleUpdateWorker : handleCreateWorker}>
              <div className="w-modal__body">
                <div className="w-form-grid">
                  <div className="w-form-group">
                    <label className="w-form-label">Worker Name *</label>
                    <input
                      required
                      type="text"
                      className="w-form-input"
                      placeholder="e.g. Ramesh Kumar"
                      value={workerForm.name}
                      onChange={e => setWorkerForm({ ...workerForm, name: e.target.value })}
                    />
                  </div>

                  <div className="w-form-group">
                    <label className="w-form-label">Role *</label>
                    <select
                      className="w-form-select"
                      value={workerForm.role}
                      onChange={e => setWorkerForm({ ...workerForm, role: e.target.value as WorkerRole })}
                    >
                      {ROLES.map(r => (
                        <option key={r.key} value={r.key}>{r.label}</option>
                      ))}
                    </select>
                  </div>

                  <div className="w-form-group">
                    <label className="w-form-label">Phone Number</label>
                    <input
                      type="text"
                      className="w-form-input"
                      placeholder="Phone number"
                      value={workerForm.phone}
                      onChange={e => setWorkerForm({ ...workerForm, phone: e.target.value })}
                    />
                  </div>

                  <div className="w-form-group">
                    <label className="w-form-label">Aadhaar / ID Proof</label>
                    <input
                      type="text"
                      className="w-form-input"
                      placeholder="Aadhaar number"
                      value={workerForm.aadhaar}
                      onChange={e => setWorkerForm({ ...workerForm, aadhaar: e.target.value })}
                    />
                  </div>

                  <div className="w-form-group">
                    <label className="w-form-label">Joining Date</label>
                    <input
                      type="date"
                      className="w-form-input"
                      value={workerForm.joiningDate}
                      onChange={e => setWorkerForm({ ...workerForm, joiningDate: e.target.value })}
                    />
                  </div>

                  <div className="w-form-group">
                    <label className="w-form-label">Salary Type</label>
                    <select
                      className="w-form-select"
                      value={workerForm.salaryType}
                      onChange={e => setWorkerForm({ ...workerForm, salaryType: e.target.value as SalaryType })}
                    >
                      <option value="monthly">Monthly Salary</option>
                      <option value="weekly">Weekly Salary</option>
                    </select>
                  </div>

                  <div className="w-form-group">
                    <label className="w-form-label">Base Salary Amount (₹)</label>
                    <input
                      type="number"
                      min="0"
                      className="w-form-input"
                      placeholder="e.g. 15000"
                      value={workerForm.baseSalary}
                      onChange={e => setWorkerForm({ ...workerForm, baseSalary: e.target.value })}
                    />
                  </div>

                  <div className="w-form-group">
                    <label className="w-form-label">Daily Batta / Beta (₹)</label>
                    <input
                      type="number"
                      min="0"
                      className="w-form-input"
                      placeholder="e.g. 150"
                      value={workerForm.dailyBatta}
                      onChange={e => setWorkerForm({ ...workerForm, dailyBatta: e.target.value })}
                    />
                  </div>

                  <div className="w-form-group">
                    <label className="w-form-label">Advance Amount Given (₹)</label>
                    <input
                      type="number"
                      min="0"
                      className="w-form-input"
                      placeholder="e.g. 2000"
                      value={workerForm.advanceAmount}
                      onChange={e => setWorkerForm({ ...workerForm, advanceAmount: e.target.value })}
                    />
                  </div>

                  <div className="w-form-group">
                    <label className="w-form-label">Worker Status</label>
                    <select
                      className="w-form-select"
                      value={workerForm.status}
                      onChange={e => setWorkerForm({ ...workerForm, status: e.target.value as 'active' | 'inactive' })}
                    >
                      <option value="active">Active Staff</option>
                      <option value="inactive">Inactive / Left</option>
                    </select>
                  </div>

                  <div className="w-form-group" style={{ gridColumn: 'span 2' }}>
                    <label className="w-form-label">Worker Address</label>
                    <input
                      type="text"
                      className="w-form-input"
                      placeholder="Address / City"
                      value={workerForm.address}
                      onChange={e => setWorkerForm({ ...workerForm, address: e.target.value })}
                    />
                  </div>
                </div>
              </div>

              <div className="w-modal__footer">
                <button
                  type="button"
                  className="att-btn"
                  onClick={() => { setAddModalOpen(false); setEditWorker(null) }}
                >
                  Cancel
                </button>
                <button type="submit" className="btn-primary-blue">
                  <i className="bi bi-check-lg" /> {editWorker ? 'Update Worker' : 'Save Worker'}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* ── DELETE CONFIRMATION MODAL ───────────────────────────────────────── */}
      {deleteWorker && createPortal(
        <div className="w-modal-overlay" onClick={() => setDeleteWorker(null)}>
          <div className="w-modal" style={{ maxWidth: 440 }} onClick={e => e.stopPropagation()}>
            <div className="w-modal__header">
              <h3 className="w-modal__title"><i className="bi bi-exclamation-triangle-fill" /> Delete Worker Record</h3>
            </div>
            <div className="w-modal__body" style={{ textAlign: 'center', padding: 28 }}>
              <p style={{ fontSize: '1rem', color: '#0f172a', fontWeight: 700, margin: '0 0 10px' }}>
                Are you sure you want to delete <strong>{deleteWorker.name}</strong>?
              </p>
              <p style={{ fontSize: '0.84rem', color: '#64748b', margin: 0 }}>
                This will remove the worker and all associated attendance logs. This action cannot be undone.
              </p>
            </div>
            <div className="w-modal__footer">
              <button className="att-btn" onClick={() => setDeleteWorker(null)}>Cancel</button>
              <button className="att-btn att-btn--absent" style={{ background: '#dc2626', color: '#fff' }} onClick={handleDeleteWorker}>
                <i className="bi bi-trash-fill me-1" /> Delete Permanently
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* ── PRINTABLE PAYSLIP MODAL ─────────────────────────────────────────── */}
      {payslipWorker && createPortal(
        <div className="w-modal-overlay" onClick={() => setPayslipWorker(null)}>
          <div className="w-modal" style={{ maxWidth: 580 }} onClick={e => e.stopPropagation()}>
            <div className="w-modal__header">
              <h3 className="w-modal__title">
                <img src="./images/logo.png" alt="Logo" style={{ height: 24, width: 'auto' }} /> Sri Natchiyar Bikes — Worker Payslip
              </h3>
              <button className="invoice-btn invoice-btn--close" onClick={() => setPayslipWorker(null)} aria-label="Close">
                <i className="bi bi-x-lg" />
              </button>
            </div>

            <div className="w-modal__body">
              <div className="payslip-box">
                <div className="payslip-head">
                  <h2 className="payslip-title">SRI NATCHIYAR BIKES</h2>
                  <p style={{ margin: '2px 0', fontSize: '0.82rem', color: '#64748b' }}>Salary Voucher / Payslip Statement ({selectedMonth})</p>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 16 }}>
                  <div>
                    <span style={{ fontSize: '0.78rem', color: '#64748b' }}>Worker Name:</span>
                    <div style={{ fontWeight: 800, color: '#0f172a' }}>{payslipWorker.name}</div>
                  </div>
                  <div>
                    <span style={{ fontSize: '0.78rem', color: '#64748b' }}>Role / Designation:</span>
                    <div style={{ fontWeight: 800, color: '#0f172a' }}>{payslipWorker.role}</div>
                  </div>
                </div>

                {(() => {
                  const stats = getWorkerMonthStats(payslipWorker.id)
                  const baseSal = Number(payslipWorker.baseSalary) || 0
                  const battaRate = Number(payslipWorker.dailyBatta) || 0
                  const advAmount = Number(payslipWorker.advanceAmount) || 0
                  const dailyRate = payslipWorker.salaryType === 'monthly' ? baseSal / 30 : baseSal / 7
                  const earnedSalary = stats.effectiveDays * dailyRate
                  const totalBatta = stats.presentDays * battaRate
                  const grossTotal = earnedSalary + totalBatta
                  const netPayable = Math.max(0, grossTotal - advAmount)

                  return (
                    <>
                      <div className="payslip-row">
                        <span>Base Salary ({payslipWorker.salaryType}):</span>
                        <strong>₹ {baseSal.toLocaleString()}</strong>
                      </div>
                      <div className="payslip-row">
                        <span>Attended Days:</span>
                        <strong>{stats.presentDays} Days Present (Half: {stats.halfDays}, Leave: {stats.absentDays})</strong>
                      </div>
                      <div className="payslip-row">
                        <span>Earned Salary:</span>
                        <strong>₹ {Math.round(earnedSalary).toLocaleString()}</strong>
                      </div>
                      <div className="payslip-row">
                        <span>Total Daily Batta:</span>
                        <strong>+ ₹ {totalBatta.toLocaleString()}</strong>
                      </div>
                      <div className="payslip-row">
                        <span>Advance Amount Deduction:</span>
                        <strong style={{ color: '#b91c1c' }}>- ₹ {advAmount.toLocaleString()}</strong>
                      </div>

                      <div className="payslip-total">
                        <span>Net Payable Salary:</span>
                        <span>₹ {Math.round(netPayable).toLocaleString()}</span>
                      </div>
                    </>
                  )
                })()}

                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 40, paddingTop: 10 }}>
                  <div style={{ textAlign: 'center', fontSize: '0.78rem', fontWeight: 800, borderTop: '1px solid #0f172a', width: 140, paddingTop: 4 }}>
                    Worker Signature
                  </div>
                  <div style={{ textAlign: 'center', fontSize: '0.78rem', fontWeight: 800, borderTop: '1px solid #0f172a', width: 180, paddingTop: 4 }}>
                    For Sri Natchiyar Bikes
                  </div>
                </div>
              </div>
            </div>

            <div className="w-modal__footer">
              <button className="btn-primary-blue" onClick={() => window.print()}>
                <i className="bi bi-printer-fill" /> Print Payslip
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* ── REASON ENTRY MODAL ──────────────────────────────────────────────── */}
      {reasonModal && createPortal(
        <div className="w-modal-overlay" onClick={() => setReasonModal(null)}>
          <div className="w-modal" style={{ maxWidth: 480 }} onClick={e => e.stopPropagation()}>
            <div className="w-modal__header">
              <h3 className="w-modal__title">
                <i className={`bi ${reasonModal.status === 'absent' ? 'bi-x-circle-fill' : reasonModal.status === 'permission' ? 'bi-clock-history' : 'bi-circle-half'}`} />
                Reason for {reasonModal.status === 'absent' ? 'Absent / Leave' : reasonModal.status === 'permission' ? 'Permission' : 'Half Day'}
              </h3>
              <button className="invoice-btn invoice-btn--close" onClick={() => setReasonModal(null)} aria-label="Close">
                <i className="bi bi-x-lg" />
              </button>
            </div>

            <div className="w-modal__body">
              <div style={{ marginBottom: 14 }}>
                <span style={{ fontSize: '0.7rem', color: '#64748b', textTransform: 'uppercase', fontWeight: 700 }}>Worker Name:</span>
                <div style={{ fontSize: '1.05rem', fontWeight: 800, color: '#0f172a' }}>{reasonModal.workerName}</div>
                <div style={{ fontSize: '0.8rem', color: '#64748b', fontWeight: 600 }}>Date: {reasonModal.date}</div>
              </div>

              {/* Quick Reason Presets */}
              <div style={{ marginBottom: 14 }}>
                <label className="w-form-label" style={{ marginBottom: 6, display: 'block' }}>Quick Reason Presets:</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {(reasonModal.status === 'permission'
                    ? ['2 Hours Permission', 'Personal Work', 'Doctor Visit', 'Bank Work', 'Emergency']
                    : ['Sick Leave', 'Doctor Appointment', 'Family Function', 'Out of Station', 'Personal Work', 'Emergency']
                  ).map(chip => (
                    <button
                      key={chip}
                      type="button"
                      className={`reason-chip ${reasonModal.reason === chip ? 'reason-chip--selected' : ''}`}
                      onClick={() => setReasonModal({ ...reasonModal, reason: chip })}
                    >
                      {chip}
                    </button>
                  ))}
                </div>
              </div>

              {/* Custom Reason Message Input */}
              <div className="w-form-group">
                <label className="w-form-label">Enter Reason Message / Remarks</label>
                <textarea
                  rows={3}
                  className="w-form-input"
                  style={{ resize: 'vertical' }}
                  placeholder={`Enter reason message for ${reasonModal.status}...`}
                  value={reasonModal.reason}
                  onChange={e => setReasonModal({ ...reasonModal, reason: e.target.value })}
                  autoFocus
                />
              </div>
            </div>

            <div className="w-modal__footer">
              <button
                className="att-btn"
                onClick={() => {
                  handleMarkAttendance(reasonModal.workerId, reasonModal.status, '')
                  setReasonModal(null)
                }}
              >
                Skip Reason
              </button>
              <button
                className="yard-drawer__submit"
                style={{ width: 'auto', padding: '9px 18px', margin: 0, borderRadius: 3 }}
                onClick={() => {
                  handleMarkAttendance(reasonModal.workerId, reasonModal.status, reasonModal.reason)
                  setReasonModal(null)
                }}
              >
                <i className="bi bi-check-lg" /> Save Reason & Mark
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Floating Toast */}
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
