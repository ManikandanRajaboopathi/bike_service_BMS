import { useState, useEffect } from 'react'
import { api, isElectron } from './api/client'
import Login from './components/Login'
import Layout from './components/Layout/Layout'

export default function App() {
  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false
    // In Electron, use localStorage; in Web, we'll check session on mount
    return isElectron ? localStorage.getItem('isLoggedIn') === 'true' : false
  })
  const [checkingAuth, setCheckingAuth] = useState(!isElectron)

  const handleLogin = () => {
    if (isElectron) {
      localStorage.setItem('isLoggedIn', 'true')
    }
    setIsLoggedIn(true)
  }

  const handleLogout = () => {
    if (isElectron) {
      localStorage.removeItem('isLoggedIn')
    }
    setIsLoggedIn(false)
  }

  // Check session on mount in web mode
  useEffect(() => {
    if (!isElectron) {
      const checkSession = async () => {
        try {
          const response = await api.getMe()
          if (response.success) {
            setIsLoggedIn(true)
          }
        } catch {
          // Session invalid or not logged in
        } finally {
          setCheckingAuth(false)
        }
      }
      checkSession()
    }
  }, [])

  if (checkingAuth) {
    return (
      <div className="d-flex align-items-center justify-content-center vh-100">
        <div className="spinner-border text-primary" role="status">
          <span className="visually-hidden">Loading...</span>
        </div>
      </div>
    )
  }

  return isLoggedIn ? (
    <Layout onLogout={handleLogout} />
  ) : (
    <Login onLogin={handleLogin} />
  )
}