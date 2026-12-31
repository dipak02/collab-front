import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Clock3,
  FileText,
  Filter,
  Paperclip,
  Plus,
  RefreshCw,
  Settings,
  Send,
  ShieldCheck,
  Users,
} from 'lucide-react'
import api, { clearApiCache } from './lib/api'
import { cls, errorMessage, formatDate, formatDateTime, getList, humanize } from './lib/format'
import {
  Avatar,
  Badge,
  Button,
  EmptyState,
  ErrorAlert,
  Field,
  LoadingCircle,
  Modal,
  PageHeader,
  ProgressBar,
  SearchInput,
  StatCard,
  StatusBadge,
  toast,
} from './components/ui'
import { useOrganization } from './context/OrganizationContext'

const TASK_FILTERS = [
  ['all', 'All tasks'],
  ['new', 'To do'],
  ['in_progress', 'In progress'],
  ['on_hold', 'On hold'],
  ['review', 'Under review'],
  ['revision', 'Revision required'],
  ['completed', 'Completed'],
  ['overdue', 'Overdue'],
]

const PRIORITY_TONES = { urgent: 'rose', high: 'orange', medium: 'sky', low: 'slate' }

function taskCategory(task) {
  return String(task.status_category || '').toLowerCase()
}

function taskMatchesFilter(task, filter) {
  const category = taskCategory(task)
  const name = String(task.status_name || '').toLowerCase().trim()
  if (filter === 'all') return true
  if (filter === 'new') return category === 'backlog' || category === 'not_started' || name === 'to do' || name === 'backlog'
  if (filter === 'in_progress') return (category === 'active' || category === 'in_progress') && !['to do', 'backlog', 'revision required'].includes(name)
  if (filter === 'on_hold') return name === 'on hold'
  if (filter === 'review') return category === 'review' || category === 'under_review'
  if (filter === 'revision') return name === 'revision required'
  if (filter === 'completed') return category === 'completed'
  return Boolean(task.is_overdue)
}

function formatHours(value) {
  if (value === null || value === undefined || value === '') return '—'
  const hours = Number(value)
  if (!Number.isFinite(hours)) return '—'
  return `${Number.isInteger(hours) ? hours : Number(hours.toFixed(2))}h`
}

function updateSummary(update) {
  return update.work_completed || update.completion_summary || ''
}

function filePayload(fields, files) {
  const form = new FormData()
  Object.entries(fields).forEach(([key, value]) => {
    if (Array.isArray(value)) value.forEach((item) => form.append(key, String(item)))
    else if (value !== undefined && value !== null && value !== '') form.append(key, String(value))
  })
  files.forEach((file) => form.append('attachments', file))
  return form
}

function createSubmissionKey() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID()
  const bytes = new Uint8Array(16)
  globalThis.crypto?.getRandomValues?.(bytes)
  return Array.from(bytes, (value) => value.toString(16).padStart(2, '0')).join('')
}

/* ------------------------------------------------------------------ */
/* Task detail (employee progress form + manager review)               */
/* ------------------------------------------------------------------ */

