import { cloneElement, createElement, isValidElement, useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Inbox,
  Info,
  Loader2,
  Moon,
  Search,
  Sun,
  X,
} from 'lucide-react'
import { cls, humanize, initials } from '../lib/format'

/* ------------------------------------------------------------------ */
/* Primitives                                                          */
/* ------------------------------------------------------------------ */

export function Spinner({ className = 'size-4', label }) {
  return (
    <>
      <Loader2 className={cls('animate-spin', className)} aria-hidden="true" />
      {label ? <span className="sr-only">{label}</span> : null}
    </>
  )
}

const LOADER_SIZES = {
  sm: 'size-5',
  md: 'size-7',
  lg: 'size-10',
}

/* Circular loading indicator used everywhere instead of skeleton placeholders. */
export function LoadingCircle({
  label = 'Loading…',
  size = 'md',
  className = '',
  fullScreen = false,
  minHeight,
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className={cls(
        'flex w-full flex-col items-center justify-center gap-3 text-sm font-medium text-muted',
        fullScreen ? 'min-h-dvh' : 'py-12',
        className,
      )}
      style={minHeight ? { minHeight } : undefined}
    >
      <Loader2 className={cls('animate-spin text-primary', LOADER_SIZES[size] || LOADER_SIZES.md)} aria-hidden="true" />
      {label ? <span>{label}</span> : <span className="sr-only">Loading…</span>}
    </div>
  )
}

const BUTTON_VARIANTS = {
  primary: 'btn-primary',
  secondary: 'btn-secondary',
  ghost: 'btn-ghost',
  danger: 'btn-danger',
  soft: 'btn-soft',
}

const BUTTON_SIZES = { sm: 'btn-sm', md: '', lg: 'btn-lg' }

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  icon: Icon,
  iconRight: IconRight,
  className = '',
  children,
  disabled = false,
  type = 'button',
  ...props
}) {
  const iconSize = size === 'sm' ? 15 : 16
  return (
    <button
      type={type}
      className={cls('btn', BUTTON_VARIANTS[variant] || BUTTON_VARIANTS.primary, BUTTON_SIZES[size], className)}
      disabled={disabled || loading}
      {...props}
    >
      {loading ? <Spinner /> : Icon ? <Icon size={iconSize} aria-hidden="true" /> : null}
      {children}
      {IconRight && !loading ? <IconRight size={iconSize} aria-hidden="true" /> : null}
    </button>
  )
}

export function IconButton({ icon: Icon, label, className = '', size = 16, variant = 'ghost', ...props }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cls(
        'btn-icon',
        variant === 'danger' && 'hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/15 dark:hover:text-rose-300',
        variant === 'soft' && 'bg-primary text-white hover:bg-primary-hover hover:text-white',
        className,
      )}
      {...props}
    >
      <Icon size={size} aria-hidden="true" />
    </button>
  )
}

/* ------------------------------------------------------------------ */
/* Badges & status                                                     */
/* ------------------------------------------------------------------ */

const STATUS_TONES = {
  // Success
  active: 'green', completed: 'green', complete: 'green', approved: 'green', available: 'green',
  present: 'green', paid: 'green', published: 'green', success: 'green', accepted: 'green',
  done: 'green', verified: 'green', resolved: 'green', confirmed: 'green', passed: 'green',
  // Workflow
  in_progress: 'indigo', in_review: 'violet', review: 'violet', reviewing: 'violet',
  testing: 'orange', pending: 'orange', submitted: 'sky', planning: 'sky', scheduled: 'sky',
  trialing: 'sky', trial: 'sky', open: 'blue', todo: 'blue', to_do: 'blue', new: 'blue',
  // Waiting
  on_hold: 'amber', hold: 'amber', paused: 'amber', away: 'amber', probation: 'amber',
  on_probation: 'amber', notice_period: 'amber', late: 'amber', half_day: 'amber',
  on_leave: 'amber', warning: 'amber', due_soon: 'amber', grace_period: 'amber',
  // Danger
  blocked: 'rose', rejected: 'rose', cancelled: 'rose', canceled: 'rose', failed: 'rose',
  overdue: 'rose', suspended: 'rose', terminated: 'rose', busy: 'rose', unpaid: 'rose',
  absent: 'rose', past_due: 'rose', expired: 'rose', declined: 'rose',
  // Neutral
  backlog: 'slate', not_started: 'slate', draft: 'slate', archived: 'slate', inactive: 'slate',
  offline: 'slate', closed: 'slate', unpublished: 'slate', unknown: 'slate', resigned: 'slate',
  // Info
  remote: 'sky', info: 'sky', holiday: 'sky', work_from_home: 'sky',
}

