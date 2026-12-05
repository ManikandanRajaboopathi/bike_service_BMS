import { useState } from 'react'
import BackupModal from '../BackupModal/BackupModal'
import './Layout.css'

// ─── Types ────────────────────────────────────────────────────────────────────
export type PageKey =
  | 'dashboard'
  | 'bikes'
  | 'sales'
  | 'workers'
  | 'expenses'
  | 'profit-loss'
  | 'yard'
  | 'without-yard'
  | 'bike-purchase'
  | 'all-bikes-list'

// ─── Menu config ─────────────────────────────────────────────────────────────
interface SubMenuItem {
  key: PageKey
  label: string
  icon: string
}

interface MenuItem {
  key: PageKey | 'yard-details'   // parent key (non-navigable) or page key
  label: string
  icon: string
  children?: SubMenuItem[]        // if present → accordion group
}

const MENU_ITEMS: MenuItem[] = [
  { key: 'dashboard', label: 'Dashboard', icon: 'bi-grid-1x2' },
  { key: 'bikes', label: 'Stock', icon: 'bi-bicycle' },
  { key: 'sales', label: 'Sales', icon: 'bi-receipt' },
  { key: 'workers', label: 'Staff', icon: 'bi-people' },
  { key: 'expenses', label: 'Expenses', icon: 'bi-wallet2' },
  { key: 'profit-loss', label: 'Profit & Loss', icon: 'bi-graph-up-arrow' },
  {
    key: 'yard-details',
    label: 'Yard Details',
    icon: 'bi-building',
    children: [
      { key: 'yard', label: 'Yards - Repo Vehicles', icon: 'bi-geo-alt' },
      { key: 'without-yard', label: 'Direct Customer Vehicles', icon: 'bi-geo-alt-fill' },
      { key: 'all-bikes-list', label: 'All Bike List', icon: 'bi-list-stars' },
    ]
  },
]

// ─── Props ────────────────────────────────────────────────────────────────────
interface SidebarProps {
  activePage: PageKey
  onNavigate: (page: PageKey) => void
  collapsed: boolean
  onToggle: () => void
}

// ─── Helper — is any child of a group active? ─────────────────────────────────
function isGroupActive(children: SubMenuItem[], activePage: PageKey): boolean {
  return children.some((c) => c.key === activePage)
}

// ─── Component ────────────────────────────────────────────────────────────────
export default function Sidebar({ activePage, onNavigate, collapsed, onToggle }: SidebarProps) {
  const [backupModalOpen, setBackupModalOpen] = useState(false)
  // Track which accordion groups are open (by parent key)
  const [openGroups, setOpenGroups] = useState<Set<string>>(() => {
    // Auto-open the group whose child is currently active
    const initial = new Set<string>()
    MENU_ITEMS.forEach((item) => {
      if (item.children && isGroupActive(item.children, activePage)) {
        initial.add(item.key)
      }
    })
    return initial
  })

  const toggleGroup = (key: string) => {
    setOpenGroups((prev) => {
      const next = new Set(prev)
      next.has(key) ? next.delete(key) : next.add(key)
      return next
    })
  }

  return (
    <aside className={`sidebar ${collapsed ? 'sidebar--collapsed' : ''}`}>

      {/* ── Header ── */}
      <div className="sidebar__header">
        {!collapsed && (
          <div className="sidebar__brand">
            <img src="./images/logo.png" alt="Sri Natchiyar Bikes Logo" className="sidebar__logo" />
            <span className="sidebar__brand-name">Sri Natchiyar Bikes</span>
          </div>
        )}
        {collapsed && (
          <img src="./images/logo.png" alt="Sri Natchiyar Bikes Logo" className="sidebar__logo sidebar__logo--center" />
        )}
        <button
          id="sidebar-toggle-btn"
          className="sidebar__toggle"
          onClick={onToggle}
          aria-label="Toggle sidebar"
        >
          <i className={`bi ${collapsed ? 'bi-layout-sidebar' : 'bi-layout-sidebar-reverse'}`}></i>
        </button>
      </div>

      {/* ── Section label ── */}
      {!collapsed && <p className="sidebar__section-label">MAIN MENU</p>}

      {/* ── Nav ── */}
      <nav className="sidebar__nav">
        {MENU_ITEMS.map((item) => {

          // ── Parent with submenus (accordion) ──
          if (item.children) {
            const isOpen = openGroups.has(item.key)
            const groupActive = isGroupActive(item.children, activePage)

            return (
              <div key={item.key} className="sidebar__group">
                {/* Group header button */}
                <button
                  id={`nav-${item.key}`}
                  className={`sidebar__item sidebar__item--group ${groupActive ? 'sidebar__item--active' : ''}`}
                  onClick={() => collapsed ? undefined : toggleGroup(item.key)}
                  title={collapsed ? item.label : undefined}
                >
                  <i className={`bi ${item.icon} sidebar__item-icon`}></i>
                  {!collapsed && (
                    <>
                      <span className="sidebar__item-label">{item.label}</span>
                      <i className={`bi sidebar__chevron ${isOpen ? 'bi-chevron-up' : 'bi-chevron-down'}`}></i>
                    </>
                  )}
                </button>

                {/* Submenu — only shown when expanded and not collapsed */}
                {!collapsed && isOpen && (
                  <div className="sidebar__submenu">
                    {item.children.map((child) => (
                      <button
                        key={child.key}
                        id={`nav-${child.key}`}
                        className={`sidebar__subitem ${activePage === child.key ? 'sidebar__subitem--active' : ''}`}
                        onClick={() => onNavigate(child.key)}
                      >
                        <i className={`bi ${child.icon} sidebar__subitem-icon`}></i>
                        <span>{child.label}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )
          }

          // ── Regular menu item ──
          return (
            <button
              key={item.key}
              id={`nav-${item.key}`}
              className={`sidebar__item ${activePage === item.key ? 'sidebar__item--active' : ''}`}
              onClick={() => onNavigate(item.key as PageKey)}
              title={collapsed ? item.label : undefined}
            >
              <i className={`bi ${item.icon} sidebar__item-icon`}></i>
              {!collapsed && <span className="sidebar__item-label">{item.label}</span>}
              {!collapsed && activePage === item.key && (
                <span className="sidebar__item-dot"></span>
              )}
            </button>
          )
        })}
      </nav>

      {/* ── Footer ── */}
      <div className="sidebar__footer">
        <button
          id="nav-backup-btn"
          className="sidebar__item"
          style={{ width: '100%', marginBottom: 6 }}
          onClick={() => setBackupModalOpen(true)}
          title={collapsed ? 'Backup Data' : undefined}
        >
          <i className="bi bi-database-gear sidebar__item-icon"></i>
          {!collapsed && <span className="sidebar__item-label">Backup Data</span>}
        </button>

        {!collapsed && <span className="sidebar__version">v1.0.0</span>}
      </div>

      <BackupModal isOpen={backupModalOpen} onClose={() => setBackupModalOpen(false)} />
    </aside>
  )
}
