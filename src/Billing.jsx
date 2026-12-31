import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowRight,
  BadgeCheck,
  Building2,
  CalendarClock,
  Check,
  ChevronRight,
  CircleCheck,
  CircleSlash,
  Clock3,
  Eye,
  FolderKanban,
  Gauge,
  HardDrive,
  History,
  Layers,
  Lock,
  Package,
  Receipt,
  ReceiptText,
  RefreshCw,
  RotateCcw,
  Send,
  Sparkles,
  TriangleAlert,
  UploadCloud,
  Users,
  X,
  Zap,
} from 'lucide-react'
import api, { clearApiCache } from './lib/api'
import { useOrganization } from './context/OrganizationContext'
import {
  Alert,
  Badge,
  Button,
  LoadingCircle,
  ConfirmDialog,
  EmptyState,
  Field,
  FormActions,
  Modal,
  PageHeader,
  ProgressBar,
  StatusBadge,
  Tabs,
  toast,
} from './components/ui'
import {
  clampPercent,
  cls,
  errorMessage,
  formatBytes,
  formatDate,
  formatDateTime,
  formatMoney,
  formatNumber,
  getList,
  humanize,
  unwrap,
} from './lib/format'

/* ------------------------------------------------------------------ */
/* Constants & helpers                                                 */
/* ------------------------------------------------------------------ */

const TABS = [
  { key: 'overview', label: 'Overview', icon: Gauge },
  { key: 'plans', label: 'Plans', icon: Package },
  { key: 'usage', label: 'Usage', icon: Layers },
  { key: 'profile', label: 'Billing profile', icon: Building2 },
  { key: 'history', label: 'History', icon: History },
  { key: 'invoices', label: 'Invoices', icon: ReceiptText },
]

const BILLING_ENDPOINTS = {
  current: '/v1/subscriptions/current/',
  plans: '/v1/subscriptions/available-plans/',
  usage: '/v1/usage/overview/',
  history: '/v1/subscriptions/history/',
  profile: '/v1/billing/profile/',
  invoices: '/v1/billing/invoices/',
}

/* Each tab only requests the endpoints its content actually renders. */
const SECTION_ENDPOINTS = {
  overview: ['current', 'plans', 'usage', 'profile'],
  plans: ['current', 'plans'],
  usage: ['current', 'usage'],
  profile: ['profile'],
  history: ['history'],
  invoices: ['invoices'],
}

const SUBSCRIPTION_TONES = {
  active: 'green',
  trialing: 'sky',
  pending_approval: 'amber',
  pending_payment: 'amber',
  past_due: 'rose',
  unpaid: 'rose',
  paused: 'slate',
  cancelled: 'rose',
  expired: 'rose',
  incomplete: 'slate',
}

const INVOICE_TONES = {
  draft: 'slate',
  issued: 'sky',
  paid: 'green',
  void: 'slate',
  uncollectible: 'rose',
}

const REQUEST_TONES = {
  selection: 'indigo',
  upgrade: 'blue',
  downgrade: 'amber',
}

const EVENT_META = {
  plan_requested: {
    label: 'Plan requested',
    icon: Send,
    tile: 'bg-indigo-50 text-primary dark:bg-indigo-500/15 dark:text-indigo-300',
  },
  request_approved: {
    label: 'Request approved',
    icon: CircleCheck,
    tile: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300',
  },
  request_rejected: {
    label: 'Request rejected',
    icon: X,
    tile: 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300',
  },
  cancellation_requested: {
    label: 'Cancellation requested',
    icon: CircleSlash,
    tile: 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300',
  },
  reactivated: {
    label: 'Subscription reactivated',
    icon: RotateCcw,
    tile: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300',
  },
  manually_activated: {
    label: 'Manually activated',
    icon: Zap,
    tile: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300',
  },
  replaced_by_manual_activation: {
    label: 'Replaced by manual activation',
    icon: RefreshCw,
    tile: 'bg-slate-100 text-slate-600 dark:bg-slate-500/15 dark:text-slate-300',
  },
}

const DEFAULT_EVENT_META = {
  icon: History,
  tile: 'bg-slate-100 text-slate-600 dark:bg-slate-500/15 dark:text-slate-300',
}

const eventMeta = (event) => {
  const preset = EVENT_META[event]
  if (preset) return preset
  return { ...DEFAULT_EVENT_META, label: humanize(event, 'Subscription update') }
}

const RESOURCE_META = {
  employees: {
    label: 'Team members',
    icon: Users,
    tile: 'bg-indigo-50 text-primary dark:bg-indigo-500/15 dark:text-indigo-300',
    description: 'Active employee records. Archived, resigned, and terminated profiles are not counted.',
  },
  projects: {
    label: 'Projects',
    icon: FolderKanban,
    tile: 'bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-300',
    description: 'Projects that have not been archived.',
  },
  storage_bytes: {
    label: 'Storage',
    icon: HardDrive,
    tile: 'bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300',
    description: 'Documents, document versions, and message attachments.',
  },
  upload_size_bytes: {
    label: 'Max upload size',
    icon: UploadCloud,
    tile: 'bg-teal-50 text-teal-600 dark:bg-teal-500/15 dark:text-teal-300',
    description: 'The largest single file a member can upload.',
  },
}

const DEFAULT_RESOURCE = {
  icon: Layers,
  tile: 'bg-slate-100 text-slate-600 dark:bg-slate-500/15 dark:text-slate-300',
  description: '',
}

const resourceMeta = (code) => ({
  ...DEFAULT_RESOURCE,
  label: humanize(code, 'Resource'),
  ...(RESOURCE_META[code] || {}),
})

const EMPTY_PROFILE = {
  billing_name: '',
  contact_name: '',
  email: '',
  address: '',
  country: '',
  tax_registration_number: '',
  currency: '',
}

const PROFILE_LIMITS = {
  billing_name: 180,
  contact_name: 180,
  tax_registration_number: 80,
  address: 1000,
}

function normalizeProfile(value) {
  const source = value && typeof value === 'object' ? value : {}
  const next = {}
  for (const key of Object.keys(EMPTY_PROFILE)) {
    next[key] = source[key] == null ? '' : String(source[key])
  }
  return next
}

function validateProfile(values) {
  const errors = {}
  if (values.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)) {
    errors.email = 'Enter a valid email address, e.g. billing@company.com.'
  }
  if (values.country && !/^[A-Za-z]{2}$/.test(values.country)) {
    errors.country = 'Use the 2-letter ISO country code, e.g. US.'
  }
  if (values.currency && !/^[A-Za-z]{3}$/.test(values.currency)) {
    errors.currency = 'Use the 3-letter ISO currency code, e.g. USD.'
  }
  for (const [key, limit] of Object.entries(PROFILE_LIMITS)) {
    if (values[key] && values[key].length > limit) {
      errors[key] = `Keep this under ${formatNumber(limit)} characters.`
    }
  }
  return errors
}

const isCapResource = (code) => code === 'upload_size_bytes'

function formatResourceValue(value, unit) {
  if (value == null || value === '') return '—'
  const number = Number(value)
  if (!Number.isFinite(number)) return String(value)
  return unit === 'bytes' ? formatBytes(number) : formatNumber(number)
}

function usageTone(percent) {
  if (percent == null) return 'indigo'
  if (Number(percent) >= 90) return 'rose'
  if (Number(percent) >= 75) return 'amber'
  return 'indigo'
}

function planPrice(plan) {
  const currency = plan?.currency || 'USD'
  if (plan?.monthly_price == null || plan?.monthly_price === '') {
    return {
      main: 'Custom',
      suffix: '',
      hint: 'Tailored pricing — contact your platform administrator for a quote.',
    }
  }
  const monthly = Number(plan.monthly_price)
  if (!monthly) {
    return { main: 'Free', suffix: '', hint: 'Free forever. No approval or payment is needed.' }
  }
  const annual = plan?.annual_price != null ? Number(plan.annual_price) : null
  const annualHint = annual ? ` Or ${formatMoney(annual, currency)} per year billed annually.` : ''
  return {
    main: formatMoney(monthly, currency),
    suffix: '/ month',
    hint: `Billed monthly once a platform administrator activates the plan.${annualHint}`,
  }
}

