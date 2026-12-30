import { Suspense, useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  Ban,
  CalendarDays,
  ChartGantt,
  Check,
  CheckCircle2,
  Clock3,
  Eye,
  Flag,
  FolderKanban,
  LayoutDashboard,
  List,
  Plus,
  Pencil,
  Receipt,
  RefreshCw,
  RotateCcw,
  Send,
  SquareKanban,
  TrendingUp,
  UserRound,
  Users,
  Wallet,
  X,
} from 'lucide-react'
import api from './lib/api'
import { useOrganization } from './context/OrganizationContext'
import { lazyWithPreload } from './lib/lazy'
import {
  cls,
  compact,
  daysBetween,
  displayName,
  errorMessage,
  formatDate,
  formatDateTime,
  formatMoney,
  formatNumber,
  formatRelative,
  getList,
  humanize,
  todayISO,
  unwrap,
} from './lib/format'
import {
  Badge,
  Button,
  ConfirmDialog,
  EmptyState,
  ErrorAlert,
  Field,
  FormActions,
  LoadingCircle,
  Modal,
  PageHeader,
  ProgressBar,
  SearchInput,
  Spinner,
  StatCard,
  StatusBadge,
  Tabs,
  toast,
} from './components/ui'

const TaskWorkspace = lazyWithPreload(() => import('./TaskWorkspace'))
const ProjectClientSharing = lazyWithPreload(() => import('./ProjectClientSharing'))

const PROJECT_STATUSES = ['planning', 'not_started', 'in_progress', 'on_hold', 'completed', 'cancelled']
const PRIORITIES = ['low', 'medium', 'high', 'critical']
const VISIBILITIES = ['private', 'team', 'organization']
const MILESTONE_STATUSES = ['not_started', 'in_progress', 'at_risk', 'completed', 'cancelled']
const EXPENSE_STATUSES = ['draft', 'pending', 'approved', 'rejected', 'voided']
const PRIORITY_TONES = { low: 'slate', medium: 'blue', high: 'orange', critical: 'rose', urgent: 'rose' }
const TASK_VIEWS = { kanban: 'Kanban', list: 'List', gantt: 'Gantt', calendar: 'Calendar' }

function projectTeamId(project) {
  const assigned = project?.assigned_team ?? project?.assigned_team_id ?? project?.team_id
  if (assigned && typeof assigned === 'object') return String(assigned.id ?? assigned.team_id ?? '')
  if (assigned != null && assigned !== '') return String(assigned)
  const link = project?.team_assignments?.[0]
  const linkTeam = link?.team_id ?? link?.team
  if (linkTeam && typeof linkTeam === 'object') return String(linkTeam.id ?? linkTeam.team_id ?? '')
  return linkTeam != null && linkTeam !== '' ? String(linkTeam) : ''
}

async function fetchAllTeams() {
  const teams = []
  let page = 1
  while (true) {
    const { data } = await api.get('/v1/teams/', { params: { page } })
    const payload = data?.data ?? data
    teams.push(...getList(data))
    if (!payload?.next) return teams
    page += 1
  }
}

function TabPanelLoading({ label = 'Loading project section…' }) {
  return (
    <div className="surface flex items-center gap-3 p-6 text-sm text-muted" role="status" aria-live="polite">
      <Spinner /> {label}
    </div>
  )
}

const initialForm = {
  name: '',
  description: '',
  team_id: '',
  status: 'planning',
  priority: 'medium',
  visibility: 'organization',
  start_date: '',
  deadline: '',
  currency: 'USD',
  budget_amount: '',
}

const blankMilestone = {
  name: '',
  code: '',
  description: '',
  start_date: '',
  deadline: '',
  priority: 'medium',
  status: 'not_started',
  progress: 0,
  responsible_employee: '',
  responsible_team: '',
}

const blankBudget = (currency = 'USD') => ({
  name: 'Project budget',
  total_amount: '',
  currency,
  effective_start: '',
  effective_end: '',
  status: 'active',
})

const blankExpense = (currency = 'USD') => ({
  title: '',
  category: '',
  amount: '',
  currency,
  expense_date: todayISO(),
  vendor: '',
  description: '',
  notes: '',
})

function PriorityBadge({ priority }) {
  if (!priority) return null
  return <Badge tone={PRIORITY_TONES[priority] || 'slate'}>{humanize(priority)}</Badge>
}

function isOverdue(project) {
  return Boolean(project?.deadline && project.deadline < todayISO() && !['completed', 'cancelled'].includes(project.status))
}

function nextMilestoneCode(items) {
  const existing = new Set(items.map((item) => item.code))
  let n = items.length + 1
  let code = `MS-${String(n).padStart(3, '0')}`
  while (existing.has(code)) {
    n += 1
    code = `MS-${String(n).padStart(3, '0')}`
  }
  return code
}

/* ------------------------------------------------------------------ */
/* Portfolio card                                                      */
/* ------------------------------------------------------------------ */

function ProjectCard({ project, onOpen }) {
  const overdue = isOverdue(project)
  const memberCount = project.assigned_employee_count ?? project.members?.length ?? 0
  return (
    <button
      type="button"
      onClick={() => onOpen(project)}
      className="surface group flex flex-col p-5 text-left transition duration-200 hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-lift dark:hover:border-indigo-500/50"
    >
      <div className="flex items-start justify-between gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-indigo-50 text-primary transition group-hover:bg-primary group-hover:text-white dark:bg-indigo-500/15 dark:text-indigo-300 dark:group-hover:bg-primary dark:group-hover:text-white">
          <FolderKanban size={19} aria-hidden="true" />
        </span>
        <StatusBadge status={project.status} dot />
      </div>

      <div className="mt-3.5 text-[11px] font-bold uppercase tracking-wider text-primary">{project.code}</div>
      <h3 className="mt-1 line-clamp-1 text-base font-semibold text-heading transition group-hover:text-primary">{project.name}</h3>
      <p className="mt-1.5 line-clamp-2 min-h-10 text-sm leading-5 text-muted">{project.description || 'No description provided.'}</p>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <PriorityBadge priority={project.priority} />
        <Badge tone="slate">{humanize(project.visibility)}</Badge>
        {project.budget_amount != null && Number(project.budget_amount) > 0 ? (
          <Badge tone="green">{formatMoney(project.budget_amount, project.currency)}</Badge>
        ) : null}
      </div>

      <div className="mt-4 flex items-center justify-between gap-3 border-t border-border pt-3.5 text-xs text-muted">
        <span className={cls('inline-flex min-w-0 items-center gap-1.5', overdue && 'font-semibold text-rose-600 dark:text-rose-400')}>
          <CalendarDays size={14} className="shrink-0" aria-hidden="true" />
          <span className="truncate tabular-nums">{project.deadline ? formatDate(project.deadline) : 'No deadline'}</span>
        </span>
        <span className="inline-flex shrink-0 items-center gap-1.5">
          <Users size={14} aria-hidden="true" />
          <span className="tabular-nums">{memberCount}</span>
        </span>
      </div>
    </button>
  )
}

/* ------------------------------------------------------------------ */
/* Detail loading                                                      */
/* ------------------------------------------------------------------ */

function DetailLoading() {
  return <LoadingCircle label="Loading project…" minHeight="50vh" />
}

/* ------------------------------------------------------------------ */
/* Overview                                                            */
/* ------------------------------------------------------------------ */

