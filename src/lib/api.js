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
const responseCache = new Map()

const DEFAULT_CACHE_TTL_MS = 30_000
const MAX_CACHE_ENTRIES = 250

/* Live or polling endpoints must always go to the network. */
const UNCACHED_GET_PREFIXES = [
  '/auth/',
  '/v1/notifications/',
  '/v1/workspaces/',
  '/v1/conversations/',
  '/v1/attachments/',
  '/v1/active-timer/',
  '/v1/time-entries/',
]

/* Mutations inside these scopes only affect live (uncached) data. */
const LIVE_ONLY_MUTATION_PREFIXES = UNCACHED_GET_PREFIXES.filter((prefix) => prefix !== '/auth/')

function normalizedPath(url = '') {
  const value = String(url || '')
  const apiIndex = value.indexOf('/api/')
  const path = apiIndex >= 0 ? value.slice(apiIndex + 4) : value
  return path.startsWith('/') ? path : `/${path}`
}

function isUncachedGet(url) {
  const path = normalizedPath(url)
  return UNCACHED_GET_PREFIXES.some((prefix) => path.startsWith(prefix))
}

function cloneCacheData(value) {
  if (value === null || typeof value !== 'object') return value
  if (typeof structuredClone === 'function') {
    try {
      return structuredClone(value)
    } catch {
      /* fall through to JSON cloning */
    }
  }
  try {
    return JSON.parse(JSON.stringify(value))
  } catch {
    return value
  }
}

/*
 * Remove cached GET responses. Called after mutations and on auth changes so
 * data is never reused across users, organizations, or stale writes.
 */
export function clearApiCache(prefix = '') {
  /*
   * Drop in-flight GET tracking too. A request started before the mutation
   * must not be reused by, or repopulate the cache for, a request made after
   * the mutation.
   */
  inflightGets.clear()
  if (!prefix) {
    responseCache.clear()
    return
  }
  const pathPrefix = normalizedPath(prefix)
  for (const [key, entry] of responseCache) {
    if (entry.path.startsWith(pathPrefix)) responseCache.delete(key)
  }
}

function invalidateAfterMutation(url) {
  const path = normalizedPath(url)
  if (LIVE_ONLY_MUTATION_PREFIXES.some((prefix) => path.startsWith(prefix))) return
  clearApiCache()
}

function getCacheKey(url, config) {
  return [
    currentOrganizationId || '',
    accessToken || '',
    normalizedPath(url),
    stableKey(config.params),
  ].join('|')
}

function rememberResponse(key, path, response, ttlMs) {
  if (!response || response.status < 200 || response.status >= 300) return
  responseCache.delete(key)
  responseCache.set(key, {
    path,
    expiresAt: Date.now() + ttlMs,
    response: {
      data: cloneCacheData(response.data),
      status: response.status,
      statusText: response.statusText,
      headers: response.headers,
      config: response.config,
    },
  })
  while (responseCache.size > MAX_CACHE_ENTRIES) {
    responseCache.delete(responseCache.keys().next().value)
  }
}

function readCachedResponse(key) {
  const entry = responseCache.get(key)
  if (!entry) return null
  if (entry.expiresAt <= Date.now()) {
    responseCache.delete(key)
    return null
  }
  responseCache.delete(key)
  responseCache.set(key, entry)
  return {
    ...entry.response,
    data: cloneCacheData(entry.response.data),
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key === ACCESS_TOKEN_KEY) {
      accessToken = event.newValue || null
      clearApiCache()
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
  const next = token || null
  if (next !== accessToken) clearApiCache()
  accessToken = next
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
  (response) => {
    const method = String(response.config?.method || 'get').toLowerCase()
    if (method !== 'get') invalidateAfterMutation(response.config?.url)
    return response
  },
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

/*
 * GET responses are reused for a short, bounded window scoped by
 * user session + organization + URL + query parameters. Concurrent GETs are
 * collapsed into one network request. Mutations and auth changes clear the
 * cache so updated or private data is never served from a stale entry.
 *
 * Callers can bypass the cache with `{ fresh: true }` (manual refresh) or
 * disable both caching and dedupe with `{ cache: false }`.
 */
const rawGet = api.get.bind(api)
api.get = (url, config = {}) => {
  const method = String(config.method || 'get').toLowerCase()
  if (
    method !== 'get' ||
    config.signal ||
    config.cache === false ||
    config.dedupe === false ||
    config.responseType === 'blob'
  ) {
    return rawGet(url, config)
  }

  const cacheable = !isUncachedGet(url)
  const fresh = config.fresh === true
  const key = getCacheKey(url, config)

  if (cacheable && !fresh) {
    const cached = readCachedResponse(key)
    if (cached) return Promise.resolve(cached)
  }

  if (!fresh) {
    const existing = inflightGets.get(key)
    if (existing) return existing
  }

  const request = rawGet(url, config)
  inflightGets.set(key, request)
  const cleanup = () => {
    if (inflightGets.get(key) === request) inflightGets.delete(key)
  }
  request.then(
    (response) => {
      /*
       * Only the latest request may populate the cache. If a mutation or
       * manual refresh cleared tracking while this request was in flight, its
       * response may predate the change and must not be reused.
       */
      if (cacheable && inflightGets.get(key) === request) {
        const ttl = Number(config.cacheTtl) > 0 ? Number(config.cacheTtl) : DEFAULT_CACHE_TTL_MS
        rememberResponse(key, normalizedPath(url), response, ttl)
      }
      cleanup()
    },
    cleanup,
  )
  return request
}

export default api
