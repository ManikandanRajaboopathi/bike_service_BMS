import { useState, useEffect, useCallback } from 'react'
import Sidebar, { type PageKey } from './Sidebar'
import Topbar from './Topbar'
import './Layout.css'
import { type Bike, type BikeFormData } from '../../types'
import { api } from '../../api/client'

// ─── Pages ───────────────────────────────────────────────────────────────────
import DashboardPage from '../../pages/DashboardPage'
import BikesPage from '../../pages/BikesPage'
import SalesPage from '../../pages/SalesPage'
import WorkersPage from '../../pages/WorkersPage'
import ExpensesPage from '../../pages/ExpensesPage'
import ProfitLossPage from '../../pages/ProfitLossPage'
import YardPage from '../../pages/YardPage'
import WithoutYardPage from '../../pages/WithoutYardPage'
import AllBikesPage from '../../pages/AllBikesPage'
import AddBikePage from '../../pages/AddBikePage'

interface LayoutProps {
  onLogout: () => void
}

export default function Layout({ onLogout }: LayoutProps) {
  const [activePage, setActivePage] = useState<PageKey>(() => {
    if (typeof window === 'undefined') return 'dashboard'
    const saved = localStorage.getItem('activePage') as PageKey | null
    return saved || 'dashboard'
  })
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)

  // ── Bikes state – loaded from API, stays in sync via re-fetch ──────────
  const [bikes, setBikes] = useState<Bike[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Load bikes from API
  const refreshBikes = useCallback(async () => {
    try {
      setLoading(true)
      setError(null)
      const response = await api.getBikes()
      if (response.success && response.data) {
        setBikes(response.data)
      } else {
        setError(response.error || 'Failed to load bikes')
      }
    } catch (err) {
      console.error('[Layout] getBikes failed:', err)
      setError('Failed to load bikes')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    refreshBikes()
  }, [refreshBikes])

  const handleNavigate = (page: PageKey) => {
    try {
      localStorage.setItem('activePage', page)
    } catch (e) {
      // ignore
    }
    // Always refresh bikes when navigating to ensure latest calculated expenses & status
    refreshBikes()
    setActivePage(page)
    setMobileOpen(false)
  }

  // Called by AddBikePage when a bike is saved
  const handleAddBike = async (data: BikeFormData) => {
    try {
      // 1. Write to DB
      const createResponse = await api.createBike(data)
      if (!createResponse.success) {
        throw new Error(createResponse.error || 'Failed to create bike')
      }
      // 2. Re-fetch entire list so state is 100% in sync with DB
      const freshResponse = await api.getBikes()
      if (freshResponse.success && freshResponse.data) {
        // 3. Update state with fresh list (bike is now included)
        setBikes(freshResponse.data)
      }
    } catch (err) {
      console.error('[Layout] handleAddBike failed:', err)
      // Fallback for browser testing or API failure
      const fallbackBike: Bike = {
        id: Date.now(),
        ...data,
      }
      setBikes(prev => [fallbackBike, ...prev])
    }
    // 4. Navigate AFTER state is updated — BikesPage will receive fresh bikes via props
    if (activePage !== 'bikes' && activePage !== 'bike-purchase') {
      setActivePage('bikes')
    }
  }

  // Called by BikesPage edit drawer
  const handleUpdateBike = async (updated: Bike) => {
    try {
      const updateResponse = await api.updateBike(updated)
      if (!updateResponse.success) {
        throw new Error(updateResponse.error || 'Failed to update bike')
      }
      const freshResponse = await api.getBikes()
      if (freshResponse.success && freshResponse.data) {
        setBikes(freshResponse.data)
      }
    } catch (err) {
      console.error('[Layout] handleUpdateBike failed:', err)
      setBikes(prev => prev.map(b => b.id === updated.id ? updated : b))
    }
  }

  // Called by BikesPage delete confirm
  const handleDeleteBike = async (id: number) => {
    try {
      const deleteResponse = await api.deleteBike(id)
      if (!deleteResponse.success) {
        throw new Error(deleteResponse.error || 'Failed to delete bike')
      }
      const freshResponse = await api.getBikes()
      if (freshResponse.success && freshResponse.data) {
        setBikes(freshResponse.data)
      }
    } catch (err) {
      console.error('[Layout] handleDeleteBike failed:', err)
      setBikes(prev => prev.filter(b => b.id !== id))
    }
  }

  // ── Render active page ────────────────────────────────────────────────────
  const renderPage = () => {
    switch (activePage) {
      case 'dashboard': return <DashboardPage bikes={bikes} onNavigate={handleNavigate} />
      case 'bikes': return <BikesPage bikes={bikes} onAdd={handleAddBike} onUpdate={handleUpdateBike} onDelete={handleDeleteBike} />
      case 'bike-purchase': return (
        <AddBikePage
          onBack={() => handleNavigate('bikes')}
          onSave={async (data) => {
            await handleAddBike(data)
            handleNavigate('bikes')
          }}
        />
      )
      case 'sales': return <SalesPage bikes={bikes} />
      case 'workers': return <WorkersPage />
      case 'expenses': return <ExpensesPage />
      case 'profit-loss': return <ProfitLossPage bikes={bikes} />
      case 'yard': return <YardPage onAddBike={handleAddBike} onNavigate={handleNavigate} />
      case 'without-yard': return <WithoutYardPage bikes={bikes} onAdd={handleAddBike} onUpdate={handleUpdateBike} onDelete={handleDeleteBike} />
      case 'all-bikes-list': return <AllBikesPage bikes={bikes} onUpdate={handleUpdateBike} onDelete={handleDeleteBike} />
      default: return <DashboardPage bikes={bikes} onNavigate={handleNavigate} />
    }
  }

  return (
    <div className={`app-layout ${collapsed ? 'app-layout--collapsed' : ''}`}>

      {/* Mobile overlay */}
      {mobileOpen && (
        <div className="sidebar-overlay" onClick={() => setMobileOpen(false)} />
      )}

      {/* Sidebar */}
      <div className={`sidebar-wrap ${mobileOpen ? 'sidebar-wrap--open' : ''}`}>
        <Sidebar
          activePage={activePage}
          onNavigate={handleNavigate}
          collapsed={collapsed}
          onToggle={() => setCollapsed(!collapsed)}
        />
      </div>

      {/* Main */}
      <div className="app-main">
        <button
          id="mobile-menu-btn"
          className="mobile-menu-btn d-lg-none"
          onClick={() => setMobileOpen(!mobileOpen)}
          aria-label="Open menu"
        >
          <i className="bi bi-list"></i>
        </button>

        <Topbar activePage={activePage} onLogout={onLogout} />

        <main className="page-content">
          {loading && <div className="text-center p-4">Loading...</div>}
          {error && <div className="alert alert-danger m-3">{error}</div>}
          {renderPage()}
        </main>
      </div>
    </div>
  )
}
