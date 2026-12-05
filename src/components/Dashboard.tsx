import { AUTH_CONFIG } from '../config/auth.config'

interface DashboardProps {
  onLogout: () => void
}

export default function Dashboard({ onLogout }: DashboardProps) {
  return (
    <div className="d-flex flex-column" style={{ height: '100vh', background: '#0f172a' }}>
      {/* Navbar */}
      <nav
        className="navbar px-4 py-3 d-flex justify-content-between align-items-center"
        style={{ background: '#1e293b', borderBottom: '1px solid #334155' }}
      >
        <span className="d-flex align-items-center gap-2 fw-bold text-white">
          <i className="bi bi-bicycle fs-5 text-indigo"></i>
          <span style={{ color: '#a5b4fc' }}>SecondHandBike</span>
          <span className="text-white ms-1">Management</span>
        </span>

        <div className="d-flex align-items-center gap-3">
          <span className="badge text-bg-secondary px-3 py-2">
            <i className="bi bi-person-circle me-1"></i>
            {AUTH_CONFIG.username}
          </span>
          <button
            id="logout-btn"
            className="btn btn-sm"
            style={{
              background: 'rgba(239,68,68,0.15)',
              border: '1px solid rgba(239,68,68,0.3)',
              color: '#f87171'
            }}
            onClick={onLogout}
          >
            <i className="bi bi-box-arrow-right me-1"></i>
            Logout
          </button>
        </div>
      </nav>

      {/* Main placeholder */}
      <main className="flex-grow-1 d-flex align-items-center justify-content-center">
        <div className="text-center">
          <div
            className="mb-4 d-inline-flex align-items-center justify-content-center rounded-4"
            style={{
              width: 80,
              height: 80,
              background: 'linear-gradient(135deg,#6366f1,#4f46e5)',
              fontSize: '2.2rem',
              color: '#fff',
              boxShadow: '0 8px 32px rgba(99,102,241,.4)'
            }}
          >
            <i className="bi bi-bicycle"></i>
          </div>
          <h2 className="fw-bold mb-2" style={{ color: '#f1f5f9', fontSize: '1.8rem' }}>
            Login Successful!
          </h2>
          <p style={{ color: '#94a3b8' }}>
            Welcome, <strong style={{ color: '#a5b4fc' }}>{AUTH_CONFIG.username}</strong>.
            Your dashboard is ready.
          </p>
          <span
            className="badge px-3 py-2 mt-3"
            style={{ background: 'rgba(52,211,153,.15)', color: '#34d399', border: '1px solid rgba(52,211,153,.3)' }}
          >
            <i className="bi bi-check-circle me-1"></i>
            Authenticated
          </span>
        </div>
      </main>
    </div>
  )
}