export function statusTone(status) {
  const key = String(status || '').toLowerCase().trim().replace(/[\s-]+/g, '_')
  return STATUS_TONES[key] || 'slate'
}

export function Badge({ tone = 'slate', children, dot = false, className = '' }) {
  return (
    <span className={cls('badge', `badge-${tone}`, className)}>
      {dot ? <span className="size-1.5 rounded-full bg-current" aria-hidden="true" /> : null}
      {children}
    </span>
  )
}

export function StatusBadge({ status, tone, label, dot = false, className = '' }) {
  if (status == null || status === '') return <span className="text-muted">—</span>
  return (
    <Badge tone={tone || statusTone(status)} dot={dot} className={className}>
      {label || humanize(status)}
    </Badge>
  )
}

/* ------------------------------------------------------------------ */
/* Avatar                                                              */
/* ------------------------------------------------------------------ */

const AVATAR_TONES = [
  'bg-indigo-100 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300',
  'bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300',
  'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300',
  'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300',
  'bg-violet-100 text-violet-700 dark:bg-violet-500/20 dark:text-violet-300',
  'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300',
  'bg-teal-100 text-teal-700 dark:bg-teal-500/20 dark:text-teal-300',
]

const AVATAR_SIZES = {
  xs: 'size-6 text-[10px]',
  sm: 'size-8 text-[11px]',
  md: 'size-9 text-xs',
  lg: 'size-11 text-sm',
  xl: 'size-14 text-base',
}

function hashText(value) {
  let hash = 0
  for (let i = 0; i < value.length; i += 1) hash = (hash * 31 + value.charCodeAt(i)) | 0
  return Math.abs(hash)
}

export function Avatar({ name, size = 'md', className = '', tone, src }) {
  const label = String(name || '').trim() || '?'
  const toneClass = AVATAR_TONES[tone ?? hashText(label) % AVATAR_TONES.length]
  const imageSrc = src && !/^https?:\/\//i.test(src)
    ? new URL(src, `${(import.meta.env.VITE_API_URL || 'https://sahacollab-backend.up.railway.app/api').replace(/\/api\/?$/, '')}/`).toString()
    : src
  return (
    <span
      className={cls(
        'inline-flex shrink-0 items-center justify-center rounded-full font-semibold uppercase leading-none',
        AVATAR_SIZES[size] || AVATAR_SIZES.md,
        toneClass,
        className,
      )}
      aria-hidden="true"
    >
      {imageSrc ? <img src={imageSrc} alt={label} className="size-full rounded-full object-cover" /> : initials(label)}
    </span>
  )
}

/* ------------------------------------------------------------------ */
/* Progress                                                            */
/* ------------------------------------------------------------------ */

const PROGRESS_TONES = {
  indigo: 'bg-primary',
  blue: 'bg-secondary',
  green: 'bg-success',
  amber: 'bg-warning',
  rose: 'bg-danger',
  violet: 'bg-violet-600',
  teal: 'bg-teal-500',
  slate: 'bg-slate-400',
}

export function ProgressBar({ value, tone = 'indigo', className = '', label }) {
  const percent = Math.max(0, Math.min(100, Number(value) || 0))
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(percent)}
      aria-label={label}
      className={cls('h-2 w-full overflow-hidden rounded-full bg-surface-2', className)}
    >
      <div
        className={cls('h-full rounded-full transition-all duration-500', PROGRESS_TONES[tone] || PROGRESS_TONES.indigo)}
        style={{ width: `${percent}%` }}
      />
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Page header, fields, search                                         */
/* ------------------------------------------------------------------ */

