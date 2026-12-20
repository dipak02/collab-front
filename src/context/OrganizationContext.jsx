import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import api, { setCurrentOrganization } from '../lib/api'
import { useAuth } from './AuthContext'

const OrganizationContext = createContext(null)

export function OrganizationProvider({ children }) {
  const { user } = useAuth()
  const [organizations, setOrganizations] = useState([])
  const [current, setCurrent] = useState(null)
  const [loading, setLoading] = useState(false)
  const refresh = useCallback(async () => {
    if (!user) { setOrganizations([]); setCurrent(null); setCurrentOrganization(null); return }
    setLoading(true)
    try {
      const { data } = await api.get('/organizations/')
      const items = data.data || []
      setOrganizations(items)
      const selected = items.find((item) => item.id === localStorage.getItem('currentOrganizationId')) || items[0] || null
      setCurrent(selected)
      setCurrentOrganization(selected?.id || null)
      if (selected) localStorage.setItem('currentOrganizationId', selected.id)
    } finally { setLoading(false) }
  }, [user])
  useEffect(() => { refresh() }, [refresh])
  const switchOrganization = (id) => {
    const selected = organizations.find((org) => org.id === id)
    if (!selected) return
    setCurrent(selected)
    setCurrentOrganization(selected.id)
    localStorage.setItem('currentOrganizationId', selected.id)
  }
  const value = useMemo(() => ({ organizations, current, loading, refresh, switchOrganization }), [organizations, current, loading, refresh])
  return <OrganizationContext.Provider value={value}>{children}</OrganizationContext.Provider>
}

export function useOrganization() {
  const value = useContext(OrganizationContext)
  if (!value) throw new Error('useOrganization must be used inside OrganizationProvider')
  return value
}
