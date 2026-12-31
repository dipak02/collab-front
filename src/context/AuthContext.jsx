import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import api, {
  clearApiCache,
  ensureValidAccessToken,
  getRefreshToken,
  parseJwtPayload,
  setAccessToken,
  setRefreshToken,
} from '../lib/api'

const AuthContext = createContext(null)
const AUTH_SESSION_MARKER = 'collab-auth-session'
const AUTH_EXPIRED_NOTICE = 'sahacollab:session-expired-notice'
const AUTH_SESSION_DURATION_MS = 7 * 24 * 60 * 60 * 1000

function clearAuthSession() {
  clearApiCache()
  setAccessToken(null)
  setRefreshToken(null)
  try {
    localStorage.removeItem(AUTH_SESSION_MARKER)
  } catch {
    /* ignore storage errors */
  }
}

function hasValidAuthSession() {
  let expiresAt = 0
  try {
    expiresAt = Number(localStorage.getItem(AUTH_SESSION_MARKER))
  } catch {
    expiresAt = 0
  }
  if (!expiresAt || expiresAt <= Date.now()) {
    if (expiresAt && expiresAt <= Date.now()) {
      try {
        sessionStorage.setItem(AUTH_EXPIRED_NOTICE, '1')
      } catch {
        /* the login page still loads */
      }
    }
    clearAuthSession()
    return false
  }
  return true
}

function isPasswordChangeOnlyToken(token) {
  const payload = parseJwtPayload(token)
  return payload?.password_change_only === true
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  const logout = useCallback(async () => {
    const refresh = getRefreshToken()
    clearAuthSession()
    setUser(null)
    try {
      await api.post('/auth/logout/', refresh ? { refresh } : {}, { skipAuth: true })
    } catch {
      /* local state is already cleared */
    }
  }, [])

  useEffect(() => {
    let active = true
    const expired = () => {
      clearAuthSession()
      setUser(null)
    }
    const onStorage = (event) => {
      if (event.key === AUTH_SESSION_MARKER && !event.newValue) {
        setAccessToken(null)
        setRefreshToken(null)
        setUser(null)
      }
    }
    window.addEventListener('auth:expired', expired)
    window.addEventListener('storage', onStorage)

    const restore = async () => {
      if (!hasValidAuthSession()) {
        if (active) setLoading(false)
        return
      }
      try {
        const token = await ensureValidAccessToken()
        if (!token) {
          clearAuthSession()
          if (active) setUser(null)
          return
        }
        const { data } = await api.get('/auth/me/')
        if (active) setUser(data)
      } catch (error) {
        if (error.response?.status === 401 || error.response?.status === 403) {
          clearAuthSession()
          if (active) setUser(null)
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    restore()
    return () => {
      active = false
      window.removeEventListener('auth:expired', expired)
      window.removeEventListener('storage', onStorage)
    }
  }, [])

  const login = async (credentials) => {
    const { data: response } = await api.post('/auth/login/', credentials, { skipAuth: true })
    let payload = response
    for (let depth = 0; depth < 4 && payload && typeof payload === 'object' && !payload.access; depth += 1) {
      payload = payload.data
    }
    if (!payload?.access) throw new Error('The sign-in response did not include an access token.')
    clearApiCache()
    setAccessToken(payload.access)
    if (payload.password_change_required || isPasswordChangeOnlyToken(payload.access)) {
      setRefreshToken(null)
      try {
        localStorage.removeItem(AUTH_SESSION_MARKER)
      } catch {
        /* ignore */
      }
      setUser(null)
      return { password_change_required: true }
    }
    setRefreshToken(payload.refresh || null)
    try {
      sessionStorage.removeItem(AUTH_EXPIRED_NOTICE)
      localStorage.setItem(AUTH_SESSION_MARKER, String(Date.now() + AUTH_SESSION_DURATION_MS))
    } catch {
      /* optional notice only */
    }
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
