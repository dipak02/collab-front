import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import api, { setAccessToken } from '../lib/api'

const AuthContext = createContext(null)
const AUTH_SESSION_MARKER = 'collab-auth-session'
const AUTH_SESSION_DURATION_MS = 7 * 24 * 60 * 60 * 1000

function clearAuthSession() {
  setAccessToken(null)
  localStorage.removeItem(AUTH_SESSION_MARKER)
}

function hasValidAuthSession() {
  const expiresAt = Number(localStorage.getItem(AUTH_SESSION_MARKER))
  if (!expiresAt || expiresAt <= Date.now()) {
    clearAuthSession()
    return false
  }
  return true
}

function isPasswordChangeOnlyToken(token) {
  try {
    const encoded = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
    const payload = JSON.parse(atob(encoded.padEnd(Math.ceil(encoded.length / 4) * 4, '=')))
    return payload.password_change_only === true
  } catch {
    return false
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const logout = useCallback(async () => {
    try { await api.post('/auth/logout/') } catch { /* local state still needs to clear */ }
    clearAuthSession()
    setUser(null)
  }, [])

  useEffect(() => {
    const expired = () => { clearAuthSession(); setUser(null) }
    window.addEventListener('auth:expired', expired)
    // The refresh cookie is HttpOnly, so the browser cannot inspect it directly.
    // This marker avoids an anonymous refresh request on every logged-out page load
    // and expires alongside the server's seven-day refresh cookie.
    if (!hasValidAuthSession()) {
      setLoading(false)
      return () => window.removeEventListener('auth:expired', expired)
    }
    api.get('/auth/me/')
      .then(({ data }) => setUser(data))
      .catch((error) => {
        if (error.response?.status === 401) {
          clearAuthSession()
        }
      })
      .finally(() => setLoading(false))
    return () => window.removeEventListener('auth:expired', expired)
  }, [])

  const login = async (credentials) => {
    const { data: response } = await api.post('/auth/login/', credentials)
    let payload = response
    for (let depth = 0; depth < 4 && payload && typeof payload === 'object' && !payload.access; depth += 1) {
      payload = payload.data
    }
    if (!payload?.access) throw new Error('The sign-in response did not include an access token.')
    setAccessToken(payload.access)
    if (payload.password_change_required || isPasswordChangeOnlyToken(payload.access)) {
      localStorage.removeItem(AUTH_SESSION_MARKER)
      setUser(null)
      return { password_change_required: true }
    }
    localStorage.setItem(AUTH_SESSION_MARKER, String(Date.now() + AUTH_SESSION_DURATION_MS))
    const profile = await api.get('/auth/me/')
    setUser(profile.data)
    return profile.data
  }
  const register = (values) => api.post('/auth/register/', values)
  const value = useMemo(() => ({ user, loading, login, register, logout, setUser }), [user, loading, logout])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth must be used inside AuthProvider')
  return value
}
