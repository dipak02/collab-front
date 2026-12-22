import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowDownToLine,
  Building2,
  CalendarClock,
  CalendarDays,
  CalendarRange,
  Check,
  CircleCheck,
  CircleDollarSign,
  Clock3,
  Eye,
  FileBarChart,
  FileDown,
  FolderKanban,
  ListChecks,
  Lock,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
  Target,
  UserRound,
  Users,
  UsersRound,
  Wallet,
} from 'lucide-react'
import api from './lib/api'
import {
  clampPercent,
  cls,
  compact,
  daysAgo,
  errorMessage,
  formatDate,
  formatDateShort,
  formatDateTime,
  formatMoney,
  formatNumber,
  getList,
  humanize,
  todayISO,
  unwrap,
} from './lib/format'
import {
  Alert,
  Badge,
  Button,
  EmptyState,
  Modal,
  PageHeader,
  ProgressBar,
  Skeleton,
  StatCard,
  Tabs,
  toast,
} from './components/ui'

const EMPTY_LIST = []

const TABS = [
  { key: 'organization', label: 'Organization', icon: Building2 },
  { key: 'project', label: 'Project', icon: FolderKanban },
  { key: 'employee', label: 'Employee', icon: UserRound },
  { key: 'team', label: 'Team', icon: UsersRound },
  { key: 'financial', label: 'Financial', icon: CircleDollarSign },
  { key: 'reports', label: 'Reports', icon: FileBarChart },
]

const REPORT_TYPES = [
  {
    key: 'organization',
    label: 'Organization overview',
    description: 'Headcount, project pipeline, task activity, and finances for the period.',
    icon: Building2,
  },
  {
    key: 'projects',
    label: 'Projects',
    description: 'Project totals by status plus budget and approved expenses by project.',
    icon: FolderKanban,
  },
  {
    key: 'employees',
    label: 'Employees',
    description: 'Workforce counts by employment status, department, and team.',
    icon: Users,
  },
  {
    key: 'teams',
    label: 'Teams',
    description: 'Active team headcount alongside organization task totals.',
    icon: UsersRound,
  },
  {
    key: 'financial',
    label: 'Financial',
    description: 'Allocated budgets, approved expenses, and utilization by project and currency.',
    icon: CircleDollarSign,
  },
]

const PROJECT_STATUSES = ['planning', 'not_started', 'in_progress', 'on_hold', 'completed', 'cancelled']
const QUICK_RANGES = [
  [7, '7 days'],
  [30, '30 days'],
  [90, '90 days'],
]

const BUDGET_META = {
  within_budget: { tone: 'green', bar: 'green', label: 'Within budget' },
  approaching: { tone: 'amber', bar: 'amber', label: 'Approaching limit' },
  over_budget: { tone: 'rose', bar: 'rose', label: 'Over budget' },
  no_budget: { tone: 'slate', bar: 'slate', label: 'No budget' },
}

const BAR_TONES = {
  indigo: 'bg-indigo-500',
  blue: 'bg-blue-500',
  sky: 'bg-sky-500',
  green: 'bg-emerald-500',
  emerald: 'bg-emerald-500',
  amber: 'bg-amber-500',
  orange: 'bg-orange-500',
  rose: 'bg-rose-500',
  violet: 'bg-violet-500',
  teal: 'bg-teal-500',
  slate: 'bg-slate-400 dark:bg-slate-500',
}

const ENTITY_EMPTY = {
  project: { icon: FolderKanban, title: 'No projects to analyze', description: 'Create a project first, then come back to see its delivery, time, and budget metrics.' },
  employee: { icon: UserRound, title: 'No employees to analyze', description: 'Add employee records to the directory to unlock individual task and time analytics.' },
  team: { icon: UsersRound, title: 'No teams to analyze', description: 'Create a team and assign members to see team-level task analytics.' },
}

const safeHex = (value) => (/^#[0-9a-f]{6}$/i.test(String(value || '')) ? value : null)

const entityOptionLabel = (item) =>
  item?.name || item?.display_name || item?.user_name || item?.employee_id || item?.code || 'Untitled'

function formatPeriod(period) {
  if (!period?.start && !period?.end) return 'Selected period'
  if (period.start && period.end) {
    if (period.start === period.end) return formatDate(period.start)
    return `${formatDate(period.start)} – ${formatDate(period.end)}`
  }
  return formatDate(period.start || period.end)
}

function completionMethodLabel(method) {
  if (!method) return 'Completion based on task status'
  if (String(method).startsWith('effort')) return 'Weighted by estimated effort'
  return 'Equal weighting per task'
}

function currencyRows(fin) {
  if (!fin) return []
  const budgets = fin.budgets_by_currency || []
  const expenses = fin.approved_expenses_by_currency || []
  const currencies = [...new Set([...budgets.map((row) => row.currency), ...expenses.map((row) => row.currency)])]
  return currencies
    .map((currency) => {
      const allocated = Number(budgets.find((row) => row.currency === currency)?.amount) || 0
      const spent = Number(expenses.find((row) => row.currency === currency)?.amount) || 0
      return {
        currency: currency || 'USD',
        allocated,
        spent,
        remaining: allocated - spent,
        pct: allocated ? (spent / allocated) * 100 : null,
      }
    })
    .sort((a, b) => b.allocated - a.allocated)
}

function projectBudgetRows(project) {
  const fin = project?.financial
  if (!fin) return []
  const budgets = fin.budgets_by_currency || []
  const expenses = fin.approved_expenses_by_currency || []
  const name = project?.project?.name || 'Project'
  const rows = budgets.map((row) => {
    const allocated = Number(row.amount) || 0
    const spent = Number(expenses.find((item) => item.currency === row.currency)?.amount) || 0
    const pct = allocated ? (spent / allocated) * 100 : null
    const status = !allocated ? 'no_budget' : spent > allocated ? 'over_budget' : pct >= 70 ? 'approaching' : 'within_budget'
    return {
      project_name: name,
      currency: row.currency,
      allocated: row.amount,
      expenses: spent.toFixed(2),
      remaining: (allocated - spent).toFixed(2),
      utilization_percent: pct == null ? null : Math.round(pct * 100) / 100,
      status,
    }
  })
  for (const expense of expenses) {
    if (budgets.some((row) => row.currency === expense.currency)) continue
    const spent = Number(expense.amount) || 0
    rows.push({
      project_name: name,
      currency: expense.currency,
      allocated: '0.00',
      expenses: spent.toFixed(2),
      remaining: (-spent).toFixed(2),
      utilization_percent: null,
      status: 'no_budget',
    })
  }
  return rows
}

/* ------------------------------------------------------------------ */
/* Presentational building blocks                                      */
/* ------------------------------------------------------------------ */

function ChartEmpty({ text }) {
  return (
    <div className="grid min-h-[168px] place-items-center rounded-xl border border-dashed border-border bg-surface-2/40 px-4 py-6 text-center text-sm leading-6 text-muted">
      {text}
    </div>
  )
}

function SectionCard({ title, description, action, children, className = '', bodyClassName = '' }) {
  return (
    <section className={cls('surface flex min-w-0 flex-col p-5 sm:p-6', className)}>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="card-title">{title}</h3>
          {description ? <p className="mt-1 text-xs leading-5 text-muted">{description}</p> : null}
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </div>
      <div className={cls('min-w-0 flex-1', bodyClassName)}>{children}</div>
    </section>
  )
}

function BarList({ rows, formatValue = formatNumber, tone = 'indigo', emptyText = 'No records in this period.', maxRows = 10 }) {
  const items = (rows || []).filter((row) => row && row.value != null)
  if (!items.length) return <ChartEmpty text={emptyText} />
  const visible = items.slice(0, maxRows)
  const max = Math.max(...visible.map((row) => Number(row.value) || 0), 1)
  return (
    <ul className="space-y-3.5">
      {visible.map((row, index) => {
        const value = Number(row.value) || 0
        const pct = Math.max((value / max) * 100, value > 0 ? 2.5 : 0)
        const hex = safeHex(row.color)
        return (
          <li key={`${row.label}-${index}`}>
            <div className="mb-1.5 flex items-baseline justify-between gap-3">
              <span className="truncate text-sm font-medium text-body" title={row.label}>
                {row.label || 'Uncategorized'}
              </span>
              <span className="shrink-0 text-sm font-semibold tabular-nums text-heading">
                {row.format ? row.format(value) : formatValue(value)}
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-surface-2">
              <div
                className={cls('h-full rounded-full transition-all duration-700', !hex && (BAR_TONES[tone] || BAR_TONES.indigo))}
                style={{ width: `${pct}%`, backgroundColor: hex || undefined }}
              />
            </div>
          </li>
        )
      })}
    </ul>
  )
}

function TrendChart({ rows }) {
  const items = rows || []
  if (!items.length) return <ChartEmpty text="No daily task activity is recorded for this period." />
  const max = Math.max(...items.flatMap((row) => [Number(row.created) || 0, Number(row.completed) || 0]), 1)
  const totalCreated = items.reduce((sum, row) => sum + (Number(row.created) || 0), 0)
  const totalCompleted = items.reduce((sum, row) => sum + (Number(row.completed) || 0), 0)
  const dense = items.length > 45
  const middle = items[Math.floor((items.length - 1) / 2)]
  const first = items[0]
  const last = items[items.length - 1]
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-x-5 gap-y-2 text-xs">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
          <span className="inline-flex items-center gap-1.5 text-muted">
            <span className="size-2.5 rounded-sm bg-indigo-400" aria-hidden="true" />
            Created
            <strong className="font-semibold tabular-nums text-heading">{formatNumber(totalCreated)}</strong>
          </span>
          <span className="inline-flex items-center gap-1.5 text-muted">
            <span className="size-2.5 rounded-sm bg-emerald-500" aria-hidden="true" />
            Completed
            <strong className="font-semibold tabular-nums text-heading">{formatNumber(totalCompleted)}</strong>
          </span>
        </div>
        <span className="text-[11px] tabular-nums text-muted">Peak {formatNumber(max)} / day</span>
      </div>

      <div className="hide-scrollbar overflow-x-auto pb-1">
        <div style={{ minWidth: dense ? items.length * 9 : undefined }}>
          <div
            className="relative"
            role="img"
            aria-label={`Daily task activity: ${totalCreated} tasks created and ${totalCompleted} completed between ${formatDateShort(first?.date)} and ${formatDateShort(last?.date)}.`}
          >
            <div className="pointer-events-none absolute inset-x-0 top-0 flex h-44 flex-col justify-between" aria-hidden="true">
              {[0, 1, 2, 3].map((line) => (
                <div key={line} className="border-t border-dashed border-border/70" />
              ))}
            </div>
            <div className="relative flex h-44 items-end gap-[3px] sm:gap-1">
              {items.map((row, index) => {
                const created = Number(row.created) || 0
                const completed = Number(row.completed) || 0
                return (
                  <div
                    key={row.date || index}
                    className="flex h-full min-w-0 flex-1 items-end justify-center gap-[2px]"
                    title={`${formatDate(row.date)} — ${created} created, ${completed} completed`}
                  >
                    <div
                      className="w-1/2 max-w-[10px] rounded-t-sm bg-indigo-400 transition-colors hover:bg-indigo-500"
                      style={{ height: `${(created / max) * 100}%`, minHeight: created ? 2 : 0 }}
                    />
                    <div
                      className="w-1/2 max-w-[10px] rounded-t-sm bg-emerald-500/90 transition-colors hover:bg-emerald-500"
                      style={{ height: `${(completed / max) * 100}%`, minHeight: completed ? 2 : 0 }}
                    />
                  </div>
                )
              })}
            </div>
          </div>
          <div className="mt-2 flex justify-between border-t border-border pt-1.5 text-[11px] tabular-nums text-muted">
            <span>{formatDateShort(first?.date)}</span>
            {items.length > 2 ? <span className="hidden sm:inline">{formatDateShort(middle?.date)}</span> : null}
            <span>{formatDateShort(last?.date)}</span>
          </div>
        </div>
      </div>
    </div>
  )
}