function featureRows(features) {
  if (Array.isArray(features)) {
    return features
      .filter(Boolean)
      .map((item, index) => ({
        key: item.code || item.id || `${item.name || 'feature'}-${index}`,
        label: item.name || humanize(item.code, 'Feature'),
        description: item.description || '',
        enabled: item.enabled !== false,
      }))
  }
  return Object.entries(features || {}).map(([code, value]) => ({
    key: code,
    label: value?.name || humanize(code, 'Feature'),
    description: value?.description || '',
    enabled: Boolean(value?.enabled),
  }))
}

/* ------------------------------------------------------------------ */
/* Presentational building blocks                                      */
/* ------------------------------------------------------------------ */

function Panel({ title, description, icon: Icon, action, children, className = '', bodyClassName = '' }) {
  return (
    <section className={cls('surface flex min-w-0 flex-col p-5 sm:p-6', className)}>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          {Icon ? (
            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-indigo-50 text-primary dark:bg-indigo-500/15 dark:text-indigo-300">
              <Icon size={17} aria-hidden="true" />
            </span>
          ) : null}
          <div className="min-w-0">
            <h3 className="card-title">{title}</h3>
            {description ? <p className="mt-1 text-xs leading-5 text-muted">{description}</p> : null}
          </div>
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </div>
      <div className={cls('min-w-0 flex-1', bodyClassName)}>{children}</div>
    </section>
  )
}

function SummaryRow({ label, value, wrap = false }) {
  return (
    <div className={cls('gap-4', wrap ? 'block' : 'flex items-baseline justify-between')}>
      <dt className={cls('text-xs text-muted', wrap && 'mb-1')}>{label}</dt>
      <dd
        className={cls(
          'text-sm font-medium text-heading',
          wrap ? 'whitespace-pre-line break-words leading-6' : 'min-w-0 truncate text-right',
          !value && 'font-normal text-muted',
        )}
        title={!wrap && value ? value : undefined}
      >
        {value || 'Not set'}
      </dd>
    </div>
  )
}

function FeatureList({ rows, columns = 2, emptyText = 'No features configured.' }) {
  if (!rows.length) return <p className="text-sm text-muted">{emptyText}</p>
  return (
    <ul className={cls('grid gap-x-6 gap-y-2.5', columns === 2 ? 'sm:grid-cols-2' : 'grid-cols-1')}>
      {rows.map((row) => (
        <li
          key={row.key}
          className={cls('flex items-start gap-2.5 text-sm leading-6', row.enabled ? 'text-body' : 'text-muted')}
        >
          {row.enabled ? (
            <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300">
              <Check size={12} strokeWidth={2.5} aria-hidden="true" />
            </span>
          ) : (
            <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-surface-2 text-muted">
              <X size={12} strokeWidth={2.5} aria-hidden="true" />
            </span>
          )}
          <span className="min-w-0">
            <span className={cls('block', row.enabled && 'font-medium text-heading')}>{row.label}</span>
            {row.description ? <span className="mt-0.5 block text-xs leading-5 text-muted">{row.description}</span> : null}
          </span>
        </li>
      ))}
    </ul>
  )
}

function UsageMeter({ code, item }) {
  const meta = resourceMeta(code)
  const Icon = meta.icon

  if (isCapResource(code)) {
    return (
      <li className="rounded-xl border border-border bg-surface-2/40 p-3.5">
        <div className="flex items-start gap-3">
          <span className={cls('grid size-9 shrink-0 place-items-center rounded-lg', meta.tile)}>
            <Icon size={17} aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
              <span className="text-sm font-medium text-heading">{meta.label}</span>
              <span className="text-sm font-semibold tabular-nums text-heading">
                {item?.unlimited ? 'Unlimited' : formatResourceValue(item?.limit, item?.unit)}
              </span>
            </div>
            <div className="mt-1 text-[11px] leading-5 text-muted">
              {meta.description || 'Maximum size allowed for a single file.'}
            </div>
          </div>
        </div>
      </li>
    )
  }

  const percent = item?.percent
  const tone = usageTone(percent)
  const limitText = item?.unlimited
    ? '/ Unlimited'
    : item?.limit != null
      ? `/ ${formatResourceValue(item.limit, item.unit)}`
      : ''

  return (
    <li className="rounded-xl border border-border bg-surface-2/40 p-3.5">
      <div className="flex items-start gap-3">
        <span className={cls('grid size-9 shrink-0 place-items-center rounded-lg', meta.tile)}>
          <Icon size={17} aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
            <span className="text-sm font-medium text-heading">{meta.label}</span>
            <span className="text-xs tabular-nums text-muted">
              <strong className="font-semibold text-heading">{formatResourceValue(item?.used, item?.unit)}</strong>{' '}
              {limitText}
            </span>
          </div>
          {percent != null ? (
            <>
              <ProgressBar value={clampPercent(percent)} tone={tone} className="mt-2" label={`${meta.label} usage`} />
              <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] tabular-nums text-muted">
                <span>{formatNumber(Math.round(Number(percent) * 10) / 10)}% used</span>
                {Number(percent) >= 100 ? (
                  <span className="font-semibold text-rose-600 dark:text-rose-400">Limit reached</span>
                ) : Number(percent) >= 90 ? (
                  <span className="font-semibold text-rose-600 dark:text-rose-400">Almost full</span>
                ) : Number(percent) >= 75 ? (
                  <span className="font-semibold text-amber-600 dark:text-amber-400">Approaching limit</span>
                ) : null}
              </div>
            </>
          ) : (
            <div className="mt-1.5 text-[11px] leading-5 text-muted">
              {item?.unlimited ? 'Unlimited on your current plan' : 'No usage limit is set for this resource.'}
            </div>
          )}
        </div>
      </div>
    </li>
  )
}

function UsageCard({ code, item }) {
  const meta = resourceMeta(code)
  const Icon = meta.icon

  if (isCapResource(code)) {
    return (
      <article className="surface flex flex-col p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3">
            <span className={cls('grid size-10 shrink-0 place-items-center rounded-lg', meta.tile)}>
              <Icon size={19} aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h3 className="text-base font-semibold text-heading">{meta.label}</h3>
              <p className="mt-0.5 text-xs leading-5 text-muted">{meta.description}</p>
            </div>
          </div>
          <Badge tone="indigo">Per-file limit</Badge>
        </div>
        <div className="mt-5">
          <div className="kpi-value break-words">
            {item?.unlimited ? 'Unlimited' : formatResourceValue(item?.limit, item?.unit)}
          </div>
          <p className="mt-1 text-xs leading-5 text-muted">
            {item?.unlimited ? 'Members can upload files of any size.' : 'Maximum size for a single uploaded file.'}
          </p>
        </div>
        <p className="mt-4 border-t border-border pt-3.5 text-xs leading-5 text-muted">
          This is a per-file cap rather than a running total, so there is no usage bar to track.
        </p>
      </article>
    )
  }

  const percent = item?.percent
  const tone = usageTone(percent)
  const limit = Number(item?.limit)
  const used = Number(item?.used)
  const remaining = Number.isFinite(limit) && Number.isFinite(used) ? Math.max(0, limit - used) : null

  return (
    <article className="surface flex flex-col p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span className={cls('grid size-10 shrink-0 place-items-center rounded-lg', meta.tile)}>
            <Icon size={19} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h3 className="text-base font-semibold text-heading">{meta.label}</h3>
            {meta.description ? <p className="mt-0.5 text-xs leading-5 text-muted">{meta.description}</p> : null}
          </div>
        </div>
        {item?.unlimited ? <Badge tone="green">Unlimited</Badge> : null}
      </div>

      <div className="mt-5 flex flex-wrap items-end justify-between gap-x-3 gap-y-1">
        <div className="kpi-value break-words">{formatResourceValue(item?.used, item?.unit)}</div>
        <div className="pb-1 text-xs tabular-nums text-muted">
          {item?.unlimited
            ? 'No limit on your plan'
            : item?.limit != null
              ? `of ${formatResourceValue(item.limit, item.unit)} included`
              : 'No limit set'}
        </div>
      </div>

      {percent != null ? (
        <div className="mt-4">
          <ProgressBar
            value={clampPercent(percent)}
            tone={tone}
            className="!h-2.5"
            label={`${meta.label} usage`}
          />
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
            <span className="font-semibold text-heading">
              {formatNumber(Math.round(Number(percent) * 10) / 10)}% used
            </span>
            {Number(percent) >= 100 ? (
              <Badge tone="rose">Limit reached</Badge>
            ) : Number(percent) >= 90 ? (
              <Badge tone="rose">Almost full</Badge>
            ) : Number(percent) >= 75 ? (
              <Badge tone="amber">Approaching limit</Badge>
            ) : remaining != null ? (
              <span className="text-muted">{formatResourceValue(remaining, item?.unit)} remaining</span>
            ) : null}
          </div>
        </div>
      ) : (
        <p className="mt-4 border-t border-border pt-3.5 text-xs leading-5 text-muted">
          {item?.unlimited
            ? 'Your plan does not cap this resource.'
            : 'Your plan does not define a cap for this resource.'}
        </p>
      )}
    </article>
  )
}

