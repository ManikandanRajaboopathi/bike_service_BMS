import { useState } from 'react'
import { api } from '../../api/client'
import type { PageKey } from './Sidebar'
import './Layout.css'

// Page display names
const PAGE_LABELS: Record<PageKey, string> = {
  dashboard: 'Dashboard',
  bikes: 'Bikes',
  sales: 'Sales',
  workers: 'Staff',
  expenses: 'Expenses',
  'profit-loss': 'Profit & Loss Statement',
  yard: 'Yard Details / Yard',
  'without-yard': 'Yard Details / Without Yard',
  'bike-purchase': 'Yard Details / Bike Purchase',
  'all-bikes-list': 'Yard Details / All Bike List',
}

interface TopbarProps {
  activePage: PageKey
  onLogout: () => void
}

export default function Topbar({ activePage, onLogout }: TopbarProps) {
  const [searchValue, setSearchValue] = useState('')

  const handleLogout = async () => {
    try {
      await api.logout()
    } catch (err) {
      console.error('[Topbar] Logout error:', err)
    }
    onLogout()
  }

  return (
    <header className="topbar">

      {/* Left — breadcrumb */}
      <div className="topbar__left">
        <span className="topbar__breadcrumb-home">
          <i className="bi bi-house-door"></i>
        </span>
        <span className="topbar__breadcrumb-sep">/</span>
        <span className="topbar__breadcrumb-page">{PAGE_LABELS[activePage]}</span>
      </div>

      {/* Right — search + logout */}
      <div className="topbar__right">

        {/* Search */}
        <div className="topbar__search">
          <i className="bi bi-search topbar__search-icon"></i>
          <input
            id="topbar-search"
            type="text"
            className="topbar__search-input"
            placeholder="Search…"
            value={searchValue}
            onChange={(e) => setSearchValue(e.target.value)}
          />
          {searchValue && (
            <button
              className="topbar__search-clear"
              onClick={() => setSearchValue('')}
              aria-label="Clear search"
            >
              <i className="bi bi-x"></i>
            </button>
          )}
        </div>

        {/* User chip */}
        <div className="topbar__user">
          <div className="topbar__avatar">
            <i className="bi bi-person-fill"></i>
          </div>
          <span className="topbar__username d-none d-sm-inline">
            admin
          </span>
        </div>

        {/* Logout */}
        <button
          id="topbar-logout-btn"
          className="topbar__logout"
          onClick={handleLogout}
          title="Logout"
        >
          <i className="bi bi-box-arrow-right"></i>
          <span className="d-none d-sm-inline ms-1">Logout</span>
        </button>
      </div>
    </header>
  )
}
