import axios from 'axios'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'https://sahacollab-backend.up.railway.app/api',
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
})

const ACCESS_TOKEN_KEY = 'sahacollab:access-token'
let accessToken = (() => {
  try {
    return sessionStorage.getItem(ACCESS_TOKEN_KEY)
  } catch {
    return null
  }
})()
let currentOrganizationId = null
let refreshPromise = null
const inflightGets = new Map()
const PWA_WRITE_ACTIVITY_EVENT = 'sahacollab:api-write-activity'

function finishPwaWrite(config, ok) {
  if (!config?._pwaWriteTracked) return
  config._pwaWriteTracked = false
  window.dispatchEvent(new CustomEvent(PWA_WRITE_ACTIVITY_EVENT, { detail: { phase: 'end', ok } }))
}

function stableKey(value) {
  if (value == null || typeof value !== 'object') return String(value)
  if (Array.isArray(value)) return `[${value.map(stableKey).join(',')}]`
  return `{${Object.keys(value)
    .sort()
    .map((key) => `${key}:${stableKey(value[key])}`)
    .join(',')}}`
}

export function setAccessToken(token) {
  accessToken = token
  try {
    if (token) sessionStorage.setItem(ACCESS_TOKEN_KEY, token)
    else sessionStorage.removeItem(ACCESS_TOKEN_KEY)
  } catch {
    // Keep the in-memory session working when browser storage is unavailable.
  }
}
export function getAccessToken() { return accessToken }
export function setCurrentOrganization(id) { currentOrganizationId = id }

export function refreshAccessToken() {
  if (!refreshPromise) {
    refreshPromise = api.post('/auth/refresh/').then(({ data }) => {
      setAccessToken(data.data.access)
      return data.data.access
    }).finally(() => { refreshPromise = null })
  }
  return refreshPromise
}

api.interceptors.request.use((config) => {
  const method = String(config.method || 'get').toLowerCase()
  if (!['get', 'head', 'options'].includes(method) && !config._pwaWriteTracked) {
    config._pwaWriteTracked = true
    window.dispatchEvent(new CustomEvent(PWA_WRITE_ACTIVITY_EVENT, { detail: { phase: 'start' } }))
  }
  if (typeof FormData !== 'undefined' && config.data instanceof FormData) {
    // Let the browser set multipart/form-data with its boundary. A fixed JSON
    // default (or a manually set multipart header without a boundary) makes
    // Django reject otherwise valid attachment uploads with HTTP 415.
    if (typeof config.headers?.delete === 'function') config.headers.delete('Content-Type')
    else if (config.headers) delete config.headers['Content-Type']
  }
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`
  if (currentOrganizationId) config.headers['X-Organization-ID'] = currentOrganizationId
  return config
})

api.interceptors.response.use((response) => {
  finishPwaWrite(response.config, true)
  return response
}, async (error) => {
  const original = error.config
  if (error.response?.status !== 401 || original?._retried || original?.url?.includes('/auth/refresh/')) {
    finishPwaWrite(original, false)
    throw error
  }
  original._retried = true
  try {
    const token = await refreshAccessToken()
    original.headers.Authorization = `Bearer ${token}`
    return api(original)
  } catch (refreshError) {
    finishPwaWrite(original, false)
    if (refreshError.response?.status === 401) {
      setAccessToken(null)
      window.dispatchEvent(new Event('auth:expired'))
    }
    throw refreshError
  }
})

/* Collapse duplicate concurrent GETs (StrictMode double effects, repeated focus
   refreshes) into a single network request. The entry clears as soon as it settles. */
const rawGet = api.get.bind(api)
api.get = (url, config = {}) => {
  const method = String(config.method || 'get').toLowerCase()
  if (method !== 'get' || config.signal || config.dedupe === false || config.responseType === 'blob') {
    return rawGet(url, config)
  }
  const key = `${currentOrganizationId || ''}|${accessToken || ''}|${url}|${stableKey(config.params)}`
  const existing = inflightGets.get(key)
  if (existing) return existing
  const request = rawGet(url, config)
  inflightGets.set(key, request)
  const cleanup = () => {
    if (inflightGets.get(key) === request) inflightGets.delete(key)
  }
  request.then(cleanup, cleanup)
  return request
}

export default api
