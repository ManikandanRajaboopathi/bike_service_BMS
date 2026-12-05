import { useState } from 'react'
import { api } from '../api/client'
import './Login.css'

interface LoginProps {
  onLogin: () => void
}

export default function Login({ onLogin }: LoginProps) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      const response = await api.login(username.trim(), password)
      if (response.success) {
        onLogin()
      } else {
        setError(response.error || 'Invalid username or password. Please try again.')
      }
    } catch (err) {
      console.error('[Login] Error:', err)
      setError('An error occurred. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="login-wrapper">

      {/* Left Panel — Full image */}
      <div className="login-left">
        <img
          src="./images/login-left.jpg"
          alt="Second Hand Bike"
          className="login-left__image"
        />
      </div>

      {/* Right Panel (Login Form) */}
      <div className="login-right d-flex align-items-center justify-content-center">
        <div className="login-card">

          {/* Logo */}
          <div className="text-center mb-4">
            <div className="login-logo-wrap">
              <img
                src="./images/logo.png"
                alt="Logo"
                className="login-logo-img"
              />
            </div>
            <h2 className="login-title mt-3">Welcome back</h2>
            <p className="login-subtitle">Sign in to your account</p>
          </div>

          {/* Error Alert */}
          {error && (
            <div
              className="alert alert-danger d-flex align-items-center py-2 px-3 mb-3"
              role="alert"
            >
              <i className="bi bi-exclamation-triangle-fill me-2 flex-shrink-0"></i>
              <small>{error}</small>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} noValidate>

            {/* Username */}
            <div className="mb-3">
              <label htmlFor="login-username" className="form-label login-label">
                Username
              </label>
              <div className="input-group login-input-group">
                <span className="input-group-text login-input-icon">
                  <i className="bi bi-person"></i>
                </span>
                <input
                  id="login-username"
                  type="text"
                  className="form-control login-input"
                  placeholder="Enter your username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  autoComplete="username"
                  required
                />
              </div>
            </div>

            {/* Password */}
            <div className="mb-4">
              <label htmlFor="login-password" className="form-label login-label">
                Password
              </label>
              <div className="input-group login-input-group">
                <span className="input-group-text login-input-icon">
                  <i className="bi bi-lock"></i>
                </span>
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  className="form-control login-input"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  required
                />
                <button
                  type="button"
                  className="input-group-text login-input-icon login-eye-btn"
                  onClick={() => setShowPassword(!showPassword)}
                  tabIndex={-1}
                  aria-label="Toggle password visibility"
                >
                  <i className={`bi ${showPassword ? 'bi-eye-slash' : 'bi-eye'}`}></i>
                </button>
              </div>
            </div>

            {/* Submit — Red button */}
            <button
              id="login-submit-btn"
              type="submit"
              className="btn login-btn w-100"
              disabled={loading || !username || !password}
            >
              {loading ? (
                <>
                  <span
                    className="spinner-border spinner-border-sm me-2"
                    role="status"
                    aria-hidden="true"
                  ></span>
                  Signing in…
                </>
              ) : (
                <>
                  <i className="bi bi-box-arrow-in-right me-2"></i>
                  Sign In
                </>
              )}
            </button>
          </form>

          {/* Footer hint */}
          <div className="text-center mt-4">
            <small className="login-hint">
              <i className="bi bi-info-circle me-1"></i>
              Contact your administrator if you forgot your credentials.
            </small>
          </div>
        </div>
      </div>
    </div>
  )
}