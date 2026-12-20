import axios from 'axios'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:8000/api',
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
})

let accessToken = null
let currentOrganizationId = null
let refreshPromise = null

export function setAccessToken(token) { accessToken = token }
export function getAccessToken() { return accessToken }
export function setCurrentOrganization(id) { currentOrganizationId = id }

export function refreshAccessToken() {
  if (!refreshPromise) {
    refreshPromise = api.post('/auth/refresh/').then(({ data }) => {
      accessToken = data.data.access
      return accessToken
    }).finally(() => { refreshPromise = null })
  }
  return refreshPromise
}

api.interceptors.request.use((config) => {
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`
  if (currentOrganizationId) config.headers['X-Organization-ID'] = currentOrganizationId
  return config
})

api.interceptors.response.use((response) => response, async (error) => {
  const original = error.config
  if (error.response?.status !== 401 || original?._retried || original?.url?.includes('/auth/refresh/')) throw error
  original._retried = true
  try {
    const token = await refreshAccessToken()
    original.headers.Authorization = `Bearer ${token}`
    return api(original)
  } catch (refreshError) {
    accessToken = null
    window.dispatchEvent(new Event('auth:expired'))
    throw refreshError
  }
})

export default api
