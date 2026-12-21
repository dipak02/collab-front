import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Activity, ArrowLeft, CalendarDays, CircleDollarSign, Flag, FolderKanban, LayoutGrid, Plus, Users } from 'lucide-react'
import api from './lib/api'

const tabs = ['Overview', 'Milestones', 'Budget', 'Expenses', 'Activity', 'Kanban', 'List', 'Gantt', 'Calendar']
const statuses = ['planning', 'not_started', 'in_progress', 'on_hold', 'completed', 'cancelled']
const initialForm = { name: '', description: '', status: 'planning', priority: 'medium', visibility: 'organization', start_date: '', deadline: '', currency: 'USD' }

function Metric({ label, value, icon: Icon, note }) {
  return <article className="rounded-xl border border-slate-200 bg-white p-5"><span className="mb-3 grid size-9 place-items-center rounded-lg bg-indigo-50 text-indigo-600"><Icon size={18} /></span><div className="text-xs text-slate-500">{label}</div><strong className="mt-1 block text-2xl font-bold text-slate-800">{value ?? '—'}</strong>{note && <p className="mt-1 text-xs text-slate-400">{note}</p>}</article>
}

export default function Projects() {
  const [params, setParams] = useSearchParams()
  const selectedId = params.get('id')
  const [projects, setProjects] = useState([])
  const [dashboard, setDashboard] = useState(null)
  const [detail, setDetail] = useState(null)
  const [activeTab, setActiveTab] = useState('Overview')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [showCreate, setShowCreate] = useState(false)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState(initialForm)

  const load = useCallback(async () => {
    setLoading(true); setError('')
    try {
      const [projectResult, metricsResult] = await Promise.all([api.get('/v1/projects/'), api.get('/v1/project-dashboard/')])
      setProjects(projectResult.data.results || projectResult.data.data || [])
      setDashboard(metricsResult.data.data || metricsResult.data)
    } catch (err) { setError(err.response?.data?.detail || 'Could not load projects. Check your project access and try again.') }
    finally { setLoading(false) }
  }, [])

  useEffect(() => { load() }, [load])
  useEffect(() => {
    if (!selectedId) { setDetail(null); return }
    let active = true
    api.get(`/v1/projects/${selectedId}/overview/`).then(({ data }) => { if (active) setDetail(data.data || data) }).catch((err) => { if (active) setError(err.response?.data?.detail || 'Could not load this project.') })
    return () => { active = false }
  }, [selectedId])

  const createProject = async (event) => {
    event.preventDefault(); setSaving(true); setError('')
    const payload = { ...form, start_date: form.start_date || null, deadline: form.deadline || null }
    try {
      const { data } = await api.post('/v1/projects/', payload)
      const created = data.data || data
      setShowCreate(false); setForm(initialForm); setParams({ id: created.id }); await load()
    } catch (err) { setError(err.response?.data?.detail || Object.values(err.response?.data || {}).flat().join(' ') || 'Project could not be created.') }
    finally { setSaving(false) }
  }

  if (loading && !dashboard) return <div className="mx-auto max-w-6xl px-5 py-12 text-sm text-slate-500">Loading project workspace…</div>
  const statusCounts = dashboard?.statuses || {}
  return <main className="mx-auto max-w-6xl px-5 py-8 sm:px-10">
    {detail ? <>
      <button className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-indigo-700" onClick={() => { setParams({}); setActiveTab('Overview') }}><ArrowLeft size={16} /> All projects</button>
      <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8"><div className="flex flex-wrap items-start justify-between gap-4"><div><div className="mb-2 text-xs font-bold uppercase tracking-widest text-indigo-600">{detail.project.code}</div><h1 className="text-2xl font-bold text-slate-900">{detail.project.name}</h1><p className="mt-2 max-w-3xl text-sm text-slate-500">{detail.project.description || 'No project description yet.'}</p></div><span className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold capitalize text-slate-700">{detail.project.status.replaceAll('_', ' ')}</span></div>
        <div className="mt-7 flex gap-2 overflow-x-auto border-b border-slate-200 pb-px">{tabs.map((tab) => <button key={tab} onClick={() => setActiveTab(tab)} className={`shrink-0 border-b-2 px-3 py-3 text-xs font-semibold ${activeTab === tab ? 'border-indigo-600 text-indigo-700' : 'border-transparent text-slate-500 hover:text-slate-800'}`}>{tab}</button>)}</div>
        {['Kanban', 'List', 'Gantt', 'Calendar'].includes(activeTab) ? <div className="my-8 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center"><LayoutGrid className="mx-auto text-slate-400" size={26} /><h2 className="mt-3 font-semibold text-slate-800">Task integration is pending</h2><p className="mx-auto mt-2 max-w-xl text-sm text-slate-500">These views will use the Phase 5 task model. No task records or progress are fabricated in this project workspace.</p></div> : <div className="grid gap-4 py-6 sm:grid-cols-2"><Metric label="Milestones" value={`${detail.milestones?.completed || 0} / ${detail.milestones?.total || 0}`} icon={Flag} note="Completed milestones" /><Metric label="Approved expenses" value={`${detail.budget?.approved_expenses ?? 0} ${detail.project.currency}`} icon={CircleDollarSign} /><Metric label="Remaining budget" value={`${detail.budget?.remaining ?? 0} ${detail.project.currency}`} icon={CircleDollarSign} /><Metric label="Project progress" value="Pending Phase 5" icon={Activity} note="Task data is not available yet" /></div>}
      </section>
    </> : <>
      <div className="mb-7 flex flex-wrap items-center justify-between gap-4"><div><div className="text-xs font-bold uppercase tracking-widest text-indigo-600">Workspace</div><h1 className="mt-2 text-2xl font-bold text-slate-900">Projects</h1><p className="mt-1 text-sm text-slate-500">Plan delivery, track milestones, and manage project costs.</p></div><button onClick={() => { setError(''); setShowCreate(true) }} className="inline-flex h-10 items-center gap-2 rounded-lg bg-indigo-600 px-4 text-sm font-semibold text-white hover:bg-indigo-700"><Plus size={17} /> New project</button></div>
      {error && <div className="mb-5 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"><Metric label="Total projects" value={dashboard?.total_projects ?? 0} icon={FolderKanban} /><Metric label="In progress" value={statusCounts.in_progress ?? 0} icon={Activity} /><Metric label="Overdue" value={dashboard?.overdue ?? 0} icon={CalendarDays} /><Metric label="Due this week" value={dashboard?.due_soon ?? 0} icon={Flag} /></div>
      <div className="mb-3 mt-8 flex items-center justify-between"><h2 className="text-lg font-bold text-slate-900">Project portfolio</h2><span className="text-xs text-slate-500">{projects.length} projects</span></div>
      {projects.length ? <div className="grid gap-4 md:grid-cols-2">{projects.map((project) => <button key={project.id} onClick={() => setParams({ id: project.id })} className="rounded-xl border border-slate-200 bg-white p-5 text-left transition hover:border-indigo-300 hover:shadow-sm"><div className="flex items-start justify-between gap-4"><div><div className="text-[11px] font-bold tracking-wide text-indigo-600">{project.code}</div><h3 className="mt-1 font-bold text-slate-900">{project.name}</h3></div><span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-semibold capitalize text-slate-600">{project.status.replaceAll('_', ' ')}</span></div><p className="mt-3 line-clamp-2 min-h-10 text-sm text-slate-500">{project.description || 'No description provided.'}</p><div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-500"><span className="inline-flex items-center gap-1.5"><CalendarDays size={14} /> {project.deadline || 'No deadline'}</span><span className="inline-flex items-center gap-1.5"><Users size={14} /> {project.members?.length || 0} members</span><span className="capitalize">{project.priority} priority</span></div></button>)}</div> : <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center"><FolderKanban className="mx-auto text-slate-400" size={28} /><h3 className="mt-3 font-semibold text-slate-800">No projects yet</h3><p className="mt-1 text-sm text-slate-500">Create a project to start organizing milestones and budgets.</p></div>}
    </>}
    {showCreate && <div className="fixed inset-0 z-40 grid place-items-center overflow-y-auto bg-slate-950/40 p-4" onClick={() => setShowCreate(false)}><section className="my-auto w-full max-w-xl rounded-2xl bg-white p-6 shadow-2xl sm:p-8" onClick={(event) => event.stopPropagation()}><h2 className="text-xl font-bold text-slate-900">Create project</h2><p className="mb-6 mt-1 text-sm text-slate-500">Set the project foundation. You can add people and milestones after creation.</p><form onSubmit={createProject} className="grid gap-4 sm:grid-cols-2"><label className="flex flex-col gap-1.5 text-xs font-semibold text-slate-700 sm:col-span-2">Project name<input required maxLength="180" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} className="h-10 rounded-lg border border-slate-200 px-3 text-sm outline-none focus:border-indigo-500" /></label><label className="flex flex-col gap-1.5 text-xs font-semibold text-slate-700 sm:col-span-2">Description<textarea rows="3" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} className="rounded-lg border border-slate-200 p-3 text-sm outline-none focus:border-indigo-500" /></label><label className="flex flex-col gap-1.5 text-xs font-semibold text-slate-700">Status<select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value })} className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm">{statuses.map((value) => <option key={value} value={value}>{value.replaceAll('_', ' ')}</option>)}</select></label><label className="flex flex-col gap-1.5 text-xs font-semibold text-slate-700">Priority<select value={form.priority} onChange={(event) => setForm({ ...form, priority: event.target.value })} className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm">{['low', 'medium', 'high', 'critical'].map((value) => <option key={value} value={value}>{value}</option>)}</select></label><label className="flex flex-col gap-1.5 text-xs font-semibold text-slate-700">Start date<input type="date" value={form.start_date} onChange={(event) => setForm({ ...form, start_date: event.target.value })} className="h-10 rounded-lg border border-slate-200 px-3 text-sm" /></label><label className="flex flex-col gap-1.5 text-xs font-semibold text-slate-700">Deadline<input type="date" value={form.deadline} onChange={(event) => setForm({ ...form, deadline: event.target.value })} className="h-10 rounded-lg border border-slate-200 px-3 text-sm" /></label><div className="mt-2 flex justify-end gap-2 sm:col-span-2"><button type="button" onClick={() => setShowCreate(false)} className="rounded-lg px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100">Cancel</button><button disabled={saving} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">{saving ? 'Creating…' : 'Create project'}</button></div></form></section></div>}
  </main>
}