export function PageHeader({ eyebrow, title, description, actions, children, className = '' }) {
  return (
    <header className={cls('mb-6 flex flex-col gap-4 sm:mb-8 sm:flex-row sm:items-end sm:justify-between', className)}>
      <div className="min-w-0">
        {eyebrow ? <div className="eyebrow mb-1.5">{eyebrow}</div> : null}
        <h1 className="page-title">{title}</h1>
        {description ? <p className="mt-1.5 max-w-2xl text-sm leading-6 text-muted">{description}</p> : null}
        {children}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  )
}

export function Field({ label, htmlFor, error, hint, required, className = '', children }) {
  return (
    <div className={className}>
      {label ? (
        <label className="label" htmlFor={htmlFor}>
          {label}
          {required ? <span className="ml-0.5 text-danger">*</span> : null}
        </label>
      ) : null}
      {children}
      {error ? (
        <p className="field-error" role="alert">
          {typeof error === 'string' ? error : error.message}
        </p>
      ) : hint ? (
        <p className="mt-1.5 text-xs leading-5 text-muted">{hint}</p>
      ) : null}
    </div>
  )
}

export function SearchInput({ value, onChange, placeholder = 'Search…', className = '', ariaLabel, onClear }) {
  return (
    <div className={cls('relative', className)}>
      <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden="true" />
      <input
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-label={ariaLabel || placeholder}
        className="input pl-9 pr-9 [&::-webkit-search-cancel-button]:hidden"
      />
      {value ? (
        <button
          type="button"
          onClick={() => {
            onChange('')
            onClear?.()
          }}
          aria-label="Clear search"
          className="absolute right-2 top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded-md text-muted transition hover:bg-surface-2 hover:text-heading"
        >
          <X size={14} />
        </button>
      ) : null}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Alerts & empty states                                               */
/* ------------------------------------------------------------------ */

const ALERT_ICONS = { error: AlertCircle, success: CheckCircle2, info: Info, warning: AlertTriangle }

export function Alert({ tone = 'info', title, children, onDismiss, action, className = '' }) {
  const Icon = ALERT_ICONS[tone] || Info
  return (
    <div className={cls('alert', `alert-${tone}`, className)} role={tone === 'error' ? 'alert' : 'status'}>
      <Icon size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        {title ? <div className="font-semibold">{title}</div> : null}
        {children ? <div className={cls(title && 'mt-0.5')}>{children}</div> : null}
      </div>
      {action}
      {onDismiss ? (
        <button type="button" onClick={onDismiss} aria-label="Dismiss message" className="-mr-1 rounded-md p-1 opacity-70 transition hover:bg-black/5 hover:opacity-100">
          <X size={15} />
        </button>
      ) : null}
    </div>
  )
}

export function ErrorAlert({ message, onDismiss, className = '' }) {
  if (!message) return null
  return (
    <Alert tone="error" onDismiss={onDismiss} className={cls('mb-4', className)}>
      {message}
    </Alert>
  )
}

export function EmptyState({ icon: Icon = Inbox, title, description, action, className = '' }) {
  return (
    <div className={cls('flex flex-col items-center justify-center px-6 py-12 text-center', className)}>
      <span className="mb-4 grid size-12 place-items-center rounded-xl bg-indigo-50 text-primary dark:bg-indigo-500/15 dark:text-indigo-300">
        <Icon size={22} aria-hidden="true" />
      </span>
      <h3 className="text-base font-semibold text-heading">{title}</h3>
      {description ? <p className="mt-1 max-w-sm text-sm leading-6 text-muted">{description}</p> : null}
      {action ? <div className="mt-5 flex flex-wrap justify-center gap-2">{action}</div> : null}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Tabs                                                                */
/* ------------------------------------------------------------------ */

export function Tabs({ items, value, onChange, variant = 'underline', className = '', ariaLabel = 'Sections' }) {
  if (variant === 'pills') {
    return (
      <div className={cls('tab-pills', className)} role="tablist" aria-label={ariaLabel}>
        {items.map((item) => {
          const Icon = item.icon
          const active = item.key === value
          return (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onChange(item.key)}
              className={cls('tab-pill inline-flex items-center gap-1.5', active && 'tab-pill-active')}
            >
              {Icon ? <Icon size={15} aria-hidden="true" /> : null}
              {item.label}
              {item.count != null ? (
                <span className={cls('rounded-full px-1.5 py-0.5 text-[11px] font-semibold tabular-nums', active ? 'bg-indigo-50 text-primary dark:bg-indigo-500/20 dark:text-indigo-300' : 'bg-surface text-muted')}>
                  {item.count}
                </span>
              ) : null}
            </button>
          )
        })}
      </div>
    )
  }
  return (
    <div className={cls('tabs', className)} role="tablist" aria-label={ariaLabel}>
      {items.map((item) => {
        const Icon = item.icon
        const active = item.key === value
        return (
          <button
            key={item.key}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(item.key)}
            className={cls('tab inline-flex items-center gap-1.5', active && 'tab-active')}
          >
            {Icon ? <Icon size={15} aria-hidden="true" /> : null}
            {item.label}
            {item.count != null ? (
              <span className={cls('rounded-full px-1.5 py-0.5 text-[11px] font-semibold tabular-nums', active ? 'bg-indigo-50 text-primary dark:bg-indigo-500/20 dark:text-indigo-300' : 'bg-surface-2 text-muted')}>
                {item.count}
              </span>
            ) : null}
          </button>
        )
      })}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* KPI cards                                                           */
/* ------------------------------------------------------------------ */

const STAT_TONE_VARIANTS = {
  brand: 'sales', info: 'orders', success: 'served', warning: 'sales', danger: 'cancelled',
  indigo: 'sales', orange: 'sales', amber: 'sales',
  blue: 'orders', sky: 'orders', violet: 'orders', slate: 'orders',
  green: 'served', teal: 'served', rose: 'cancelled',
}

export function StatCard({
  label, title = label, value, hint, statusText, icon, tone = 'indigo', loading = false,
  isAvailable = true, onClick, isSelected, ariaLabel, className = '', footer,
}) {
  const variant = STAT_TONE_VARIANTS[tone] || STAT_TONE_VARIANTS.indigo
  const renderedIcon = isValidElement(icon)
    ? cloneElement(icon, { size: 18, color: 'currentColor', 'aria-hidden': true })
    : typeof icon === 'function' || (icon && typeof icon === 'object' && icon.$$typeof)
      ? createElement(icon, { size: 18, color: 'currentColor', 'aria-hidden': true })
      : icon
  const detail = statusText || hint
  const content = (
    <>
      {renderedIcon ? <span className="td-kpi-icon-wrap"><span className="td-kpi-icon">{renderedIcon}</span></span> : null}
      <div className="td-kpi-body">
        <div className="td-kpi-label">{title}</div>
        {loading ? (
          <div className="td-kpi-value flex items-center gap-2 text-muted" role="status" aria-label={`Loading ${title}`}>
            <Spinner className="size-5 text-primary" />
            <span className="text-sm font-medium">Loading…</span>
          </div>
        ) : (
          <div className="td-kpi-value" style={!isAvailable ? { opacity: 0.55 } : undefined}>{value ?? '\u2014'}</div>
        )}
        {!loading && detail ? <span className="td-kpi-trend td-kpi-trend-neutral"><span className="td-kpi-trend-note">{detail}</span></span> : null}
        {footer ? <div className="td-kpi-footer">{footer}</div> : null}
      </div>
    </>
  )
  const classes = cls('td-kpi-card', `td-kpi-${variant}`, onClick && 'td-kpi-interactive', isSelected && 'td-kpi-selected', className)
  if (onClick) {
    return <button type="button" onClick={onClick} className={classes} aria-label={ariaLabel} aria-pressed={isSelected}>{content}</button>
  }
  return <article className={classes} aria-label={ariaLabel}>{content}</article>
}

/* Theme                                                               */
/* ------------------------------------------------------------------ */

export function useTheme() {
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem('collab-theme') === 'dark' ? 'dark' : 'light'
    } catch {
      return 'light'
    }
  })
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark')
    try {
      localStorage.setItem('collab-theme', theme)
    } catch {
      /* storage unavailable */
    }
  }, [theme])
  const toggle = useCallback(() => setTheme((current) => (current === 'dark' ? 'light' : 'dark')), [])
  return { theme, setTheme, toggle }
}