function TaskDetail({ task, manager = false, onClose, onChanged }) {
  const [updates, setUpdates] = useState([])
  const [statuses, setStatuses] = useState([])
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [decisionNote, setDecisionNote] = useState('')
  const [form, setForm] = useState({
    progress_percent: task.progress_percent || 0,
    status: task.status || '',
    work_completed: '',
    work_remaining: '',
    blockers: '',
  })
  const [files, setFiles] = useState([])
  const submissionKey = useRef(null)

  useEffect(() => {
    let live = true
    Promise.all([api.get(`/v1/tasks/${task.id}/progress/`), api.get('/v1/task-statuses/')])
      .then(([history, statusResponse]) => {
        if (!live) return
        setUpdates(getList(history.data))
        setStatuses(getList(statusResponse.data).filter((item) => !item.is_archived))
      })
      .catch((err) => {
        if (live) setError(errorMessage(err, 'Could not load task history.'))
      })
      .finally(() => {
        if (live) setLoading(false)
      })
    return () => {
      live = false
    }
  }, [task.id])

  const save = async (event, submitForReview = false) => {
    event?.preventDefault()
    if (form.hours_spent === '' || form.hours_spent == null) {
      setError('Enter the hours spent on this update.')
      return
    }
    if (!String(form.work_completed || '').trim()) {
      setError('Describe the work completed in this update.')
      return
    }
    setBusy(true)
    setError('')
    try {
      submissionKey.current ||= createSubmissionKey()
      const payload = filePayload(
        {
          ...form,
          kind: submitForReview ? 'submitted_for_review' : 'update',
          completion_summary: submitForReview ? form.work_completed : '',
          idempotency_key: submissionKey.current,
        },
        files,
      )
      const { data } = await api.post(`/v1/tasks/${task.id}/progress/`, payload)
      setUpdates((items) => (items.some((item) => item.id === data.update.id) ? items : [...items, data.update]))
      submissionKey.current = null
      setFiles([])
      toast.success(submitForReview ? 'Task submitted for review.' : 'Draft saved.')
      onChanged?.(data.task)
    } catch (err) {
      setError(errorMessage(err, 'Could not save this progress update.'))
    } finally {
      setBusy(false)
    }
  }

  const review = async (decision) => {
    setBusy(true)
    setError('')
    try {
      const { data } = await api.post(`/v1/tasks/${task.id}/review/`, { decision, note: decisionNote })
      setUpdates((items) => [...items, data.review])
      setDecisionNote('')
      toast.success(decision === 'approve' ? 'Task approved and completed.' : 'Revision requested.')
      onChanged?.(data.task)
    } catch (err) {
      setError(errorMessage(err, 'Could not submit the review decision.'))
    } finally {
      setBusy(false)
    }
  }

  const latest = updates.at(-1)
  const awaitingReview = latest?.kind === 'submitted_for_review'
  const input = (key, value) => setForm((current) => ({ ...current, [key]: value }))

  return (
    <Modal
      open
      onClose={busy ? undefined : onClose}
      title={task.title}
      description={`${task.project_name || 'Project'} · ${task.task_code || 'Task'}`}
      size="xl"
    >
      <ErrorAlert message={error} onDismiss={() => setError('')} />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <StatusBadge status={task.status_name || 'To do'} />
        {task.priority ? <Badge tone={PRIORITY_TONES[task.priority] || 'slate'}>{humanize(task.priority)}</Badge> : null}
        {task.due_date ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-2 px-2.5 py-1 text-xs text-muted">
            <CalendarDays size={13} aria-hidden="true" /> Due {formatDate(task.due_date)}
          </span>
        ) : null}
      </div>

      {task.description ? <p className="mb-5 whitespace-pre-wrap text-sm leading-6 text-body">{task.description}</p> : null}

      {!manager ? (
        <form className="space-y-4 rounded-2xl border border-border bg-surface-2/50 p-4" onSubmit={save}>
          <div>
            <h3 className="font-semibold text-heading">Progress update</h3>
            <p className="mt-0.5 text-xs text-muted">Log what you worked on. Only hours and work completed are required.</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Status">
              <select className="select" value={form.status} onChange={(event) => input('status', event.target.value)}>
                <option value="">Keep current status</option>
                {statuses.map((status) => (
                  <option key={status.id} value={status.id}>{status.name}</option>
                ))}
              </select>
            </Field>
            <Field label="Hours spent" required>
              <input
                className="input"
                type="number"
                min="0"
                max="24"
                step="0.25"
                required
                value={form.hours_spent ?? ''}
                onChange={(event) => input('hours_spent', event.target.value)}
              />
            </Field>
          </div>
          <Field label={`Progress · ${form.progress_percent}%`}>
            <input
              className="w-full accent-primary"
              type="range"
              min="0"
              max="100"
              value={form.progress_percent}
              onChange={(event) => input('progress_percent', Number(event.target.value))}
            />
          </Field>
          <Field label="Work completed" required>
            <textarea
              className="textarea"
              rows={3}
              required
              value={form.work_completed}
              onChange={(event) => input('work_completed', event.target.value)}
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Work remaining">
              <textarea
                className="textarea"
                rows={2}
                value={form.work_remaining}
                onChange={(event) => input('work_remaining', event.target.value)}
              />
            </Field>
            <Field label="Blockers or issues">
              <textarea
                className="textarea"
                rows={2}
                value={form.blockers}
                onChange={(event) => input('blockers', event.target.value)}
              />
            </Field>
          </div>
          <Field label="Supporting files">
            <input
              className="input"
              type="file"
              multiple
              onChange={(event) => setFiles(Array.from(event.target.files || []))}
            />
          </Field>
          <div className="flex flex-wrap gap-2">
            <Button loading={busy} type="submit" icon={CheckCircle2}>Save draft</Button>
            <Button loading={busy} type="button" variant="secondary" icon={Send} onClick={() => save(null, true)}>
              Submit for review
            </Button>
          </div>
        </form>
      ) : awaitingReview ? (
        <div className="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-4 dark:border-indigo-500/30 dark:bg-indigo-500/10">
          <h3 className="font-semibold text-heading">Review submission</h3>
          <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-body">{updateSummary(latest)}</p>
          <label className="label mt-3" htmlFor="review-note">Review note</label>
          <textarea
            id="review-note"
            className="textarea"
            rows={2}
            value={decisionNote}
            onChange={(event) => setDecisionNote(event.target.value)}
          />
          <div className="mt-3 flex flex-wrap gap-2">
            <Button loading={busy} onClick={() => review('approve')}>Approve</Button>
            <Button loading={busy} variant="secondary" onClick={() => review('request_revision')}>Request revision</Button>
          </div>
        </div>
      ) : null}

      <section className="mt-6" aria-label="Work updates">
        <h3 className="mb-3 font-semibold text-heading">Work updates</h3>
        {loading ? (
          <LoadingCircle label="Loading work updates…" size="sm" className="py-6" />
        ) : updates.length ? (
          <ol className="space-y-3">
            {[...updates].reverse().map((update) => {
              const summary = updateSummary(update)
              return (
                <li key={update.id} className="rounded-xl border border-border bg-surface p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex min-w-0 flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-heading">
                        {update.updated_by_name || update.employee_name || 'Team member'}
                      </span>
                      <StatusBadge status={update.new_status_name || humanize(update.kind)} />
                    </div>
                    <time className="text-xs text-muted">{formatDateTime(update.created_at)}</time>
                  </div>
                  {summary ? <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-body">{summary}</p> : null}
                  <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted">
                    <span className="font-medium text-body">{update.new_progress ?? 0}% complete</span>
                    {update.hours_spent != null ? (
                      <span className="inline-flex items-center gap-1">
                        <Clock3 size={13} aria-hidden="true" /> {formatHours(update.hours_spent)}
                      </span>
                    ) : null}
                    {update.attachments?.map((file) => (
                      <a
                        key={file.id}
                        className="inline-flex items-center gap-1 text-primary hover:underline"
                        href={file.download_url}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <Paperclip size={13} aria-hidden="true" /> {file.original_name}
                      </a>
                    ))}
                  </div>
                  {update.review_note ? <p className="mt-2 text-xs text-muted">Review note: {update.review_note}</p> : null}
                </li>
              )
            })}
          </ol>
        ) : (
          <p className="rounded-xl border border-dashed border-border px-4 py-6 text-center text-sm text-muted">
            No work updates yet.
          </p>
        )}
      </section>
    </Modal>
  )
}