function PlanCard({ plan, state, busy, onSelect }) {
  const price = planPrice(plan)
  const limits = plan.limits || []
  const features = featureRows(plan.features || [])
  const isCurrent = state === 'current'
  const isPending = state === 'pending'
  const isDowngradeBlocked = state === 'downgrade'
  const isFree = plan.code === 'free'

  let label = isFree ? 'Switch to Free' : `Request ${plan.name}`
  let icon = isFree ? Zap : Send
  if (isCurrent) {
    label = 'Current plan'
    icon = BadgeCheck
  } else if (isPending) {
    label = 'Awaiting approval'
    icon = Clock3
  } else if (isDowngradeBlocked) {
    label = 'Contact admin to downgrade'
    icon = Lock
  }
  const disabled = isCurrent || isPending || isDowngradeBlocked || busy

  return (
    <article
      className={cls(
        'surface relative flex min-w-0 flex-col p-5 transition sm:p-6',
        isCurrent && 'border-indigo-400 ring-2 ring-indigo-500/15 dark:border-indigo-500/60',
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-lg font-semibold tracking-tight text-heading">{plan.name}</h3>
            {plan.is_featured ? (
              <Badge tone="indigo">
                <Sparkles size={12} aria-hidden="true" />
                Featured
              </Badge>
            ) : null}
            {isCurrent ? (
              <Badge tone="green" dot>
                Current plan
              </Badge>
            ) : null}
          </div>
          {plan.short_description || plan.description ? (
            <p className="mt-1.5 text-sm leading-6 text-muted">{plan.short_description || plan.description}</p>
          ) : null}
        </div>
        {isCurrent ? (
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-indigo-50 text-primary dark:bg-indigo-500/15 dark:text-indigo-300">
            <BadgeCheck size={19} aria-hidden="true" />
          </span>
        ) : null}
      </div>

      <div className="mt-5 border-y border-border py-4">
        <div className="flex flex-wrap items-baseline gap-x-1.5">
          <span className="text-3xl font-bold tracking-tight tabular-nums text-heading">{price.main}</span>
          {price.suffix ? <span className="text-sm font-medium text-muted">{price.suffix}</span> : null}
        </div>
        <p className="mt-1.5 text-xs leading-5 text-muted">{price.hint}</p>
      </div>

      <div className="mt-4">
        <div className="mb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">Limits</div>
        {limits.length ? (
          <dl className="space-y-2">
            {limits.map((limit) => (
              <div
                key={limit.id || limit.resource_code}
                className="flex items-baseline justify-between gap-3 text-sm"
              >
                <dt className="min-w-0 truncate text-body">{resourceMeta(limit.resource_code).label}</dt>
                <dd className="shrink-0 font-semibold tabular-nums text-heading">
                  {limit.unlimited ? 'Unlimited' : formatResourceValue(limit.limit_value, limit.unit)}
                </dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="text-xs text-muted">No limits listed for this plan.</p>
        )}
      </div>

      <div className="mt-4">
        <div className="mb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">Features</div>
        <FeatureList rows={features} columns={1} emptyText="No features listed for this plan." />
      </div>

      <div className="mt-auto pt-5">
        <Button
          variant={isFree && !isCurrent ? 'secondary' : 'primary'}
          icon={icon}
          className="w-full"
          disabled={disabled}
          loading={busy}
          onClick={() => onSelect(plan)}
        >
          {label}
        </Button>
        {isDowngradeBlocked ? (
          <p className="mt-2 text-center text-[11px] leading-5 text-muted">
            Ask a platform administrator to move a paid plan to Free.
          </p>
        ) : null}
        {isPending && !isCurrent ? (
          <p className="mt-2 text-center text-[11px] leading-5 text-muted">
            Available after your pending request is reviewed.
          </p>
        ) : null}
      </div>
    </article>
  )
}

function RequestPlanModal({ plan, interval, onIntervalChange, onClose, onConfirm, busy, error }) {
  const open = Boolean(plan)
  const currency = plan?.currency || 'USD'
  const monthly = plan?.monthly_price != null && plan?.monthly_price !== '' ? Number(plan.monthly_price) : null
  const annual = plan?.annual_price != null && plan?.annual_price !== '' ? Number(plan.annual_price) : null
  const activeAmount = interval === 'annual' ? annual : monthly
  const selectedPrice =
    activeAmount == null
      ? 'Custom'
      : activeAmount === 0
        ? 'Free'
        : formatMoney(activeAmount, currency)

  const options = [
    { key: 'monthly', label: 'Monthly', amount: monthly, disabled: monthly == null },
    { key: 'annual', label: 'Annual', amount: annual, disabled: annual == null },
  ]

  return (
    <Modal
      open={open}
      onClose={busy ? undefined : onClose}
      title={plan ? `Request the ${plan.name} plan` : 'Request a plan'}
      description="Paid plans are activated manually by a platform administrator."
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button icon={Send} loading={busy} onClick={onConfirm}>
            {busy ? 'Submitting…' : 'Submit request'}
          </Button>
        </>
      }
    >
      {plan ? (
        <div className="space-y-4">
          {error ? <Alert tone="error">{error}</Alert> : null}

          <div className="rounded-xl border border-border bg-surface-2/50 p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="text-base font-semibold text-heading">{plan.name}</div>
                <p className="mt-0.5 text-xs leading-5 text-muted">
                  {plan.short_description || plan.description || 'Review the billing interval before submitting.'}
                </p>
              </div>
              <div className="shrink-0 text-right">
                <div className="text-xl font-bold tabular-nums text-heading">{selectedPrice}</div>
                <div className="text-[11px] text-muted">
                  {activeAmount == null ? 'pricing' : interval === 'annual' ? 'per year' : 'per month'}
                </div>
              </div>
            </div>

            <div className="mt-4" role="radiogroup" aria-label="Billing interval">
              <div className="mb-1.5 text-xs font-medium text-muted">Billing interval</div>
              <div className="grid grid-cols-2 gap-2">
                {options.map((option) => {
                  const active = interval === option.key
                  return (
                    <button
                      key={option.key}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      disabled={busy || option.disabled}
                      onClick={() => onIntervalChange(option.key)}
                      className={cls(
                        'rounded-lg border px-3 py-2.5 text-left transition disabled:cursor-not-allowed disabled:opacity-50',
                        active
                          ? 'border-primary bg-indigo-50/70 ring-2 ring-indigo-500/15 dark:bg-indigo-500/10'
                          : 'border-border bg-surface hover:border-border-strong',
                      )}
                    >
                      <span className="flex items-center justify-between gap-2">
                        <span className={cls('text-sm font-semibold', active ? 'text-primary' : 'text-heading')}>
                          {option.label}
                        </span>
                        <span
                          className={cls(
                            'grid size-4 place-items-center rounded-full border',
                            active ? 'border-primary bg-primary text-white' : 'border-border-strong text-transparent',
                          )}
                          aria-hidden="true"
                        >
                          <Check size={10} strokeWidth={3} />
                        </span>
                      </span>
                      <span className="mt-0.5 block text-xs tabular-nums text-muted">
                        {option.amount == null
                          ? 'Not offered'
                          : option.amount === 0
                            ? 'Free'
                            : formatMoney(option.amount, currency)}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>
          </div>

          <Alert tone="info" title="No payment is processed">
            Submitting sends a request to a platform administrator. No card details are collected, no charge is made,
            and your current plan stays active until the request is approved and activated.
          </Alert>
        </div>
      ) : null}
    </Modal>
  )
}

function InvoiceViewModal({ invoice, onClose }) {
  const items = invoice?.items || []
  const currency = invoice?.currency || 'USD'
  return (
    <Modal
      open={Boolean(invoice)}
      onClose={onClose}
      title={invoice?.invoice_number || 'Invoice'}
      description={invoice ? `Issued ${formatDate(invoice.issued_at)}` : ''}
      size="lg"
      footer={
        <Button variant="secondary" onClick={onClose}>
          Close
        </Button>
      }
    >
      {invoice ? (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <StatusBadge status={invoice.status} tone={INVOICE_TONES[invoice.status]} />
            <div className="text-right">
              <div className="text-[11px] font-medium uppercase tracking-[0.12em] text-muted">Total</div>
              <div className="text-2xl font-bold tabular-nums text-heading">
                {formatMoney(invoice.total, currency)}
              </div>
            </div>
          </div>

          <dl className="grid grid-cols-2 gap-3 rounded-xl border border-border bg-surface-2/40 p-4 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-xs text-muted">Issued</dt>
              <dd className="mt-0.5 font-medium tabular-nums text-heading">{formatDate(invoice.issued_at)}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted">Due</dt>
              <dd className="mt-0.5 font-medium tabular-nums text-heading">{formatDate(invoice.due_at)}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted">Paid</dt>
              <dd className="mt-0.5 font-medium tabular-nums text-heading">
                {invoice.paid_at ? formatDate(invoice.paid_at) : 'Not paid'}
              </dd>
            </div>
          </dl>

          <div>
            <h4 className="mb-2 text-sm font-semibold text-heading">Line items</h4>
            {items.length ? (
              <div className="overflow-hidden rounded-xl border border-border">
                <div className="overflow-x-auto">
                  <table className="data-table min-w-[440px]">
                    <thead>
                      <tr>
                        <th>Description</th>
                        <th className="text-right">Qty</th>
                        <th className="text-right">Unit price</th>
                        <th className="text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      {items.map((item, index) => (
                        <tr key={`${item.description || 'item'}-${index}`}>
                          <td className="font-medium text-heading">{item.description || 'Item'}</td>
                          <td className="text-right tabular-nums">{formatNumber(item.quantity)}</td>
                          <td className="text-right tabular-nums">{formatMoney(item.unit_price, currency)}</td>
                          <td className="text-right font-semibold tabular-nums text-heading">
                            {formatMoney(item.amount, currency)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              <p className="rounded-xl border border-dashed border-border bg-surface-2/40 p-4 text-sm text-muted">
                No line items were recorded for this invoice.
              </p>
            )}
          </div>

          <dl className="ml-auto max-w-xs space-y-2 text-sm">
            <div className="flex items-center justify-between gap-6">
              <dt className="text-muted">Subtotal</dt>
              <dd className="font-medium tabular-nums text-heading">{formatMoney(invoice.subtotal, currency)}</dd>
            </div>
            <div className="flex items-center justify-between gap-6">
              <dt className="text-muted">Tax</dt>
              <dd className="font-medium tabular-nums text-heading">{formatMoney(invoice.tax_total, currency)}</dd>
            </div>
            <div className="flex items-center justify-between gap-6 border-t border-border pt-2">
              <dt className="font-semibold text-heading">Total</dt>
              <dd className="text-base font-bold tabular-nums text-heading">{formatMoney(invoice.total, currency)}</dd>
            </div>
          </dl>

          {invoice.notes ? (
            <div>
              <h4 className="mb-1.5 text-sm font-semibold text-heading">Notes</h4>
              <p className="whitespace-pre-line rounded-xl border border-border bg-surface-2/40 p-4 text-sm leading-6 text-body">
                {invoice.notes}
              </p>
            </div>
          ) : null}
        </div>
      ) : null}
    </Modal>
  )
}

function BillingLoading() {
  return (
    <div className="surface" aria-label="Loading billing information">
      <LoadingCircle label="Loading billing information…" minHeight="280px" />
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Main component                                                      */
/* ------------------------------------------------------------------ */

export default function Billing() {
  const { current: organization } = useOrganization()
  const organizationId = organization?.id ?? null

  const [section, setSection] = useState('overview')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [loadedSections, setLoadedSections] = useState({})
  const [error, setError] = useState('')

  const [subscription, setSubscription] = useState(null)
  const [entitlements, setEntitlements] = useState({})
  const [pending, setPending] = useState([])
  const [plans, setPlans] = useState([])
  const [usage, setUsage] = useState(null)
  const [history, setHistory] = useState([])
  const [invoices, setInvoices] = useState([])

  const [profile, setProfile] = useState(EMPTY_PROFILE)
  const [profileBaseline, setProfileBaseline] = useState(EMPTY_PROFILE)
  const [profileErrors, setProfileErrors] = useState({})
  const [profileUpdatedAt, setProfileUpdatedAt] = useState(null)
  const [savingProfile, setSavingProfile] = useState(false)

  const [requestPlan, setRequestPlan] = useState(null)
  const [requestInterval, setRequestInterval] = useState('monthly')
  const [requestError, setRequestError] = useState('')
  const [requesting, setRequesting] = useState(false)
  const [activatingId, setActivatingId] = useState(null)

  const [cancelOpen, setCancelOpen] = useState(false)
  const [cancelReason, setCancelReason] = useState('')
  const [cancelling, setCancelling] = useState(false)
  const [reactivating, setReactivating] = useState(false)

  const [activeInvoiceId, setActiveInvoiceId] = useState(null)

  const seqRef = useRef(0)
  const orgIdRef = useRef(organizationId)

  /* ----------------------------- Loader ----------------------------- */

  const load = useCallback(async (targetSection = 'overview', { silent = false } = {}) => {
    const seq = (seqRef.current += 1)
    if (!silent) setBusy(true)
    setError('')

    /* Fetch only the endpoints the active tab renders. */
    const keys = SECTION_ENDPOINTS[targetSection] || SECTION_ENDPOINTS.overview
    const results = await Promise.allSettled(keys.map((key) => api.get(BILLING_ENDPOINTS[key])))
    if (seqRef.current !== seq) return

    const failed = results.find((result) => result.status === 'rejected')
    if (failed) {
      setError(errorMessage(failed.reason, 'Unable to load billing information. Check your permissions and try again.'))
    }

    keys.forEach((key, index) => {
      const result = results[index]
      if (result.status !== 'fulfilled') return
      const payload = result.value.data
      if (key === 'current') {
        const value = unwrap(payload) || {}
        setSubscription(value.subscription || null)
        setEntitlements(value.entitlements && typeof value.entitlements === 'object' ? value.entitlements : {})
        setPending(Array.isArray(value.pending_requests) ? value.pending_requests : [])
      } else if (key === 'plans') {
        setPlans(getList(payload))
      } else if (key === 'usage') {
        const value = unwrap(payload)
        setUsage(value && typeof value === 'object' ? value : null)
      } else if (key === 'history') {
        setHistory(getList(payload))
      } else if (key === 'profile') {
        const value = unwrap(payload) || {}
        const next = normalizeProfile(value)
        setProfile(next)
        setProfileBaseline(next)
        setProfileUpdatedAt(value.updated_at || null)
        setProfileErrors({})
      } else if (key === 'invoices') {
        setInvoices(getList(payload))
      }
    })

    setLoadedSections((current) => ({ ...current, [targetSection]: true }))
    setLoading(false)
    setBusy(false)
  }, [])

  /* Invalidate cached tabs and reload just the requested one. */
  const reloadSection = useCallback(
    (targetSection = section, { silent = false } = {}) => {
      clearApiCache()
      setLoadedSections({ [targetSection]: true })
      return load(targetSection, { silent })
    },
    [load, section],
  )

  useEffect(() => {
    if (loadedSections[section]) {
      setLoading(false)
      return
    }
    setLoading(true)
    load(section)
  }, [load, loadedSections, section])

  /* Reload from scratch when the active organization changes. */
  useEffect(() => {
    if (orgIdRef.current === organizationId) return
    orgIdRef.current = organizationId
    setSection('overview')
    setLoadedSections({})
    setLoading(true)
    setError('')
    setSubscription(null)
    setEntitlements({})
    setPending([])
    setPlans([])
    setUsage(null)
    setHistory([])
    setInvoices([])
    setProfile(EMPTY_PROFILE)
    setProfileBaseline(EMPTY_PROFILE)
    setProfileErrors({})
    setProfileUpdatedAt(null)
    setRequestPlan(null)
    setRequestError('')
    setCancelOpen(false)
    setActiveInvoiceId(null)
  }, [organizationId])

  /* ----------------------------- Derived data ----------------------------- */

  const currentPlanId = subscription?.plan ? String(subscription.plan) : null

  const currentPlan = useMemo(
    () => (currentPlanId ? plans.find((plan) => String(plan.id) === currentPlanId) || null : null),
    [plans, currentPlanId],
  )

  const currentIsFree = !subscription || subscription.plan_code === 'free' || currentPlan?.code === 'free'
  const hasPending = pending.length > 0

  const sortedPlans = useMemo(
    () =>
      [...plans].sort(
        (a, b) =>
          (Number(a.display_order) || 0) - (Number(b.display_order) || 0) ||
          String(a.name || '').localeCompare(String(b.name || '')),
      ),
    [plans],
  )

  const resourceEntries = useMemo(() => {
    const resources = usage?.resources && typeof usage.resources === 'object' ? usage.resources : {}
    return Object.entries(resources).map(([code, item]) => ({ code, item: item || {} }))
  }, [usage])

  const featureRowsList = useMemo(() => featureRows(entitlements), [entitlements])

  const dirty = useMemo(() => JSON.stringify(profile) !== JSON.stringify(profileBaseline), [profile, profileBaseline])

  const profileHasDetails = useMemo(
    () => Object.values(profileBaseline).some((value) => String(value || '').trim()),
    [profileBaseline],
  )

  const activeInvoice = useMemo(
    () =>
      activeInvoiceId ? invoices.find((invoice) => String(invoice.id) === String(activeInvoiceId)) || null : null,
    [invoices, activeInvoiceId],
  )

  const planState = (plan) => {
    if (currentPlanId && String(plan.id) === currentPlanId) return 'current'
    if (hasPending) return 'pending'
    if (plan.code === 'free' && subscription && !currentIsFree) return 'downgrade'
    return 'available'
  }

  /* ----------------------------- Handlers ----------------------------- */

  const handleSelectPlan = async (plan) => {
    const state = planState(plan)
    if (state !== 'available' || requesting || activatingId) return

    if (plan.code === 'free') {
      setActivatingId(plan.id)
      try {
        const { data } = await api.post('/v1/subscriptions/select-plan/', { plan: plan.id, interval: 'monthly' })
        const result = unwrap(data) || {}
        if (result.status === 'active') {
          toast.success('Free plan activated.')
        } else {
          toast.info('Request submitted — awaiting manual approval. No payment was processed.')
        }
        await reloadSection('plans', { silent: true })
      } catch (err) {
        toast.error(errorMessage(err, 'The Free plan could not be activated.'))
      } finally {
        setActivatingId(null)
      }
      return
    }

    const annualAllowed = plan.annual_price != null && plan.annual_price !== ''
    setRequestError('')
    setRequestInterval(subscription?.interval === 'annual' && annualAllowed ? 'annual' : 'monthly')
    setRequestPlan(plan)
  }

  const closeRequestModal = () => {
    if (requesting) return
    setRequestPlan(null)
    setRequestError('')
  }

  const submitPlanRequest = async () => {
    if (!requestPlan || requesting) return
    setRequesting(true)
    setRequestError('')
    try {
      const { data } = await api.post('/v1/subscriptions/select-plan/', {
        plan: requestPlan.id,
        interval: requestInterval,
      })
      const result = unwrap(data) || {}
      const conflicts = Array.isArray(result.usage_conflicts) ? result.usage_conflicts : []
      if (result.status === 'active') {
        toast.success(`${requestPlan.name} plan activated.`)
      } else if (conflicts.length) {
        toast.info(
          'Request submitted — awaiting manual approval. Some current usage exceeds the requested plan limits.',
        )
      } else {
        toast.success('Request submitted — awaiting manual approval. No payment was processed.')
      }
      setRequestPlan(null)
      setSection('overview')
      await reloadSection('overview', { silent: true })
    } catch (err) {
      setRequestError(errorMessage(err, 'The plan request could not be submitted.'))
    } finally {
      setRequesting(false)
    }
  }

  const openCancelDialog = () => {
    setCancelReason('')
    setCancelOpen(true)
  }

  const closeCancelDialog = () => {
    if (cancelling) return
    setCancelOpen(false)
  }

  const confirmCancel = async () => {
    if (cancelling) return
    setCancelling(true)
    try {
      await api.post('/v1/subscriptions/cancel/', {
        at_period_end: true,
        reason: cancelReason.trim() || 'Cancelled by organization administrator',
      })
      toast.success('Cancellation scheduled for the end of the current period.')
      setCancelOpen(false)
      await reloadSection(section, { silent: true })
    } catch (err) {
      toast.error(errorMessage(err, 'The subscription could not be scheduled for cancellation.'))
    } finally {
      setCancelling(false)
    }
  }

  const reactivateSubscription = async () => {
    if (reactivating) return
    setReactivating(true)
    try {
      await api.post('/v1/subscriptions/reactivate/')
      toast.success('Subscription reactivated. It will renew as usual.')
      await reloadSection(section, { silent: true })
    } catch (err) {
      toast.error(errorMessage(err, 'The subscription could not be reactivated.'))
    } finally {
      setReactivating(false)
    }
  }

  const updateProfileField = (key, value) => {
    setProfile((current) => ({ ...current, [key]: value }))
    setProfileErrors((current) => {
      if (!current[key]) return current
      const next = { ...current }
      delete next[key]
      return next
    })
  }

  const resetProfile = () => {
    if (savingProfile) return
    setProfile(profileBaseline)
    setProfileErrors({})
  }

  const saveProfile = async (event) => {
    event.preventDefault()
    if (savingProfile || !dirty) return

    const payload = {}
    for (const key of Object.keys(EMPTY_PROFILE)) {
      const value = String(profile[key] ?? '').trim()
      if (key === 'currency' && !value) continue
      payload[key] = value
    }

    const errors = validateProfile(payload)
    if (Object.keys(errors).length) {
      setProfileErrors(errors)
      toast.error('Check the highlighted billing details and try again.')
      return
    }

    setSavingProfile(true)
    setProfileErrors({})
    try {
      const { data } = await api.patch('/v1/billing/profile/', payload)
      const value = unwrap(data) || {}
      const next = normalizeProfile(value)
      setProfile(next)
      setProfileBaseline(next)
      if (value.updated_at) setProfileUpdatedAt(value.updated_at)
      toast.success('Billing profile saved.')
    } catch (err) {
      toast.error(errorMessage(err, 'The billing profile could not be saved.'))
      const body = err?.response?.data
      if (body && typeof body === 'object' && !Array.isArray(body)) {
        const mapped = {}
        for (const key of Object.keys(EMPTY_PROFILE)) {
          const value = body[key]
          if (Array.isArray(value) && value.length) mapped[key] = String(value[0])
          else if (typeof value === 'string' && value) mapped[key] = value
        }
        if (Object.keys(mapped).length) setProfileErrors(mapped)
      }
    } finally {
      setSavingProfile(false)
    }
  }

  /* ----------------------------- Render ----------------------------- */

  const tabItems = TABS.map((item) => {
    if (item.key === 'history' && history.length) return { ...item, count: history.length }
    if (item.key === 'invoices' && invoices.length) return { ...item, count: invoices.length }
    return item
  })

  let body = null

  if (section === 'overview') {
    const status = subscription?.status || ''
    const planName = subscription?.plan_name || currentPlan?.name || 'Current plan'
    const cancelScheduled = Boolean(subscription?.cancel_at_period_end)
    const periodEnd = subscription ? formatDate(subscription.ends_at || subscription.renewal_at) : '—'

    body = (
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,.7fr)]">
        <div className="min-w-0 space-y-4">
          <Panel
            title="Current plan"
            description="The plan and entitlements currently applied to this organization."
            icon={Sparkles}
            action={subscription ? <StatusBadge status={status} tone={SUBSCRIPTION_TONES[status]} /> : null}
          >
            {subscription ? (
              <>
                <div className="flex min-w-0 items-start gap-3.5">
                  <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-indigo-50 text-primary dark:bg-indigo-500/15 dark:text-indigo-300">
                    {currentIsFree ? <Zap size={22} aria-hidden="true" /> : <Sparkles size={22} aria-hidden="true" />}
                  </span>
                  <div className="min-w-0">
                    <h2 className="text-2xl font-bold tracking-tight text-heading">{planName}</h2>
                    <p className="mt-1 text-sm leading-6 text-muted">
                      {currentPlan?.short_description ||
                        currentPlan?.description ||
                        (currentIsFree
                          ? 'Core workspace features at no cost.'
                          : 'Paid plan activated for this organization.')}
                    </p>
                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                      <Badge tone="indigo">{humanize(subscription.interval || 'monthly')} billing</Badge>
                      {subscription.plan_code ? <Badge tone="slate">{humanize(subscription.plan_code)}</Badge> : null}
                      {subscription.activation_reason ? (
                        <Badge tone="slate">{subscription.activation_reason}</Badge>
                      ) : null}
                    </div>
                  </div>
                </div>

                {cancelScheduled ? (
                  <Alert
                    tone="warning"
                    title="Scheduled to cancel"
                    className="mt-5"
                    action={
                      <Button
                        size="sm"
                        variant="secondary"
                        icon={RotateCcw}
                        loading={reactivating}
                        disabled={reactivating}
                        onClick={reactivateSubscription}
                        className="shrink-0"
                      >
                        Reactivate
                      </Button>
                    }
                  >
                    Your plan stays active until {periodEnd} and will not renew after that.
                  </Alert>
                ) : null}

                <dl className="mt-5 grid gap-4 border-t border-border pt-4 sm:grid-cols-3">
                  <div>
                    <dt className="text-xs text-muted">Started</dt>
                    <dd className="mt-1 text-sm font-semibold tabular-nums text-heading">
                      {formatDate(subscription.starts_at)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted">{cancelScheduled ? 'Access ends' : 'Renewal'}</dt>
                    <dd className="mt-1 text-sm font-semibold tabular-nums text-heading">
                      {cancelScheduled
                        ? periodEnd
                        : subscription.renewal_at
                          ? formatDate(subscription.renewal_at)
                          : 'No renewal date'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted">Trial ends</dt>
                    <dd className="mt-1 text-sm font-semibold tabular-nums text-heading">
                      {subscription.trial_ends_at ? formatDate(subscription.trial_ends_at) : 'Not on trial'}
                    </dd>
                  </div>
                </dl>

                {!cancelScheduled ? (
                  <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
                    <p className="text-xs leading-5 text-muted">
                      Cancelling keeps your access until the end of the current billing period.
                    </p>
                    <Button
                      variant="secondary"
                      size="sm"
                      icon={CircleSlash}
                      onClick={openCancelDialog}
                      className="shrink-0 text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:text-rose-400 dark:hover:bg-rose-500/15 dark:hover:text-rose-300"
                    >
                      Cancel at renewal
                    </Button>
                  </div>
                ) : null}
              </>
            ) : (
              <EmptyState
                icon={Package}
                title="No active plan"
                description="Your organization doesn't have an active plan assigned yet. Choose a plan to unlock workspace features."
                action={
                  <Button icon={ArrowRight} onClick={() => setSection('plans')}>
                    Browse plans
                  </Button>
                }
                className="py-8"
              />
            )}
          </Panel>

          <Panel
            title="Plan features"
            description={
              subscription ? `What's included with the ${planName} plan.` : 'Features appear once a plan is active.'
            }
            icon={Layers}
          >
            {featureRowsList.length ? (
              <FeatureList rows={featureRowsList} columns={2} />
            ) : (
              <p className="rounded-xl border border-dashed border-border bg-surface-2/40 px-4 py-5 text-sm leading-6 text-muted">
                {subscription
                  ? 'No feature entitlements are configured for this plan yet.'
                  : 'No plan is active, so no features are enabled yet.'}
              </p>
            )}
          </Panel>
        </div>

        <div className="min-w-0 space-y-4">
          <Panel
            title="Pending requests"
            description="Plan changes waiting for a platform administrator."
            icon={Clock3}
            action={
              hasPending ? (
                <Badge tone="amber" dot>
                  {pending.length} pending
                </Badge>
              ) : null
            }
          >
            {hasPending ? (
              <ul className="space-y-3">
                {pending.map((request) => {
                  const conflicts = Array.isArray(request.usage_conflicts) ? request.usage_conflicts : []
                  return (
                    <li
                      key={request.id}
                      className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 dark:border-amber-500/30 dark:bg-amber-500/10"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300">
                            <Send size={15} aria-hidden="true" />
                          </span>
                          <div className="truncate text-sm font-semibold text-heading">
                            {request.plan || 'Plan request'}
                          </div>
                        </div>
                        <StatusBadge status={request.status || 'pending'} tone="amber" />
                      </div>
                      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                        <Badge tone={REQUEST_TONES[request.request_type] || 'slate'}>
                          {humanize(request.request_type || 'request')}
                        </Badge>
                        <span className="text-[11px] text-muted">No payment has been processed</span>
                      </div>
                      {conflicts.length ? (
                        <div className="mt-3 rounded-lg border border-amber-200/80 bg-surface/70 p-3 dark:border-amber-500/25">
                          <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-800 dark:text-amber-300">
                            <TriangleAlert size={13} aria-hidden="true" />
                            Current usage exceeds the requested plan
                          </div>
                          <ul className="mt-1.5 space-y-1 text-xs leading-5 text-body">
                            {conflicts.map((conflict, index) => (
                              <li
                                key={`${conflict.resource_code || 'resource'}-${index}`}
                                className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5"
                              >
                                <span>{resourceMeta(conflict.resource_code).label}</span>
                                <span className="tabular-nums text-muted">
                                  <strong className="font-semibold text-heading">
                                    {formatResourceValue(conflict.used, conflict.unit)}
                                  </strong>{' '}
                                  used · limit {formatResourceValue(conflict.limit, conflict.unit)}
                                </span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ) : null}
                    </li>
                  )
                })}
              </ul>
            ) : (
              <div className="flex items-start gap-3 rounded-xl border border-dashed border-border bg-surface-2/40 p-4">
                <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-surface text-muted">
                  <CircleCheck size={17} aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-medium text-heading">Nothing pending</div>
                  <p className="mt-0.5 text-xs leading-5 text-muted">
                    Plan requests appear here until a platform administrator reviews them.
                  </p>
                </div>
              </div>
            )}
          </Panel>

          <Panel
            title="Resource use"
            description={
              usage?.subscription_status
                ? `Live usage on the ${humanize(usage.subscription_status)} plan.`
                : 'Live usage against your plan limits.'
            }
            icon={Gauge}
            action={
              <Button size="sm" variant="soft" iconRight={ChevronRight} onClick={() => setSection('usage')}>
                View all
              </Button>
            }
          >
            {resourceEntries.length ? (
              <ul className="space-y-2.5">
                {resourceEntries.map(({ code, item }) => (
                  <UsageMeter key={code} code={code} item={item} />
                ))}
              </ul>
            ) : (
              <p className="rounded-xl border border-dashed border-border bg-surface-2/40 px-4 py-5 text-sm leading-6 text-muted">
                Usage data is not available yet. Refresh to try again.
              </p>
            )}
          </Panel>

          <Panel
            title="Billing details"
            description="Used on invoices and billing records."
            icon={Building2}
            action={
              <Button size="sm" variant="soft" iconRight={ChevronRight} onClick={() => setSection('profile')}>
                {profileHasDetails ? 'Edit' : 'Add details'}
              </Button>
            }
          >
            {profileHasDetails ? (
              <dl className="space-y-2.5">
                <SummaryRow label="Billing name" value={profileBaseline.billing_name} />
                <SummaryRow label="Contact" value={profileBaseline.contact_name} />
                <SummaryRow label="Email" value={profileBaseline.email} />
                <SummaryRow label="Country" value={profileBaseline.country} />
                <SummaryRow label="Currency" value={profileBaseline.currency} />
                {profileBaseline.tax_registration_number ? (
                  <SummaryRow label="Tax ID" value={profileBaseline.tax_registration_number} />
                ) : null}
              </dl>
            ) : (
              <div className="rounded-xl border border-dashed border-border bg-surface-2/40 p-4 text-sm leading-6 text-muted">
                No billing details have been added yet. Add an organization name, contact, and address so records are
                ready when needed.
              </div>
            )}
          </Panel>
        </div>
      </div>
    )
  } else if (section === 'plans') {
    body = (
      <div>
        <Alert tone="info" title="Plans are activated manually" className="mb-4">
          Paid plans create a pending request for a platform administrator. No card is collected and no payment is
          processed in SahaCollab.
        </Alert>
        {hasPending ? (
          <Alert tone="warning" title="You already have a pending request" className="mb-4">
            A new plan can be requested once your current request has been reviewed. You can check its status on the
            Overview tab.
          </Alert>
        ) : null}

        {sortedPlans.length ? (
          <div className="grid items-stretch gap-4 md:grid-cols-2 xl:grid-cols-3">
            {sortedPlans.map((plan) => (
              <PlanCard
                key={plan.id}
                plan={plan}
                state={planState(plan)}
                busy={activatingId === plan.id}
                onSelect={handleSelectPlan}
              />
            ))}
          </div>
        ) : (
          <div className="surface">
            <EmptyState
              icon={Package}
              title="No plans are available"
              description="No public plans are published yet. Contact your platform administrator to have a plan assigned to your organization."
            />
          </div>
        )}
      </div>
    )
  } else if (section === 'usage') {
    body = (
      <div>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm leading-6 text-muted">
            Usage is calculated live from workspace records
            {usage?.subscription_status ? (
              <>
                {' '}
                on your <span className="font-semibold text-heading">{humanize(usage.subscription_status)}</span> plan
              </>
            ) : null}
            .
          </p>
          {hasPending ? (
            <Badge tone="amber" dot>
              Plan change pending
            </Badge>
          ) : null}
        </div>

        {resourceEntries.length ? (
          <div className="grid gap-4 sm:grid-cols-2">
            {resourceEntries.map(({ code, item }) => (
              <UsageCard key={code} code={code} item={item} />
            ))}
          </div>
        ) : (
          <div className="surface">
            <EmptyState
              icon={Gauge}
              title="No usage data yet"
              description="Usage appears once a plan with resource limits is active for this organization."
            />
          </div>
        )}

        <p className="mt-4 text-xs leading-5 text-muted">
          Usage counts active records only: archived, resigned, and terminated employees and archived projects are
          excluded. Storage includes documents, document versions, and message attachments. Max upload size is a
          per-file cap, not a running total.
        </p>
      </div>
    )
  } else if (section === 'profile') {
    body = (
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Panel
          title="Billing profile"
          description="These details appear on invoices and billing records for this organization."
          icon={Building2}
        >
          <form onSubmit={saveProfile} noValidate>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label="Billing organization"
                htmlFor="billing_name"
                error={profileErrors.billing_name}
                className="sm:col-span-2"
              >
                <input
                  id="billing_name"
                  className="input"
                  type="text"
                  autoComplete="organization"
                  value={profile.billing_name}
                  onChange={(event) => updateProfileField('billing_name', event.target.value)}
                  placeholder="Acme Inc."
                  disabled={savingProfile}
                />
              </Field>

              <Field label="Billing contact" htmlFor="contact_name" error={profileErrors.contact_name}>
                <input
                  id="contact_name"
                  className="input"
                  type="text"
                  autoComplete="name"
                  value={profile.contact_name}
                  onChange={(event) => updateProfileField('contact_name', event.target.value)}
                  placeholder="Jane Cooper"
                  disabled={savingProfile}
                />
              </Field>

              <Field
                label="Billing email"
                htmlFor="email"
                error={profileErrors.email}
                hint="Invoices and billing notices are addressed here."
              >
                <input
                  id="email"
                  className="input"
                  type="email"
                  autoComplete="email"
                  value={profile.email}
                  onChange={(event) => updateProfileField('email', event.target.value)}
                  placeholder="billing@acme.com"
                  disabled={savingProfile}
                />
              </Field>

              <Field
                label="Country code"
                htmlFor="country"
                error={profileErrors.country}
                hint="2-letter ISO code, e.g. US."
              >
                <input
                  id="country"
                  className="input uppercase tabular-nums"
                  type="text"
                  autoComplete="country"
                  maxLength={2}
                  value={profile.country}
                  onChange={(event) =>
                    updateProfileField('country', event.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 2))
                  }
                  placeholder="US"
                  disabled={savingProfile}
                />
              </Field>

              <Field
                label="Currency"
                htmlFor="currency"
                error={profileErrors.currency}
                hint="3-letter ISO code, e.g. USD."
              >
                <input
                  id="currency"
                  className="input uppercase tabular-nums"
                  type="text"
                  maxLength={3}
                  value={profile.currency}
                  onChange={(event) =>
                    updateProfileField(
                      'currency',
                      event.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3),
                    )
                  }
                  placeholder="USD"
                  disabled={savingProfile}
                />
              </Field>

              <Field
                label="Tax registration number"
                htmlFor="tax_registration_number"
                error={profileErrors.tax_registration_number}
                className="sm:col-span-2"
              >
                <input
                  id="tax_registration_number"
                  className="input"
                  type="text"
                  value={profile.tax_registration_number}
                  onChange={(event) => updateProfileField('tax_registration_number', event.target.value)}
                  placeholder="Optional"
                  disabled={savingProfile}
                />
              </Field>

              <Field label="Billing address" htmlFor="address" error={profileErrors.address} className="sm:col-span-2">
                <textarea
                  id="address"
                  className="textarea"
                  rows={3}
                  value={profile.address}
                  onChange={(event) => updateProfileField('address', event.target.value)}
                  placeholder="Street, city, state, postal code"
                  disabled={savingProfile}
                />
              </Field>
            </div>

            {dirty ? (
              <FormActions
                onCancel={resetProfile}
                cancelLabel="Discard changes"
                submitLabel="Save changes"
                busy={savingProfile}
              />
            ) : (
              <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-5">
                <span className="inline-flex items-center gap-1.5 text-xs text-muted">
                  <CircleCheck size={14} className="text-success" aria-hidden="true" />
                  {profileUpdatedAt
                    ? `All changes saved · Last updated ${formatDateTime(profileUpdatedAt)}`
                    : 'All changes saved'}
                </span>
              </div>
            )}
          </form>
        </Panel>

        <div className="min-w-0 space-y-4">
          <Panel
            title="Billing summary"
            description="How your organization will appear on billing records."
            icon={Receipt}
          >
            <dl className="space-y-2.5">
              <SummaryRow
                label="Billing name"
                value={profile.billing_name || profileBaseline.billing_name || organization?.name || ''}
              />
              <SummaryRow label="Contact" value={profile.contact_name || profileBaseline.contact_name} />
              <SummaryRow label="Email" value={profile.email || profileBaseline.email} />
              <SummaryRow label="Country" value={profile.country || profileBaseline.country} />
              <SummaryRow label="Currency" value={profile.currency || profileBaseline.currency} />
              <SummaryRow
                label="Tax registration"
                value={profile.tax_registration_number || profileBaseline.tax_registration_number}
              />
              <div className="border-t border-border pt-2.5">
                <SummaryRow
                  label="Billing address"
                  value={profile.address || profileBaseline.address || ''}
                  wrap
                />
              </div>
            </dl>
            {dirty ? (
              <p className="mt-4 flex items-center gap-1.5 rounded-lg bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
                <TriangleAlert size={13} className="shrink-0" aria-hidden="true" />
                You have unsaved changes. The summary updates after you save.
              </p>
            ) : null}
          </Panel>

          <Alert tone="info" title="No payment processing is configured">
            Plan requests are reviewed and activated manually by a platform administrator. SahaCollab does not store card
            details or charge organizations directly.
          </Alert>
        </div>
      </div>
    )
  } else if (section === 'history') {
    body = (
      <Panel
        title="Subscription history"
        description="Plan requests, approvals, cancellations, and activations recorded for this organization."
        icon={History}
      >
        {history.length ? (
          <ol>
            {history.map((row, index) => {
              const meta = eventMeta(row.event)
              const Icon = meta.icon
              const newPlan = row.new_value && typeof row.new_value === 'object' ? row.new_value.plan : null
              const previousPlan =
                row.previous_value && typeof row.previous_value === 'object' ? row.previous_value.plan : null
              return (
                <li key={row.id ?? index} className="relative flex gap-3.5 pb-5 last:pb-0">
                  {index < history.length - 1 ? (
                    <span
                      className="absolute bottom-0 left-[17px] top-9 w-px bg-border"
                      aria-hidden="true"
                    />
                  ) : null}
                  <span
                    className={cls(
                      'relative z-10 grid size-9 shrink-0 place-items-center rounded-full ring-4 ring-surface',
                      meta.tile,
                    )}
                  >
                    <Icon size={16} aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1 pt-0.5">
                    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-heading">{meta.label}</span>
                        {newPlan ? <Badge tone="indigo">{humanize(newPlan)} plan</Badge> : null}
                        {previousPlan && previousPlan !== newPlan ? (
                          <Badge tone="slate">from {humanize(previousPlan)}</Badge>
                        ) : null}
                      </div>
                      <time
                        className="inline-flex items-center gap-1.5 text-xs tabular-nums text-muted"
                        dateTime={row.created_at || undefined}
                      >
                        <CalendarClock size={12} aria-hidden="true" />
                        {formatDateTime(row.created_at)}
                      </time>
                    </div>
                    {row.note ? <p className="mt-1.5 text-sm leading-6 text-body">{row.note}</p> : null}
                    {row.actor__email ? (
                      <div className="mt-1.5 text-xs text-muted">
                        By <span className="font-medium text-body">{row.actor__email}</span>
                      </div>
                    ) : null}
                  </div>
                </li>
              )
            })}
          </ol>
        ) : (
          <EmptyState
            icon={History}
            title="No history yet"
            description="Plan requests, approvals, cancellations, and activations will appear here as they happen."
            className="py-8"
          />
        )}
      </Panel>
    )
  } else if (section === 'invoices') {
    body = (
      <Panel
        title="Invoices"
        description="Invoices issued to this organization. Subscription requests do not create or imply payments."
        icon={ReceiptText}
        action={
          invoices.length ? (
            <Badge tone="slate">
              {invoices.length} {invoices.length === 1 ? 'invoice' : 'invoices'}
            </Badge>
          ) : null
        }
      >
        {invoices.length ? (
          <>
            <div className="table-shell hidden md:block">
              <div className="overflow-x-auto">
                <table className="data-table min-w-[720px]">
                  <thead>
                    <tr>
                      <th>Invoice</th>
                      <th>Issued</th>
                      <th>Due</th>
                      <th>Status</th>
                      <th className="text-right">Total</th>
                      <th className="text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {invoices.map((invoice) => (
                      <tr
                        key={invoice.id}
                        className="cursor-pointer transition-colors hover:bg-surface-2/60"
                        onClick={() => setActiveInvoiceId(invoice.id)}
                      >
                        <td>
                          <button
                            type="button"
                            className="text-left font-semibold text-heading transition hover:text-primary"
                            onClick={(event) => {
                              event.stopPropagation()
                              setActiveInvoiceId(invoice.id)
                            }}
                          >
                            {invoice.invoice_number || 'Invoice'}
                          </button>
                        </td>
                        <td className="tabular-nums">{formatDate(invoice.issued_at)}</td>
                        <td className="tabular-nums">{formatDate(invoice.due_at)}</td>
                        <td>
                          <StatusBadge status={invoice.status} tone={INVOICE_TONES[invoice.status]} />
                        </td>
                        <td className="text-right font-semibold tabular-nums text-heading">
                          {formatMoney(invoice.total, invoice.currency)}
                        </td>
                        <td className="text-right">
                          <Button
                            size="sm"
                            variant="soft"
                            icon={Eye}
                            aria-label={`View invoice ${invoice.invoice_number || ''}`.trim()}
                            onClick={(event) => {
                              event.stopPropagation()
                              setActiveInvoiceId(invoice.id)
                            }}
                          >
                            View
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <ul className="space-y-3 md:hidden">
              {invoices.map((invoice) => (
                <li key={invoice.id} className="rounded-xl border border-border bg-surface-2/40 p-4">
                  <div className="flex items-center gap-3">
                    <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-indigo-50 text-primary dark:bg-indigo-500/15 dark:text-indigo-300">
                      <ReceiptText size={18} aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="truncate text-sm font-semibold text-heading">
                          {invoice.invoice_number || 'Invoice'}
                        </span>
                        <StatusBadge status={invoice.status} tone={INVOICE_TONES[invoice.status]} />
                      </span>
                      <span className="mt-1 block text-xs tabular-nums text-muted">
                        Issued {formatDate(invoice.issued_at)}
                        {invoice.due_at ? ` · Due ${formatDate(invoice.due_at)}` : ''}
                      </span>
                    </span>
                    <span className="shrink-0 text-right text-sm font-bold tabular-nums text-heading">
                      {formatMoney(invoice.total, invoice.currency)}
                    </span>
                  </div>
                  <div className="mt-3 flex justify-end border-t border-border pt-3">
                    <Button size="sm" variant="soft" icon={Eye} onClick={() => setActiveInvoiceId(invoice.id)}>
                      View invoice
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <EmptyState
            icon={ReceiptText}
            title="No invoices yet"
            description="No invoices have been issued. Subscription requests are reviewed manually and do not create or imply payments."
            className="py-8"
          />
        )}
      </Panel>
    )
  }

  return (
    <div className="page-shell">
      <PageHeader
        eyebrow="Organization settings"
        title="Billing & subscription"
        description="Manage your organization's plan, monitor resource usage, and keep billing details up to date. Plan changes are reviewed and activated manually by a platform administrator."
        actions={
          <Button variant="secondary" icon={RefreshCw} loading={busy} disabled={busy || loading} onClick={() => reloadSection(section)}>
            Refresh
          </Button>
        }
      />

      <Tabs items={tabItems} value={section} onChange={setSection} className="mb-5" ariaLabel="Billing sections" />

      {error ? (
        <Alert
          tone="error"
          className="mb-4"
          onDismiss={() => setError('')}
          action={
            <Button size="sm" variant="secondary" icon={RefreshCw} onClick={() => reloadSection(section)} className="shrink-0">
              Retry
            </Button>
          }
        >
          {error}
        </Alert>
      ) : null}

      {!loadedSections[section] && loading ? (
        <BillingLoading />
      ) : (
        <div className={cls('transition-opacity duration-200', busy && loadedSections[section] ? 'opacity-60' : '')} aria-busy={busy}>
          {body}
        </div>
      )}

      <RequestPlanModal
        plan={requestPlan}
        interval={requestInterval}
        onIntervalChange={setRequestInterval}
        onClose={closeRequestModal}
        onConfirm={submitPlanRequest}
        busy={requesting}
        error={requestError}
      />

      <ConfirmDialog
        open={cancelOpen}
        onClose={closeCancelDialog}
        onConfirm={confirmCancel}
        title="Cancel at renewal?"
        description={
          subscription
            ? `Your ${subscription.plan_name || 'current'} plan stays active until ${formatDate(
                subscription.ends_at || subscription.renewal_at,
              )}. After that, the subscription will not renew.`
            : ''
        }
        confirmLabel="Schedule cancellation"
        cancelLabel="Keep plan"
        tone="danger"
        busy={cancelling}
      >
        <div className="mt-4">
          <Field
            label="Reason (optional)"
            htmlFor="cancel_reason"
            hint="Shared with platform administrators to help them process the request."
          >
            <textarea
              id="cancel_reason"
              className="textarea"
              rows={3}
              value={cancelReason}
              onChange={(event) => setCancelReason(event.target.value)}
              placeholder="e.g. Project completed"
              maxLength={500}
              disabled={cancelling}
            />
          </Field>
        </div>
      </ConfirmDialog>

      <InvoiceViewModal invoice={activeInvoice} onClose={() => setActiveInvoiceId(null)} />
    </div>
  )
}