export function ThemeToggle({ theme, onToggle, className = '' }) {
  const dark = theme === 'dark'
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={dark ? 'Light mode' : 'Dark mode'}
      className={cls('btn-icon', className)}
    >
      {dark ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  )
}

/* ------------------------------------------------------------------ */
/* Overlays: Modal, ConfirmDialog, Drawer                              */
/* ------------------------------------------------------------------ */

const MODAL_SIZES = { sm: 'sm:max-w-md', md: 'sm:max-w-lg', lg: 'sm:max-w-2xl', xl: 'sm:max-w-4xl' }

function useOverlay(open, onClose) {
  const closeRef = useRef(onClose)
  closeRef.current = onClose
  useEffect(() => {
    if (!open) return undefined
    const onKey = (event) => {
      if (event.key === 'Escape') closeRef.current?.()
    }
    document.addEventListener('keydown', onKey)
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = previous
    }
  }, [open])
}

export function Modal({
  open = true,
  onClose,
  title,
  description,
  children,
  footer,
  size = 'md',
  className = '',
  bodyClassName = '',
  hideClose = false,
}) {
  const panelRef = useRef(null)
  useOverlay(open, onClose)
  useEffect(() => {
    if (!open) return undefined
    const timer = window.setTimeout(() => {
      const target = panelRef.current?.querySelector('[data-autofocus], input:not([type="hidden"]):not([type="checkbox"]), select, textarea')
      if (target && typeof target.focus === 'function') target.focus({ preventScroll: true })
    }, 80)
    return () => window.clearTimeout(timer)
  }, [open])
  if (!open) return null
  return createPortal(
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose?.()
      }}
    >
      <section
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={typeof title === 'string' ? title : undefined}
        className={cls('modal-panel', MODAL_SIZES[size] || MODAL_SIZES.md, className)}
      >
        {title || !hideClose ? (
          <header className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-border bg-surface px-5 py-4 sm:px-6">
            <div className="min-w-0">
              {title ? <h2 className="text-lg font-semibold tracking-tight text-heading">{title}</h2> : null}
              {description ? <p className="mt-1 text-sm leading-5 text-muted">{description}</p> : null}
            </div>
            {!hideClose ? (
              <button type="button" className="btn-icon -mr-1.5 -mt-1" onClick={onClose} aria-label="Close dialog">
                <X size={18} />
              </button>
            ) : null}
          </header>
        ) : null}
        <div className={cls('px-5 py-5 sm:px-6', bodyClassName)}>{children}</div>
        {footer ? (
          <footer className="sticky bottom-0 flex flex-col-reverse gap-2 border-t border-border bg-surface px-5 py-4 sm:flex-row sm:justify-end sm:px-6">
            {footer}
          </footer>
        ) : null}
      </section>
    </div>,
    document.body,
  )
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'danger',
  busy = false,
  children,
}) {
  return (
    <Modal
      open={open}
      onClose={busy ? undefined : onClose}
      title={title}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            {cancelLabel}
          </Button>
          <Button variant={tone === 'danger' ? 'danger' : 'primary'} onClick={onConfirm} loading={busy}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      {description ? <p className="text-sm leading-6 text-body">{description}</p> : null}
      {children}
    </Modal>
  )
}

