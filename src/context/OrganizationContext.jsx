import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import api, { setCurrentOrganization } from '../lib/api'
import { getList } from '../lib/format'
import { useAuth } from './AuthContext'

const OrganizationContext = createContext(null)

export function OrganizationProvider({ children }) {
  const { user } = useAuth()
  const [organizations, setOrganizations] = useState([])
  const [current, setCurrent] = useState(null)
  const [loading, setLoading] = useState(false)
  const [loadedFor, setLoadedFor] = useState(null)

  const refresh = useCallback(async (preferredId) => {
    if (!user) {
      setOrganizations([])
      setCurrent(null)
      setCurrentOrganization(null)
      setLoadedFor(null)
      return []
    }
    if (user.is_superuser) {
      setOrganizations([])
      setCurrent(null)
      setCurrentOrganization(null)
      try {
        localStorage.removeItem('currentOrganizationId')
      } catch {
        /* storage unavailable */
      }
      setLoadedFor(user.id)
      setLoading(false)
      return []
    }
    setLoading(true)
    try {
      const { data } = await api.get('/organizations/')
      const items = getList(data)
      setOrganizations(items)
      let stored = null
      try {
        stored = localStorage.getItem('currentOrganizationId')
      } catch {
        stored = null
      }
      const wanted = preferredId ?? stored
      const selected =
        items.find((item) => String(item.id) === String(wanted)) ||
        items.find((item) => String(item.id) === String(stored)) ||
        items[0] ||
        null
      setCurrent(selected)
      setCurrentOrganization(selected?.id || null)
      try {
        if (selected) localStorage.setItem('currentOrganizationId', String(selected.id))
        else localStorage.removeItem('currentOrganizationId')
      } catch {
        /* storage unavailable */
      }
      return items
    } catch {
      setOrganizations([])
      setCurrent(null)
      setCurrentOrganization(null)
      return []
    } finally {
      setLoading(false)
      setLoadedFor(user.id)
    }
  }, [user])

  useEffect(() => {
    refresh()
  }, [refresh])

  const switchOrganization = useCallback((id) => {
    const selected = organizations.find((org) => String(org.id) === String(id))
    if (!selected) return
    setCurrent(selected)
    setCurrentOrganization(selected.id)
    try {
      localStorage.setItem('currentOrganizationId', String(selected.id))
    } catch {
      /* storage unavailable */
    }
  }, [organizations])

  const ready = !user || loadedFor === user.id

  const value = useMemo(
    () => ({ organizations, current, loading, ready, refresh, switchOrganization }),
    [organizations, current, loading, ready, refresh, switchOrganization],
  )

  return <OrganizationContext.Provider value={value}>{children}</OrganizationContext.Provider>
}

export function useOrganization() {
  const value = useContext(OrganizationContext)
  if (!value) throw new Error('useOrganization must be used inside OrganizationProvider')
  return value
}
