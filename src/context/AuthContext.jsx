import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import api, { setAccessToken } from '../lib/api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const logout = useCallback(async () => {
    try { await api.post('/auth/logout/') } catch { /* local state still needs to clear */ }
    setAccessToken(null)
    setUser(null)
  }, [])

  useEffect(() => {
    const expired = () => { setAccessToken(null); setUser(null) }
    window.addEventListener('auth:expired', expired)
    api.post('/auth/refresh/').then(({ data }) => {
      setAccessToken(data.data.access)
      return api.get('/auth/me/')
    }).then(({ data }) => setUser(data)).catch(() => {}).finally(() => setLoading(false))
    return () => window.removeEventListener('auth:expired', expired)
  }, [])

  const login = async (credentials) => {
    const { data } = await api.post('/auth/login/', credentials)
    setAccessToken(data.data.access)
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
