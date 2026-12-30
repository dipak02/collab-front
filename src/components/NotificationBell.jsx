import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bell, Inbox, MessageCircle, RefreshCw } from 'lucide-react'
import api from '../lib/api'
import { cls, errorMessage, formatRelative, getList, humanize } from '../lib/format'
import { useOrganization } from '../context/OrganizationContext'
import { useAuth } from '../context/AuthContext'
import { Spinner, toast } from './ui'

const POLL_INTERVAL = 15000

function notificationTitle(item) {
  return item?.title || humanize(item?.event_type || 'Notification', 'Notification')
}

export default function NotificationBell({ portal = 'business', buttonClassName = '' }) {
  const navigate = useNavigate()
  const { user } = useAuth()
  const { current } = useOrganization()
  const orgId = user && current?.id ? current.id : null
  const [open, setOpen] = useState(false)
  const [unread, setUnread] = useState(0)
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [markingAll, setMarkingAll] = useState(false)
  const rootRef = useRef(null)

  const loadCount = useCallback(async () => {
    if (!orgId) return
    try {
      const { data } = await api.get('/v1/notifications/count/')
      setUnread(Number(data?.unread ?? 0) || 0)
    } catch {
      /* Keep the last known unread count when a background poll fails. */
    }
  }, [orgId])

  const loadItems = useCallback(async () => {
    if (!orgId) return
    setLoading(true)
    setError('')
    try {
      const { data } = await api.get('/v1/notifications/', { params: { page_size: 20 } })
      setItems(getList(data))
    } catch (err) {
      setError(errorMessage(err, 'Notifications could not be loaded.'))
    } finally {
      setLoading(false)
    }
  }, [orgId])

  useEffect(() => {
    setOpen(false)
    setItems([])
    setError('')
    if (!orgId) {
      setUnread(0)
      return undefined
    }
    loadCount()
    const timer = window.setInterval(() => {
      if (document.visibilityState !== 'hidden') loadCount()
    }, POLL_INTERVAL)
    const onFocus = () => loadCount()
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') loadCount()
    }
    window.addEventListener('focus', onFocus)
    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('focus', onFocus)
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }, [orgId, loadCount])

  useEffect(() => {
    if (open) loadItems()
  }, [open, loadItems])

  useEffect(() => {
    if (!open) return undefined
    const onPointerDown = (event) => {
      if (rootRef.current && !rootRef.current.contains(event.target)) setOpen(false)
    }
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  const markRead = useCallback(async (item) => {
    if (!item || item.is_read) return
    setItems((rows) => rows.map((row) => (row.id === item.id ? { ...row, is_read: true } : row)))
    setUnread((value) => Math.max(0, value - 1))
    try {
      const { data } = await api.post(`/v1/notifications/${item.id}/`, { action: 'read' })
      if (typeof data?.unread_count === 'number') setUnread(data.unread_count)
    } catch {
      loadCount()
    }
  }, [loadCount])

  const markAllRead = async () => {
    if (markingAll || !unread) return
    setMarkingAll(true)
    try {
      const { data } = await api.post('/v1/notifications/', { action: 'mark_all_read' })
      setUnread(Number(data?.unread_count ?? 0) || 0)
      setItems((rows) => rows.map((row) => (row.is_read ? row : { ...row, is_read: true })))
    } catch (err) {
      toast.error(errorMessage(err, 'Unable to mark notifications as read.'))
    } finally {
      setMarkingAll(false)
    }
  }

  const openNotification = (item) => {
    markRead(item)
    setOpen(false)
    const link = typeof item?.link === 'string' ? item.link : ''
    if (link.startsWith('/') && !link.startsWith('//')) {
      navigate(link)
      return
    }
    const isMessage = item?.resource_type === 'message' || String(item?.event_type || '').startsWith('message.')
    if (isMessage && portal === 'business') {
      navigate('/business/communication')
      return
    }
    if (isMessage && portal === 'employee') {
      navigate('/employee/communication')
      return
    }
    const summary = [notificationTitle(item), item?.description].filter(Boolean).join(' — ')
    if (summary) toast.info(summary)
  }

  const badgeLabel = unread > 99 ? '99+' : String(unread)

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`}
        aria-haspopup="menu"
        aria-expanded={open}
        title="Notifications"
        className={cls('relative', buttonClassName || 'btn-icon')}
      >
        <Bell size={18} aria-hidden="true" />
        {unread > 0 ? (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold leading-none text-white">
            {badgeLabel}
          </span>
        ) : null}
      </button>

      {open ? (
        <div
          role="menu"
          aria-label="Notifications"
          className="absolute right-0 z-50 mt-2 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-xl border border-border bg-surface shadow-xl max-sm:fixed max-sm:right-3 max-sm:top-[4.25rem] max-sm:w-[calc(100vw-1.5rem)]"
        >
          <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
            <div>
              <p className="text-sm font-semibold text-heading">Notifications</p>
              <p className="text-xs text-muted">{unread ? `${unread} unread` : 'You are all caught up'}</p>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={loadItems}
                disabled={loading}
                aria-label="Refresh notifications"
                title="Refresh"
                className="btn-icon size-8"
              >
                <RefreshCw size={15} className={loading ? 'animate-spin' : ''} aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={markAllRead}
                disabled={!unread || markingAll}
                className="btn btn-ghost btn-sm text-xs"
              >
                {markingAll ? 'Marking…' : 'Mark all read'}
              </button>
            </div>
          </div>

          <div className="max-h-[min(26rem,calc(100dvh-9rem))] overflow-y-auto">
            {loading && !items.length ? (
              <div className="flex items-center justify-center gap-2 px-4 py-10 text-sm text-muted">
                <Spinner /> Loading notifications…
              </div>
            ) : error ? (
              <div className="px-4 py-8 text-center">
                <p className="text-sm text-rose-600 dark:text-rose-300">{error}</p>
                <button type="button" onClick={loadItems} className="btn btn-secondary btn-sm mt-3">
                  Try again
                </button>
              </div>
            ) : !items.length ? (
              <div className="px-4 py-10 text-center">
                <span className="mx-auto grid size-10 place-items-center rounded-full bg-surface-2 text-muted">
                  <Inbox size={19} aria-hidden="true" />
                </span>
                <p className="mt-3 text-sm font-medium text-heading">No notifications yet</p>
                <p className="mt-1 text-xs text-muted">Shift, attendance, leave, and availability updates will show up here.</p>
              </div>
            ) : (
              <ul className="divide-y divide-border">
                {items.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => openNotification(item)}
                      className={cls(
                        'flex w-full items-start gap-3 px-4 py-3 text-left transition hover:bg-surface-2',
                        !item.is_read && 'bg-indigo-50/70 dark:bg-indigo-500/10',
                      )}
                    >
                      <span
                        className={cls(
                          'mt-0.5 grid size-8 shrink-0 place-items-center rounded-full',
                          item.resource_type === 'message'
                            ? 'bg-indigo-100 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-300'
                            : 'bg-surface-2 text-muted',
                        )}
                      >
                        {item.resource_type === 'message'
                          ? <MessageCircle size={15} aria-hidden="true" />
                          : <Bell size={15} aria-hidden="true" />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-start justify-between gap-2">
                          <span className={cls('text-[13px] leading-5', item.is_read ? 'font-medium text-body' : 'font-semibold text-heading')}>
                            {notificationTitle(item)}
                          </span>
                          {!item.is_read ? (
                            <span className="mt-1.5 size-2 shrink-0 rounded-full bg-indigo-500" aria-label="Unread" />
                          ) : null}
                        </span>
                        {item.description ? (
                          <span className="mt-0.5 line-clamp-2 block text-xs leading-5 text-muted">{item.description}</span>
                        ) : null}
                        <span className="mt-1 block text-[11px] text-muted">{formatRelative(item.created_at, '')}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      ) : null}
    </div>
  )
}
