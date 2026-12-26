import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { CheckCircle2, ClipboardList, FileText, Paperclip, RefreshCw, Send, ShieldCheck } from 'lucide-react'
import api from './lib/api'
import { errorMessage, formatDate, formatDateTime, getList, humanize } from './lib/format'
import { Button, EmptyState, ErrorAlert, Field, LoadingCircle, Modal, PageHeader, ProgressBar, SearchInput, StatusBadge, toast } from './components/ui'
import { useOrganization } from './context/OrganizationContext'

const TASK_FILTERS = [
  ['all', 'All tasks'], ['new', 'New'], ['in_progress', 'In progress'], ['review', 'Under review'],
  ['completed', 'Completed'], ['overdue', 'Overdue'],
]

function taskCategory(task) {
  return String(task.status_category || '').toLowerCase()
}

function taskMatchesFilter(task, filter) {
  const category = taskCategory(task)
  const name = String(task.status_name || '').toLowerCase().trim()
  if (filter === 'all') return true
  if (filter === 'new') return category === 'backlog' || category === 'not_started' || name === 'to do' || name === 'backlog'
  if (filter === 'in_progress') return (category === 'active' || category === 'in_progress') && !['to do', 'backlog', 'revision required'].includes(name)
  if (filter === 'review') return category === 'review' || category === 'under_review'
  if (filter === 'completed') return category === 'completed'
  return Boolean(task.is_overdue)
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

function TaskDetail({ task, manager = false, onClose, onChanged }) {
  const [updates, setUpdates] = useState([])
  const [statuses, setStatuses] = useState([])
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [decisionNote, setDecisionNote] = useState('')
  const [form, setForm] = useState({ progress_percent: task.progress_percent || 0, status: task.status || '', work_completed: '', work_remaining: '', blockers: '', comments: '' })
  const [files, setFiles] = useState([])
  const [submitReview, setSubmitReview] = useState(false)

  useEffect(() => {
    let live = true
    Promise.all([api.get(`/v1/tasks/${task.id}/progress/`), api.get('/v1/task-statuses/')])
      .then(([history, statusResponse]) => {
        if (!live) return
        setUpdates(getList(history.data))
        setStatuses(getList(statusResponse.data).filter((item) => !item.is_archived))
      })
      .catch((err) => { if (live) setError(errorMessage(err, 'Could not load task history.')) })
      .finally(() => { if (live) setLoading(false) })
    return () => { live = false }
  }, [task.id])

  const save = async (event) => {
    event.preventDefault()
    setBusy(true); setError('')
    try {
      const payload = filePayload({ ...form, kind: submitReview ? 'submitted_for_review' : 'update', completion_summary: submitReview ? form.work_completed : '' }, files)
      const { data } = await api.post(`/v1/tasks/${task.id}/progress/`, payload)
      setUpdates((items) => [...items, data.update])
      setFiles([]); setSubmitReview(false)
      toast.success(submitReview ? 'Task submitted for review.' : 'Progress update saved.')
      onChanged?.(data.task)
    } catch (err) { setError(errorMessage(err, 'Could not save this progress update.')) }
    finally { setBusy(false) }
  }

  const review = async (decision) => {
    setBusy(true); setError('')
    try {
      const { data } = await api.post(`/v1/tasks/${task.id}/review/`, { decision, note: decisionNote })
      setUpdates((items) => [...items, data.review])
      setDecisionNote('')
      toast.success(decision === 'approve' ? 'Task approved and completed.' : 'Revision requested.')
      onChanged?.(data.task)
    } catch (err) { setError(errorMessage(err, 'Could not submit the review decision.')) }
    finally { setBusy(false) }
  }

  const latest = updates.at(-1)
  const awaitingReview = latest?.kind === 'submitted_for_review'
  const input = (key, value) => setForm((current) => ({ ...current, [key]: value }))
  return (
    <Modal open onClose={busy ? undefined : onClose} title={task.title} description={`${task.project_name || 'Project'} · ${task.task_code || 'Task'}`} size="xl">
      <ErrorAlert message={error} onDismiss={() => setError('')} />
      <div className="mb-5 grid gap-3 rounded-xl bg-surface-2 p-4 sm:grid-cols-3">
        <div><span className="text-xs text-muted">Status</span><div className="mt-1"><StatusBadge status={task.status_name || 'To do'} /></div></div>
        <div><span className="text-xs text-muted">Priority</span><p className="mt-1 text-sm font-medium text-heading">{humanize(task.priority || 'normal')}</p></div>
        <div><span className="text-xs text-muted">Deadline</span><p className="mt-1 text-sm font-medium text-heading">{task.due_date ? formatDate(task.due_date) : 'Not set'}</p></div>
      </div>
      <div className="mb-5 grid gap-2 text-xs text-muted sm:grid-cols-3"><span>Assigned by: {task.assignees?.find((person) => person.kind === 'assignee')?.assigned_by || task.created_by_name || 'Not listed'}</span><span>Started: {task.start_date ? formatDate(task.start_date) : 'Not set'}</span><span>Last updated: {formatDateTime(task.progress_updated_at || task.updated_at)}</span></div>
      {task.description ? <p className="mb-5 whitespace-pre-wrap text-sm leading-6 text-body">{task.description}</p> : null}

      {!manager ? (
        <form className="space-y-4 rounded-2xl border border-border p-4" onSubmit={save}>
          <h3 className="font-semibold text-heading">Progress update</h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Status"><select className="select" value={form.status} onChange={(e) => input('status', e.target.value)}><option value="">Keep current status</option>{statuses.map((status) => <option key={status.id} value={status.id}>{status.name}</option>)}</select></Field>
            <Field label={`Progress: ${form.progress_percent}%`}><input className="w-full accent-primary" type="range" min="0" max="100" value={form.progress_percent} onChange={(e) => input('progress_percent', Number(e.target.value))} /></Field>
          </div>
          {[['work_completed', 'Work completed'], ['work_remaining', 'Work remaining'], ['blockers', 'Blockers or issues'], ['comments', 'Additional comments']].map(([key, label]) => <Field key={key} label={label}><textarea className="textarea" rows={2} value={form[key]} onChange={(e) => input(key, e.target.value)} /></Field>)}
          <Field label="Supporting files"><input className="input" type="file" multiple onChange={(e) => setFiles(Array.from(e.target.files || []))} /></Field>
          <div className="flex flex-wrap gap-2"><Button loading={busy} type="submit" icon={CheckCircle2}>Save update</Button><Button loading={busy} type="button" variant="secondary" icon={Send} onClick={() => setSubmitReview(true)}>Submit for review</Button></div>
          {submitReview ? <div className="rounded-xl border border-indigo-200 bg-indigo-50 p-3 dark:border-indigo-900 dark:bg-indigo-950/30"><p className="text-sm text-body">Submitting creates a review request. A reviewer must approve it before the task becomes completed.</p><div className="mt-3 flex gap-2"><Button size="sm" loading={busy} onClick={(event) => save(event)}>Confirm submission</Button><Button size="sm" variant="secondary" onClick={() => setSubmitReview(false)}>Cancel</Button></div></div> : null}
        </form>
      ) : awaitingReview ? (
        <div className="mb-5 rounded-2xl border border-indigo-200 bg-indigo-50 p-4 dark:border-indigo-900 dark:bg-indigo-950/30">
          <h3 className="font-semibold text-heading">Review submission</h3><p className="mt-2 whitespace-pre-wrap text-sm text-body">{latest.completion_summary || latest.work_completed}</p>
          <label className="mt-3 block text-sm font-medium text-heading">Review note<textarea className="textarea mt-1" rows={2} value={decisionNote} onChange={(e) => setDecisionNote(e.target.value)} /></label>
          <div className="mt-3 flex gap-2"><Button loading={busy} onClick={() => review('approve')}>Approve</Button><Button loading={busy} variant="secondary" onClick={() => review('request_revision')}>Request revision</Button></div>
        </div>
      ) : null}

      <section className="mt-5" aria-label="Task progress history"><h3 className="mb-3 font-semibold text-heading">Progress history</h3>{loading ? <LoadingCircle label="Loading progress history…" size="sm" className="py-6" /> : updates.length ? <ol className="space-y-3">{[...updates].reverse().map((update) => <li key={update.id} className="rounded-xl border border-border p-3"><div className="flex flex-wrap justify-between gap-2"><strong className="text-sm text-heading">{update.updated_by_name || update.employee_name} · {update.new_status_name || humanize(update.kind)}</strong><time className="text-xs text-muted">{formatDateTime(update.created_at)}</time></div><ProgressBar className="mt-3" value={update.new_progress || 0} label={`Progress ${update.new_progress || 0}%`} /><p className="mt-2 text-xs text-muted">{update.previous_progress}% → {update.new_progress}%</p>{update.work_completed ? <p className="mt-2 whitespace-pre-wrap text-sm text-body">{update.work_completed}</p> : null}{update.work_remaining ? <p className="mt-2 text-sm text-body"><b>Remaining:</b> {update.work_remaining}</p> : null}{update.blockers ? <p className="mt-2 text-sm text-amber-700"><b>Blockers:</b> {update.blockers}</p> : null}{update.review_note ? <p className="mt-2 text-sm text-body"><b>Review:</b> {update.review_note}</p> : null}{update.attachments?.length ? <div className="mt-2 flex flex-wrap gap-2">{update.attachments.map((file) => <a key={file.id} className="inline-flex items-center gap-1 text-sm text-primary hover:underline" href={file.download_url} target="_blank" rel="noreferrer"><Paperclip size={14} />{file.original_name}</a>)}</div> : null}</li>)}</ol> : <p className="text-sm text-muted">No progress updates have been recorded.</p>}</section>
    </Modal>
  )
}

export function EmployeeTasksPage() {
  const [queryParams] = useSearchParams()
  const [tasks, setTasks] = useState([]); const [loading, setLoading] = useState(true); const [error, setError] = useState('')
  const [filter, setFilter] = useState('all'); const [project, setProject] = useState(''); const [search, setSearch] = useState(''); const [selected, setSelected] = useState(null); const [autoOpened, setAutoOpened] = useState('')
  const load = () => { setLoading(true); setError(''); api.get('/v1/tasks/', { params: { mine: 'true', page_size: 100 } }).then(({ data }) => setTasks(getList(data))).catch((err) => setError(errorMessage(err, 'Could not load tasks.'))).finally(() => setLoading(false)) }
  useEffect(() => { load() }, [])
  useEffect(() => { const requested = queryParams.get('task'); if (!requested || requested === autoOpened || loading || selected) return; const match = tasks.find((task) => String(task.id) === requested); if (match) { setAutoOpened(requested); setSelected(match) } }, [queryParams, tasks, loading, selected, autoOpened])
  const projects = useMemo(() => [...new Map(tasks.map((task) => [task.project, { id: task.project, name: task.project_name }])).values()], [tasks])
  const shown = tasks.filter((task) => taskMatchesFilter(task, filter) && (!project || String(task.project) === project) && (!search || `${task.title} ${task.description} ${task.project_name}`.toLowerCase().includes(search.toLowerCase())))
  return <div className="page-shell"><PageHeader eyebrow="Employee portal" title="My tasks" description="Track assigned work, share progress, and submit completed tasks for review." actions={<Button variant="secondary" icon={RefreshCw} onClick={load}>Refresh</Button>} />
    <div className="mb-4 flex flex-wrap gap-2">{TASK_FILTERS.map(([key, label]) => <button key={key} type="button" onClick={() => setFilter(key)} className={`rounded-full px-3 py-2 text-xs font-semibold ${filter === key ? 'bg-primary text-white' : 'bg-surface text-body'}`}>{label}</button>)}</div>
    <div className="mb-4 flex flex-col gap-2 sm:flex-row"><SearchInput value={search} onChange={setSearch} placeholder="Search tasks or projects" className="sm:flex-1" /><select className="select sm:w-64" aria-label="Filter by project" value={project} onChange={(e) => setProject(e.target.value)}><option value="">All projects</option>{projects.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></div>
    <ErrorAlert message={error} onDismiss={() => setError('')} />
    {loading ? <LoadingCircle label="Loading your tasks…" minHeight="220px" /> : shown.length ? <div className="surface divide-y divide-border">{shown.map((task) => <button key={task.id} type="button" onClick={() => setSelected(task)} className="flex w-full flex-wrap items-center gap-4 p-4 text-left hover:bg-surface-2"><div className="min-w-0 flex-1"><div className="flex items-center gap-2"><h2 className="truncate text-sm font-semibold text-heading">{task.title}</h2>{task.is_overdue ? <span className="text-xs font-semibold text-red-600">Overdue</span> : null}</div><p className="mt-1 truncate text-xs text-muted">{task.project_name} · {task.task_code}{task.due_date ? ` · Due ${formatDate(task.due_date)}` : ''}</p>{task.description ? <p className="mt-2 line-clamp-2 text-sm text-body">{task.description}</p> : null}<ProgressBar className="mt-3 max-w-md" value={task.progress_percent} label={`${task.progress_percent}% complete`} /></div><div className="flex items-center gap-2"><StatusBadge status={task.status_name || 'To do'} /><span className="text-xs text-muted">{humanize(task.priority || 'normal')}</span></div></button>)}</div> : <div className="surface p-5"><EmptyState icon={ClipboardList} title="No tasks match" description={tasks.length ? 'Try another filter or search term.' : 'Tasks assigned to you will appear here.'} /></div>}
    {selected ? <TaskDetail task={selected} onClose={() => setSelected(null)} onChanged={(fresh) => { setTasks((items) => items.map((item) => item.id === fresh.id ? fresh : item)); setSelected(fresh) }} /> : null}
  </div>
}

export function EmployeeDailySummary() {
  const [meta, setMeta] = useState({ projects: [], today: '', completed_today: [], editable_window_days: 7 })
  const [reports, setReports] = useState([]); const [loading, setLoading] = useState(true); const [error, setError] = useState(''); const [busy, setBusy] = useState(false); const [selected, setSelected] = useState(null); const [files, setFiles] = useState([])
  const blank = { project: '', report_date: '', task_ids: [], work_completed: '', work_remaining: '', blockers: '', hours_spent: '', comments: '' }
  const [form, setForm] = useState(blank)
  const load = () => { setLoading(true); api.get('/v1/work-reports/my/').then(({ data }) => { setMeta(data.meta || {}); setReports(getList(data)) }).catch((err) => setError(errorMessage(err, 'Could not load daily reports.'))).finally(() => setLoading(false)) }
  useEffect(() => { load() }, [])
  const [tasks, setTasks] = useState([])
  const [tasksLoaded, setTasksLoaded] = useState(false)
  useEffect(() => {
    if (!selected || tasksLoaded) return
    let live = true
    api.get('/v1/tasks/', { params: { mine: 'true', page_size: 100 } })
      .then(({ data }) => { if (live) { setTasks(getList(data)); setTasksLoaded(true) } })
      .catch(() => {})
    return () => { live = false }
  }, [selected, tasksLoaded])
  const projectTasks = tasks.filter((task) => String(task.project) === String(form.project))
  const startEdit = (report = null) => { setSelected(report); setFiles([]); setForm(report ? { project: report.project, report_date: report.report_date, task_ids: report.tasks.map((task) => task.id), work_completed: report.work_completed, work_remaining: report.work_remaining, blockers: report.blockers, hours_spent: report.hours_spent ?? '', comments: report.comments } : { ...blank, report_date: meta.today || '' }) }
  const submit = async (event) => { event.preventDefault(); setBusy(true); setError('')
    try { const data = filePayload(form, files); await api.post('/v1/work-reports/', data); toast.success('Daily work summary submitted.'); setSelected(null); setForm(blank); setFiles([]); load() }
    catch (err) { setError(errorMessage(err, 'Could not submit this summary.')) } finally { setBusy(false) }
  }
  return <div className="page-shell"><PageHeader eyebrow="Employee portal" title="Daily work summary" description="Submit one report for each project you worked on today. You can revise today’s report or respond to a clarification request." actions={<Button variant="secondary" icon={RefreshCw} onClick={load}>Refresh</Button>} />
    {meta.settings?.enabled === false ? <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">Daily summaries are currently disabled by your organization.</div> : null}
    <div className="mb-5 flex flex-wrap gap-2">{meta.projects?.map((item) => { const existing = reports.find((report) => report.project === item.id && report.report_date === meta.today); return <Button key={item.id} size="sm" variant={existing ? 'secondary' : 'primary'} onClick={() => startEdit(existing || { project: item.id })}>{existing ? 'Edit' : 'Add'} · {item.name}</Button> })}</div>
    <ErrorAlert message={error} onDismiss={() => setError('')} />
    <h2 className="mb-3 text-lg font-semibold text-heading">My submitted reports</h2>
    {loading ? <LoadingCircle label="Loading daily reports…" minHeight="220px" /> : reports.length ? <div className="grid gap-3 lg:grid-cols-2">{reports.map((report) => <article key={report.id} className="surface p-4"><div className="flex items-start justify-between gap-3"><div><h3 className="font-semibold text-heading">{report.project_name}</h3><p className="mt-1 text-xs text-muted">{formatDate(report.report_date)} · Submitted {formatDateTime(report.submitted_at)}</p></div><StatusBadge status={report.status} /></div><p className="mt-3 line-clamp-3 whitespace-pre-wrap text-sm text-body">{report.work_completed}</p><div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted"><span>{report.tasks?.length || 0} tasks · {report.hours_spent ?? '—'} hours</span>{report.can_edit ? <Button size="sm" variant="secondary" onClick={() => startEdit(report)}>Edit report</Button> : null}</div>{report.clarification_note ? <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">Reviewer asks: {report.clarification_note}</p> : null}</article>)}</div> : <div className="surface p-5"><EmptyState icon={FileText} title="No reports submitted yet" description="Choose a project above to submit today's work summary." /></div>}
    {selected ? <Modal open onClose={busy ? undefined : () => setSelected(null)} title={selected.id ? 'Update daily summary' : 'Submit daily summary'} description="Your summary is visible to authorized managers for this project." size="xl"><form className="space-y-4" onSubmit={submit}><ErrorAlert message={error} onDismiss={() => setError('')} /><div className="grid gap-4 sm:grid-cols-2"><Field label="Project" required><select className="select" required value={form.project} onChange={(e) => setForm((v) => ({ ...v, project: e.target.value, task_ids: [] }))}><option value="">Select a project</option>{meta.projects?.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></Field><Field label="Report date" required><input className="input" type="date" max={meta.today} required value={form.report_date} onChange={(e) => setForm((v) => ({ ...v, report_date: e.target.value }))} /></Field></div><Field label="Tasks worked on"><select className="select" multiple value={form.task_ids} onChange={(e) => setForm((v) => ({ ...v, task_ids: Array.from(e.target.selectedOptions, (option) => option.value) }))}>{projectTasks.map((task) => <option key={task.id} value={task.id}>{task.title}</option>)}</select><span className="mt-1 block text-xs text-muted">Use Ctrl or Command to select more than one.</span></Field><Field label="Work completed today" required><textarea className="textarea" rows={4} required value={form.work_completed} onChange={(e) => setForm((v) => ({ ...v, work_completed: e.target.value }))} /></Field><div className="grid gap-4 sm:grid-cols-2"><Field label="Work remaining"><textarea className="textarea" rows={3} value={form.work_remaining} onChange={(e) => setForm((v) => ({ ...v, work_remaining: e.target.value }))} /></Field><Field label="Challenges or blockers"><textarea className="textarea" rows={3} value={form.blockers} onChange={(e) => setForm((v) => ({ ...v, blockers: e.target.value }))} /></Field></div><div className="grid gap-4 sm:grid-cols-2"><Field label="Hours spent"><input className="input" type="number" min="0" max="24" step="0.25" value={form.hours_spent} onChange={(e) => setForm((v) => ({ ...v, hours_spent: e.target.value }))} /></Field><Field label="Additional comments"><input className="input" value={form.comments} onChange={(e) => setForm((v) => ({ ...v, comments: e.target.value }))} /></Field></div><Field label="Supporting files"><input className="input" type="file" multiple onChange={(e) => setFiles(Array.from(e.target.files || []))} /></Field><div className="flex justify-end gap-2"><Button variant="secondary" type="button" onClick={() => setSelected(null)}>Cancel</Button><Button type="submit" loading={busy} icon={Send}>Submit summary</Button></div></form></Modal> : null}
  </div>
}

export function DailyReports({ reviewQueue = false }) {
  const [queryParams] = useSearchParams()
  const { current } = useOrganization()
  const [reports, setReports] = useState([]); const [summary, setSummary] = useState(null); const [settings, setSettings] = useState(null); const [filterOptions, setFilterOptions] = useState({ projects: [], employees: [], teams: [] }); const [loading, setLoading] = useState(true); const [error, setError] = useState(''); const [selected, setSelected] = useState(null); const [note, setNote] = useState(''); const [busy, setBusy] = useState(false); const [autoOpened, setAutoOpened] = useState('')
  const [filters, setFilters] = useState(() => ({ date: queryParams.get('date') || new Date().toISOString().slice(0, 10), project: '', employee: '', team: '', status: queryParams.get('status') || '' })); const [search, setSearch] = useState('')
  const params = Object.fromEntries(Object.entries({ ...filters, search }).filter(([, value]) => value))
  const load = () => { setLoading(true); setError(''); const list = reviewQueue ? api.get('/v1/tasks/', { params: { review: 'true', page_size: 100 } }) : api.get('/v1/work-reports/', { params: { ...params, page_size: 100 } }); const requests = reviewQueue ? [list] : [list, api.get('/v1/work-reports/summary/', { params }), api.get('/v1/work-reports/settings/')]; Promise.all(requests).then(([rows, totals, config]) => { setReports(getList(rows.data)); if (totals) { setSummary(totals.data); setFilterOptions(totals.data.filter_options || { projects: [], employees: [], teams: [] }) } if (config) setSettings(config.data) }).catch((err) => setError(errorMessage(err, 'Could not load work reports.'))).finally(() => setLoading(false)) }
  useEffect(() => { load() }, [reviewQueue])
  const open = async (report) => { if (reviewQueue) { setSelected({ task: report }); return } if (!report.id) { setSelected(report); return } try { const { data } = await api.get(`/v1/work-reports/${report.id}/`); setSelected(data) } catch (err) { setError(errorMessage(err, 'Could not load report details.')) } }
  useEffect(() => {
    const requested = queryParams.get(reviewQueue ? 'task' : 'report')
    if (!requested || requested === autoOpened || loading || selected) return
    if (reviewQueue) {
      const task = reports.find((row) => String(row.id) === requested)
      if (task) { setAutoOpened(requested); setSelected({ task }) }
    } else {
      const report = reports.find((row) => String(row.id) === requested)
      if (report) { setAutoOpened(requested); api.get(`/v1/work-reports/${report.id}/`).then(({ data }) => setSelected(data)).catch((err) => setError(errorMessage(err, 'Could not load report details.'))) }
    }
  }, [queryParams, reviewQueue, reports, loading, selected, autoOpened])
  const clarify = async () => { if (!selected?.id) return; setBusy(true); try { await api.post(`/v1/work-reports/${selected.id}/clarification/`, { note }); toast.success('Clarification request sent.'); setSelected(null); setNote(''); load() } catch (err) { setError(errorMessage(err, 'Could not send clarification.')) } finally { setBusy(false) } }
  const updateSettings = async (event) => { event.preventDefault(); setBusy(true); try { const { data } = await api.patch('/v1/work-reports/settings/', settings); setSettings(data); toast.success('Reminder settings saved.') } catch (err) { setError(errorMessage(err, 'Could not save reminder settings.')) } finally { setBusy(false) } }
  if (reviewQueue) return <div className="page-shell"><PageHeader eyebrow="Project management" title="Task reviews" description="Review employee submissions, approve completed work, or request revisions." actions={<Button variant="secondary" icon={RefreshCw} onClick={load}>Refresh</Button>} /><ErrorAlert message={error} onDismiss={() => setError('')} />{loading ? <LoadingCircle label="Loading review queue…" minHeight="200px" /> : reports.length ? <div className="surface divide-y divide-border">{reports.map((task) => <button key={task.id} type="button" onClick={() => open(task)} className="flex w-full justify-between gap-3 p-4 text-left hover:bg-surface-2"><div><b className="text-sm text-heading">{task.title}</b><p className="mt-1 text-xs text-muted">{task.project_name} · {task.task_code} · {task.progress_percent}%</p></div><StatusBadge status={task.status_name || 'Under review'} /></button>)}</div> : <div className="surface p-5"><EmptyState icon={ShieldCheck} title="No tasks awaiting review" description="New task submissions will appear here." /></div>}{selected?.task ? <TaskDetail manager task={selected.task} onClose={() => setSelected(null)} onChanged={() => { setSelected(null); load() }} /> : null}</div>
  return <div className="page-shell"><PageHeader eyebrow="Project management" title="Daily work reports" description="Review project summaries, hours, blockers, and employees with missing submissions." actions={<Button variant="secondary" icon={RefreshCw} onClick={load}>Refresh</Button>} /><ErrorAlert message={error} onDismiss={() => setError('')} />
    <div className="mb-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-5"><Field label="Date"><input type="date" className="input" value={filters.date} onChange={(e) => setFilters((v) => ({ ...v, date: e.target.value, date_from: '', date_to: '' }))} /></Field><Field label="Project"><select className="select" value={filters.project} onChange={(e) => setFilters((v) => ({ ...v, project: e.target.value }))}><option value="">All projects</option>{filterOptions.projects.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}</select></Field><Field label="Employee"><select className="select" value={filters.employee} onChange={(e) => setFilters((v) => ({ ...v, employee: e.target.value }))}><option value="">All employees</option>{filterOptions.employees.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}</select></Field><Field label="Team"><select className="select" value={filters.team} onChange={(e) => setFilters((v) => ({ ...v, team: e.target.value }))}><option value="">All teams</option>{filterOptions.teams.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}</select></Field><Field label="Status"><select className="select" value={filters.status} onChange={(e) => setFilters((v) => ({ ...v, status: e.target.value }))}><option value="">All</option><option value="submitted">Submitted</option><option value="needs_clarification">Needs clarification</option><option value="missing">Missing</option></select></Field></div>
    <div className="mb-4 flex gap-2"><SearchInput value={search} onChange={setSearch} placeholder="Search employees, projects, work, blockers" /><Button onClick={load}>Apply filters</Button></div>
    {summary?.totals ? <div className="mb-5 grid gap-3 sm:grid-cols-3"><div className="surface p-4"><span className="text-xs text-muted">Expected reports</span><p className="mt-1 text-2xl font-semibold text-heading">{summary.totals.expected}</p></div><div className="surface p-4"><span className="text-xs text-muted">Submitted</span><p className="mt-1 text-2xl font-semibold text-heading">{summary.totals.submitted}</p></div><div className="surface p-4"><span className="text-xs text-muted">Missing</span><p className="mt-1 text-2xl font-semibold text-heading">{summary.totals.missing}</p></div></div> : null}
    {loading ? <LoadingCircle label="Loading work reports…" minHeight="220px" /> : reports.length ? <div className="surface divide-y divide-border">{reports.map((report, index) => <button key={report.id || `${report.employee}-${report.project}-${index}`} type="button" onClick={() => open(report)} className="flex w-full flex-wrap items-center justify-between gap-3 p-4 text-left hover:bg-surface-2"><div className="min-w-0"><b className="text-sm text-heading">{report.employee_name} · {report.project_name}</b><p className="mt-1 line-clamp-1 text-xs text-muted">{report.work_completed || 'No summary submitted'}{report.blockers ? ` · Blocker: ${report.blockers}` : ''}</p></div><div className="flex items-center gap-3"><span className="text-xs text-muted">{report.hours_spent ?? '—'} hrs</span><StatusBadge status={report.status} /></div></button>)}</div> : <div className="surface p-5"><EmptyState icon={FileText} title="No reports match" description="Try another date or filter." /></div>}
    {settings && ['owner', 'admin'].includes(current?.role_slug) ? <details className="surface mt-5 p-4"><summary className="cursor-pointer font-semibold text-heading">Daily summary reminder settings</summary><form className="mt-4 flex flex-wrap items-end gap-3" onSubmit={updateSettings}><label className="flex items-center gap-2 text-sm text-body"><input type="checkbox" checked={settings.enabled} onChange={(e) => setSettings((v) => ({ ...v, enabled: e.target.checked }))} />Enabled</label><Field label="Reminder time"><input className="input" type="time" value={settings.reminder_time} onChange={(e) => setSettings((v) => ({ ...v, reminder_time: e.target.value }))} /></Field><Field label="Missing report deadline"><input className="input" type="time" value={settings.deadline_time} onChange={(e) => setSettings((v) => ({ ...v, deadline_time: e.target.value }))} /></Field><span className="pb-2 text-xs text-muted">Timezone: {settings.timezone}</span><Button type="submit" loading={busy}>Save settings</Button></form></details> : null}
    {selected && !selected.task ? <Modal open onClose={() => setSelected(null)} title={`${selected.employee_name} · ${selected.project_name}`} description={`${formatDate(selected.report_date)} · ${selected.hours_spent ?? '—'} hours`} size="xl">{selected.id ? <><p className="whitespace-pre-wrap text-sm text-body">{selected.work_completed}</p>{selected.tasks?.length ? <div className="mt-4"><h3 className="font-semibold text-heading">Tasks worked on</h3><ul className="mt-2 list-disc pl-5 text-sm text-body">{selected.tasks.map((task) => <li key={task.id}>{task.title} · {task.progress_percent}% · {task.status}</li>)}</ul></div> : null}{selected.work_remaining ? <p className="mt-4 whitespace-pre-wrap text-sm text-body"><b>Remaining:</b> {selected.work_remaining}</p> : null}{selected.blockers ? <p className="mt-4 whitespace-pre-wrap text-sm text-amber-700"><b>Blockers:</b> {selected.blockers}</p> : null}{selected.comments ? <p className="mt-4 whitespace-pre-wrap text-sm text-body"><b>Comments:</b> {selected.comments}</p> : null}{selected.attachments?.map((file) => <a key={file.id} href={file.download_url} target="_blank" rel="noreferrer" className="mt-2 block text-sm text-primary">{file.original_name}</a>)}<div className="mt-5 border-t border-border pt-4"><label className="block text-sm font-medium text-heading">Request clarification<textarea className="textarea mt-1" rows={2} value={note} onChange={(e) => setNote(e.target.value)} /></label><Button className="mt-3" loading={busy} disabled={!note.trim()} onClick={clarify}>Send clarification</Button></div></> : <p className="text-sm text-muted">No report has been submitted for this employee and project on this date.</p>}</Modal> : null}
  </div>
}

export default function WorkReports({ section }) {
  if (section === 'tasks') return <EmployeeTasksPage />
  if (section === 'employee-summary') return <EmployeeDailySummary />
  if (section === 'task-reviews') return <DailyReports reviewQueue />
  return <DailyReports />
}