export function Drawer({ open, onClose, title, description, children, footer, width = 'max-w-xl' }) {
  useOverlay(open, onClose)
  if (!open) return null
  return createPortal(
    <div
      className="modal-backdrop !items-stretch !justify-end !p-0 sm:!p-0"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose?.()
      }}
    >
      <aside role="dialog" aria-modal="true" aria-label={typeof title === 'string' ? title : undefined} className={cls('drawer-panel', width)}>
        <header className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-border bg-surface px-5 py-4 sm:px-6">
          <div className="min-w-0">
            {title ? <div className="text-lg font-semibold tracking-tight text-heading">{title}</div> : null}
            {description ? <div className="mt-1 text-sm leading-5 text-muted">{description}</div> : null}
          </div>
          <button type="button" className="btn-icon -mr-1.5 -mt-1" onClick={onClose} aria-label="Close panel">
            <X size={18} />
          </button>
        </header>
        <div className="flex-1 px-5 py-5 sm:px-6">{children}</div>
        {footer ? (
          <footer className="sticky bottom-0 flex flex-wrap items-center justify-end gap-2 border-t border-border bg-surface px-5 py-4 sm:px-6">
            {footer}
          </footer>
        ) : null}
      </aside>
    </div>,
    document.body,
  )
}

/* ------------------------------------------------------------------ */
/* Toasts                                                              */
/* ------------------------------------------------------------------ */