/* ------------------------------------------------------------------ */
/* Employee: my tasks                                                  */
/* ------------------------------------------------------------------ */

export function EmployeeTasksPage() {
  const [queryParams] = useSearchParams()
  const [tasks, setTasks] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState('all')
  const [project, setProject] = useState('')
  const [priority, setPriority] = useState('')
  const [sort, setSort] = useState('due')
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState(null)
  const [autoOpened, setAutoOpened] = useState('')

  const load = () => {
    setLoading(true)
    setError('')
    api.get('/v1/tasks/', { params: { mine: 'true', page_size: 100 } })
      .then(({ data }) => setTasks(getList(data)))
      .catch((err) => setError(errorMessage(err, 'Could not load tasks.')))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    load()
  }, [])

  useEffect(() => {
    const requested = queryParams.get('task')
    if (!requested || requested === autoOpened || loading || selected) return
    const match = tasks.find((task) => String(task.id) === requested)
    if (match) {
      setAutoOpened(requested)
      setSelected(match)
    }
  }, [queryParams, tasks, loading, selected, autoOpened])

  const projects = useMemo(
    () => [...new Map(tasks.map((task) => [task.project, { id: task.project, name: task.project_name }])).values()],
    [tasks],
  )

  const shown = tasks
    .filter((task) => taskMatchesFilter(task, filter))
    .filter((task) => !project || String(task.project) === project)
    .filter((task) => !priority || task.priority === priority)
    .filter((task) => !search || `${task.title} ${task.description} ${task.project_name}`.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => {
      if (sort === 'priority') {
        return ['urgent', 'high', 'medium', 'low'].indexOf(a.priority) - ['urgent', 'high', 'medium', 'low'].indexOf(b.priority)
      }
      if (sort === 'updated') return new Date(b.updated_at || 0) - new Date(a.updated_at || 0)
      return String(a.due_date || '9999').localeCompare(String(b.due_date || '9999'))
    })

  return (
    <div className="page-shell">
      <PageHeader
        eyebrow="Employee portal"
        title="My tasks"
        description="Tasks assigned to you. Share progress and submit completed work for review."
        actions={<Button variant="secondary" icon={RefreshCw} onClick={() => { clearApiCache(); load() }}>Refresh</Button>}
      />

      <div className="mb-4 flex flex-wrap gap-2">
        {TASK_FILTERS.map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilter(key)}
            className={cls(
              'rounded-full px-3 py-1.5 text-xs font-semibold transition',
              filter === key ? 'bg-primary text-white shadow-sm' : 'border border-border bg-surface text-body hover:bg-surface-2',
            )}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="mb-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <SearchInput value={search} onChange={setSearch} placeholder="Search tasks or projects" />
        <select className="select" aria-label="Filter by project" value={project} onChange={(event) => setProject(event.target.value)}>
          <option value="">All projects</option>
          {projects.map((item) => (
            <option key={item.id} value={item.id}>{item.name}</option>
          ))}
        </select>
        <select className="select" aria-label="Filter by priority" value={priority} onChange={(event) => setPriority(event.target.value)}>
          <option value="">All priorities</option>
          <option value="urgent">Urgent</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>
        <select className="select" aria-label="Sort tasks" value={sort} onChange={(event) => setSort(event.target.value)}>
          <option value="due">Sort by deadline</option>
          <option value="updated">Recently updated</option>
          <option value="priority">Priority</option>
        </select>
      </div>

      <ErrorAlert message={error} onDismiss={() => setError('')} />

      {loading ? (
        <LoadingCircle label="Loading your tasks…" minHeight="220px" />
      ) : shown.length ? (
        <div className="surface divide-y divide-border overflow-hidden">
          {shown.map((task) => (
            <button
              key={task.id}
              type="button"
              onClick={() => setSelected(task)}
              className="flex w-full flex-wrap items-center gap-4 p-4 text-left transition hover:bg-surface-2"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="truncate text-sm font-semibold text-heading">{task.title}</h2>
                  {task.is_overdue ? <span className="text-xs font-semibold text-rose-600 dark:text-rose-400">Overdue</span> : null}
                </div>
                <p className="mt-1 truncate text-xs text-muted">
                  {task.project_name} · {task.task_code}
                  {task.due_date ? ` · Due ${formatDate(task.due_date)}` : ''}
                </p>
                {task.description ? <p className="mt-2 line-clamp-2 text-sm leading-6 text-body">{task.description}</p> : null}
                <div className="mt-3 flex items-center gap-3">
                  <ProgressBar className="max-w-sm flex-1" value={task.progress_percent} label={`${task.progress_percent}% complete`} />
                  <span className="shrink-0 text-xs font-medium text-muted">{task.progress_percent ?? 0}%</span>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={task.status_name || 'To do'} />
                <Badge tone={PRIORITY_TONES[task.priority] || 'slate'}>{humanize(task.priority || 'normal')}</Badge>
              </div>
            </button>
          ))}
        </div>
      ) : (
        <div className="surface">
          <EmptyState
            icon={ClipboardList}
            title="No tasks match"
            description={tasks.length ? 'Try another filter or search term.' : 'Tasks assigned to you will appear here.'}
          />
        </div>
      )}

      {selected ? (
        <TaskDetail
          task={selected}
          onClose={() => setSelected(null)}
          onChanged={(fresh) => {
            setTasks((items) => items.map((item) => (item.id === fresh.id ? fresh : item)))
            setSelected(fresh)
          }}
        />
      ) : null}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Employee: work updates                                              */
/* ------------------------------------------------------------------ */

function EmployeeWorkTabs({ active }) {
  const tabs = [
    { id: 'updates', label: 'Work updates', to: '/employee/work-updates' },
    { id: 'history', label: 'Work history', to: '/employee/daily-summary' },
  ]
  return (
    <nav className="mb-5 inline-flex max-w-full flex-wrap gap-1 rounded-xl border border-border bg-surface p-1" aria-label="Employee work views">
      {tabs.map((tab) => (
        <Link
          key={tab.id}
          to={tab.to}
          aria-current={active === tab.id ? 'page' : undefined}
          className={cls('btn btn-sm', active === tab.id ? 'btn-primary' : 'btn-ghost')}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  )
}

export function EmployeeWorkUpdates() {
  const [updates, setUpdates] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = () => {
    setLoading(true)
    setError('')
    api.get('/v1/task-progress-updates/', { params: { page_size: 100 } })
      .then(({ data }) => setUpdates(getList(data)))
      .catch((err) => setError(errorMessage(err, 'Could not load work updates.')))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    load()
  }, [])

  return (
    <div className="page-shell">
      <PageHeader
        eyebrow="Employee portal"
        title="Work reports"
        description="View task updates and your daily work history in one place."
        actions={<Button variant="secondary" icon={RefreshCw} onClick={() => { clearApiCache(); load() }}>Refresh</Button>}
      />
      <EmployeeWorkTabs active="updates" />

      <ErrorAlert message={error} onDismiss={() => setError('')} />

      {loading ? (
        <LoadingCircle label="Loading work updates…" minHeight="220px" />
      ) : updates.length ? (
        <div className="surface divide-y divide-border overflow-hidden">
          {updates.map((update) => {
            const summary = updateSummary(update)
            return (
              <article key={update.id} className="p-4 transition hover:bg-surface-2/60 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Link
                      to={`/employee/tasks?task=${update.task}`}
                      className="font-semibold text-heading transition hover:text-primary"
                    >
                      {update.task_title}
                    </Link>
                    <p className="mt-1 text-xs text-muted">
                      {update.task_code} · {update.project_name} · {formatDateTime(update.created_at)}
                      {update.new_progress != null ? ` · ${update.new_progress}% complete` : ''}
                    </p>
                  </div>
                  <StatusBadge status={update.new_status_name || humanize(update.kind)} />
                </div>
                {summary ? <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-body">{summary}</p> : null}
              </article>
            )
          })}
        </div>
      ) : (
        <div className="surface">
          <EmptyState
            icon={ClipboardList}
            title="No work updates yet"
            description="Open an assigned task and submit your first work update."
          />
        </div>
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Employee: work history (daily summaries)                            */
/* ------------------------------------------------------------------ */

export function EmployeeDailySummary() {
  const [reports, setReports] = useState([])
  const [projects, setProjects] = useState([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [selected, setSelected] = useState(null)
  const [otherOpen, setOtherOpen] = useState(false)
  const [otherForm, setOtherForm] = useState({ project: '', description: '', hours_spent: '', blockers: '' })
  const [otherFiles, setOtherFiles] = useState([])

  const load = () => {
    setLoading(true)
    setError('')
    api.get('/v1/work-reports/my/')
      .then(({ data }) => {
        setReports(getList(data))
        setProjects(data.meta?.projects || [])
      })
      .catch((err) => setError(errorMessage(err, 'Could not load your work history.')))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    load()
  }, [])

  const confirm = async (report) => {
    setBusy(report.id)
    setError('')
    try {
      const { data } = await api.post(`/v1/work-reports/${report.id}/confirm/`)
      setReports((items) => items.map((item) => (item.id === data.id ? data : item)))
      setSelected((current) => (current?.id === data.id ? data : current))
      toast.success('Daily work confirmed.')
    } catch (err) {
      setError(errorMessage(err, 'Could not confirm this summary.'))
    } finally {
      setBusy('')
    }
  }

  const submitOther = async (event) => {
    event.preventDefault()
    setBusy('other')
    setError('')
    try {
      await api.post('/v1/work-reports/other-work/', filePayload(otherForm, otherFiles))
      toast.success('Other project work added to your daily summary.')
      setOtherOpen(false)
      setOtherForm({ project: '', description: '', hours_spent: '', blockers: '' })
      setOtherFiles([])
      load()
    } catch (err) {
      setError(errorMessage(err, 'Could not add project work.'))
    } finally {
      setBusy('')
    }
  }

  return (
    <div className="page-shell">
      <PageHeader
        eyebrow="Employee portal"
        title="Work reports"
        description="View task updates and your daily work history in one place."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" icon={RefreshCw} onClick={() => { clearApiCache(); load() }}>Refresh</Button>
            <Button icon={Plus} onClick={() => setOtherOpen(true)}>Add project work</Button>
          </div>
        }
      />
      <EmployeeWorkTabs active="history" />

      <ErrorAlert message={error} onDismiss={() => setError('')} />

      {loading ? (
        <LoadingCircle label="Loading work history…" minHeight="220px" />
      ) : reports.length ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {reports.map((report) => (
            <article key={report.id} className="surface flex flex-col p-4 sm:p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="truncate font-semibold text-heading">{report.project_name}</h2>
                  <p className="mt-1 text-xs text-muted">
                    {formatDate(report.report_date)} · {formatHours(report.hours_spent)}
                  </p>
                </div>
                <StatusBadge status={report.status} />
              </div>

              {report.work_completed ? (
                <p className="mt-3 line-clamp-3 whitespace-pre-wrap text-sm leading-6 text-body">{report.work_completed}</p>
              ) : (
                <p className="mt-3 text-sm text-muted">No summary text.</p>
              )}

              <div className="mt-auto flex flex-wrap items-center justify-end gap-2 pt-4">
                {report.is_generated && !report.confirmed_at ? (
                  <Button size="sm" loading={busy === report.id} onClick={() => confirm(report)}>
                    Confirm
                  </Button>
                ) : null}
                <Button size="sm" variant="secondary" iconRight={ChevronRight} onClick={() => setSelected(report)}>
                  Details
                </Button>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="surface">
          <EmptyState
            icon={FileText}
            title="No work history yet"
            description="Submit a work update from an assigned task. Your daily summary will appear here automatically."
          />
        </div>
      )}

      {selected ? (
        <Modal
          open
          onClose={() => setSelected(null)}
          title={selected.project_name}
          description={`${formatDate(selected.report_date)} · ${formatHours(selected.hours_spent)}`}
          size="lg"
        >
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={selected.status} />
            {selected.confirmed_at ? (
              <span className="text-xs text-muted">Confirmed {formatDateTime(selected.confirmed_at)}</span>
            ) : null}
          </div>

          {selected.work_completed ? (
            <section className="mt-4">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">Work completed</h3>
              <p className="mt-1.5 whitespace-pre-wrap text-sm leading-6 text-body">{selected.work_completed}</p>
            </section>
          ) : null}

          {selected.tasks?.length ? (
            <section className="mt-5">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">Tasks</h3>
              <ul className="mt-2 space-y-2">
                {selected.tasks.map((task) => (
                  <li key={task.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-surface-2 px-3 py-2">
                    <Link to={`/employee/tasks?task=${task.id}`} className="text-sm font-medium text-primary hover:underline">
                      {task.task_code} · {task.title}
                    </Link>
                    <span className="text-xs text-muted">{task.progress_percent ?? 0}%</span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {selected.additional_work?.length ? (
            <section className="mt-5">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">Other project work</h3>
              <ul className="mt-2 space-y-2">
                {selected.additional_work.map((entry) => (
                  <li key={entry.id} className="rounded-lg bg-surface-2 px-3 py-2 text-sm text-body">
                    {entry.description} · {formatHours(entry.hours_spent)}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {selected.blockers ? (
            <div className="mt-4 rounded-lg bg-amber-50 px-3 py-2.5 text-sm leading-6 text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
              <b>Blockers:</b> {selected.blockers}
            </div>
          ) : null}

          {selected.clarification_note ? (
            <div className="mt-3 rounded-lg bg-sky-50 px-3 py-2.5 text-sm leading-6 text-sky-800 dark:bg-sky-500/10 dark:text-sky-300">
              <b>Manager asks:</b> {selected.clarification_note}
            </div>
          ) : null}

          {selected.is_generated && !selected.confirmed_at ? (
            <div className="mt-5 flex justify-end">
              <Button loading={busy === selected.id} onClick={() => confirm(selected)}>
                Confirm daily work
              </Button>
            </div>
          ) : null}
        </Modal>
      ) : null}

      {otherOpen ? (
        <Modal
          open
          onClose={() => setOtherOpen(false)}
          title="Add other project work"
          description="For work that is not linked to an assigned task. It will be added to today's summary."
          size="lg"
        >
          <form className="space-y-4" onSubmit={submitOther}>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Project" required>
                <select
                  className="select"
                  required
                  value={otherForm.project}
                  onChange={(event) => setOtherForm((form) => ({ ...form, project: event.target.value }))}
                >
                  <option value="">Select a project</option>
                  {projects.map((project) => (
                    <option key={project.id} value={project.id}>{project.name}</option>
                  ))}
                </select>
              </Field>
              <Field label="Hours spent" required>
                <input
                  className="input"
                  type="number"
                  min="0"
                  max="24"
                  step="0.25"
                  required
                  value={otherForm.hours_spent}
                  onChange={(event) => setOtherForm((form) => ({ ...form, hours_spent: event.target.value }))}
                />
              </Field>
            </div>
            <Field label="Work description" required>
              <textarea
                className="textarea"
                required
                rows={4}
                value={otherForm.description}
                onChange={(event) => setOtherForm((form) => ({ ...form, description: event.target.value }))}
              />
            </Field>
            <Field label="Blockers">
              <textarea
                className="textarea"
                rows={2}
                value={otherForm.blockers}
                onChange={(event) => setOtherForm((form) => ({ ...form, blockers: event.target.value }))}
              />
            </Field>
            <Field label="Supporting files">
              <input
                className="input"
                type="file"
                multiple
                onChange={(event) => setOtherFiles(Array.from(event.target.files || []))}
              />
            </Field>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setOtherOpen(false)}>Cancel</Button>
              <Button type="submit" loading={busy === 'other'}>Add work</Button>
            </div>
          </form>
        </Modal>
      ) : null}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Business: task reviews + employee work reports                      */
/* ------------------------------------------------------------------ */

function OwnerReportTabs({ active }) {
  const tabs = [
    { id: 'reviews', label: 'Task reviews', to: '/business/task-reviews' },
    { id: 'reports', label: 'Work reports', to: '/business/daily-reports' },
  ]
  return (
    <nav className="mb-5 inline-flex max-w-full flex-wrap gap-1 rounded-xl border border-border bg-surface p-1" aria-label="Employee report views">
      {tabs.map((tab) => (
        <Link
          key={tab.id}
          to={tab.to}
          aria-current={active === tab.id ? 'page' : undefined}
          className={cls('btn btn-sm', active === tab.id ? 'btn-primary' : 'btn-ghost')}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  )
}

export function DailyReports({ reviewQueue = false }) {
  const [queryParams] = useSearchParams()
  const { current } = useOrganization()
  const [reports, setReports] = useState([])
  const [summary, setSummary] = useState(null)
  const [settings, setSettings] = useState(null)
  const [settingsDraft, setSettingsDraft] = useState(null)
  const [filterOptions, setFilterOptions] = useState({ projects: [], employees: [], teams: [] })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selected, setSelected] = useState(null)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [autoOpened, setAutoOpened] = useState('')
  const [filters, setFilters] = useState(() => ({
    date: queryParams.get('date') || new Date().toISOString().slice(0, 10),
    project: '',
    employee: '',
    team: '',
    status: queryParams.get('status') || '',
    task_status: '',
  }))
  const [search, setSearch] = useState('')

  const params = Object.fromEntries(Object.entries({ ...filters, search }).filter(([, value]) => value))

  const load = () => {
    setLoading(true)
    setError('')
    const list = reviewQueue
      ? api.get('/v1/tasks/', { params: { review: 'true', page_size: 100 } })
      : api.get('/v1/work-reports/', { params: { ...params, page_size: 100 } })
    const requests = reviewQueue
      ? [list]
      : [list, api.get('/v1/work-reports/summary/', { params }), api.get('/v1/work-reports/settings/')]
    Promise.all(requests)
      .then(([rows, totals, config]) => {
        setReports(getList(rows.data))
        if (totals) {
          setSummary(totals.data)
          setFilterOptions(totals.data.filter_options || { projects: [], employees: [], teams: [] })
        }
        if (config) setSettings(config.data)
      })
      .catch((err) => setError(errorMessage(err, 'Could not load work reports.')))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    load()
  }, [reviewQueue])

  const open = async (report) => {
    if (reviewQueue) {
      setSelected({ task: report })
      return
    }
    if (!report.id) {
      setSelected(report)
      return
    }
    try {
      const { data } = await api.get(`/v1/work-reports/${report.id}/`)
      setSelected(data)
    } catch (err) {
      setError(errorMessage(err, 'Could not load report details.'))
    }
  }

  useEffect(() => {
    const requested = queryParams.get(reviewQueue ? 'task' : 'report')
    if (!requested || requested === autoOpened || loading || selected) return
    if (reviewQueue) {
      const task = reports.find((row) => String(row.id) === requested)
      if (task) {
        setAutoOpened(requested)
        setSelected({ task })
      }
    } else {
      const report = reports.find((row) => String(row.id) === requested)
      if (report) {
        setAutoOpened(requested)
        api.get(`/v1/work-reports/${report.id}/`)
          .then(({ data }) => setSelected(data))
          .catch((err) => setError(errorMessage(err, 'Could not load report details.')))
      }
    }
  }, [queryParams, reviewQueue, reports, loading, selected, autoOpened])

  const clarify = async () => {
    if (!selected?.id) return
    setBusy(true)
    try {
      await api.post(`/v1/work-reports/${selected.id}/clarification/`, { note })
      toast.success('Clarification request sent.')
      setSelected(null)
      setNote('')
      load()
    } catch (err) {
      setError(errorMessage(err, 'Could not send clarification.'))
    } finally {
      setBusy(false)
    }
  }

  const updateSettings = async (event) => {
    event.preventDefault()
    if (!settingsDraft) return
    setBusy(true)
    try {
      const { data } = await api.patch('/v1/work-reports/settings/', settingsDraft)
      setSettings(data)
      setSettingsDraft(data)
      setSettingsOpen(false)
      toast.success('Reminder settings saved.')
    } catch (err) {
      setError(errorMessage(err, 'Could not save reminder settings.'))
    } finally {
      setBusy(false)
    }
  }

  if (reviewQueue) {
    return (
      <div className="page-shell">
        <PageHeader
          eyebrow="Employee work reports"
          title="Task review queue"
          description="Submitted work waiting for your review."
          actions={<Button variant="secondary" icon={RefreshCw} onClick={() => { clearApiCache(); load() }}>Refresh</Button>}
        />
        <OwnerReportTabs active="reviews" />
        <ErrorAlert message={error} onDismiss={() => setError('')} />

        {loading ? (
          <LoadingCircle label="Loading review queue…" minHeight="200px" />
        ) : reports.length ? (
          <div className="surface divide-y divide-border overflow-hidden">
            {reports.map((task) => (
              <button
                key={task.id}
                type="button"
                onClick={() => open(task)}
                className="flex w-full items-center justify-between gap-3 p-4 text-left transition hover:bg-surface-2"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-heading">{task.title}</p>
                  <p className="mt-1 truncate text-xs text-muted">
                    {task.project_name} · {task.task_code} · {task.progress_percent ?? 0}% complete
                  </p>
                </div>
                <StatusBadge status={task.status_name || 'Under review'} />
              </button>
            ))}
          </div>
        ) : (
          <div className="surface">
            <EmptyState
              icon={ShieldCheck}
              title="No tasks awaiting review"
              description="New task submissions will appear here."
            />
          </div>
        )}

        {selected?.task ? (
          <TaskDetail
            manager
            task={selected.task}
            onClose={() => setSelected(null)}
            onChanged={() => {
              setSelected(null)
              load()
            }}
          />
        ) : null}
      </div>
    )
  }

  const totals = summary?.totals

  return (
    <div className="page-shell">
      <PageHeader
        eyebrow="Project management"
        title="Employee work reports"
        description="Daily summaries generated from employee work updates."
        actions={(
          <div className="flex flex-wrap justify-end gap-2">
            {settings && ['owner', 'admin'].includes(current?.role_slug) ? (
              <Button variant="secondary" icon={Settings} onClick={() => { setSettingsDraft({ ...settings }); setSettingsOpen(true) }}>
                Daily summary reminder settings
              </Button>
            ) : null}
            <Button variant="secondary" icon={RefreshCw} onClick={() => { clearApiCache(); load() }}>Refresh</Button>
          </div>
        )}
      />
      <OwnerReportTabs active="reports" />
      <ErrorAlert message={error} onDismiss={() => setError('')} />

      <section className="surface mb-5 p-4" aria-label="Report filters">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search employees, projects, or work"
            className="min-w-0 flex-1"
          />
          <Button onClick={() => { clearApiCache(); load() }}>Apply filters</Button>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Date">
            <input
              type="date"
              className="input"
              value={filters.date}
              onChange={(event) => setFilters((value) => ({ ...value, date: event.target.value, date_from: '', date_to: '' }))}
            />
          </Field>
          <Field label="Project">
            <select className="select" value={filters.project} onChange={(event) => setFilters((value) => ({ ...value, project: event.target.value }))}>
              <option value="">All projects</option>
              {filterOptions.projects.map((row) => (
                <option key={row.id} value={row.id}>{row.name}</option>
              ))}
            </select>
          </Field>
          <Field label="Employee">
            <select className="select" value={filters.employee} onChange={(event) => setFilters((value) => ({ ...value, employee: event.target.value }))}>
              <option value="">All employees</option>
              {filterOptions.employees.map((row) => (
                <option key={row.id} value={row.id}>{row.name}</option>
              ))}
            </select>
          </Field>
          <Field label="Status">
            <select className="select" value={filters.status} onChange={(event) => setFilters((value) => ({ ...value, status: event.target.value }))}>
              <option value="">All statuses</option>
              <option value="submitted">Needs confirmation</option>
              <option value="confirmed">Confirmed</option>
              <option value="needs_clarification">Needs clarification</option>
              <option value="missing">Missing updates</option>
            </select>
          </Field>
        </div>

        <details className="mt-3">
          <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 text-xs font-medium text-muted transition hover:text-heading [&::-webkit-details-marker]:hidden">
            <Filter size={13} aria-hidden="true" /> More filters
          </summary>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Team">
              <select className="select" value={filters.team} onChange={(event) => setFilters((value) => ({ ...value, team: event.target.value }))}>
                <option value="">All teams</option>
                {filterOptions.teams.map((row) => (
                  <option key={row.id} value={row.id}>{row.name}</option>
                ))}
              </select>
            </Field>
            <Field label="Task status">
              <select className="select" value={filters.task_status} onChange={(event) => setFilters((value) => ({ ...value, task_status: event.target.value }))}>
                <option value="">All task statuses</option>
                {['Backlog', 'To Do', 'In Progress', 'On Hold', 'In Review', 'Revision Required', 'Completed'].map((name) => (
                  <option key={name} value={name}>{name}</option>
                ))}
              </select>
            </Field>
          </div>
        </details>
      </section>

      {totals ? (
        <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          <StatCard
            label="Employees reported"
            value={`${totals.employees_with_updates ?? 0}/${totals.employees_expected ?? 0}`}
            icon={Users}
            tone="indigo"
            hint="Submitted a daily update"
          />
          <StatCard
            label="Confirmed"
            value={totals.confirmed ?? 0}
            icon={CheckCircle2}
            tone="green"
            hint="Summaries confirmed"
          />
          <StatCard
            label="Missing"
            value={totals.missing ?? 0}
            icon={AlertTriangle}
            tone={totals.missing ? 'amber' : 'slate'}
            hint={totals.missing ? 'No summary submitted' : 'Everyone reported'}
          />
          <StatCard
            label="Hours logged"
            value={formatHours(totals.hours_spent)}
            icon={Clock3}
            tone="sky"
            hint="Recorded across reports"
          />
          <StatCard
            label="With blockers"
            value={totals.reports_with_blockers ?? 0}
            icon={AlertTriangle}
            tone={totals.reports_with_blockers ? 'rose' : 'slate'}
            hint={totals.reports_with_blockers ? 'Reports flagging blockers' : 'No blockers reported'}
          />
        </div>
      ) : null}

      {summary?.projects?.length ? (
        <section className="surface mb-5 overflow-hidden">
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <h2 className="text-sm font-semibold text-heading">Projects</h2>
            <span className="text-xs text-muted">Submitted / expected</span>
          </div>
          <div className="divide-y divide-border">
            {summary.projects.map((project) => (
              <div
                key={project.project_id}
                className="grid gap-1 px-4 py-3 text-sm sm:grid-cols-[minmax(0,1fr)_auto_auto_auto] sm:items-center sm:gap-6"
              >
                <span className="truncate font-medium text-heading">{project.project_name}</span>
                <span className="text-xs text-muted sm:text-right">
                  {project.submitted}/{project.expected} reports
                </span>
                <span className="text-xs text-muted sm:w-14 sm:text-right">{formatHours(project.hours_spent)}</span>
                <span
                  className={cls(
                    'text-xs sm:w-20 sm:text-right',
                    project.missing ? 'font-medium text-amber-700 dark:text-amber-400' : 'text-muted',
                  )}
                >
                  {project.missing ? `${project.missing} missing` : 'Complete'}
                </span>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {loading ? (
        <LoadingCircle label="Loading work reports…" minHeight="220px" />
      ) : reports.length ? (
        <div className="surface divide-y divide-border overflow-hidden">
          {reports.map((report, index) => (
            <button
              key={report.id || `${report.employee}-${report.project}-${index}`}
              type="button"
              onClick={() => open(report)}
              className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition hover:bg-surface-2"
            >
              <Avatar name={report.employee_name} size="sm" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span className="text-sm font-semibold text-heading">{report.employee_name}</span>
                  {report.employee_email ? <span className="text-xs text-muted">{report.employee_email}</span> : null}
                  <span className="text-xs text-muted">· {report.project_name}</span>
                </div>
                {report.work_completed ? (
                  <p className="mt-0.5 line-clamp-1 text-xs text-muted">{report.work_completed}</p>
                ) : null}
              </div>
              <div className="flex shrink-0 items-center gap-3">
                <span className="hidden text-xs text-muted sm:inline">{formatHours(report.hours_spent)}</span>
                <StatusBadge status={report.status} />
              </div>
            </button>
          ))}
        </div>
      ) : (
        <div className="surface">
          <EmptyState icon={FileText} title="No reports match" description="Try another date or filter." />
        </div>
      )}

      {settingsOpen && settingsDraft ? (
        <Modal
          open
          onClose={busy ? undefined : () => setSettingsOpen(false)}
          title="Daily summary reminder settings"
          description="Choose when employees receive work summary reminders and when missing updates are flagged."
          size="lg"
        >
          <ErrorAlert message={error} onDismiss={() => setError('')} />
          <form className="space-y-5" onSubmit={updateSettings}>
            <label className="flex items-center gap-3 rounded-xl border border-border p-4 text-sm font-medium text-heading">
              <input
                type="checkbox"
                checked={settingsDraft.enabled}
                onChange={(event) => setSettingsDraft((value) => ({ ...value, enabled: event.target.checked }))}
              />
              Enable daily summary reminders
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Reminder time">
                <input
                  className="input"
                  type="time"
                  value={settingsDraft.reminder_time}
                  onChange={(event) => setSettingsDraft((value) => ({ ...value, reminder_time: event.target.value }))}
                />
              </Field>
              <Field label="Missing report deadline">
                <input
                  className="input"
                  type="time"
                  value={settingsDraft.deadline_time}
                  onChange={(event) => setSettingsDraft((value) => ({ ...value, deadline_time: event.target.value }))}
                />
              </Field>
            </div>
            <p className="text-xs text-muted">Timezone: {settingsDraft.timezone}</p>
            <div className="flex justify-end gap-2 border-t border-border pt-4">
              <Button type="button" variant="secondary" onClick={() => setSettingsOpen(false)}>Cancel</Button>
              <Button type="submit" loading={busy}>Save settings</Button>
            </div>
          </form>
        </Modal>
      ) : null}

      {selected && !selected.task ? (
        <Modal
          open
          onClose={() => setSelected(null)}
          title={selected.employee_name}
          description={`${selected.project_name} · ${formatDate(selected.report_date)} · ${formatHours(selected.hours_spent)}`}
          size="lg"
        >
          {selected.id ? (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={selected.status} />
                {selected.confirmed_at ? (
                  <span className="text-xs text-muted">Confirmed {formatDateTime(selected.confirmed_at)}</span>
                ) : null}
              </div>

              {selected.work_completed ? (
                <section className="mt-4">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">Work completed</h3>
                  <p className="mt-1.5 whitespace-pre-wrap text-sm leading-6 text-body">{selected.work_completed}</p>
                </section>
              ) : null}

              {selected.tasks?.length ? (
                <section className="mt-5">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">Tasks</h3>
                  <ul className="mt-2 space-y-2">
                    {selected.tasks.map((task) => (
                      <li key={task.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-surface-2 px-3 py-2">
                        <Link
                          to={`/business/task-reviews?task=${task.id}`}
                          className="text-sm font-medium text-primary hover:underline"
                        >
                          {task.task_code} · {task.title}
                        </Link>
                        <span className="text-xs text-muted">{task.progress_percent ?? 0}%</span>
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}

              {selected.blockers ? (
                <div className="mt-4 rounded-lg bg-amber-50 px-3 py-2.5 text-sm leading-6 text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
                  <b>Blockers:</b> {selected.blockers}
                </div>
              ) : null}

              {selected.clarification_note ? (
                <div className="mt-3 rounded-lg bg-sky-50 px-3 py-2.5 text-sm leading-6 text-sky-800 dark:bg-sky-500/10 dark:text-sky-300">
                  <b>Clarification requested:</b> {selected.clarification_note}
                </div>
              ) : null}

              <div className="mt-5 border-t border-border pt-4">
                <label className="label" htmlFor="clarification-note">Request clarification</label>
                <textarea
                  id="clarification-note"
                  className="textarea"
                  rows={2}
                  placeholder="Ask the employee for more details…"
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                />
                <div className="mt-3 flex justify-end">
                  <Button loading={busy} disabled={!note.trim()} onClick={clarify}>Send request</Button>
                </div>
              </div>
            </>
          ) : (
            <p className="text-sm text-muted">No summary submitted for this employee and project on this date.</p>
          )}
        </Modal>
      ) : null}
    </div>
  )
}

export default function WorkReports({ section }) {
  if (section === 'tasks') return <EmployeeTasksPage />
  if (section === 'work-updates') return <EmployeeWorkUpdates />
  if (section === 'employee-summary') return <EmployeeDailySummary />
  if (section === 'task-reviews') return <DailyReports reviewQueue />
  return <DailyReports />
}
