import axios from 'axios'

const api = axios.create({
  baseURL: import.meta.env?.VITE_API_URL || 'https://sahacollab-backend.up.railway.app/api',
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
})

const ACCESS_TOKEN_KEY = 'sahacollab:access-token'
const REFRESH_TOKEN_KEY = 'sahacollab:refresh-token'
const AUTH_SESSION_MARKER = 'collab-auth-session'
const AUTH_EXPIRED_NOTICE = 'sahacollab:session-expired-notice'

function readStoredToken(key) {
  try {
    return localStorage.getItem(key) || sessionStorage.getItem(key) || null
  } catch {
    return null
  }
}

function writeStoredToken(key, token) {
  try {
    if (token) {
      localStorage.setItem(key, token)
    } else {
      localStorage.removeItem(key)
    }
    sessionStorage.removeItem(key)
  } catch {
    // Keep the in-memory session working when browser storage is unavailable.
  }
}

let accessToken = readStoredToken(ACCESS_TOKEN_KEY)
let currentOrganizationId = null
let refreshPromise = null
const inflightGets = new Map()

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key === ACCESS_TOKEN_KEY) {
      accessToken = event.newValue || null
    }
  })
}

function stableKey(value) {
  if (value == null || typeof value !== 'object') return String(value)
  if (Array.isArray(value)) return `[${value.map(stableKey).join(',')}]`
  return `{${Object.keys(value)
    .sort()
    .map((key) => `${key}:${stableKey(value[key])}`)
    .join(',')}}`
}

export function parseJwtPayload(token) {
  if (!token || typeof token !== 'string') return null
  try {
    const parts = token.split('.')
    if (parts.length !== 3) return null
    const encoded = parts[1].replace(/-/g, '+').replace(/_/g, '/')
    return JSON.parse(atob(encoded.padEnd(Math.ceil(encoded.length / 4) * 4, '=')))
  } catch {
    return null
  }
}

export function isTokenExpiringSoon(token, bufferSeconds = 30) {
  const payload = parseJwtPayload(token)
  if (!payload || typeof payload.exp !== 'number') return true
  return payload.exp * 1000 <= Date.now() + bufferSeconds * 1000
}

export function setAccessToken(token) {
  accessToken = token || null
  writeStoredToken(ACCESS_TOKEN_KEY, accessToken)
}

export function getRefreshToken() {
  return readStoredToken(REFRESH_TOKEN_KEY)
}

export function setRefreshToken(token) {
  writeStoredToken(REFRESH_TOKEN_KEY, token || null)
}

export function getAccessToken() {
  if (!accessToken) {
    accessToken = readStoredToken(ACCESS_TOKEN_KEY)
  }
  return accessToken
}

export function setCurrentOrganization(id) {
  currentOrganizationId = id
}

function hasActiveSessionHint() {
  if (getRefreshToken()) return true
  try {
    const expiresAt = Number(localStorage.getItem(AUTH_SESSION_MARKER))
    return Boolean(expiresAt && expiresAt > Date.now())
  } catch {
    return false
  }
}

function handleTerminalAuthFailure() {
  setAccessToken(null)
  setRefreshToken(null)
  try {
    localStorage.removeItem(AUTH_SESSION_MARKER)
    sessionStorage.setItem(AUTH_EXPIRED_NOTICE, '1')
  } catch {
    /* navigation still proceeds */
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('auth:expired'))
  }
}

export function refreshAccessToken() {
  if (!refreshPromise) {
    // If another tab just rotated and stored a fresh access token, reuse it.
    const latestStoredAccess = readStoredToken(ACCESS_TOKEN_KEY)
    if (latestStoredAccess && !isTokenExpiringSoon(latestStoredAccess, 30)) {
      accessToken = latestStoredAccess
      return Promise.resolve(latestStoredAccess)
    }

    const refresh = getRefreshToken()
    // Never attach an expired access token to the refresh request; DRF runs
    // authentication classes before evaluating AllowAny permissions.
    refreshPromise = api
      .post('/auth/refresh/', refresh ? { refresh } : {}, { skipAuth: true })
      .then(({ data }) => {
        const nextAccess = data?.data?.access
        const nextRefresh = data?.data?.refresh
        if (!nextAccess) {
          throw new Error('Refresh response did not include an access token.')
        }
        setAccessToken(nextAccess)
        if (nextRefresh) setRefreshToken(nextRefresh)
        return nextAccess
      })
      .catch((err) => {
        if (err.response?.status === 401 || err.response?.status === 403) {
          handleTerminalAuthFailure()
        }
        throw err
      })
      .finally(() => {
        refreshPromise = null
      })
  }
  return refreshPromise
}

export async function ensureValidAccessToken() {
  const current = getAccessToken()
  if (current && !isTokenExpiringSoon(current, 30)) {
    return current
  }
  if (!hasActiveSessionHint()) {
    return null
  }
  try {
    return await refreshAccessToken()
  } catch {
    return null
  }
}

api.interceptors.request.use(async (config) => {
  if (typeof FormData !== 'undefined' && config.data instanceof FormData) {
    // Let the browser set multipart/form-data with its boundary.
    if (typeof config.headers?.delete === 'function') config.headers.delete('Content-Type')
    else if (config.headers) delete config.headers['Content-Type']
  }

  if (!config.skipAuth) {
    let token = getAccessToken()
    if ((!token || isTokenExpiringSoon(token, 30)) && hasActiveSessionHint()) {
      token = await refreshAccessToken()
    }
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
  }

  if (currentOrganizationId) {
    config.headers['X-Organization-ID'] = currentOrganizationId
  }
  return config
})

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config
    if (
      error.response?.status !== 401 ||
      original?._retried ||
      original?.skipAuth ||
      original?.url?.includes('/auth/refresh/') ||
      original?.url?.includes('/auth/login/')
    ) {
      throw error
    }
    original._retried = true
    const token = await refreshAccessToken()
    original.headers.Authorization = `Bearer ${token}`
    return api(original)
  },
)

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