function OverviewTab({ detail, canViewFinancials = true }) {
  const { project, milestones, tasks, budget } = detail
  const currency = project.currency || 'USD'
  const taskProgress = tasks?.progress_percent
  const budgetTotal = Number(budget?.total ?? 0)
  const approved = Number(budget?.approved_expenses ?? 0)
  const pendingExpenses = Number(budget?.pending_expenses ?? 0)
  const remaining = Number(budget?.remaining ?? 0)
  const spentPercent = budgetTotal > 0 ? Math.max(0, Math.min(100, Math.round((approved / budgetTotal) * 100))) : 0
  const pendingPercent = budgetTotal > 0 ? Math.max(0, Math.min(100 - spentPercent, Math.round((pendingExpenses / budgetTotal) * 100))) : 0
  const milestonePercent = milestones?.total ? Math.round(((milestones.completed || 0) / milestones.total) * 100) : 0
  const daysLeft = project.deadline ? daysBetween(todayISO(), project.deadline) : null
  const closed = ['completed', 'cancelled'].includes(project.status)

  return (
    <>
      <div className={cls('grid gap-4 sm:grid-cols-2', canViewFinancials ? 'xl:grid-cols-4' : 'xl:grid-cols-2')}>
        <StatCard
          label="Milestones"
          value={`${milestones?.completed || 0} / ${milestones?.total || 0}`}
          icon={Flag}
          tone="indigo"
          hint={`${milestonePercent}% of milestones completed`}
        />
        <StatCard
          label="Task progress"
          value={taskProgress == null ? 'No tasks' : `${taskProgress}%`}
          icon={Activity}
          tone="blue"
          hint={`${tasks?.completed || 0} of ${tasks?.total || 0} active tasks completed`}
        />
        {canViewFinancials ? (
          <>
            <StatCard
              label="Approved expenses"
              value={formatMoney(approved, currency)}
              icon={Receipt}
              tone="amber"
              hint={`${formatMoney(pendingExpenses, currency)} pending review`}
            />
            <StatCard
              label="Remaining budget"
              value={formatMoney(remaining, currency)}
              icon={Wallet}
              tone={remaining < 0 ? 'rose' : 'green'}
              hint={`of ${formatMoney(budgetTotal, currency)} total budget`}
            />
          </>
        ) : null}
      </div>

      <div className={cls('mt-4 grid gap-4', canViewFinancials && 'lg:grid-cols-2')}>
        <section className="surface p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="card-title">Delivery progress</h2>
              <p className="mt-1 text-sm text-muted">Where the work stands against the plan.</p>
            </div>
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-indigo-50 text-primary dark:bg-indigo-500/15 dark:text-indigo-300">
              <TrendingUp size={19} aria-hidden="true" />
            </span>
          </div>

          <div className="mt-5 space-y-4">
            <div>
              <div className="mb-2 flex items-center justify-between gap-3 text-sm">
                <span className="font-medium text-body">Task completion</span>
                <span className="font-semibold tabular-nums text-heading">{taskProgress == null ? '—' : `${taskProgress}%`}</span>
              </div>
              <ProgressBar value={taskProgress ?? 0} tone={taskProgress === 100 ? 'green' : 'indigo'} label="Task completion" />
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between gap-3 text-sm">
                <span className="font-medium text-body">Milestones</span>
                <span className="font-semibold tabular-nums text-heading">{milestonePercent}%</span>
              </div>
              <ProgressBar value={milestonePercent} tone={milestonePercent === 100 ? 'green' : 'blue'} label="Milestone completion" />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-surface-2/70 px-4 py-3 text-sm">
              <span className="inline-flex items-center gap-2 font-medium text-body">
                <Clock3 size={16} className="text-primary" aria-hidden="true" />
                {closed ? 'Project closed' : daysLeft == null ? 'No deadline set' : daysLeft < 0 ? `${Math.abs(daysLeft)} days overdue` : `${daysLeft} days remaining`}
              </span>
              <span className="text-xs tabular-nums text-muted">
                {project.start_date ? formatDate(project.start_date) : 'No start'} – {project.deadline ? formatDate(project.deadline) : 'No deadline'}
              </span>
            </div>
          </div>
        </section>

        {canViewFinancials ? (
          <section className="surface p-5 sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="card-title">Budget health</h2>
                <p className="mt-1 text-sm text-muted">Approved and pending spend across active budgets.</p>
              </div>
              <span className={cls('grid size-10 shrink-0 place-items-center rounded-xl', remaining < 0 ? 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300' : 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300')}>
                <Wallet size={19} aria-hidden="true" />
              </span>
            </div>

            <div className="mt-5">
              <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-surface-2" role="img" aria-label={`${spentPercent}% approved spend, ${pendingPercent}% pending`}>
                <div className="h-full bg-primary transition-all duration-500" style={{ width: `${spentPercent}%` }} />
                <div className="h-full bg-amber-400 transition-all duration-500" style={{ width: `${pendingPercent}%` }} />
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-muted">
                <span className="inline-flex items-center gap-1.5">
                  <i className="size-2 rounded-full bg-primary" aria-hidden="true" /> Approved · {spentPercent}%
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <i className="size-2 rounded-full bg-amber-400" aria-hidden="true" /> Pending · {pendingPercent}%
                </span>
              </div>
            </div>

            <dl className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="min-w-0 rounded-xl bg-surface-2/70 px-3 py-2.5">
                <dt className="text-[11px] text-muted">Budget</dt>
                <dd className="mt-0.5 truncate text-sm font-semibold tabular-nums text-heading">{formatMoney(budgetTotal, currency)}</dd>
              </div>
              <div className="min-w-0 rounded-xl bg-surface-2/70 px-3 py-2.5">
                <dt className="text-[11px] text-muted">Approved</dt>
                <dd className="mt-0.5 truncate text-sm font-semibold tabular-nums text-heading">{formatMoney(approved, currency)}</dd>
              </div>
              <div className="min-w-0 rounded-xl bg-surface-2/70 px-3 py-2.5">
                <dt className="text-[11px] text-muted">Pending</dt>
                <dd className="mt-0.5 truncate text-sm font-semibold tabular-nums text-amber-600 dark:text-amber-400">{formatMoney(pendingExpenses, currency)}</dd>
              </div>
            </dl>
            {remaining < 0 ? (
              <p className="mt-3 text-xs font-medium text-rose-600 dark:text-rose-400">Over budget by {formatMoney(Math.abs(remaining), currency)}.</p>
            ) : null}
          </section>
        ) : null}
      </div>
    </>
  )
}

/* ------------------------------------------------------------------ */
/* Milestones                                                          */
/* ------------------------------------------------------------------ */

