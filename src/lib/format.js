/* Shared formatting and API-response helpers used across every module. */

export function cls(...items) {
  return items.flat(Infinity).filter(Boolean).join(' ')
}

/* Unwrap list payloads: raw arrays, {results}, {data: []}, {data: {results: []}} */
export function getList(payload) {
  let value = payload
  for (let depth = 0; depth < 4; depth += 1) {
    if (Array.isArray(value)) return value
    if (!value || typeof value !== 'object') return []
    if (Array.isArray(value.results)) return value.results
    if (Array.isArray(value.items)) return value.items
    if (value.data !== undefined && value.data !== null) {
      value = value.data
      continue
    }
    return []
  }
  return Array.isArray(value) ? value : []
}

/* Unwrap single-object envelopes such as {success: true, data: {...}} */
export function unwrap(payload) {
  let value = payload
  for (let depth = 0; depth < 3; depth += 1) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) break
    if (!('data' in value) || value.data == null) break
    const siblings = Object.keys(value).filter((key) => key !== 'data')
    if (siblings.every((key) => ['success', 'message', 'status', 'detail', 'errors', 'count'].includes(key))) {
      value = value.data
    } else {
      break
    }
  }
  return value
}

/* Pull a readable error message out of an axios error or API payload. */
export function errorMessage(error, fallback = 'Something went wrong. Please try again.') {
  if (!error) return fallback
  if (typeof error === 'string') return error
  const data = error.response?.data
  if (typeof data === 'string' && data.trim() && !data.trim().startsWith('<')) return data.trim()
  if (data && typeof data === 'object') {
    const direct = data.detail || data.message || data.error
    if (typeof direct === 'string' && direct.trim()) return direct
    const bag = data.errors && typeof data.errors === 'object' ? data.errors : data
    const parts = []
    for (const [key, value] of Object.entries(bag)) {
      if (['detail', 'message', 'error', 'success', 'code', 'status'].includes(key)) continue
      if (Array.isArray(value)) {
        for (const item of value) {
          if (typeof item === 'string') parts.push(item)
          else if (item && typeof item === 'object' && (item.message || item.detail)) parts.push(item.message || item.detail)
        }
      } else if (typeof value === 'string') {
        parts.push(value)
      } else if (value && typeof value === 'object') {
        const nested = value.message || value.detail
        if (typeof nested === 'string') parts.push(nested)
      }
    }
    if (parts.length) return [...new Set(parts)].join(' ')
  }
  if (error.message && !error.response) {
    return error.message === 'Network Error'
      ? 'Network error — check your connection and try again.'
      : error.message
  }
  return fallback
}

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/

function toDate(value) {
  if (!value) return null
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value
  const date = new Date(DATE_ONLY.test(String(value)) ? `${value}T00:00:00` : value)
  return Number.isNaN(date.getTime()) ? null : date
}