function BudgetTable({ rows }) {
  const [viewing, setViewing] = useState(null)
  if (!rows?.length) {
    return <ChartEmpty text="No active budgets or approved expenses are recorded for this selection." />
  }
  const normalized = rows.map((row) => {
    const allocated = Number(row.allocated) || 0
    const expenses = Number(row.expenses) || 0
    const remaining = row.remaining != null && row.remaining !== '' ? Number(row.remaining) : allocated - expenses
    const rawPct = row.utilization_percent != null ? Number(row.utilization_percent) : allocated ? (expenses / allocated) * 100 : null
    const meta = BUDGET_META[row.status] || BUDGET_META.no_budget
    return { ...row, allocated, expenses, remaining, rawPct, meta, currency: row.currency || 'USD' }
  })
  const pctLabel = (pct) => `${formatNumber(Math.round(pct * 10) / 10)}%`

  return (
    <>
      <div className="table-shell hidden md:block">
        <div className="overflow-x-auto">
          <table className="data-table min-w-[760px]">
            <thead>
              <tr>
                <th>Project</th>
                <th className="text-right">Budget</th>
                <th className="text-right">Approved expenses</th>
                <th className="text-right">Remaining</th>
                <th className="w-[170px]">Utilization</th>
                <th>Status</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {normalized.map((row, index) => (
                <tr
                  key={`${row.project_id || row.project_name}-${row.currency}-${index}`}
                  className="cursor-pointer transition-colors hover:bg-surface-2/60"
                  onClick={() => setViewing(row)}
                >
                  <td>
                    <div className="font-medium text-heading">{row.project_name || 'Project'}</div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-muted">
                      <span>{row.currency}</span>
                      {row.department ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{row.department}</span>
                        </>
                      ) : null}
                    </div>
                  </td>
                  <td className="text-right tabular-nums">{formatMoney(row.allocated, row.currency)}</td>
                  <td className="text-right tabular-nums">{formatMoney(row.expenses, row.currency)}</td>
                  <td
                    className={cls(
                      'text-right font-semibold tabular-nums',
                      row.remaining < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-heading',
                    )}
                  >
                    {formatMoney(row.remaining, row.currency)}
                  </td>
                  <td>
                    {row.rawPct == null ? (
                      <span className="text-xs text-muted">No budget</span>
                    ) : (
                      <div>
                        <div className="mb-1 text-xs font-medium tabular-nums text-body">{pctLabel(row.rawPct)}</div>
                        <ProgressBar
                          value={clampPercent(row.rawPct)}
                          tone={row.meta.bar}
                          label={`${row.project_name || 'Project'} budget utilization`}
                        />
                      </div>
                    )}
                  </td>
                  <td>
                    <Badge tone={row.meta.tone}>{row.meta.label}</Badge>
                  </td>
                  <td className="text-right">
                    <Button
                      size="sm"
                      variant="soft"
                      icon={Eye}
                      onClick={(event) => {
                        event.stopPropagation()
                        setViewing(row)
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
        {normalized.map((row, index) => (
          <li
            key={`${row.project_id || row.project_name}-${row.currency}-${index}`}
            className="cursor-pointer rounded-xl border border-border bg-surface-2/40 p-4 transition hover:border-indigo-300 hover:shadow-lift"
            onClick={() => setViewing(row)}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="truncate text-sm font-semibold text-heading">{row.project_name || 'Project'}</div>
                <div className="mt-0.5 text-xs text-muted">
                  {row.currency}
                  {row.department ? ` · ${row.department}` : ''}
                </div>
              </div>
              <Badge tone={row.meta.tone}>{row.meta.label}</Badge>
            </div>
            <dl className="mt-3 grid grid-cols-3 gap-2 text-xs">
              <div>
                <dt className="text-muted">Budget</dt>
                <dd className="mt-0.5 font-semibold tabular-nums text-heading">
                  {formatMoney(row.allocated, row.currency)}
                </dd>
              </div>
              <div>
                <dt className="text-muted">Expenses</dt>
                <dd className="mt-0.5 font-semibold tabular-nums text-heading">
                  {formatMoney(row.expenses, row.currency)}
                </dd>
              </div>
              <div>
                <dt className="text-muted">Remaining</dt>
                <dd
                  className={cls(
                    'mt-0.5 font-semibold tabular-nums',
                    row.remaining < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-heading',
                  )}
                >
                  {formatMoney(row.remaining, row.currency)}
                </dd>
              </div>
            </dl>
            {row.rawPct != null ? (
              <div className="mt-3">
                <div className="mb-1 flex items-center justify-between text-[11px] tabular-nums text-muted">
                  <span>Utilization</span>
                  <span className="font-semibold text-heading">{pctLabel(row.rawPct)}</span>
                </div>
                <ProgressBar value={clampPercent(row.rawPct)} tone={row.meta.bar} />
              </div>
            ) : null}
            <div className="mt-3 flex justify-end border-t border-border pt-3">
              <Button
                size="sm"
                variant="soft"
                icon={Eye}
                onClick={(event) => {
                  event.stopPropagation()
                  setViewing(row)
                }}
              >
                View details
              </Button>
            </div>
          </li>
        ))}
      </ul>

      <Modal
        open={Boolean(viewing)}
        onClose={() => setViewing(null)}
        title={viewing?.project_name || 'Budget details'}
        description={
          viewing
            ? `Budget utilization${viewing.department ? ` · ${viewing.department}` : ''}`
            : ''
        }
        size="md"
        footer={
          <Button variant="secondary" onClick={() => setViewing(null)}>
            Close
          </Button>
        }
      >
        {viewing ? (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={viewing.meta.tone}>{viewing.meta.label}</Badge>
              <Badge tone="indigo">{viewing.currency}</Badge>
              {viewing.department ? <Badge tone="slate">{viewing.department}</Badge> : null}
            </div>

            <dl className="grid gap-x-6 gap-y-3.5 rounded-xl border border-border bg-surface-2/40 p-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs text-muted">Allocated budget</dt>
                <dd className="mt-0.5 font-semibold tabular-nums text-heading">
                  {formatMoney(viewing.allocated, viewing.currency)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Approved expenses</dt>
                <dd className="mt-0.5 font-semibold tabular-nums text-heading">
                  {formatMoney(viewing.expenses, viewing.currency)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Remaining</dt>
                <dd
                  className={cls(
                    'mt-0.5 font-semibold tabular-nums',
                    viewing.remaining < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-heading',
                  )}
                >
                  {formatMoney(viewing.remaining, viewing.currency)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Utilization</dt>
                <dd className="mt-0.5 font-semibold tabular-nums text-heading">
                  {viewing.rawPct == null ? 'No budget' : pctLabel(viewing.rawPct)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Currency</dt>
                <dd className="mt-0.5 font-medium uppercase text-heading">{viewing.currency}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Department</dt>
                <dd className="mt-0.5 font-medium text-heading">{viewing.department || '—'}</dd>
              </div>
            </dl>

            {viewing.rawPct != null ? (
              <div className="rounded-xl border border-border bg-surface-2/40 p-4">
                <div className="mb-2 flex items-center justify-between text-xs text-muted">
                  <span>Budget utilization</span>
                  <span className="font-semibold tabular-nums text-heading">{pctLabel(viewing.rawPct)}</span>
                </div>
                <ProgressBar
                  value={clampPercent(viewing.rawPct)}
                  tone={viewing.meta.bar}
                  label={`${viewing.project_name || 'Project'} budget utilization`}
                />
              </div>
            ) : null}
          </div>
        ) : null}
      </Modal>
    </>
  )
}

function EntityHeader({ icon: Icon, title, subtitle, badges, meta }) {
  return (
    <section className="surface mb-5 flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
      <div className="flex min-w-0 items-start gap-3.5">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-indigo-50 text-primary dark:bg-indigo-500/15 dark:text-indigo-300">
          <Icon size={21} aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="min-w-0 truncate text-lg font-semibold tracking-tight text-heading sm:text-xl">{title}</h2>
            {badges}
          </div>
          {subtitle ? <p className="mt-0.5 text-sm leading-6 text-muted">{subtitle}</p> : null}
        </div>
      </div>
      {meta ? <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted sm:justify-end">{meta}</div> : null}
    </section>
  )
}

function CurrencyCard({ row }) {
  const tone = row.remaining < 0 ? 'rose' : row.pct == null ? 'slate' : row.pct >= 70 ? 'amber' : 'green'
  return (
    <article className="surface p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">Allocated budget</div>
          <div className="kpi-value mt-1.5 break-words">{formatMoney(row.allocated, row.currency)}</div>
        </div>
        <Badge tone="indigo">{row.currency}</Badge>
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-border pt-3.5 text-sm">
        <div>
          <dt className="text-xs text-muted">Approved expenses</dt>
          <dd className="mt-0.5 font-semibold tabular-nums text-heading">{formatMoney(row.spent, row.currency)}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted">Remaining</dt>
          <dd
            className={cls(
              'mt-0.5 font-semibold tabular-nums',
              row.remaining < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-heading',
            )}
          >
            {formatMoney(row.remaining, row.currency)}
          </dd>
        </div>
      </dl>
      <div className="mt-4">
        <div className="mb-1.5 flex items-center justify-between text-xs">
          <span className="text-muted">Budget utilization</span>
          <span className="font-semibold tabular-nums text-heading">
            {row.pct == null ? 'No budget set' : `${formatNumber(Math.round(row.pct * 10) / 10)}%`}
          </span>
        </div>
        <ProgressBar value={clampPercent(row.pct ?? 0)} tone={tone} label={`${row.currency} budget utilization`} />
      </div>
    </article>
  )
}

function AnalyticsSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading analytics">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((item) => (
          <div key={item} className="surface p-5">
            <div className="flex items-start justify-between gap-3">
              <Skeleton className="mt-1 h-4 w-24" />
              <Skeleton className="size-10 rounded-lg" />
            </div>
            <Skeleton className="mt-4 h-8 w-24" />
            <Skeleton className="mt-3 h-3.5 w-32" />
          </div>
        ))}
      </div>
      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        {[0, 1].map((item) => (
          <div key={item} className="surface p-5 sm:p-6">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="mt-2 h-3.5 w-56" />
            <div className="mt-6 space-y-4">
              {[0, 1, 2, 3].map((row) => (
                <div key={row}>
                  <div className="flex items-center justify-between">
                    <Skeleton className="h-3.5 w-28" />
                    <Skeleton className="h-3.5 w-8" />
                  </div>
                  <Skeleton className="mt-2 h-2 w-full rounded-full" />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Main component                                                      */
/* ------------------------------------------------------------------ */

export default function Analytics() {
  const [tab, setTab] = useState('organization')
  const [range, setRange] = useState(() => ({ start: daysAgo(29), end: todayISO() }))
  const [filter, setFilter] = useState({ department: '', project_status: '', team: '' })
  const [data, setData] = useState(null)
  const [entities, setEntities] = useState({ projects: [], employees: [], teams: [], departments: [] })
  const [entitiesLoading, setEntitiesLoading] = useState(true)
  const [entityId, setEntityId] = useState('')
  const [reports, setReports] = useState([])
  const [reportTypes, setReportTypes] = useState(REPORT_TYPES.map((item) => item.key))
  const [reportType, setReportType] = useState('organization')
  const [generating, setGenerating] = useState('')
  const [downloading, setDownloading] = useState('')
  const [lastReport, setLastReport] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const seqRef = useRef(0)

  const params = useMemo(
    () =>
      compact({
        start: range.start,
        end: range.end,
        department: filter.department,
        project_status: filter.project_status,
        team: filter.team,
      }),
    [filter, range],
  )

  const needsEntity = tab === 'project' || tab === 'employee' || tab === 'team'
  const showDates = tab !== 'project'
  const showOrgFilters = tab === 'organization' || tab === 'financial'
  const filterCount = [filter.department, filter.project_status, filter.team].filter(Boolean).length
  const activeFilterCount = showOrgFilters ? filterCount : 0

  const entityList = useMemo(() => {
    if (tab === 'project') return entities.projects
    if (tab === 'employee') return entities.employees
    if (tab === 'team') return entities.teams
    return EMPTY_LIST
  }, [entities, tab])

  const entityLabel = tab === 'project' ? 'Project' : tab === 'employee' ? 'Employee' : 'Team'
  const periodLabel = !showDates
    ? 'Full project scope'
    : range.start === range.end
      ? formatDate(range.start)
      : `${formatDate(range.start)} – ${formatDate(range.end)}`

  /* ----------------------------- Reference data ----------------------------- */

  useEffect(() => {
    let active = true
    setEntitiesLoading(true)
    Promise.allSettled([
      api.get('/v1/projects/'),
      api.get('/v1/employees/'),
      api.get('/v1/teams/'),
      api.get('/v1/departments/'),
    ]).then((results) => {
      if (!active) return
      const pick = (index) => (results[index].status === 'fulfilled' ? getList(results[index].value.data) : [])
      setEntities({ projects: pick(0), employees: pick(1), teams: pick(2), departments: pick(3) })
      setEntitiesLoading(false)
    })
    return () => {
      active = false
    }
  }, [])

  /* Auto-select the first record when browsing an entity-scoped view. */
  useEffect(() => {
    if (!needsEntity) return
    if (!entityList.length) return
    if (entityId && entityList.some((item) => String(item.id) === String(entityId))) return
    setEntityId(String(entityList[0].id))
  }, [needsEntity, entityList, entityId])

  /* Keep the chosen report type valid once the server tells us what's available. */
  useEffect(() => {
    if (tab !== 'reports' || !reportTypes.length) return
    if (!reportTypes.includes(reportType)) setReportType(reportTypes[0])
  }, [tab, reportTypes, reportType])

  /* ----------------------------- Loaders ----------------------------- */

  const load = useCallback(
    async ({ silent = false } = {}) => {
      const seq = (seqRef.current += 1)

      if (tab === 'reports') {
        if (!silent) setBusy(true)
        setError('')
        try {
          const { data: reportData } = await api.get('/v1/reports/')
          if (seqRef.current !== seq) return
          const history = Array.isArray(reportData?.history) ? reportData.history : getList(reportData?.history)
          setReports(history)
          if (Array.isArray(reportData?.available) && reportData.available.length) {
            setReportTypes(reportData.available)
          }
        } catch (err) {
          if (seqRef.current === seq) setError(errorMessage(err, 'Unable to load report history.'))
        } finally {
          if (seqRef.current === seq) setBusy(false)
        }
        return
      }

      let url = '/v1/analytics/organization/'
      let query = params
      if (tab === 'project') {
        if (!entityId) {
          setData(null)
          setError('')
          setBusy(false)
          return
        }
        url = `/v1/analytics/projects/${entityId}/`
        query = {}
      } else if (tab === 'employee') {
        if (!entityId) {
          setData(null)
          setError('')
          setBusy(false)
          return
        }
        url = `/v1/analytics/employees/${entityId}/`
        query = { start: params.start, end: params.end }
      } else if (tab === 'team') {
        if (!entityId) {
          setData(null)
          setError('')
          setBusy(false)
          return
        }
        url = `/v1/analytics/teams/${entityId}/`
        query = { start: params.start, end: params.end }
      } else if (tab === 'financial') {
        url = '/v1/analytics/financial/'
      }

      setBusy(true)
      setError('')
      try {
        const { data: result } = await api.get(url, { params: query })
        if (seqRef.current !== seq) return
        setData(result)
      } catch (err) {
        if (seqRef.current !== seq) return
        setData(null)
        setError(errorMessage(err, 'Unable to load analytics. Check your permissions and try again.'))
      } finally {
        if (seqRef.current === seq) setBusy(false)
      }
    },
    [entityId, params, tab],
  )

  useEffect(() => {
    load()
  }, [load])

  /* Clear stale results as soon as the user switches view or record. */
  useEffect(() => {
    setData(null)
  }, [tab, entityId])

  /* ----------------------------- Handlers ----------------------------- */

  const handleTabChange = (key) => {
    if (key === tab) return
    setTab(key)
    setEntityId('')
    setData(null)
    setError('')
    setLastReport(null)
  }

  const changeEntity = (value) => {
    setEntityId(value)
    setData(null)
    setError('')
  }

  const changeStart = (value) => {
    if (!value) return
    setRange((current) => ({ start: value, end: current.end && current.end >= value ? current.end : value }))
  }

  const changeEnd = (value) => {
    if (!value) return
    setRange((current) => ({ start: current.start && current.start <= value ? current.start : value, end: value }))
  }

  const applyPreset = (days) => {
    setRange({ start: daysAgo(days - 1), end: todayISO() })
  }

  const clearFilters = () => {
    setFilter({ department: '', project_status: '', team: '' })
  }

  const generateReport = async (type) => {
    if (generating) return
    setGenerating(type)
    setError('')
    try {
      const { data: result } = await api.post('/v1/reports/', {
        report_type: type,
        start: params.start,
        end: params.end,
      })
      const created = unwrap(result) || result || {}
      const entry = {
        id: created.id,
        report_type: created.report_type || type,
        file_format: created.format || created.file_format || 'csv',
        row_count: created.row_count ?? 0,
        status: created.status || 'completed',
        created_at: new Date().toISOString(),
        filters: { start: params.start, end: params.end },
      }
      setReports((current) => [entry, ...current.filter((item) => item.id !== entry.id)])
      setLastReport(entry)
      toast.success(`${REPORT_TYPES.find((item) => item.key === type)?.label || humanize(type)} report generated.`)
    } catch (err) {
      const message = errorMessage(err, 'Report could not be generated. You may lack permission for this report type.')
      setError(message)
      toast.error(message)
    } finally {
      setGenerating('')
    }
  }

  const downloadReport = async (report) => {
    if (!report?.id || downloading) return
    setDownloading(report.id)
    try {
      const response = await api.get(`/v1/reports/${report.id}/export/`, { responseType: 'blob' })
      const blob =
        response.data instanceof Blob ? response.data : new Blob([response.data], { type: 'text/csv;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      const day = String(report.created_at || '').slice(0, 10) || todayISO()
      link.href = url
      link.download = `collab-${report.report_type || 'analytics'}-report-${day}.csv`
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
      toast.success('CSV download started.')
    } catch (err) {
      toast.error(errorMessage(err, 'Could not download this report. Export permission may be required.'))
    } finally {
      setDownloading('')
    }
  }

  /* ----------------------------- Derived data ----------------------------- */

  const org = tab === 'organization' && data?.employees ? data : null
  const project = tab === 'project' && data?.project ? data : null
  const employee = tab === 'employee' && data?.employee ? data : null
  const team = tab === 'team' && data?.team ? data : null
  const financial =
    tab === 'financial' && data && (data.period || data.budgets_by_currency || data.approved_expenses_by_currency)
      ? data
      : null

  const projectStatusRows = useMemo(() => {
    if (!org) return []
    return Object.entries(org.projects?.by_status || {})
      .map(([name, value]) => ({ label: humanize(name), value: Number(value) || 0 }))
      .filter((row) => row.value > 0)
      .sort((a, b) => b.value - a.value)
  }, [org])

  const taskStatusRows = useMemo(() => {
    if (!org) return []
    return (org.tasks?.by_status || [])
      .map((row) => ({ label: row.name || 'Unnamed status', value: Number(row.task_count) || 0, color: row.color }))
      .filter((row) => row.value > 0)
      .sort((a, b) => b.value - a.value)
  }, [org])

  const departmentRows = useMemo(() => {
    if (!org) return []
    return (org.employees?.by_department || [])
      .map((row) => ({ label: row.department__name || 'Unassigned', value: Number(row.total) || 0 }))
      .filter((row) => row.value > 0)
      .sort((a, b) => b.value - a.value)
  }, [org])

  const teamRows = useMemo(() => {
    if (!org) return []
    return (org.employees?.by_team || [])
      .map((row) => ({ label: row.team__name || 'Unnamed team', value: Number(row.total) || 0 }))
      .filter((row) => row.value > 0)
      .sort((a, b) => b.value - a.value)
  }, [org])

  const orgExpenseRows = useMemo(() => {
    if (!org?.financial) return []
    return (org.financial.expenses_by_category || []).map((row) => ({
      label: `${row.category__name || 'Uncategorized'} · ${row.currency || ''}`.replace(/\s·\s$/, ''),
      value: Number(row.amount) || 0,
      format: (value) => formatMoney(value, row.currency),
    }))
  }, [org])

  const financialExpenseRows = useMemo(() => {
    if (!financial) return []
    return (financial.expenses_by_category || []).map((row) => ({
      label: `${row.category__name || 'Uncategorized'} · ${row.currency || ''}`.replace(/\s·\s$/, ''),
      value: Number(row.amount) || 0,
      format: (value) => formatMoney(value, row.currency),
    }))
  }, [financial])

  const expenseSummary = useMemo(() => {
    const rows = org?.financial?.approved_expenses_by_currency || []
    if (!rows.length) return { main: 'None', hint: 'No approved expenses recorded in this period' }
    const [first, ...rest] = rows
    return {
      main: formatMoney(first.amount, first.currency),
      hint: rest.length
        ? `${rest.map((row) => formatMoney(row.amount, row.currency)).join(' · ')} · currencies kept separate`
        : 'Approved expenses recorded in this period',
    }
  }, [org])

  const finRows = useMemo(() => currencyRows(financial), [financial])
  const projectBudgets = useMemo(() => projectBudgetRows(project), [project])

  const reportOptions = useMemo(
    () => REPORT_TYPES.filter((item) => reportTypes.includes(item.key)),
    [reportTypes],
  )

  const filterGridClass = cls(
    'grid gap-3 sm:grid-cols-2',
    showOrgFilters ? 'lg:grid-cols-3 xl:grid-cols-5' : 'lg:grid-cols-3',
  )

  let body = null

  if (tab === 'organization') {
    if ((busy || !org) && !error) {
      body = <AnalyticsSkeleton />
    } else if (org) {
      body = (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Active employees"
              value={formatNumber(org.employees?.total_active ?? 0)}
              hint={`${formatNumber(org.employees?.total ?? 0)} employee records in total`}
              icon={Users}
              tone="indigo"
            />
            <StatCard
              label="Projects"
              value={formatNumber(org.projects?.total ?? 0)}
              hint={`${formatNumber(org.projects?.overdue ?? 0)} overdue · ${formatNumber(org.projects?.due_soon ?? 0)} due soon`}
              icon={FolderKanban}
              tone="blue"
            />
            <StatCard
              label="Tasks in period"
              value={formatNumber(org.tasks?.total ?? 0)}
              hint={`${formatNumber(org.tasks?.completed ?? 0)} completed · ${formatNumber(org.tasks?.overdue ?? 0)} overdue`}
              icon={ListChecks}
              tone="violet"
            />
            {org.financial ? (
              <StatCard
                label="Approved expenses"
                value={expenseSummary.main}
                hint={expenseSummary.hint}
                icon={CircleDollarSign}
                tone="green"
              />
            ) : (
              <StatCard
                label="Approved expenses"
                value="Restricted"
                hint="Requires permission to view project financials"
                icon={Lock}
                tone="slate"
              />
            )}
          </div>

          <div className="mt-4 grid gap-4 xl:grid-cols-2">
            <SectionCard title="Projects by status" description="Projects matching the current filters.">
              <BarList rows={projectStatusRows} tone="indigo" emptyText="No projects match these filters." />
            </SectionCard>
            <SectionCard
              title="Tasks by workflow status"
              description="Tasks due, created, or completed in the selected period."
            >
              <BarList rows={taskStatusRows} tone="teal" emptyText="No tasks in this period." />
            </SectionCard>

            <SectionCard
              title="Daily task activity"
              description="Tasks created compared with tasks completed each day."
              className="xl:col-span-2"
            >
              <TrendChart rows={org.tasks?.daily_trends || []} />
            </SectionCard>

            <SectionCard title="Employees by department" description="Active employees across departments.">
              <BarList rows={departmentRows} tone="blue" emptyText="No active employees match these filters." />
            </SectionCard>
            <SectionCard title="Active employees by team" description="Team membership counts for active employees.">
              <BarList rows={teamRows} tone="violet" emptyText="No team assignments yet." />
            </SectionCard>

            {org.financial ? (
              <>
                <SectionCard
                  title="Project budgets & approved expenses"
                  description="Active budgets compared with approved expenses in the period. Amounts stay grouped by currency."
                  className="xl:col-span-2"
                >
                  <BudgetTable rows={org.financial.budgets_by_project || []} />
                </SectionCard>
                <SectionCard
                  title="Approved expenses by category"
                  description="Approved expenses grouped by category and currency."
                >
                  <BarList
                    rows={orgExpenseRows}
                    tone="amber"
                    emptyText="No approved expenses in this period."
                  />
                </SectionCard>
                <SectionCard title="Good to know" description="Definitions behind these numbers.">
                  <ul className="space-y-3 text-sm leading-6 text-body">
                    <li className="flex gap-2.5">
                      <span className="mt-2 size-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />
                      <span>
                        <strong className="font-semibold text-heading">Completed tasks.</strong>{' '}
                        {org.definitions?.completed_tasks ||
                          'Tasks whose configured workflow status category is completed.'}
                      </span>
                    </li>
                    <li className="flex gap-2.5">
                      <span className="mt-2 size-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />
                      <span>
                        <strong className="font-semibold text-heading">Project completion.</strong>{' '}
                        {org.definitions?.project_completion ||
                          'Completed non-cancelled tasks divided by non-cancelled tasks.'}
                      </span>
                    </li>
                    <li className="flex gap-2.5">
                      <span className="mt-2 size-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />
                      <span>
                        <strong className="font-semibold text-heading">Financials.</strong>{' '}
                        {org.definitions?.financial ||
                          org.financial.remaining_budget_note ||
                          'Approved recorded expenses; budgets are allocations, not revenue.'}
                      </span>
                    </li>
                  </ul>
                </SectionCard>
              </>
            ) : (
              <SectionCard
                title="Financial overview"
                description="Budgets and approved expenses for the selected period."
                className="xl:col-span-2"
              >
                <div className="grid min-h-[168px] place-items-center rounded-xl border border-dashed border-border bg-surface-2/40 p-6 text-center">
                  <div className="max-w-md">
                    <span className="mx-auto grid size-11 place-items-center rounded-xl bg-surface text-muted">
                      <Lock size={20} aria-hidden="true" />
                    </span>
                    <div className="mt-3 text-sm font-semibold text-heading">Financial metrics are restricted</div>
                    <p className="mt-1 text-sm leading-6 text-muted">
                      Your role doesn’t include permission to view budgets and approved expenses. Ask an administrator
                      if you need access.
                    </p>
                  </div>
                </div>
              </SectionCard>
            )}
          </div>
        </>
      )
    }
  } else if (needsEntity) {
    const emptyMeta = ENTITY_EMPTY[tab]
    if (entitiesLoading && !entityList.length) {
      body = <AnalyticsSkeleton />
    } else if (!entityList.length) {
      body = (
        <div className="surface">
          <EmptyState icon={emptyMeta.icon} title={emptyMeta.title} description={emptyMeta.description} />
        </div>
      )
    } else if (!entityId || ((busy || !data) && !error)) {
      body = <AnalyticsSkeleton />
    } else if (project) {
      const status = project.project.status
      const statusTone =
        {
          planning: 'sky',
          not_started: 'slate',
          in_progress: 'indigo',
          on_hold: 'amber',
          completed: 'green',
          cancelled: 'rose',
        }[status] || 'slate'
      const tasks = project.tasks || {}
      const completion = tasks.completion_percent
      const time = project.time || {}
      const estimated = Number(time.estimated_hours) || 0
      const approved = Number(time.approved_hours) || 0
      const variance = Number(time.variance_hours) || 0
      const timePct = estimated > 0 ? (approved / estimated) * 100 : null
      const milestones = project.milestones || {}
      const taskRows = (tasks.by_status || [])
        .map((row) => ({
          label: row.status__name || 'Unnamed status',
          value: Number(row.total) || 0,
          color: row.status__color,
        }))
        .filter((row) => row.value > 0)
        .sort((a, b) => b.value - a.value)

      body = (
        <>
          <EntityHeader
            icon={FolderKanban}
            title={project.project.name || 'Project'}
            subtitle={
              project.project.start_date || project.project.deadline
                ? `Delivery window: ${formatDate(project.project.start_date)} → ${formatDate(project.project.deadline)}`
                : 'No start date or deadline is set for this project.'
            }
            badges={<Badge tone={statusTone}>{humanize(status)}</Badge>}
            meta={
              <>
                {project.project.start_date ? (
                  <span className="inline-flex items-center gap-1.5">
                    <CalendarDays size={13} aria-hidden="true" />
                    Starts {formatDate(project.project.start_date)}
                  </span>
                ) : null}
                {project.project.deadline ? (
                  <span className="inline-flex items-center gap-1.5">
                    <CalendarClock size={13} aria-hidden="true" />
                    Due {formatDate(project.project.deadline)}
                  </span>
                ) : null}
              </>
            }
          />

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Completion"
              value={completion == null ? 'No tasks' : `${formatNumber(completion)}%`}
              hint={completionMethodLabel(tasks.completion_method)}
              icon={Target}
              tone="green"
              footer={
                completion != null ? (
                  <ProgressBar
                    value={clampPercent(completion)}
                    tone={completion >= 100 ? 'green' : 'indigo'}
                    label="Project completion"
                    className="mt-4"
                  />
                ) : null
              }
            />
            <StatCard
              label="Tasks"
              value={`${formatNumber(tasks.completed ?? 0)} / ${formatNumber(tasks.total ?? 0)}`}
              hint={`${formatNumber(tasks.pending ?? 0)} open · ${formatNumber(tasks.overdue ?? 0)} overdue${
                tasks.cancelled ? ` · ${formatNumber(tasks.cancelled)} cancelled` : ''
              }`}
              icon={ListChecks}
              tone="indigo"
            />
            <StatCard
              label="Approved tracked hours"
              value={`${formatNumber(approved)} h`}
              hint={`${variance > 0 ? '+' : ''}${formatNumber(variance)} h vs ${formatNumber(estimated)} h estimated`}
              icon={Clock3}
              tone="blue"
            />
            <StatCard
              label="Milestones"
              value={`${formatNumber(milestones.completed ?? 0)} / ${formatNumber(milestones.total ?? 0)}`}
              hint={milestones.overdue ? `${formatNumber(milestones.overdue)} overdue` : 'Nothing overdue'}
              icon={CalendarDays}
              tone="violet"
            />
          </div>

          <div className="mt-4 grid gap-4 xl:grid-cols-2">
            <SectionCard title="Tasks by workflow status" description="Active tasks in this project, grouped by status.">
              <BarList
                rows={taskRows}
                tone="indigo"
                emptyText="No tasks have been added to this project yet."
              />
            </SectionCard>

            <SectionCard
              title="Time & effort"
              description="Approved tracked time compared with the original estimate."
            >
              {estimated === 0 && approved === 0 ? (
                <ChartEmpty text="No time estimates or approved time entries are recorded for this project yet." />
              ) : (
                <div>
                  <div className="grid grid-cols-3 gap-3">
                    <div className="rounded-xl border border-border bg-surface-2/40 p-3.5">
                      <div className="text-xs text-muted">Estimated</div>
                      <div className="mt-1 text-xl font-semibold tabular-nums text-heading">
                        {formatNumber(estimated)} h
                      </div>
                    </div>
                    <div className="rounded-xl border border-border bg-surface-2/40 p-3.5">
                      <div className="text-xs text-muted">Approved</div>
                      <div className="mt-1 text-xl font-semibold tabular-nums text-heading">
                        {formatNumber(approved)} h
                      </div>
                    </div>
                    <div className="rounded-xl border border-border bg-surface-2/40 p-3.5">
                      <div className="text-xs text-muted">Variance</div>
                      <div
                        className={cls(
                          'mt-1 text-xl font-semibold tabular-nums',
                          variance > 0
                            ? 'text-rose-600 dark:text-rose-400'
                            : variance < 0
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-heading',
                        )}
                      >
                        {variance > 0 ? '+' : ''}
                        {formatNumber(variance)} h
                      </div>
                    </div>
                  </div>
                  {timePct != null ? (
                    <div className="mt-5">
                      <div className="mb-1.5 flex items-center justify-between gap-3 text-xs">
                        <span className="text-muted">Approved time against estimate</span>
                        <span className="font-semibold tabular-nums text-heading">
                          {formatNumber(Math.round(timePct * 10) / 10)}%
                        </span>
                      </div>
                      <ProgressBar
                        value={clampPercent(timePct)}
                        tone={approved > estimated ? 'rose' : 'blue'}
                        label="Approved time against estimate"
                      />
                    </div>
                  ) : null}
                  <p className="mt-4 text-xs leading-5 text-muted">
                    A positive variance means approved tracked time is higher than the estimate.{' '}
                    {formatNumber(tasks.estimated_hours ?? 0)} estimated hours are spread across{' '}
                    {formatNumber(tasks.total ?? 0)} tasks.
                  </p>
                </div>
              )}
            </SectionCard>

            <SectionCard
              title="Budget & approved expenses"
              description="Active budgets for this project compared with approved expenses."
              className="xl:col-span-2"
            >
              {project.financial ? (
                <BudgetTable rows={projectBudgets} />
              ) : (
                <div className="grid min-h-[140px] place-items-center rounded-xl border border-dashed border-border bg-surface-2/40 p-5 text-center text-sm leading-6 text-muted">
                  <span className="inline-flex items-center gap-2">
                    <Lock size={15} aria-hidden="true" />
                    Financial metrics are restricted for your role.
                  </span>
                </div>
              )}
            </SectionCard>

            <SectionCard
              title="Project health"
              description="Signals that feed the delivery health assessment."
              className="xl:col-span-2"
            >
              <Alert tone="info" title={`Health state: ${humanize(project.health?.state || 'insufficient data')}`}>
                {(project.health?.reasons || []).length
                  ? (project.health.reasons || []).join(' ')
                  : 'No health signals are available yet.'}
              </Alert>
            </SectionCard>
          </div>
        </>
      )
    } else if (employee) {
      const info = employee.employee || {}
      const tasks = employee.tasks || {}
      const total = Number(tasks.total) || 0
      const completed = Number(tasks.completed) || 0
      const onTime = Number(tasks.on_time) || 0
      const overdue = Number(tasks.overdue) || 0
      const completionPct = total ? (completed / total) * 100 : 0
      const onTimePct = completed ? (onTime / completed) * 100 : null
      const approvedHours = Number(employee.approved_tracked_hours) || 0

      body = (
        <>
          <EntityHeader
            icon={UserRound}
            title={info.display_name || 'Employee'}
            subtitle={`Individual performance for ${formatPeriod(employee.period)}`}
            badges={info.department ? <Badge tone="indigo">{info.department}</Badge> : null}
            meta={
              <span className="inline-flex items-center gap-1.5">
                <CalendarRange size={13} aria-hidden="true" />
                {formatPeriod(employee.period)}
              </span>
            }
          />

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Assigned tasks"
              value={formatNumber(total)}
              hint="Tasks due, created, or completed in this period"
              icon={ListChecks}
              tone="indigo"
            />
            <StatCard
              label="Completed"
              value={formatNumber(completed)}
              hint={
                total
                  ? `${formatNumber(Math.round(completionPct * 10) / 10)}% of assigned tasks`
                  : 'No tasks assigned in this period'
              }
              icon={CircleCheck}
              tone="green"
            />
            <StatCard
              label="On time"
              value={formatNumber(onTime)}
              hint={
                onTimePct == null
                  ? 'No completed tasks yet'
                  : `${formatNumber(Math.round(onTimePct * 10) / 10)}% of completed tasks`
              }
              icon={Target}
              tone="blue"
            />
            <StatCard
              label="Overdue"
              value={formatNumber(overdue)}
              hint={overdue ? 'Past due and still open' : 'Nothing overdue'}
              icon={CalendarClock}
              tone={overdue ? 'rose' : 'slate'}
            />
          </div>

          <div className="mt-4 grid gap-4 xl:grid-cols-2">
            <SectionCard
              title="Task completion"
              description="Share of assigned tasks completed in the selected period."
            >
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <div className="text-xs font-medium text-muted">Completion rate</div>
                  <div className="kpi-value mt-1">{formatNumber(Math.round(completionPct * 10) / 10)}%</div>
                </div>
                <div className="text-sm text-muted">
                  <span className="font-semibold tabular-nums text-heading">{formatNumber(completed)}</span> of{' '}
                  <span className="font-semibold tabular-nums text-heading">{formatNumber(total)}</span> tasks
                </div>
              </div>
              <ProgressBar
                value={clampPercent(completionPct)}
                tone={completionPct >= 100 ? 'green' : 'indigo'}
                className="mt-4 !h-2.5"
                label="Task completion rate"
              />
              <dl className="mt-5 grid grid-cols-3 gap-3 border-t border-border pt-4 text-sm">
                <div>
                  <dt className="text-xs text-muted">Completed</dt>
                  <dd className="mt-0.5 font-semibold tabular-nums text-heading">{formatNumber(completed)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">On time</dt>
                  <dd className="mt-0.5 font-semibold tabular-nums text-heading">{formatNumber(onTime)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">Overdue</dt>
                  <dd
                    className={cls(
                      'mt-0.5 font-semibold tabular-nums',
                      overdue ? 'text-rose-600 dark:text-rose-400' : 'text-heading',
                    )}
                  >
                    {formatNumber(overdue)}
                  </dd>
                </div>
              </dl>
            </SectionCard>

            <SectionCard
              title="Approved tracked hours"
              description="Approved time entries recorded in the selected period."
            >
              <div className="flex items-end justify-between gap-3">
                <div>
                  <div className="text-xs font-medium text-muted">Approved hours</div>
                  <div className="kpi-value mt-1">{formatNumber(approvedHours)} h</div>
                </div>
                <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-300">
                  <Clock3 size={19} aria-hidden="true" />
                </span>
              </div>
              <p className="mt-4 border-t border-border pt-4 text-xs leading-5 text-muted">
                Only time entries approved by a manager count toward this total. Pending or rejected entries are
                excluded.
              </p>
            </SectionCard>

            <SectionCard
              title="Workload capacity"
              description="Available working capacity for this period."
              className="xl:col-span-2"
            >
              <Alert tone="info" title="Workload capacity isn’t available yet">
                {employee.workload?.reason ||
                  'Available working capacity cannot be calculated reliably without a complete schedule and leave-capacity calendar for this period.'}
              </Alert>
            </SectionCard>
          </div>
        </>
      )
    } else if (team) {
      const info = team.team || {}
      const tasks = team.tasks || {}
      const total = Number(tasks.total) || 0
      const completed = Number(tasks.completed) || 0
      const overdue = Number(tasks.overdue) || 0
      const completionPct = total ? (completed / total) * 100 : 0
      const members = Number(team.members) || 0

      body = (
        <>
          <EntityHeader
            icon={UsersRound}
            title={info.name || 'Team'}
            subtitle={`Team performance for ${formatPeriod(team.period)}`}
            badges={
              <Badge tone="indigo">
                {formatNumber(members)} {members === 1 ? 'member' : 'members'}
              </Badge>
            }
            meta={
              <span className="inline-flex items-center gap-1.5">
                <CalendarRange size={13} aria-hidden="true" />
                {formatPeriod(team.period)}
              </span>
            }
          />

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Team members"
              value={formatNumber(members)}
              hint="Active memberships"
              icon={Users}
              tone="indigo"
            />
            <StatCard
              label="Tasks"
              value={formatNumber(total)}
              hint="Team-assigned tasks in this period"
              icon={ListChecks}
              tone="blue"
            />
            <StatCard
              label="Completed"
              value={formatNumber(completed)}
              hint={
                total
                  ? `${formatNumber(Math.round(completionPct * 10) / 10)}% completion rate`
                  : 'No tasks in this period'
              }
              icon={CircleCheck}
              tone="green"
            />
            <StatCard
              label="Overdue"
              value={formatNumber(overdue)}
              hint={overdue ? 'Past due and still open' : 'Nothing overdue'}
              icon={CalendarClock}
              tone={overdue ? 'rose' : 'slate'}
            />
          </div>

          <div className="mt-4 grid gap-4 xl:grid-cols-2">
            <SectionCard
              title="Team completion"
              description="Completed team-assigned tasks against all tasks in the period."
            >
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <div className="text-xs font-medium text-muted">Completion rate</div>
                  <div className="kpi-value mt-1">{formatNumber(Math.round(completionPct * 10) / 10)}%</div>
                </div>
                <div className="text-sm text-muted">
                  <span className="font-semibold tabular-nums text-heading">{formatNumber(completed)}</span> of{' '}
                  <span className="font-semibold tabular-nums text-heading">{formatNumber(total)}</span> tasks
                </div>
              </div>
              <ProgressBar
                value={clampPercent(completionPct)}
                tone={completionPct >= 100 ? 'green' : 'indigo'}
                className="mt-4 !h-2.5"
                label="Team completion rate"
              />
              <dl className="mt-5 grid grid-cols-3 gap-3 border-t border-border pt-4 text-sm">
                <div>
                  <dt className="text-xs text-muted">Completed</dt>
                  <dd className="mt-0.5 font-semibold tabular-nums text-heading">{formatNumber(completed)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">Open</dt>
                  <dd className="mt-0.5 font-semibold tabular-nums text-heading">
                    {formatNumber(Math.max(0, total - completed))}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">Overdue</dt>
                  <dd
                    className={cls(
                      'mt-0.5 font-semibold tabular-nums',
                      overdue ? 'text-rose-600 dark:text-rose-400' : 'text-heading',
                    )}
                  >
                    {formatNumber(overdue)}
                  </dd>
                </div>
              </dl>
            </SectionCard>

            <SectionCard title="Team workload" description="Available working capacity for this period.">
              <Alert tone="info" title="Capacity data isn’t available yet">
                Available working capacity cannot be calculated without complete schedules and leave capacity for this
                period.
              </Alert>
            </SectionCard>
          </div>
        </>
      )
    } else if (!error) {
      body = (
        <div className="surface">
          <EmptyState
            icon={emptyMeta.icon}
            title="No data for this selection"
            description="Try a different date range or choose another record."
          />
        </div>
      )
    }
  }

  if (tab === 'financial') {
    if ((busy || !financial) && !error) {
      body = <AnalyticsSkeleton />
    } else if (financial) {
      body = (
        <>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="text-sm text-muted">
              Financial period:{' '}
              <span className="font-semibold text-heading">{formatPeriod(financial.period || params)}</span>
            </div>
            {activeFilterCount ? (
              <Badge tone="indigo">
                {activeFilterCount} {activeFilterCount === 1 ? 'filter' : 'filters'} applied
              </Badge>
            ) : null}
          </div>

          {finRows.length ? (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {finRows.map((row) => (
                <CurrencyCard key={row.currency} row={row} />
              ))}
            </div>
          ) : (
            <div className="surface">
              <EmptyState
                icon={Wallet}
                title="No budgets or approved expenses yet"
                description="Create a project budget or approve an expense in this period to see financial analytics here."
              />
            </div>
          )}

          <div className="mt-4 grid gap-4 xl:grid-cols-2">
            <SectionCard
              title="Budget status by project"
              description="Active budgets compared with approved expenses in the selected period."
              className="xl:col-span-2"
            >
              <BudgetTable rows={financial.budgets_by_project || []} />
            </SectionCard>

            <SectionCard
              title="Approved expenses by category"
              description="Approved expenses grouped by category and currency."
            >
              <BarList
                rows={financialExpenseRows}
                tone="amber"
                emptyText="No approved expenses in this period."
              />
            </SectionCard>

            <SectionCard title="Good to know" description="How financial metrics are calculated.">
              <div className="space-y-3.5">
                <Alert tone="info" title="Budgets are allocations, not revenue">
                  {financial.remaining_budget_note ||
                    'Budgets and expenses are grouped by currency and never combined across currencies.'}
                </Alert>
                <ul className="space-y-2.5 text-sm leading-6 text-body">
                  <li className="flex gap-2.5">
                    <span className="mt-2 size-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />
                    <span>Only approved expenses dated within the selected period are counted.</span>
                  </li>
                  <li className="flex gap-2.5">
                    <span className="mt-2 size-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />
                    <span>
                      Utilization is approved expenses divided by the active budget for the same project and currency.
                    </span>
                  </li>
                  <li className="flex gap-2.5">
                    <span className="mt-2 size-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />
                    <span>Remaining budget turns negative when approved expenses exceed the active budget.</span>
                  </li>
                </ul>
              </div>
            </SectionCard>
          </div>
        </>
      )
    }
  } else {
    const reportsBusy = busy && tab === 'reports'
    body = (
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
        <SectionCard
          title="Generate a CSV report"
          description="Exports use the selected date range and live organization records."
        >
          <div role="radiogroup" aria-label="Report type" className="space-y-2.5">
            {reportOptions.map((option) => {
              const Icon = option.icon
              const selected = reportType === option.key
              return (
                <button
                  key={option.key}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setReportType(option.key)}
                  className={cls(
                    'flex w-full items-start gap-3 rounded-xl border p-3.5 text-left transition',
                    selected
                      ? 'border-indigo-400 bg-indigo-50/60 ring-2 ring-indigo-500/15 dark:border-indigo-500/60 dark:bg-indigo-500/10'
                      : 'border-border bg-surface hover:border-indigo-200 hover:bg-surface-2/60 dark:hover:border-indigo-500/40',
                  )}
                >
                  <span
                    className={cls(
                      'grid size-9 shrink-0 place-items-center rounded-lg transition',
                      selected ? 'bg-primary text-white' : 'bg-surface-2 text-muted',
                    )}
                  >
                    <Icon size={17} aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-heading">{option.label}</span>
                    <span className="mt-0.5 block text-xs leading-5 text-muted">{option.description}</span>
                  </span>
                  <span
                    className={cls(
                      'mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border transition',
                      selected ? 'border-primary bg-primary text-white' : 'border-border-strong text-transparent',
                    )}
                    aria-hidden="true"
                  >
                    <Check size={12} />
                  </span>
                </button>
              )
            })}
          </div>

          <div className="mt-5 flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2 text-xs text-muted">
              <CalendarRange size={14} aria-hidden="true" />
              <span>{formatPeriod(params)}</span>
            </div>
            <Button
              icon={FileDown}
              loading={Boolean(generating)}
              disabled={Boolean(generating)}
              onClick={() => generateReport(reportType)}
            >
              Generate CSV
            </Button>
          </div>

          {lastReport ? (
            <Alert
              tone="success"
              title="Report ready"
              className="mt-4"
              action={
                <Button
                  size="sm"
                  variant="secondary"
                  icon={ArrowDownToLine}
                  loading={downloading === lastReport.id}
                  onClick={() => downloadReport(lastReport)}
                  className="shrink-0"
                >
                  Download CSV
                </Button>
              }
            >
              {REPORT_TYPES.find((item) => item.key === lastReport.report_type)?.label || humanize(lastReport.report_type)}{' '}
              report · {formatNumber(lastReport.row_count)} rows · {formatDateTime(lastReport.created_at)}
            </Alert>
          ) : null}
        </SectionCard>

        <SectionCard
          title="Report history"
          description="Your most recent exports in this organization."
          action={
            <Button
              size="sm"
              variant="ghost"
              icon={RefreshCw}
              loading={reportsBusy}
              disabled={reportsBusy}
              onClick={() => load()}
            >
              Refresh
            </Button>
          }
        >
          {reportsBusy && !reports.length ? (
            <div className="space-y-3" aria-hidden="true">
              {[0, 1, 2, 3].map((item) => (
                <div key={item} className="flex items-center gap-3 rounded-xl border border-border p-3.5">
                  <Skeleton className="size-9 shrink-0 rounded-lg" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-3.5 w-36" />
                    <Skeleton className="h-3 w-48" />
                  </div>
                  <Skeleton className="h-8 w-24 rounded-lg" />
                </div>
              ))}
            </div>
          ) : reports.length ? (
            <ul className="divide-y divide-border">
              {reports.map((report) => {
                const meta = REPORT_TYPES.find((item) => item.key === report.report_type)
                const Icon = meta?.icon || FileBarChart
                const status = report.status || 'completed'
                const start = report.filters?.start
                const end = report.filters?.end
                const reportPeriod =
                  start || end
                    ? start && end && start !== end
                      ? `${formatDate(start)} – ${formatDate(end)}`
                      : formatDate(start || end)
                    : null
                return (
                  <li
                    key={report.id}
                    className="flex flex-col gap-3 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex min-w-0 items-start gap-3">
                      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-indigo-50 text-primary dark:bg-indigo-500/15 dark:text-indigo-300">
                        <Icon size={17} aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-heading">
                            {meta?.label || humanize(report.report_type)}
                          </span>
                          <Badge tone={status === 'completed' ? 'green' : 'rose'} dot>
                            {humanize(status)}
                          </Badge>
                          <Badge tone="slate">{(report.file_format || 'csv').toUpperCase()}</Badge>
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted">
                          <span className="inline-flex items-center gap-1 tabular-nums">
                            <CalendarClock size={12} aria-hidden="true" />
                            {formatDateTime(report.created_at)}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{formatNumber(report.row_count ?? 0)} rows</span>
                          {reportPeriod ? (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="tabular-nums">{reportPeriod}</span>
                            </>
                          ) : null}
                        </div>
                      </div>
                    </div>
                    <Button
                      size="sm"
                      variant="secondary"
                      icon={ArrowDownToLine}
                      loading={downloading === report.id}
                      disabled={status !== 'completed' || (Boolean(downloading) && downloading !== report.id)}
                      onClick={() => downloadReport(report)}
                      className="shrink-0 self-start sm:self-auto"
                    >
                      Download CSV
                    </Button>
                  </li>
                )
              })}
            </ul>
          ) : (
            <EmptyState
              icon={FileBarChart}
              title="No reports yet"
              description="Pick a report type and generate your first CSV export. It will appear here for download."
              className="py-8"
            />
          )}
        </SectionCard>
      </div>
    )
  }

  return (
    <div className="page-shell">
      <PageHeader
        eyebrow="Business intelligence"
        title="Analytics & reports"
        description="Operational and financial insight built from live workspace records. Filter by period, team, or record — then export what you need."
        actions={
          <Button variant="secondary" icon={RefreshCw} loading={busy} disabled={busy} onClick={() => load()}>
            Refresh
          </Button>
        }
      />

      <Tabs items={TABS} value={tab} onChange={handleTabChange} className="mb-5" ariaLabel="Analytics views" />

      <section className="surface mb-5 p-4 sm:p-5" aria-label="Analytics filters">
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-indigo-50 text-primary dark:bg-indigo-500/15 dark:text-indigo-300">
                <SlidersHorizontal size={16} aria-hidden="true" />
              </span>
              <div>
                <div className="text-sm font-semibold text-heading">Filters</div>
                <div className="text-xs text-muted">
                  {periodLabel}
                  {activeFilterCount ? ` · ${activeFilterCount} active` : ''}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {showDates ? (
                <div className="flex items-center gap-1 rounded-lg bg-surface-2 p-1" role="group" aria-label="Quick date ranges">
                  {QUICK_RANGES.map(([days, label]) => {
                    const active = range.end === todayISO() && range.start === daysAgo(days - 1)
                    return (
                      <button
                        key={days}
                        type="button"
                        onClick={() => applyPreset(days)}
                        aria-pressed={active}
                        className={cls(
                          'rounded-md px-2.5 py-1.5 text-xs font-semibold transition',
                          active ? 'bg-surface text-primary shadow-soft' : 'text-muted hover:text-heading',
                        )}
                      >
                        {label}
                      </button>
                    )
                  })}
                </div>
              ) : null}
              {showOrgFilters && filterCount ? (
                <Button size="sm" variant="ghost" icon={RotateCcw} onClick={clearFilters}>
                  Clear filters
                </Button>
              ) : null}
            </div>
          </div>

          <div className={filterGridClass}>
            {needsEntity ? (
              <label className="block">
                <span className="mb-1.5 block text-xs font-medium text-muted">{entityLabel}</span>
                <select
                  className="select"
                  value={entityId}
                  onChange={(event) => changeEntity(event.target.value)}
                  disabled={entitiesLoading || !entityList.length}
                  aria-label={`Select ${entityLabel.toLowerCase()}`}
                >
                  {!entityList.length ? (
                    <option value="">{entitiesLoading ? 'Loading…' : `No ${tab}s available`}</option>
                  ) : null}
                  {entityList.map((item) => (
                    <option key={item.id} value={item.id}>
                      {entityOptionLabel(item)}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}

            {showOrgFilters ? (
              <>
                <label className="block">
                  <span className="mb-1.5 block text-xs font-medium text-muted">Department</span>
                  <select
                    className="select"
                    value={filter.department}
                    onChange={(event) => setFilter((current) => ({ ...current, department: event.target.value }))}
                    aria-label="Filter by department"
                  >
                    <option value="">All departments</option>
                    {entities.departments.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block">
                  <span className="mb-1.5 block text-xs font-medium text-muted">Project status</span>
                  <select
                    className="select"
                    value={filter.project_status}
                    onChange={(event) =>
                      setFilter((current) => ({ ...current, project_status: event.target.value }))
                    }
                    aria-label="Filter by project status"
                  >
                    <option value="">All project statuses</option>
                    {PROJECT_STATUSES.map((status) => (
                      <option key={status} value={status}>
                        {humanize(status)}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block">
                  <span className="mb-1.5 block text-xs font-medium text-muted">Team</span>
                  <select
                    className="select"
                    value={filter.team}
                    onChange={(event) => setFilter((current) => ({ ...current, team: event.target.value }))}
                    aria-label="Filter by team"
                  >
                    <option value="">All teams</option>
                    {entities.teams.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                  </select>
                </label>
              </>
            ) : null}

            {showDates ? (
              <>
                <label className="block">
                  <span className="mb-1.5 block text-xs font-medium text-muted">From</span>
                  <input
                    type="date"
                    className="input tabular-nums"
                    value={range.start}
                    max={range.end || undefined}
                    onChange={(event) => changeStart(event.target.value)}
                    aria-label="Start date"
                  />
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-xs font-medium text-muted">To</span>
                  <input
                    type="date"
                    className="input tabular-nums"
                    value={range.end}
                    min={range.start || undefined}
                    onChange={(event) => changeEnd(event.target.value)}
                    aria-label="End date"
                  />
                </label>
              </>
            ) : null}
          </div>

          {tab === 'project' ? (
            <p className="text-xs leading-5 text-muted">
              Project analytics cover every active task in the selected project — the date range and organization
              filters don’t apply.
            </p>
          ) : null}
          {tab === 'reports' ? (
            <p className="text-xs leading-5 text-muted">
              Reports use the date range above and live organization records. Exports are generated as CSV files and
              kept in your report history for download.
            </p>
          ) : null}
        </div>
      </section>

      {error ? (
        <Alert
          tone="error"
          className="mb-4"
          onDismiss={() => setError('')}
          action={
            <Button size="sm" variant="secondary" icon={RefreshCw} onClick={() => load()} className="shrink-0">
              Retry
            </Button>
          }
        >
          {error}
        </Alert>
      ) : null}

      <div
        className={cls('transition-opacity duration-200', busy && data && tab !== 'reports' ? 'opacity-60' : '')}
        aria-busy={busy}
      >
        {body}
      </div>
    </div>
  )
}