function MilestonesTab({ projectId, employees, teams, refreshKey, onChanged, canManageMilestones = true }) {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState('')
  const [showCreate, setShowCreate] = useState(false)
  const [editingBudget, setEditingBudget] = useState(null)
  const [editingMilestone, setEditingMilestone] = useState(null)
  const [viewing, setViewing] = useState(null)
  const [form, setForm] = useState(blankMilestone)
  const [createError, setCreateError] = useState('')
  const [creating, setCreating] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const { data } = await api.get('/v1/milestones/', { params: { project: projectId } })
      setItems(getList(data))
    } catch (err) {
      setError(errorMessage(err, 'Unable to load milestones.'))
    } finally {
      setLoading(false)
    }
  }, [projectId])

  useEffect(() => {
    load()
  }, [load, refreshKey])

  const openCreate = () => {
    setEditingMilestone(null)
    setForm({ ...blankMilestone, code: nextMilestoneCode(items) })
    setCreateError('')
    setShowCreate(true)
  }

  const openEdit = (milestone) => {
    setEditingMilestone(milestone)
    setForm({
      name: milestone.name || '', code: milestone.code || '', description: milestone.description || '',
      start_date: milestone.start_date || '', deadline: milestone.deadline || '', priority: milestone.priority || 'medium',
      status: milestone.status || 'not_started', progress: milestone.progress ?? 0,
      responsible_employee: milestone.responsible_employee || '', responsible_team: milestone.responsible_team || '',
    })
    setCreateError('')
    setShowCreate(true)
  }

  const toggleComplete = async (milestone) => {
    const completing = milestone.status !== 'completed'
    setBusyId(milestone.id)
    try {
      const payload = completing
        ? { status: 'completed', progress: 100, completed_at: new Date().toISOString() }
        : { status: 'in_progress', progress: Math.min(Number(milestone.progress) || 0, 90), completed_at: null }
      const { data } = await api.patch(`/v1/milestones/${milestone.id}/`, payload)
      const updated = { ...milestone, ...unwrap(data) }
      setItems((current) => current.map((item) => (item.id === milestone.id ? updated : item)))
      toast.success(completing ? 'Milestone marked complete.' : 'Milestone reopened.')
      onChanged?.()
    } catch (err) {
      toast.error(errorMessage(err, 'Milestone could not be updated.'))
    } finally {
      setBusyId('')
    }
  }

  const createMilestone = async (event) => {
    event.preventDefault()
    setCreateError('')
    if (!form.name.trim()) {
      setCreateError('Enter a milestone name.')
      return
    }
    if (form.start_date && form.deadline && form.deadline < form.start_date) {
      setCreateError('The deadline must be on or after the start date.')
      return
    }
    setCreating(true)
    try {
      const completed = form.status === 'completed'
      const payload = compact({
        project: projectId,
        name: form.name.trim(),
        code: (form.code.trim() || nextMilestoneCode(items)).toUpperCase(),
        description: form.description.trim(),
        start_date: form.start_date || null,
        deadline: form.deadline || null,
        priority: form.priority,
        status: form.status,
        progress: completed ? 100 : Math.max(0, Math.min(100, Number(form.progress) || 0)),
        responsible_employee: form.responsible_employee || null,
        responsible_team: form.responsible_team || null,
        completed_at: completed ? new Date().toISOString() : null,
      })
      if (editingMilestone) await api.patch(`/v1/milestones/${editingMilestone.id}/`, payload)
      else await api.post('/v1/milestones/', payload)
      setShowCreate(false)
      setEditingMilestone(null)
      setForm(blankMilestone)
      toast.success(editingMilestone ? 'Milestone updated.' : 'Milestone created.')
      await load()
      onChanged?.()
    } catch (err) {
      setCreateError(errorMessage(err, 'Milestone could not be created.'))
    } finally {
      setCreating(false)
    }
  }

  const employeeName = (id) => {
    const person = employees.find((item) => String(item.id) === String(id))
    return person ? displayName(person, 'Employee') : ''
  }
  const teamName = (id) => {
    const team = teams.find((item) => String(item.id) === String(id))
    return team?.name || ''
  }

  const completedCount = items.filter((item) => item.status === 'completed').length

  return (
    <section>
      <ErrorAlert message={error} onDismiss={() => setError('')} />

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-heading">Milestones</h2>
          <p className="mt-0.5 text-sm text-muted">
            <span className="tabular-nums">{completedCount}</span> of <span className="tabular-nums">{items.length}</span> completed
          </p>
        </div>
        {canManageMilestones ? (
          <Button icon={Plus} onClick={openCreate} className="self-start sm:self-auto">
            Add milestone
          </Button>
        ) : null}
      </div>

      {loading ? (
        <LoadingCircle label="Loading milestones…" minHeight="200px" />
      ) : !items.length ? (
        <div className="surface">
          <EmptyState
            icon={Flag}
            title="No milestones yet"
            description="Break the project into major checkpoints so everyone can see what done looks like."
            action={canManageMilestones ? (
              <Button icon={Plus} onClick={openCreate}>
                Add first milestone
              </Button>
            ) : null}
          />
        </div>
      ) : (
        <>
          <div className="table-shell hidden md:block">
            <div className="overflow-x-auto">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Milestone</th>
                    <th>Status</th>
                    <th>Priority</th>
                    <th>Deadline</th>
                    <th>Progress</th>
                    <th className="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((milestone) => {
                    const overdue = milestone.deadline && milestone.deadline < todayISO() && !['completed', 'cancelled'].includes(milestone.status)
                    const done = milestone.status === 'completed'
                    const progress = done ? 100 : Math.max(0, Math.min(100, Number(milestone.progress) || 0))
                    return (
                      <tr
                        key={milestone.id}
                        className="cursor-pointer transition-colors hover:bg-surface-2/60"
                        onClick={() => setViewing(milestone)}
                      >
                        <td>
                          <div className="flex items-start gap-2.5">
                            <span className={cls('mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg', done ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300' : 'bg-indigo-50 text-primary dark:bg-indigo-500/15 dark:text-indigo-300')}>
                              {done ? <CheckCircle2 size={16} aria-hidden="true" /> : <Flag size={15} aria-hidden="true" />}
                            </span>
                            <div className="min-w-0">
                              <div className="font-semibold text-heading">{milestone.name}</div>
                              <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-muted">
                                <span className="font-mono text-[11px] font-semibold text-primary">{milestone.code}</span>
                                {milestone.responsible_employee ? <span>· {employeeName(milestone.responsible_employee)}</span> : null}
                                {milestone.responsible_team ? <span>· {teamName(milestone.responsible_team)}</span> : null}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td>
                          <StatusBadge status={milestone.status} />
                        </td>
                        <td>
                          <PriorityBadge priority={milestone.priority} />
                        </td>
                        <td className={cls('whitespace-nowrap tabular-nums text-xs', overdue && 'font-semibold text-rose-600 dark:text-rose-400')}>
                          {milestone.deadline ? formatDate(milestone.deadline) : '—'}
                        </td>
                        <td>
                          <div className="flex items-center gap-2.5">
                            <ProgressBar value={progress} tone={done ? 'green' : progress >= 70 ? 'indigo' : 'blue'} className="w-24 !h-1.5" label={`${milestone.name} progress`} />
                            <span className="w-9 text-xs font-semibold tabular-nums text-body">{progress}%</span>
                          </div>
                        </td>
                        <td className="text-right" onClick={(event) => event.stopPropagation()}>
                          <div className="flex flex-wrap justify-end gap-2">
                            {canManageMilestones ? (
                              <Button size="sm" variant="secondary" icon={Pencil} onClick={() => openEdit(milestone)}>
                                Edit
                              </Button>
                            ) : null}
                            <Button size="sm" variant="soft" icon={Eye} onClick={() => setViewing(milestone)}>
                              View
                            </Button>
                            {canManageMilestones ? (
                              <Button
                                size="sm"
                                variant={done ? 'secondary' : 'primary'}
                                icon={done ? RotateCcw : Check}
                                loading={busyId === milestone.id}
                                disabled={Boolean(busyId) || milestone.status === 'cancelled'}
                                onClick={() => toggleComplete(milestone)}
                              >
                                {done ? 'Reopen' : 'Complete'}
                              </Button>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="space-y-3 md:hidden">
            {items.map((milestone) => {
              const overdue = milestone.deadline && milestone.deadline < todayISO() && !['completed', 'cancelled'].includes(milestone.status)
              const done = milestone.status === 'completed'
              const progress = done ? 100 : Math.max(0, Math.min(100, Number(milestone.progress) || 0))
              return (
                <article key={milestone.id} className="surface p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="font-mono text-[11px] font-semibold text-primary">{milestone.code}</div>
                      <h3 className="mt-0.5 text-sm font-semibold text-heading">{milestone.name}</h3>
                    </div>
                    <StatusBadge status={milestone.status} />
                  </div>
                  {milestone.description ? <p className="mt-2 line-clamp-2 text-sm text-muted">{milestone.description}</p> : null}
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <PriorityBadge priority={milestone.priority} />
                    <span className={cls('inline-flex items-center gap-1.5 text-xs text-muted', overdue && 'font-semibold text-rose-600 dark:text-rose-400')}>
                      <CalendarDays size={13} aria-hidden="true" />
                      <span className="tabular-nums">{milestone.deadline ? formatDate(milestone.deadline) : 'No deadline'}</span>
                    </span>
                  </div>
                  <div className="mt-3 flex items-center gap-2.5">
                    <ProgressBar value={progress} tone={done ? 'green' : 'indigo'} className="flex-1 !h-1.5" label={`${milestone.name} progress`} />
                    <span className="text-xs font-semibold tabular-nums text-body">{progress}%</span>
                  </div>
                  <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                    <Button size="sm" variant="soft" icon={Eye} onClick={() => setViewing(milestone)} className="flex-1">
                      View details
                    </Button>
                    {canManageMilestones ? (
                      <Button
                        size="sm"
                        variant={done ? 'secondary' : 'primary'}
                        icon={done ? RotateCcw : Check}
                        loading={busyId === milestone.id}
                        disabled={Boolean(busyId) || milestone.status === 'cancelled'}
                        onClick={() => toggleComplete(milestone)}
                        className="flex-1"
                      >
                        {done ? 'Reopen milestone' : 'Mark complete'}
                      </Button>
                    ) : null}
                  </div>
                </article>
              )
            })}
          </div>
        </>
      )}

      {showCreate ? (
        <Modal
          open
          onClose={creating ? undefined : () => setShowCreate(false)}
          title={editingMilestone ? 'Edit milestone' : 'Add milestone'}
          description="Define a clear checkpoint with an owner and target date."
          size="lg"
        >
          <ErrorAlert message={createError} onDismiss={() => setCreateError('')} />
          <form onSubmit={createMilestone} noValidate>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Milestone name" htmlFor="milestone-name" required className="sm:col-span-2">
                <input
                  id="milestone-name"
                  className="input"
                  placeholder="e.g. Beta launch ready"
                  value={form.name}
                  onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
                  maxLength={180}
                  autoFocus
                />
              </Field>
              <Field label="Code" htmlFor="milestone-code" hint="Auto-generated if left unchanged. Must be unique in this project.">
                <input
                  id="milestone-code"
                  className="input font-mono uppercase"
                  value={form.code}
                  onChange={(event) => setForm((current) => ({ ...current, code: event.target.value.toUpperCase() }))}
                  maxLength={32}
                />
              </Field>
              <Field label="Priority" htmlFor="milestone-priority">
                <select
                  id="milestone-priority"
                  className="select"
                  value={form.priority}
                  onChange={(event) => setForm((current) => ({ ...current, priority: event.target.value }))}
                >
                  {PRIORITIES.map((value) => (
                    <option key={value} value={value}>
                      {humanize(value)}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Status" htmlFor="milestone-status">
                <select
                  id="milestone-status"
                  className="select"
                  value={form.status}
                  onChange={(event) => setForm((current) => ({ ...current, status: event.target.value }))}
                >
                  {MILESTONE_STATUSES.map((value) => (
                    <option key={value} value={value}>
                      {humanize(value)}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Progress (%)" htmlFor="milestone-progress">
                <input
                  id="milestone-progress"
                  type="number"
                  min="0"
                  max="100"
                  step="5"
                  className="input"
                  value={form.status === 'completed' ? 100 : form.progress}
                  disabled={form.status === 'completed'}
                  onChange={(event) => setForm((current) => ({ ...current, progress: event.target.value }))}
                />
              </Field>
              <Field label="Start date" htmlFor="milestone-start">
                <input
                  id="milestone-start"
                  type="date"
                  className="input"
                  value={form.start_date}
                  onChange={(event) => setForm((current) => ({ ...current, start_date: event.target.value }))}
                />
              </Field>
              <Field label="Deadline" htmlFor="milestone-deadline">
                <input
                  id="milestone-deadline"
                  type="date"
                  className="input"
                  min={form.start_date || undefined}
                  value={form.deadline}
                  onChange={(event) => setForm((current) => ({ ...current, deadline: event.target.value }))}
                />
              </Field>
              <Field label="Responsible employee" htmlFor="milestone-employee">
                <select
                  id="milestone-employee"
                  className="select"
                  value={form.responsible_employee}
                  onChange={(event) => setForm((current) => ({ ...current, responsible_employee: event.target.value }))}
                >
                  <option value="">Unassigned</option>
                  {employees.map((employee) => (
                    <option key={employee.id} value={employee.id}>
                      {displayName(employee, 'Employee')} — {employee.job_title || 'Employee'}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Responsible team" htmlFor="milestone-team">
                <select
                  id="milestone-team"
                  className="select"
                  value={form.responsible_team}
                  onChange={(event) => setForm((current) => ({ ...current, responsible_team: event.target.value }))}
                >
                  <option value="">No team</option>
                  {teams.map((team) => (
                    <option key={team.id} value={team.id}>
                      {team.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Description" htmlFor="milestone-description" className="sm:col-span-2">
                <textarea
                  id="milestone-description"
                  rows={3}
                  className="textarea"
                  placeholder="What needs to be true when this milestone is reached?"
                  value={form.description}
                  onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))}
                />
              </Field>
            </div>
            <FormActions onCancel={() => { setShowCreate(false); setEditingMilestone(null) }} busy={creating} submitLabel={editingMilestone ? 'Save changes' : 'Create milestone'} />
          </form>
        </Modal>
      ) : null}

      <Modal
        open={Boolean(viewing)}
        onClose={() => setViewing(null)}
        title={viewing?.name || 'Milestone details'}
        description={viewing ? `Milestone${viewing.code ? ` · ${viewing.code}` : ''}` : ''}
        size="md"
        footer={
          <><Button variant="secondary" onClick={() => setViewing(null)}>Close</Button>{canManageMilestones && viewing ? <Button icon={Pencil} onClick={() => { const milestone = viewing; setViewing(null); openEdit(milestone) }}>Edit milestone</Button> : null}</>
        }
      >
        {viewing
          ? (() => {
              const done = viewing.status === 'completed'
              const progress = done ? 100 : Math.max(0, Math.min(100, Number(viewing.progress) || 0))
              const overdue =
                viewing.deadline &&
                viewing.deadline < todayISO() &&
                !['completed', 'cancelled'].includes(viewing.status)
              return (
                <div className="space-y-5">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={viewing.status} />
                    <PriorityBadge priority={viewing.priority} />
                    {viewing.code ? <Badge tone="indigo">{viewing.code}</Badge> : null}
                  </div>

                  <div>
                    <div className="mb-1.5 flex items-center justify-between text-xs text-muted">
                      <span>Progress</span>
                      <span className="font-semibold tabular-nums text-heading">{progress}%</span>
                    </div>
                    <ProgressBar
                      value={progress}
                      tone={done ? 'green' : progress >= 70 ? 'indigo' : 'blue'}
                      label={`${viewing.name || 'Milestone'} progress`}
                    />
                  </div>

                  <dl className="grid gap-x-6 gap-y-3.5 rounded-xl border border-border bg-surface-2/40 p-4 text-sm sm:grid-cols-2">
                    <div>
                      <dt className="text-xs text-muted">Start date</dt>
                      <dd className="mt-0.5 font-medium tabular-nums text-heading">
                        {viewing.start_date ? formatDate(viewing.start_date) : '—'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-muted">Deadline</dt>
                      <dd
                        className={cls(
                          'mt-0.5 font-medium tabular-nums',
                          overdue ? 'text-rose-600 dark:text-rose-400' : 'text-heading',
                        )}
                      >
                        {viewing.deadline ? formatDate(viewing.deadline) : '—'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-muted">Responsible employee</dt>
                      <dd className="mt-0.5 font-medium text-heading">
                        {viewing.responsible_employee
                          ? employeeName(viewing.responsible_employee) || 'Employee'
                          : 'Unassigned'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-muted">Responsible team</dt>
                      <dd className="mt-0.5 font-medium text-heading">
                        {viewing.responsible_team ? teamName(viewing.responsible_team) || 'Team' : 'No team'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-muted">Completed at</dt>
                      <dd className="mt-0.5 font-medium tabular-nums text-heading">
                        {viewing.completed_at ? formatDateTime(viewing.completed_at) : '—'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-muted">Last updated</dt>
                      <dd className="mt-0.5 font-medium tabular-nums text-heading">
                        {viewing.updated_at ? formatDateTime(viewing.updated_at) : '—'}
                      </dd>
                    </div>
                  </dl>

                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">Description</h3>
                    <p className="mt-1.5 whitespace-pre-wrap text-sm leading-6 text-body">
                      {viewing.description || 'No description provided.'}
                    </p>
                  </div>
                </div>
              )
            })()
          : null}
      </Modal>
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* Budget                                                              */
/* ------------------------------------------------------------------ */

function BudgetTab({ projectId, currency, refreshKey, onChanged }) {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState('')
  const [showCreate, setShowCreate] = useState(false)
  const [form, setForm] = useState(blankBudget(currency))
  const [createError, setCreateError] = useState('')
  const [creating, setCreating] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const { data } = await api.get('/v1/project-budgets/', { params: { project: projectId } })
      setItems(getList(data))
    } catch (err) {
      setError(errorMessage(err, 'Unable to load project budgets. Financial permission may be required.'))
    } finally {
      setLoading(false)
    }
  }, [projectId])

  useEffect(() => {
    load()
  }, [load, refreshKey])

  const active = items.filter((item) => item.status === 'active')
  const closed = items.filter((item) => item.status !== 'active')
  const activeTotal = active.reduce((sum, item) => sum + (Number(item.total_amount) || 0), 0)

  const openCreate = () => {
    setEditingBudget(null)
    setForm(blankBudget(currency))
    setCreateError('')
    setShowCreate(true)
  }

  const openEditBudget = (budget) => {
    setEditingBudget(budget)
    setForm({
      name: budget.name || '',
      total_amount: String(budget.total_amount ?? ''),
      currency: budget.currency || currency || 'USD',
      effective_start: budget.effective_start || '',
      effective_end: budget.effective_end || '',
      status: budget.status || 'active',
    })
    setCreateError('')
    setShowCreate(true)
  }

  const toggleStatus = async (budget) => {
    const next = budget.status === 'active' ? 'closed' : 'active'
    setBusyId(budget.id)
    try {
      const { data } = await api.patch(`/v1/project-budgets/${budget.id}/`, { status: next })
      const updated = { ...budget, ...unwrap(data) }
      setItems((current) => current.map((item) => (item.id === budget.id ? updated : item)))
      toast.success(next === 'active' ? 'Budget reopened.' : 'Budget closed.')
      onChanged?.()
    } catch (err) {
      toast.error(errorMessage(err, 'Budget could not be updated.'))
    } finally {
      setBusyId('')
    }
  }

  const createBudget = async (event) => {
    event.preventDefault()
    setCreateError('')
    const amount = Number(form.total_amount)
    if (!form.name.trim()) {
      setCreateError('Enter a budget name.')
      return
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      setCreateError('Enter a total amount greater than zero.')
      return
    }
    if (form.effective_start && form.effective_end && form.effective_end < form.effective_start) {
      setCreateError('The effective end date must be on or after the start date.')
      return
    }
    setCreating(true)
    try {
      const payload = compact({
        project: projectId,
        name: form.name.trim(),
        total_amount: amount,
        currency: (form.currency || currency || 'USD').toUpperCase().slice(0, 3),
        effective_start: form.effective_start || null,
        effective_end: form.effective_end || null,
        status: form.status,
      })
      if (editingBudget) await api.patch(`/v1/project-budgets/${editingBudget.id}/`, payload)
      else await api.post('/v1/project-budgets/', payload)
      setShowCreate(false)
      setEditingBudget(null)
      toast.success(editingBudget ? 'Budget updated.' : 'Budget created.')
      await load()
      onChanged?.()
    } catch (err) {
      setCreateError(errorMessage(err, 'Budget could not be created.'))
    } finally {
      setCreating(false)
    }
  }

  return (
    <section>
      <ErrorAlert message={error} onDismiss={() => setError('')} />

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-heading">Project budget</h2>
          <p className="mt-0.5 text-sm text-muted">Allocations fund approved project expenses.</p>
        </div>
        <Button icon={Plus} onClick={openCreate} className="self-start sm:self-auto">
          Add budget
        </Button>
      </div>

      <div className="mb-4 grid gap-4 sm:grid-cols-3">
        <StatCard label="Active budget" value={formatMoney(activeTotal, currency)} icon={Wallet} tone="indigo" loading={loading} hint={`${active.length} active ${active.length === 1 ? 'allocation' : 'allocations'}`} />
        <StatCard label="All budgets" value={formatNumber(items.length)} icon={Receipt} tone="blue" loading={loading} hint="Including closed allocations" />
        <StatCard label="Closed budgets" value={formatNumber(closed.length)} icon={Ban} tone="slate" loading={loading} hint="Retained for audit history" />
      </div>

      {loading ? (
        <LoadingCircle label="Loading budgets…" minHeight="220px" />
      ) : !items.length ? (
        <div className="surface">
          <EmptyState
            icon={Wallet}
            title="No budget allocated yet"
            description="Create a budget so approved project expenses can be tracked against a plan."
            action={
              <Button icon={Plus} onClick={openCreate}>
                Add first budget
              </Button>
            }
          />
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {items.map((budget) => {
            const isActive = budget.status === 'active'
            return (
              <article key={budget.id} className={cls('surface p-5', isActive && 'border-indigo-200 dark:border-indigo-500/40')}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="truncate text-base font-semibold text-heading">{budget.name || 'Project budget'}</h3>
                    <p className="mt-0.5 text-xs text-muted">
                      {budget.effective_start || budget.effective_end
                        ? `${budget.effective_start ? formatDate(budget.effective_start) : 'Open'} – ${budget.effective_end ? formatDate(budget.effective_end) : 'Ongoing'}`
                        : 'No effective dates set'}
                    </p>
                  </div>
                  <StatusBadge status={budget.status} dot />
                </div>
                <div className="mt-4 flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <div className="text-[11px] font-medium uppercase tracking-wide text-muted">Total allocation</div>
                    <div className="mt-1 text-2xl font-bold tabular-nums tracking-tight text-heading">{formatMoney(budget.total_amount, budget.currency || currency)}</div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="secondary" icon={Pencil} onClick={() => openEditBudget(budget)}>Edit</Button>
                    <Button size="sm" variant="secondary" loading={busyId === budget.id} disabled={Boolean(busyId)} onClick={() => toggleStatus(budget)}>
                      {isActive ? 'Close budget' : 'Reopen budget'}
                    </Button>
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      )}

      {showCreate ? (
        <Modal
          open
          onClose={creating ? undefined : () => setShowCreate(false)}
          title={editingBudget ? 'Edit budget' : 'Add budget'}
          description="Set an allocation for this project. Only active budgets count toward the project total."
          size="lg"
        >
          <ErrorAlert message={createError} onDismiss={() => setCreateError('')} />
          <form onSubmit={createBudget} noValidate>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Budget name" htmlFor="budget-name" required className="sm:col-span-2">
                <input
                  id="budget-name"
                  className="input"
                  placeholder="e.g. Q3 delivery budget"
                  value={form.name}
                  onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
                  maxLength={120}
                  autoFocus
                />
              </Field>
              <Field label="Total amount" htmlFor="budget-amount" required>
                <input
                  id="budget-amount"
                  type="number"
                  min="0.01"
                  step="0.01"
                  className="input tabular-nums"
                  placeholder="0.00"
                  value={form.total_amount}
                  onChange={(event) => setForm((current) => ({ ...current, total_amount: event.target.value }))}
                />
              </Field>
              <Field label="Currency" htmlFor="budget-currency" hint="Three-letter ISO code.">
                <input
                  id="budget-currency"
                  className="input uppercase"
                  maxLength={3}
                  value={form.currency}
                  onChange={(event) => setForm((current) => ({ ...current, currency: event.target.value.toUpperCase().slice(0, 3) }))}
                />
              </Field>
              <Field label="Effective from" htmlFor="budget-start">
                <input
                  id="budget-start"
                  type="date"
                  className="input"
                  value={form.effective_start}
                  onChange={(event) => setForm((current) => ({ ...current, effective_start: event.target.value }))}
                />
              </Field>
              <Field label="Effective to" htmlFor="budget-end">
                <input
                  id="budget-end"
                  type="date"
                  className="input"
                  min={form.effective_start || undefined}
                  value={form.effective_end}
                  onChange={(event) => setForm((current) => ({ ...current, effective_end: event.target.value }))}
                />
              </Field>
              <Field label="Status" htmlFor="budget-status" className="sm:col-span-2">
                <select
                  id="budget-status"
                  className="select"
                  value={form.status}
                  onChange={(event) => setForm((current) => ({ ...current, status: event.target.value }))}
                >
                  <option value="active">Active</option>
                  <option value="closed">Closed</option>
                </select>
              </Field>
            </div>
            <FormActions onCancel={() => setShowCreate(false)} busy={creating} submitLabel={editingBudget ? 'Save changes' : 'Create budget'} />
          </form>
        </Modal>
      ) : null}
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* Expenses                                                            */
/* ------------------------------------------------------------------ */

function ExpensesTab({ projectId, currency, refreshKey, onChanged }) {
  const [expenses, setExpenses] = useState([])
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [busyId, setBusyId] = useState('')
  const [showCreate, setShowCreate] = useState(false)
  const [editingExpense, setEditingExpense] = useState(null)
  const [form, setForm] = useState(blankExpense(currency))
  const [createError, setCreateError] = useState('')
  const [creating, setCreating] = useState(false)
  const [rejecting, setRejecting] = useState(null)
  const [rejectNote, setRejectNote] = useState('')
  const [voiding, setVoiding] = useState(null)
  const [viewing, setViewing] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    const [expenseResult, categoryResult] = await Promise.allSettled([
      api.get('/v1/project-expenses/', { params: { project: projectId } }),
      api.get('/v1/expense-categories/'),
    ])
    if (expenseResult.status === 'fulfilled') setExpenses(getList(expenseResult.value.data))
    else setError(errorMessage(expenseResult.reason, 'Unable to load project expenses. Financial permission may be required.'))
    setCategories(categoryResult.status === 'fulfilled' ? getList(categoryResult.value.data) : [])
    setLoading(false)
  }, [projectId])

  useEffect(() => {
    load()
  }, [load, refreshKey])

  const categoryById = useMemo(() => Object.fromEntries(categories.map((item) => [String(item.id), item])), [categories])
  const counts = useMemo(() => {
    const map = { all: expenses.length }
    for (const status of EXPENSE_STATUSES) map[status] = expenses.filter((item) => item.status === status).length
    return map
  }, [expenses])
  const totals = useMemo(() => {
    const approved = expenses.filter((item) => item.status === 'approved').reduce((sum, item) => sum + (Number(item.amount) || 0), 0)
    const pending = expenses.filter((item) => item.status === 'pending').reduce((sum, item) => sum + (Number(item.amount) || 0), 0)
    return { approved, pending }
  }, [expenses])
  const visible = statusFilter === 'all' ? expenses : expenses.filter((item) => item.status === statusFilter)

  const openCreate = () => {
    setEditingExpense(null)
    setForm(blankExpense(currency))
    setCreateError('')
    setShowCreate(true)
  }

  const openEditExpense = (expense) => {
    setEditingExpense(expense)
    setForm({
      title: expense.title || '',
      category: expense.category || '',
      amount: String(expense.amount ?? ''),
      currency: expense.currency || currency || 'USD',
      expense_date: expense.expense_date || '',
      vendor: expense.vendor || '',
      description: expense.description || '',
      notes: expense.notes || '',
    })
    setCreateError('')
    setShowCreate(true)
  }

  const runAction = async (expense, action, notes = '') => {
    const messages = {
      submit: 'Expense submitted for approval.',
      approve: 'Expense approved.',
      reject: 'Expense rejected.',
      void: 'Expense voided.',
    }
    setBusyId(expense.id)
    try {
      const { data } = await api.post(`/v1/project-expenses/${expense.id}/${action}/`, action === 'submit' ? {} : { notes })
      const updated = { ...expense, ...unwrap(data) }
      setExpenses((current) => current.map((item) => (item.id === expense.id ? updated : item)))
      toast.success(messages[action])
      onChanged?.()
      return true
    } catch (err) {
      toast.error(errorMessage(err, 'Expense action failed.'))
      return false
    } finally {
      setBusyId('')
    }
  }

  const confirmReject = async () => {
    if (!rejecting) return
    const ok = await runAction(rejecting, 'reject', rejectNote.trim())
    if (ok) {
      setRejecting(null)
      setRejectNote('')
    }
  }

  const confirmVoid = async () => {
    if (!voiding) return
    const ok = await runAction(voiding, 'void', '')
    if (ok) setVoiding(null)
  }

  const createExpense = async (event) => {
    event.preventDefault()
    setCreateError('')
    const amount = Number(form.amount)
    if (!form.title.trim()) {
      setCreateError('Enter an expense title.')
      return
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      setCreateError('Enter an amount greater than zero.')
      return
    }
    if (!form.expense_date) {
      setCreateError('Choose the expense date.')
      return
    }
    setCreating(true)
    try {
      const payload = compact({
        project: projectId,
        title: form.title.trim(),
        category: form.category || null,
        amount,
        currency: (form.currency || currency || 'USD').toUpperCase().slice(0, 3),
        expense_date: form.expense_date,
        vendor: form.vendor.trim(),
        description: form.description.trim(),
        notes: form.notes.trim(),
      })
      if (editingExpense) await api.patch(`/v1/project-expenses/${editingExpense.id}/`, payload)
      else await api.post('/v1/project-expenses/', payload)
      setShowCreate(false)
      setEditingExpense(null)
      toast.success(editingExpense ? 'Expense updated.' : 'Expense saved as draft.')
      await load()
      onChanged?.()
    } catch (err) {
      setCreateError(errorMessage(err, 'Expense could not be created.'))
    } finally {
      setCreating(false)
    }
  }

  const expenseActions = (expense, compactMode = false) => {
    const busy = busyId === expense.id || Boolean(busyId)
    return (
      <div
        className={cls('flex flex-wrap gap-2', compactMode ? '' : 'justify-end')}
        onClick={(event) => event.stopPropagation()}
      >
        <Button size="sm" variant="soft" icon={Eye} onClick={() => setViewing(expense)}>
          View
        </Button>
        {['draft', 'pending', 'rejected'].includes(expense.status) ? (
          <Button size="sm" variant="secondary" icon={Pencil} disabled={busy} onClick={() => openEditExpense(expense)}>Edit</Button>
        ) : null}
        {expense.status === 'draft' ? (
          <Button size="sm" variant="soft" icon={Send} loading={busyId === expense.id} disabled={busy} onClick={() => runAction(expense, 'submit')}>
            Submit
          </Button>
        ) : null}
        {expense.status === 'pending' ? (
          <>
            <Button size="sm" variant="primary" icon={Check} disabled={busy} onClick={() => runAction(expense, 'approve')}>
              Approve
            </Button>
            <Button
              size="sm"
              variant="danger"
              icon={X}
              disabled={busy}
              onClick={() => {
                setRejectNote('')
                setRejecting(expense)
              }}
            >
              Reject
            </Button>
          </>
        ) : null}
        {['draft', 'pending', 'rejected'].includes(expense.status) ? (
          <Button
            size="sm"
            variant="secondary"
            icon={Ban}
            disabled={busy}
            onClick={() => setVoiding(expense)}
            className="text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:text-rose-400 dark:hover:bg-rose-500/15 dark:hover:text-rose-300"
          >
            Void
          </Button>
        ) : null}
        {expense.status === 'approved' || expense.status === 'voided' ? <span className="text-xs text-muted">No actions</span> : null}
      </div>
    )
  }

  const pillItems = [{ key: 'all', label: 'All', count: counts.all }, ...EXPENSE_STATUSES.map((status) => ({ key: status, label: humanize(status), count: counts[status] }))]

  return (
    <section>
      <ErrorAlert message={error} onDismiss={() => setError('')} />

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-heading">Expenses</h2>
          <p className="mt-0.5 text-sm text-muted">Draft, submit, and review project costs. Approved expenses count against the budget.</p>
        </div>
        <Button icon={Plus} onClick={openCreate} className="self-start sm:self-auto">
          Add expense
        </Button>
      </div>

      <div className="mb-4 grid gap-4 sm:grid-cols-3">
        <StatCard label="Approved" value={formatMoney(totals.approved, currency)} icon={CheckCircle2} tone="green" loading={loading} hint={`${counts.approved} approved ${counts.approved === 1 ? 'expense' : 'expenses'}`} />
        <StatCard label="Pending review" value={formatMoney(totals.pending, currency)} icon={Clock3} tone="amber" loading={loading} hint={`${counts.pending} awaiting a decision`} />
        <StatCard label="Drafts" value={formatNumber(counts.draft || 0)} icon={Receipt} tone="slate" loading={loading} hint="Not yet submitted" />
      </div>

      <Tabs items={pillItems} value={statusFilter} onChange={setStatusFilter} variant="pills" className="mb-4 w-fit max-w-full" ariaLabel="Filter expenses by status" />

      {loading ? (
        <LoadingCircle label="Loading expenses…" minHeight="220px" />
      ) : !expenses.length ? (
        <div className="surface">
          <EmptyState
            icon={Receipt}
            title="No expenses recorded"
            description="Add a project cost as a draft, then submit it for review and approval."
            action={
              <Button icon={Plus} onClick={openCreate}>
                Add first expense
              </Button>
            }
          />
        </div>
      ) : !visible.length ? (
        <div className="surface">
          <EmptyState
            icon={Receipt}
            title={`No ${statusFilter} expenses`}
            description="Try another status filter to see the rest of the project expenses."
            action={
              <Button variant="secondary" onClick={() => setStatusFilter('all')}>
                Show all expenses
              </Button>
            }
          />
        </div>
      ) : (
        <>
          <div className="table-shell hidden md:block">
            <div className="overflow-x-auto">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Expense</th>
                    <th>Date</th>
                    <th>Status</th>
                    <th className="text-right">Amount</th>
                    <th className="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((expense) => (
                    <tr
                      key={expense.id}
                      className="cursor-pointer transition-colors hover:bg-surface-2/60"
                      onClick={() => setViewing(expense)}
                    >
                      <td>
                        <div className="font-medium text-heading">{expense.title}</div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-muted">
                          {expense.category ? <span>{categoryById[String(expense.category)]?.name || 'Category'}</span> : <span>Uncategorized</span>}
                          {expense.vendor ? <span>· {expense.vendor}</span> : null}
                        </div>
                      </td>
                      <td className="whitespace-nowrap tabular-nums text-xs">{formatDate(expense.expense_date)}</td>
                      <td>
                        <StatusBadge status={expense.status} />
                      </td>
                      <td className="whitespace-nowrap text-right font-semibold tabular-nums text-heading">{formatMoney(expense.amount, expense.currency || currency)}</td>
                      <td>{expenseActions(expense)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="space-y-3 md:hidden">
            {visible.map((expense) => (
              <article
                key={expense.id}
                className="surface cursor-pointer p-4 transition hover:border-indigo-300 hover:shadow-lift"
                onClick={() => setViewing(expense)}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-heading">{expense.title}</h3>
                    <p className="mt-0.5 text-xs text-muted">
                      {expense.category ? categoryById[String(expense.category)]?.name || 'Category' : 'Uncategorized'}
                      {expense.vendor ? ` · ${expense.vendor}` : ''}
                    </p>
                  </div>
                  <StatusBadge status={expense.status} />
                </div>
                <div className="mt-3 flex items-center justify-between gap-3">
                  <span className="text-xs tabular-nums text-muted">{formatDate(expense.expense_date)}</span>
                  <span className="text-base font-bold tabular-nums text-heading">{formatMoney(expense.amount, expense.currency || currency)}</span>
                </div>
                <div className="mt-3 border-t border-border pt-3">{expenseActions(expense, true)}</div>
              </article>
            ))}
          </div>
        </>
      )}

      {showCreate ? (
        <Modal
          open
          onClose={creating ? undefined : () => setShowCreate(false)}
          title={editingExpense ? 'Edit expense' : 'Add expense'}
          description={editingExpense ? 'Update this expense record.' : 'New expenses start as drafts. Submit them for review when they are ready.'}
          size="lg"
        >
          <ErrorAlert message={createError} onDismiss={() => setCreateError('')} />
          <form onSubmit={createExpense} noValidate>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Title" htmlFor="expense-title" required className="sm:col-span-2">
                <input
                  id="expense-title"
                  className="input"
                  placeholder="e.g. Design software licenses"
                  value={form.title}
                  onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))}
                  maxLength={180}
                  autoFocus
                />
              </Field>
              <Field label="Category" htmlFor="expense-category">
                <select
                  id="expense-category"
                  className="select"
                  value={form.category}
                  onChange={(event) => setForm((current) => ({ ...current, category: event.target.value }))}
                >
                  <option value="">Uncategorized</option>
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Vendor" htmlFor="expense-vendor">
                <input
                  id="expense-vendor"
                  className="input"
                  placeholder="Supplier or payee"
                  value={form.vendor}
                  onChange={(event) => setForm((current) => ({ ...current, vendor: event.target.value }))}
                  maxLength={180}
                />
              </Field>
              <Field label="Amount" htmlFor="expense-amount" required>
                <input
                  id="expense-amount"
                  type="number"
                  min="0.01"
                  step="0.01"
                  className="input tabular-nums"
                  placeholder="0.00"
                  value={form.amount}
                  onChange={(event) => setForm((current) => ({ ...current, amount: event.target.value }))}
                />
              </Field>
              <Field label="Currency" htmlFor="expense-currency" hint="Three-letter ISO code.">
                <input
                  id="expense-currency"
                  className="input uppercase"
                  maxLength={3}
                  value={form.currency}
                  onChange={(event) => setForm((current) => ({ ...current, currency: event.target.value.toUpperCase().slice(0, 3) }))}
                />
              </Field>
              <Field label="Expense date" htmlFor="expense-date" required>
                <input
                  id="expense-date"
                  type="date"
                  className="input"
                  value={form.expense_date}
                  onChange={(event) => setForm((current) => ({ ...current, expense_date: event.target.value }))}
                />
              </Field>
              <Field label="Description" htmlFor="expense-description" className="sm:col-span-2">
                <textarea
                  id="expense-description"
                  rows={2}
                  className="textarea"
                  placeholder="What was purchased and why?"
                  value={form.description}
                  onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))}
                />
              </Field>
              <Field label="Notes" htmlFor="expense-notes" className="sm:col-span-2" hint="Visible to reviewers and kept in the expense record.">
                <textarea
                  id="expense-notes"
                  rows={2}
                  className="textarea"
                  placeholder="Optional context for approvers"
                  value={form.notes}
                  onChange={(event) => setForm((current) => ({ ...current, notes: event.target.value }))}
                />
              </Field>
            </div>
            <FormActions onCancel={() => setShowCreate(false)} busy={creating} submitLabel={editingExpense ? 'Save changes' : 'Save draft'} />
          </form>
        </Modal>
      ) : null}

      {rejecting ? (
        <Modal
          open
          onClose={busyId ? undefined : () => setRejecting(null)}
          title="Reject expense"
          description={`${rejecting.title} · ${formatMoney(rejecting.amount, rejecting.currency || currency)}`}
          size="sm"
          footer={
            <>
              <Button variant="secondary" onClick={() => setRejecting(null)} disabled={Boolean(busyId)}>
                Cancel
              </Button>
              <Button variant="danger" loading={busyId === rejecting.id} onClick={confirmReject}>
                Reject expense
              </Button>
            </>
          }
        >
          <Field label="Reason (optional)" htmlFor="reject-note" hint="Shared with the submitter and stored in the expense history.">
            <textarea
              id="reject-note"
              rows={3}
              className="textarea"
              placeholder="e.g. Missing receipt or duplicate claim"
              value={rejectNote}
              onChange={(event) => setRejectNote(event.target.value)}
              autoFocus
            />
          </Field>
        </Modal>
      ) : null}

      <ConfirmDialog
        open={Boolean(voiding)}
        onClose={() => {
          if (!busyId) setVoiding(null)
        }}
        onConfirm={confirmVoid}
        title="Void this expense?"
        description={voiding ? `${voiding.title} · ${formatMoney(voiding.amount, voiding.currency || currency)} will be marked as voided and kept in history.` : ''}
        confirmLabel="Void expense"
        busy={Boolean(busyId)}
      />

      <Modal
        open={Boolean(viewing)}
        onClose={() => setViewing(null)}
        title={viewing?.title || 'Expense details'}
        description={viewing ? `Expense · ${formatDate(viewing.expense_date)}` : ''}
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
              <StatusBadge status={viewing.status} />
              <Badge tone="slate">
                {viewing.category
                  ? categoryById[String(viewing.category)]?.name || 'Category'
                  : 'Uncategorized'}
              </Badge>
            </div>

            <div className="rounded-xl border border-border bg-surface-2/50 p-4">
              <div className="text-xs font-medium uppercase tracking-wide text-muted">Amount</div>
              <div className="mt-1 text-2xl font-bold tabular-nums tracking-tight text-heading">
                {formatMoney(viewing.amount, viewing.currency || currency)}
              </div>
            </div>

            <dl className="grid gap-x-6 gap-y-3.5 rounded-xl border border-border bg-surface-2/40 p-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs text-muted">Vendor</dt>
                <dd className="mt-0.5 font-medium text-heading">{viewing.vendor || '—'}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Expense date</dt>
                <dd className="mt-0.5 font-medium tabular-nums text-heading">
                  {formatDate(viewing.expense_date)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Currency</dt>
                <dd className="mt-0.5 font-medium uppercase text-heading">{viewing.currency || currency}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Created</dt>
                <dd className="mt-0.5 font-medium tabular-nums text-heading">
                  {viewing.created_at ? formatDateTime(viewing.created_at) : '—'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Last updated</dt>
                <dd className="mt-0.5 font-medium tabular-nums text-heading">
                  {viewing.updated_at ? formatDateTime(viewing.updated_at) : '—'}
                </dd>
              </div>
            </dl>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">Description</h3>
              <p className="mt-1.5 whitespace-pre-wrap text-sm leading-6 text-body">
                {viewing.description || 'No description provided.'}
              </p>
            </div>

            {viewing.notes ? (
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">Notes</h3>
                <p className="mt-1.5 whitespace-pre-wrap text-sm leading-6 text-body">{viewing.notes}</p>
              </div>
            ) : null}
          </div>
        ) : null}
      </Modal>
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* Activity                                                            */
/* ------------------------------------------------------------------ */

function ActivityTab({ activities }) {
  if (!activities?.length) {
    return (
      <div className="surface">
        <EmptyState icon={Activity} title="No activity yet" description="Project changes, milestones, budgets, and expenses will show up here." />
      </div>
    )
  }
  return (
    <section className="surface p-5 sm:p-6">
      <h2 className="mb-5 card-title">Recent activity</h2>
      <ol className="space-y-0">
        {activities.map((entry, index) => (
          <li key={entry.id} className="relative flex gap-4 pb-6 last:pb-0">
            <div className="flex flex-col items-center">
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-indigo-50 text-primary ring-4 ring-surface dark:bg-indigo-500/15 dark:text-indigo-300">
                <Activity size={14} aria-hidden="true" />
              </span>
              {index < activities.length - 1 ? <span className="mt-1 w-px flex-1 bg-border" aria-hidden="true" /> : null}
            </div>
            <div className="min-w-0 flex-1 pt-1">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <h3 className="text-sm font-semibold text-heading">{humanize(entry.action || 'Project update')}</h3>
                <time className="text-xs tabular-nums text-muted" dateTime={entry.created_at}>
                  {formatDateTime(entry.created_at)}
                </time>
              </div>
              {entry.description ? <p className="mt-1 text-sm leading-6 text-body">{entry.description}</p> : null}
              <p className="mt-1 text-xs text-muted">{formatRelative(entry.created_at)}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* Main component                                                      */
/* ------------------------------------------------------------------ */

export default function Projects() {
  const { current } = useOrganization()
  const canManageProjects = ['owner', 'admin', 'project-manager'].includes(current?.role_slug)
  const canViewFinancials = ['owner', 'admin', 'project-manager'].includes(current?.role_slug)
  const [params, setParams] = useSearchParams()
  const selectedId = params.get('id')

  const [projects, setProjects] = useState([])
  const [dashboard, setDashboard] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [priorityFilter, setPriorityFilter] = useState('')
  const [showCreate, setShowCreate] = useState(false)
  const [editingProject, setEditingProject] = useState(null)
  const [form, setForm] = useState(initialForm)
  const [createError, setCreateError] = useState('')
  const [saving, setSaving] = useState(false)

  const [detail, setDetail] = useState(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailError, setDetailError] = useState('')
  const [refreshing, setRefreshing] = useState(false)
  const [tab, setTab] = useState('overview')
  const [refreshKey, setRefreshKey] = useState(0)
  const [statusBusy, setStatusBusy] = useState(false)
  const [teamBusy, setTeamBusy] = useState(false)
  const [employees, setEmployees] = useState([])
  const [teams, setTeams] = useState([])

  const load = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true)
    setError('')
    try {
      const [projectResult, metricsResult] = await Promise.all([api.get('/v1/projects/'), api.get('/v1/project-dashboard/')])
      setProjects(getList(projectResult.data))
      setDashboard(unwrap(metricsResult.data))
    } catch (err) {
      setError(errorMessage(err, 'Could not load projects. Check your project access and try again.'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (selectedId) return
    load()
  }, [load, selectedId])

  const loadDetail = useCallback(
    async ({ silent = false } = {}) => {
      if (!selectedId) return
      if (silent) setRefreshing(true)
      else setDetailLoading(true)
      setDetailError('')
      try {
        const { data } = await api.get(`/v1/projects/${selectedId}/overview/`)
        setDetail(unwrap(data))
      } catch (err) {
        setDetailError(errorMessage(err, 'Could not load this project.'))
      } finally {
        setDetailLoading(false)
        setRefreshing(false)
      }
    },
    [selectedId],
  )

  useEffect(() => {
    if (!selectedId) {
      setDetail(null)
      setDetailError('')
      setTab('overview')
      return
    }
    setDetail(null)
    setDetailError('')
    setTab('overview')
    loadDetail()
  }, [selectedId, loadDetail])

  useEffect(() => {
    if (!selectedId) return undefined
    let live = true
    Promise.allSettled([api.get('/v1/employees/'), fetchAllTeams()]).then(([employeeResult, teamResult]) => {
      if (!live) return
      setEmployees(employeeResult.status === 'fulfilled' ? getList(employeeResult.value.data) : [])
      setTeams(teamResult.status === 'fulfilled' ? teamResult.value : [])
    })
    return () => {
      live = false
    }
  }, [selectedId])

  const filteredProjects = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return projects.filter((project) => {
      if (statusFilter && project.status !== statusFilter) return false
      if (priorityFilter && project.priority !== priorityFilter) return false
      if (!needle) return true
      return `${project.code || ''} ${project.name || ''} ${project.description || ''}`.toLowerCase().includes(needle)
    })
  }, [projects, query, statusFilter, priorityFilter])

  const hasFilters = Boolean(query.trim() || statusFilter || priorityFilter)
  const clearFilters = () => {
    setQuery('')
    setStatusFilter('')
    setPriorityFilter('')
  }

  const openCreate = () => {
    setEditingProject(null)
    setForm(initialForm)
    setCreateError('')
    setShowCreate(true)
    fetchAllTeams().then(setTeams).catch(() => setTeams([]))
  }

  const openEditProject = (project) => {
    setEditingProject(project)
    setForm({
      name: project.name || '',
      description: project.description || '',
      team_id: String(projectTeamId(project) || ''),
      status: project.status || 'planning',
      priority: project.priority || 'medium',
      visibility: project.visibility || 'organization',
      start_date: project.start_date || '',
      deadline: project.deadline || '',
      currency: (project.currency || 'USD').toUpperCase(),
      budget_amount: project.budget_amount ?? '',
    })
    setCreateError('')
    setShowCreate(true)
    fetchAllTeams().then(setTeams).catch(() => setTeams([]))
  }

  const createProject = async (event) => {
    event.preventDefault()
    setCreateError('')
    if (!form.name.trim()) {
      setCreateError('Enter a project name.')
      return
    }
    if (!form.team_id) {
      setCreateError('Choose the team that will have access to this project.')
      return
    }
    if (form.start_date && form.deadline && form.deadline < form.start_date) {
      setCreateError('The deadline must be on or after the start date.')
      return
    }
    setSaving(true)
    try {
      const payload = compact({
        name: form.name.trim(),
        description: form.description.trim(),
        assigned_team: form.team_id,
        status: form.status,
        priority: form.priority,
        visibility: form.visibility,
        start_date: form.start_date || null,
        deadline: form.deadline || null,
        currency: (form.currency || 'USD').toUpperCase().slice(0, 3),
        budget_amount: form.budget_amount === '' ? undefined : Math.max(0, Number(form.budget_amount) || 0),
      })
      const { data } = editingProject
        ? await api.patch(`/v1/projects/${editingProject.id}/`, payload)
        : await api.post('/v1/projects/', payload)
      const created = unwrap(data)
      setShowCreate(false)
      setForm(initialForm)
      setEditingProject(null)
      toast.success(editingProject ? 'Project details updated.' : 'Project created.')
      await load({ silent: true })
      if (!editingProject && created?.id) setParams({ id: created.id })
      else if (editingProject) await loadDetail({ silent: true })
    } catch (err) {
      setCreateError(errorMessage(err, 'Project could not be created.'))
    } finally {
      setSaving(false)
    }
  }

  const changeStatus = async (nextStatus) => {
    if (!detail || nextStatus === detail.project.status) return
    setStatusBusy(true)
    try {
      const { data } = await api.post(`/v1/projects/${detail.project.id}/status/`, { status: nextStatus })
      const updated = unwrap(data)
      setDetail((current) => (current ? { ...current, project: { ...current.project, ...updated } } : current))
      setProjects((current) => current.map((item) => (item.id === updated.id ? { ...item, ...updated } : item)))
      toast.success(`Project moved to ${humanize(nextStatus)}.`)
      setRefreshKey((key) => key + 1)
    } catch (err) {
      toast.error(errorMessage(err, 'Project status could not be changed.'))
    } finally {
      setStatusBusy(false)
    }
  }

  const changeProjectTeam = async (teamId) => {
    if (!project || String(teamId || '') === String(projectTeamId(project) || '') || teamBusy) return
    setTeamBusy(true)
    try {
      const { data } = await api.patch(`/v1/projects/${project.id}/`, { assigned_team: teamId || null })
      const updated = unwrap(data)
      const updatedProject = updated?.project || updated || {}
      const nextProject = {
        ...project,
        ...updatedProject,
        assigned_team: teamId || null,
        ...(teamId ? {} : { team_assignments: [] }),
      }
      setDetail((current) => (current ? { ...current, project: { ...current.project, ...nextProject } } : current))
      setProjects((current) => current.map((item) => (String(item.id) === String(project.id) ? { ...item, ...nextProject } : item)))
      setRefreshKey((key) => key + 1)
      toast.success(teamId ? 'Project team assigned.' : 'Project team unassigned.')
      await loadDetail({ silent: true })
    } catch (err) {
      toast.error(errorMessage(err, 'Project team could not be updated.'))
    } finally {
      setTeamBusy(false)
    }
  }

  const refreshAll = async () => {
    const requests = [loadDetail({ silent: true })]
    if (!selectedId) requests.push(load({ silent: true }))
    await Promise.all(requests)
    setRefreshKey((key) => key + 1)
  }

  const onTabChanged = useCallback(() => {
    loadDetail({ silent: true })
  }, [loadDetail])

  /* ------------------------- Create modal ------------------------- */
  const createModal = showCreate ? (
    <Modal
      open
      onClose={saving ? undefined : () => setShowCreate(false)}
      title={editingProject ? 'Edit project details' : 'Create project'}
      description={editingProject ? 'Update the project name, scope, team, schedule, and planning details.' : 'Set the project foundation. You can add milestones, budgets, and tasks after creation.'}
      size="lg"
    >
      <ErrorAlert message={createError} onDismiss={() => setCreateError('')} />
      <form onSubmit={createProject} noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Project name" htmlFor="project-name" required className="sm:col-span-2">
            <input
              id="project-name"
              className="input"
              placeholder="e.g. Website redesign"
              maxLength={180}
              value={form.name}
              onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
              autoFocus
            />
          </Field>
          <Field label="Description" htmlFor="project-description" className="sm:col-span-2">
            <textarea
              id="project-description"
              rows={3}
              className="textarea"
              placeholder="What is this project trying to achieve?"
              value={form.description}
              onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))}
            />
          </Field>
          <Field label="Assign to team" htmlFor="project-team" required className="sm:col-span-2">
            <select id="project-team" className="select" value={form.team_id} onChange={(event) => setForm((current) => ({ ...current, team_id: event.target.value }))}>
              <option value="">Choose a team</option>
              {teams.map((team) => <option key={team.id} value={team.id}>{team.name}</option>)}
            </select>
          </Field>
          <Field label="Status" htmlFor="project-status">
            <select
              id="project-status"
              className="select"
              value={form.status}
              onChange={(event) => setForm((current) => ({ ...current, status: event.target.value }))}
            >
              {PROJECT_STATUSES.map((value) => (
                <option key={value} value={value}>
                  {humanize(value)}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Priority" htmlFor="project-priority">
            <select
              id="project-priority"
              className="select"
              value={form.priority}
              onChange={(event) => setForm((current) => ({ ...current, priority: event.target.value }))}
            >
              {PRIORITIES.map((value) => (
                <option key={value} value={value}>
                  {humanize(value)}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Visibility" htmlFor="project-visibility">
            <select
              id="project-visibility"
              className="select"
              value={form.visibility}
              onChange={(event) => setForm((current) => ({ ...current, visibility: event.target.value }))}
            >
              {VISIBILITIES.map((value) => (
                <option key={value} value={value}>
                  {humanize(value)}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Budget amount" htmlFor="project-budget" hint="Optional headline budget for planning.">
            <input
              id="project-budget"
              type="number"
              min="0"
              step="0.01"
              className="input tabular-nums"
              placeholder="0.00"
              value={form.budget_amount}
              onChange={(event) => setForm((current) => ({ ...current, budget_amount: event.target.value }))}
            />
          </Field>
          <Field label="Start date" htmlFor="project-start">
            <input
              id="project-start"
              type="date"
              className="input"
              value={form.start_date}
              onChange={(event) => setForm((current) => ({ ...current, start_date: event.target.value }))}
            />
          </Field>
          <Field label="Deadline" htmlFor="project-deadline">
            <input
              id="project-deadline"
              type="date"
              className="input"
              min={form.start_date || undefined}
              value={form.deadline}
              onChange={(event) => setForm((current) => ({ ...current, deadline: event.target.value }))}
            />
          </Field>
          <Field label="Currency" htmlFor="project-currency" hint="Three-letter ISO code." className="sm:col-span-2 sm:max-w-[220px]">
            <input
              id="project-currency"
              className="input uppercase"
              maxLength={3}
              value={form.currency}
              onChange={(event) => setForm((current) => ({ ...current, currency: event.target.value.toUpperCase().slice(0, 3) }))}
            />
          </Field>
        </div>
        <FormActions onCancel={() => { setShowCreate(false); setEditingProject(null) }} busy={saving} submitLabel={editingProject ? 'Save changes' : 'Create project'} />
      </form>
    </Modal>
  ) : null

  /* ------------------------- Portfolio ------------------------- */
  if (!selectedId) {
    const statusCounts = dashboard?.statuses || {}
    return (
      <div className="page-shell">
        <PageHeader
          eyebrow="Workspace"
          title="Projects"
          description="Plan delivery, track milestones, and manage project costs in one place."
          actions={
            <>
              <Button variant="secondary" icon={RefreshCw} loading={loading && !dashboard} onClick={() => load()}>
                Refresh
              </Button>
              {canManageProjects ? <Button icon={Plus} onClick={openCreate}>New project</Button> : null}
            </>
          }
        />

        <ErrorAlert message={error} onDismiss={() => setError('')} />

        {loading && !dashboard ? (
          <LoadingCircle label="Loading projects…" minHeight="320px" />
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard
                label="Total projects"
                value={formatNumber(dashboard?.total_projects ?? projects.length)}
                icon={FolderKanban}
                tone="indigo"
                hint={`${statusCounts.completed ?? 0} completed · ${statusCounts.on_hold ?? 0} on hold`}
              />
              <StatCard
                label="In progress"
                value={formatNumber(statusCounts.in_progress ?? 0)}
                icon={Activity}
                tone="blue"
                hint={`${statusCounts.planning ?? 0} in planning · ${statusCounts.not_started ?? 0} not started`}
              />
              <StatCard
                label="Overdue"
                value={formatNumber(dashboard?.overdue ?? 0)}
                icon={AlertTriangle}
                tone={(dashboard?.overdue ?? 0) > 0 ? 'rose' : 'green'}
                hint="Past deadline and still open"
              />
              <StatCard
                label="Due this week"
                value={formatNumber(dashboard?.due_soon ?? 0)}
                icon={CalendarDays}
                tone="amber"
                hint="Deadlines in the next 7 days"
              />
            </div>

            <div className="mb-4 mt-8 flex flex-col gap-3 xl:flex-row xl:items-end xl:justify-between">
              <div>
                <h2 className="section-title">Project portfolio</h2>
                <p className="mt-0.5 text-sm text-muted">
                  <span className="tabular-nums">{filteredProjects.length}</span>
                  {filteredProjects.length !== projects.length ? ` of ${projects.length}` : ''} {projects.length === 1 ? 'project' : 'projects'}
                </p>
              </div>
              <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-center">
                <SearchInput value={query} onChange={setQuery} placeholder="Search projects…" className="sm:w-full sm:min-w-52" ariaLabel="Search projects" />
                <select aria-label="Filter by status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="select sm:w-44">
                  <option value="">All statuses</option>
                  {PROJECT_STATUSES.map((value) => (
                    <option key={value} value={value}>
                      {humanize(value)}
                    </option>
                  ))}
                </select>
                <select aria-label="Filter by priority" value={priorityFilter} onChange={(event) => setPriorityFilter(event.target.value)} className="select sm:w-40">
                  <option value="">All priorities</option>
                  {PRIORITIES.map((value) => (
                    <option key={value} value={value}>
                      {humanize(value)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {hasFilters && projects.length ? (
              <div className="mb-4 flex items-center justify-between gap-3 text-xs text-muted">
                <span>Filters are applied to the portfolio.</span>
                <button type="button" onClick={clearFilters} className="btn btn-ghost btn-sm">
                  Clear filters
                </button>
              </div>
            ) : null}

            {filteredProjects.length ? (
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {filteredProjects.map((project) => (
                  <ProjectCard key={project.id} project={project} onOpen={(item) => setParams({ id: item.id })} />
                ))}
              </div>
            ) : projects.length ? (
              <div className="surface">
                <EmptyState
                  icon={FolderKanban}
                  title="No projects match your filters"
                  description="Try a different search term, status, or priority."
                  action={
                    <Button variant="secondary" onClick={clearFilters}>
                      Clear filters
                    </Button>
                  }
                />
              </div>
            ) : (
              <div className="surface">
                <EmptyState
                  icon={FolderKanban}
                  title="No projects yet"
                  description="Create a project to start organizing milestones, budgets, and tasks."
                  action={canManageProjects ? (
                    <Button icon={Plus} onClick={openCreate}>
                      Create your first project
                    </Button>
                  ) : null}
                />
              </div>
            )}
          </>
        )}

        {createModal}
      </div>
    )
  }

  /* ------------------------- Detail ------------------------- */
  const project = detail?.project
  const manager = project?.manager ? employees.find((person) => String(person.id) === String(project.manager)) : null
  const team = teams.find((item) => String(item.id) === String(projectTeamId(project)))
  const currency = project?.currency || 'USD'

  const tabItems = detail
    ? [
        { key: 'overview', label: 'Overview', icon: LayoutDashboard },
        { key: 'milestones', label: 'Milestones', icon: Flag, count: detail.milestones?.total ?? 0 },
        ...(canViewFinancials ? [{ key: 'budget', label: 'Budget', icon: Wallet }, { key: 'expenses', label: 'Expenses', icon: Receipt }] : []),
        { key: 'activity', label: 'Activity', icon: Activity },
        ...(canManageProjects ? [{ key: 'client-access', label: 'Client access', icon: Users }] : []),
        { key: 'kanban', label: 'Kanban', icon: SquareKanban },
        { key: 'list', label: 'List', icon: List },
        { key: 'gantt', label: 'Gantt', icon: ChartGantt },
        { key: 'calendar', label: 'Calendar', icon: CalendarDays },
      ]
    : []

  return (
    <div className="page-shell">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => {
            setParams({})
            setTab('overview')
          }}
          className="inline-flex items-center gap-2 rounded-lg text-sm font-semibold text-primary transition hover:text-primary-hover"
        >
          <ArrowLeft size={16} aria-hidden="true" /> All projects
        </button>
        {refreshing ? (
          <span className="inline-flex items-center gap-2 text-xs text-muted">
            <Spinner className="size-3.5" /> Refreshing…
          </span>
        ) : null}
      </div>

      {detailError ? (
        <div className="surface">
          <EmptyState
            icon={AlertTriangle}
            title="Project unavailable"
            description={detailError}
            action={
              <>
                <Button variant="secondary" onClick={() => setParams({})}>
                  Back to projects
                </Button>
                <Button icon={RefreshCw} onClick={() => loadDetail()}>
                  Try again
                </Button>
              </>
            }
          />
        </div>
      ) : detailLoading || !detail || !project ? (
        <DetailLoading />
      ) : (
        <>
          <section className="surface overflow-hidden">
            <div className="relative overflow-hidden p-5 sm:p-6 lg:p-7">
              <div className="pointer-events-none absolute -right-20 -top-28 size-72 rounded-full bg-indigo-500/10 blur-3xl" aria-hidden="true" />
              <div className="relative flex flex-col gap-5 xl:flex-row xl:items-start xl:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="badge badge-indigo font-mono">{project.code}</span>
                    <StatusBadge status={project.status} dot />
                    <PriorityBadge priority={project.priority} />
                  </div>
                  <h1 className="mt-3 text-2xl font-bold leading-tight tracking-tight text-heading sm:text-[30px]">{project.name}</h1>
                  <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">{project.description || 'No project description yet.'}</p>
                </div>

                <div className="flex shrink-0 flex-col gap-2 sm:flex-row sm:items-center">
                  <div>
                    <label className="sr-only" htmlFor="project-status-select">
                      Project status
                    </label>
                    <select
                      id="project-status-select"
                      className="select w-full sm:min-w-[170px]"
                      value={project.status}
                      disabled={statusBusy || !canManageProjects}
                      onChange={(event) => changeStatus(event.target.value)}
                    >
                      {PROJECT_STATUSES.map((value) => (
                        <option key={value} value={value}>
                          {humanize(value)}
                        </option>
                      ))}
                    </select>
                  </div>
                  {canManageProjects ? <Button variant="secondary" icon={Pencil} onClick={() => openEditProject(project)}>Edit details</Button> : null}
                  <Button variant="secondary" icon={RefreshCw} loading={refreshing} onClick={refreshAll}>
                    Refresh
                  </Button>
                </div>
              </div>

              <dl className="relative mt-6 grid gap-3 border-t border-border pt-5 sm:grid-cols-3">
                <div className="flex min-w-0 items-center gap-3 rounded-xl bg-surface-2/70 px-3.5 py-3">
                  <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-surface text-primary shadow-sm">
                    <UserRound size={16} aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <dt className="text-[11px] font-medium text-muted">Project manager</dt>
                    <dd className="mt-0.5 truncate text-sm font-semibold text-heading">
                      {manager ? displayName(manager, 'Employee') : <span className="font-medium text-muted">Unassigned</span>}
                    </dd>
                  </div>
                </div>

                <div className="flex min-w-0 items-center gap-3 rounded-xl bg-surface-2/70 px-3.5 py-3">
                  <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-surface text-primary shadow-sm">
                    <CalendarDays size={16} aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <dt className="text-[11px] font-medium text-muted">Timeline</dt>
                    <dd className={cls('mt-0.5 truncate text-sm font-semibold tabular-nums', isOverdue(project) ? 'text-rose-600 dark:text-rose-400' : 'text-heading')}>
                      {project.start_date ? formatDate(project.start_date) : 'No start'} – {project.deadline ? formatDate(project.deadline) : 'No deadline'}
                    </dd>
                  </div>
                </div>

                <div className="flex min-w-0 items-center gap-3 rounded-xl bg-surface-2/70 px-3.5 py-3">
                  <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-surface text-primary shadow-sm">
                    <Users size={16} aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <dt className="text-[11px] font-medium text-muted">Team</dt>
                    <dd className="mt-1 flex items-center gap-2">
                      {canManageProjects ? (
                        <>
                          <select
                            aria-label="Project team assignment"
                            className="select h-8 min-w-0 flex-1 px-2.5 py-1 text-xs"
                            value={projectTeamId(project)}
                            disabled={teamBusy || !teams.length}
                            onChange={(event) => changeProjectTeam(event.target.value)}
                          >
                            <option value="">No team assigned</option>
                            {projectTeamId(project) && !teams.some((item) => String(item.id) === String(projectTeamId(project))) ? (
                              <option value={projectTeamId(project)}>
                                {project?.team_assignments?.[0]?.team_name || 'Assigned team'}
                              </option>
                            ) : null}
                            {teams.map((item) => <option key={item.id} value={String(item.id)}>{item.name}</option>)}
                          </select>
                          {teamBusy ? <Spinner className="size-4 shrink-0" /> : null}
                        </>
                      ) : (
                        <span className="truncate text-sm font-semibold text-heading">{team?.name || 'No team assigned'}</span>
                      )}
                    </dd>
                  </div>
                </div>
              </dl>
            </div>

            <div className="border-t border-border bg-surface-2/40 px-2 pt-1 sm:px-4">
              <Tabs items={tabItems} value={tab} onChange={setTab} className="!border-b-0" ariaLabel="Project sections" />
            </div>
          </section>

          <div className="mt-6">
            {tab === 'overview' ? <OverviewTab detail={detail} canViewFinancials={canViewFinancials} /> : null}
            {tab === 'milestones' ? (
              <MilestonesTab projectId={project.id} employees={employees} teams={teams} refreshKey={refreshKey} onChanged={onTabChanged} canManageMilestones={canManageProjects} />
            ) : null}
            {tab === 'budget' ? <BudgetTab projectId={project.id} currency={currency} refreshKey={refreshKey} onChanged={onTabChanged} /> : null}
            {tab === 'expenses' ? <ExpensesTab projectId={project.id} currency={currency} refreshKey={refreshKey} onChanged={onTabChanged} /> : null}
            {tab === 'activity' ? <ActivityTab activities={detail.activities} /> : null}
            {tab === 'client-access' && canManageProjects ? (
              <Suspense fallback={<TabPanelLoading label="Loading client access…" />}>
                <ProjectClientSharing projectId={project.id} />
              </Suspense>
            ) : null}
            {TASK_VIEWS[tab] ? (
              <Suspense fallback={<TabPanelLoading label={`Loading ${TASK_VIEWS[tab]} view…`} />}>
                <TaskWorkspace projectId={project.id} view={TASK_VIEWS[tab]} onChanged={onTabChanged} canCreateTasks={canManageProjects} />
              </Suspense>
            ) : null}
          </div>
        </>
      )}
      {createModal}
    </div>
  )
}