export function formatDate(value, fallback = '—') {
  const date = toDate(value)
  if (!date) return fallback
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

export function formatDateShort(value, fallback = '—') {
  const date = toDate(value)
  if (!date) return fallback
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

export function formatDateTime(value, fallback = '—') {
  const date = toDate(value)
  if (!date) return fallback
  return date.toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' })
}

export function formatTime(value, fallback = '—') {
  if (!value) return fallback
  const text = String(value)
  const match = text.match(/^(\d{1,2}):(\d{2})/)
  if (match) {
    const date = new Date(2000, 0, 1, Number(match[1]), Number(match[2]))
    return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
  }
  const date = toDate(value)
  if (!date) return fallback
  return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
}

export function formatRelative(value, fallback = '—') {
  const date = toDate(value)
  if (!date) return fallback
  const diff = Date.now() - date.getTime()
  const minutes = Math.round(diff / 60000)
  if (Math.abs(minutes) < 1) return 'just now'
  if (Math.abs(minutes) < 60) return `${minutes}m ago`
  const hours = Math.round(minutes / 60)
  if (Math.abs(hours) < 24) return `${hours}h ago`
  const days = Math.round(hours / 24)
  if (Math.abs(days) < 7) return `${days}d ago`
  return formatDate(date)
}

export function formatBytes(bytes, decimals = 1) {
  const value = Number(bytes)
  if (!Number.isFinite(value) || value <= 0) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  const index = Math.min(Math.floor(Math.log(value) / Math.log(1024)), units.length - 1)
  const size = value / 1024 ** index
  return `${size.toFixed(index === 0 ? 0 : decimals)} ${units[index]}`
}

export function formatNumber(value, fallback = '—') {
  if (value == null || value === '') return fallback
  const number = Number(value)
  return Number.isFinite(number) ? number.toLocaleString('en-US') : fallback
}

export function formatMoney(value, currency = 'USD', fallback = '—') {
  if (value == null || value === '') return fallback
  const number = Number(value)
  if (!Number.isFinite(number)) return `${value} ${currency || ''}`.trim()
  try {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: currency || 'USD', maximumFractionDigits: 2 }).format(number)
  } catch {
    return `${currency || ''} ${number.toLocaleString('en-US')}`.trim()
  }
}

export function formatMinutes(minutes, fallback = '—') {
  if (minutes == null || minutes === '') return fallback
  const total = Math.max(0, Math.round(Number(minutes)))
  if (!Number.isFinite(total)) return fallback
  if (total < 60) return `${total}m`
  const hours = Math.floor(total / 60)
  const rest = total % 60
  return rest ? `${hours}h ${rest}m` : `${hours}h`
}

export function humanize(value, fallback = '—') {
  if (value == null || value === '') return fallback
  return String(value)
    .replace(/[._-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\w/g, (letter) => letter.toUpperCase())
}

export function initials(name, fallback = '?') {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean)
  if (!parts.length) return fallback
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

export function displayName(person, fallback = 'Unknown') {
  if (!person) return fallback
  if (typeof person === 'string') return person
  const full = [person.first_name, person.last_name].filter(Boolean).join(' ').trim()
  return full || person.display_name || person.name || person.user_name || person.employee_name || person.full_name || person.user_email || person.email || person.username || fallback
}

/* 'YYYY-MM-DD' for date inputs (local time). */
export function toDateInput(value = new Date()) {
  const date = toDate(value) || new Date()
  const offset = date.getTimezoneOffset()
  return new Date(date.getTime() - offset * 60000).toISOString().slice(0, 10)
}

/* 'YYYY-MM-DDTHH:mm' for datetime-local inputs (local time). */
export function toDateTimeInput(value = new Date()) {
  const date = toDate(value) || new Date()
  const offset = date.getTimezoneOffset()
  return new Date(date.getTime() - offset * 60000).toISOString().slice(0, 16)
}

export function todayISO() {
  return toDateInput(new Date())
}

export function daysAgo(days) {
  const date = new Date()
  date.setDate(date.getDate() - days)
  return toDateInput(date)
}

export function addDays(value, days) {
  const date = toDate(value) || new Date()
  date.setDate(date.getDate() + days)
  return toDateInput(date)
}

export function daysBetween(start, end) {
  const a = toDate(start)
  const b = toDate(end)
  if (!a || !b) return null
  return Math.round((b.getTime() - a.getTime()) / 86400000) + 1
}

export function compact(values) {
  const result = {}
  for (const [key, value] of Object.entries(values || {})) {
    if (value === '' || value === undefined || value === null) continue
    result[key] = value
  }
  return result
}

export function clampPercent(value) {
  const number = Number(value)
  if (!Number.isFinite(number)) return 0
  return Math.max(0, Math.min(100, number))
}

export function greeting(date = new Date()) {
  const hour = date.getHours()
  if (hour < 12) return 'Good morning'
  if (hour < 18) return 'Good afternoon'
  return 'Good evening'
}