const toastListeners = new Set()
let toastSequence = 0

export const toast = {
  push(message, tone = 'info', options = {}) {
    const item = { id: (toastSequence += 1), message, tone, duration: 4200, ...options }
    toastListeners.forEach((listener) => listener(item))
    return item.id
  },
  success(message, options) {
    return toast.push(message, 'success', options)
  },
  error(message, options) {
    return toast.push(message, 'error', options)
  },
  info(message, options) {
    return toast.push(message, 'info', options)
  },
}

const TOAST_TONES = {
  success: 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-200',
  error: 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-200',
  info: 'border-border bg-surface text-heading',
}

const TOAST_ICONS = { success: CheckCircle2, error: AlertCircle, info: Info }

export function Toaster() {
  const [items, setItems] = useState([])
  useEffect(() => {
    const add = (item) => {
      setItems((current) => [...current.slice(-2), item])
      window.setTimeout(() => {
        setItems((current) => current.filter((entry) => entry.id !== item.id))
      }, item.duration || 4200)
    }
    toastListeners.add(add)
    return () => toastListeners.delete(add)
  }, [])
  if (!items.length) return null
  return createPortal(
    <div
      className="pointer-events-none fixed inset-x-0 bottom-4 z-[95] flex flex-col items-center gap-2 px-4 sm:inset-x-auto sm:bottom-auto sm:right-6 sm:top-6 sm:items-end sm:px-0"
      aria-live="polite"
      aria-atomic="false"
    >
      {items.map((item) => {
        const Icon = TOAST_ICONS[item.tone] || Info
        return (
          <div
            key={item.id}
            role="status"
            className={cls(
              'animate-fade-up pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-xl border px-4 py-3 text-sm font-medium shadow-lift',
              TOAST_TONES[item.tone] || TOAST_TONES.info,
            )}
          >
            <Icon size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
            <span className="min-w-0 flex-1 break-words leading-5">{item.message}</span>
            <button
              type="button"
              onClick={() => setItems((current) => current.filter((entry) => entry.id !== item.id))}
              aria-label="Dismiss notification"
              className="-mr-1 rounded-md p-0.5 opacity-60 transition hover:opacity-100"
            >
              <X size={15} />
            </button>
          </div>
        )
      })}
    </div>,
    document.body,
  )
}

/* Small helpers used by forms */
export function FormActions({ onCancel, cancelLabel = 'Cancel', submitLabel = 'Save', busy = false, submitType = 'submit', children }) {
  return (
    <div className="mt-6 flex flex-col-reverse gap-2 border-t border-border pt-5 sm:flex-row sm:justify-end">
      {onCancel ? (
        <Button variant="secondary" onClick={onCancel} disabled={busy}>
          {cancelLabel}
        </Button>
      ) : null}
      {children}
      <Button type={submitType} loading={busy}>
        {busy ? 'Please wait…' : submitLabel}
      </Button>
    </div>
  )
}
