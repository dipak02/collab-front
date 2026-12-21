import { useCallback, useEffect, useMemo, useState } from 'react'
import { Activity, CalendarClock, CheckSquare, GitBranch, ListChecks, MessageSquare, Plus, Square, Timer, X } from 'lucide-react'
import api from './lib/api'

const priorityClasses = { low: 'bg-slate-100 text-slate-600', medium: 'bg-blue-50 text-blue-700', high: 'bg-orange-50 text-orange-700', urgent: 'bg-rose-50 text-rose-700' }
const blankTask = { title: '', description: '', priority: 'medium', start_date: '', due_date: '', estimated_minutes: 0 }

function TaskWorkspace({ projectId, view }) {
  const [tasks, setTasks] = useState([])
  const [statuses, setStatuses] = useState([])
  const [selected, setSelected] = useState(null)
  const [checklists, setChecklists] = useState([])
  const [comments, setComments] = useState([])
  const [members, setMembers] = useState([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [showCreate, setShowCreate] = useState(false)
  const [form, setForm] = useState(blankTask)
  const [comment, setComment] = useState('')
  const [checklistTitle, setChecklistTitle] = useState('')
  const [itemTitle, setItemTitle] = useState('')
  const [dependencyTarget, setDependencyTarget] = useState('')

  const load = useCallback(async () => {
    setError('')
    try {
      const [taskResponse, statusResponse] = await Promise.all([
        api.get('/v1/tasks/', { params: { project: projectId, page_size: 100 } }),
        api.get('/v1/task-statuses/'),
      ])
      setTasks(taskResponse.data.results || taskResponse.data.data || [])
      setStatuses(statusResponse.data.results || statusResponse.data.data || [])
    } catch (err) { setError(err.response?.data?.detail || 'Unable to load project tasks.') }
  }, [projectId])

  useEffect(() => { load() }, [load])
  useEffect(() => {
    if (!selected?.id) return
    let live = true
    Promise.all([api.get(`/v1/tasks/${selected.id}/comments/`), api.get('/v1/checklists/', { params: { task: selected.id } })])
      .then(([commentResponse, checklistResponse]) => {
        if (!live) return
        setComments(commentResponse.data.results || commentResponse.data.data || commentResponse.data || [])
        const result = checklistResponse.data.results || checklistResponse.data.data || checklistResponse.data || []
        setChecklists(Array.isArray(result) ? result.filter((item) => item.task === selected.id) : [])
      }).catch(() => { if (live) setError('Unable to load task discussion and checklist.') })
    return () => { live = false }
  }, [selected?.id])

  const byStatus = useMemo(() => Object.fromEntries(statuses.map((status) => [status.id, tasks.filter((task) => task.status === status.id)])), [statuses, tasks])
  const create = async (event) => {
    event.preventDefault(); setBusy(true); setError('')
    try {
      const payload = { ...form, project: projectId, start_date: form.start_date || null, due_date: form.due_date || null, estimated_minutes: Number(form.estimated_minutes) }
      await api.post('/v1/tasks/', payload); setForm(blankTask); setShowCreate(false); await load()
    } catch (err) { setError(err.response?.data?.detail || Object.values(err.response?.data || {}).flat().join(' ') || 'Unable to create task.') }
    finally { setBusy(false) }
  }
  const move = async (task, statusId) => {
    try { await api.post(`/v1/tasks/${task.id}/status/`, { status: statusId }); await load() }
    catch (err) { setError(err.response?.data?.detail || 'Task status could not be changed.') }
  }
  const editTask = async (values) => {
    try { const { data } = await api.patch(`/v1/tasks/${selected.id}/`, values); setSelected(data); await load() }
    catch (err) { setError(err.response?.data?.detail || 'Task update failed.') }
  }
  const addComment = async (event) => {
    event.preventDefault()
    if (!comment.trim()) return
    try { await api.post(`/v1/tasks/${selected.id}/comments/`, { body: comment }); setComment(''); const { data } = await api.get(`/v1/tasks/${selected.id}/comments/`); setComments(data.results || data.data || data) }
    catch (err) { setError(err.response?.data?.detail || 'Comment could not be added.') }
  }
  const addChecklist = async (event) => {
    event.preventDefault()
    if (!checklistTitle.trim()) return
    try { await api.post('/v1/checklists/', { task: selected.id, title: checklistTitle }); setChecklistTitle(''); const { data } = await api.get('/v1/checklists/', { params: { task: selected.id } }); setChecklists(data.results || data.data || data) }
    catch (err) { setError(err.response?.data?.detail || 'Checklist could not be created.') }
  }
  const addItem = async (event, checklistId) => {
    event.preventDefault()
    if (!itemTitle.trim()) return
    try { await api.post('/v1/checklist-items/', { checklist: checklistId, title: itemTitle }); setItemTitle(''); const { data } = await api.get('/v1/checklists/', { params: { task: selected.id } }); setChecklists(data.results || data.data || data) }
    catch (err) { setError(err.response?.data?.detail || 'Checklist item could not be added.') }
  }
  const toggleItem = async (item) => {
    await api.patch(`/v1/checklist-items/${item.id}/`, { is_completed: !item.is_completed })
    const { data } = await api.get('/v1/checklists/', { params: { task: selected.id } }); setChecklists(data.results || data.data || data)
  }
  const addDependency = async (event) => {
    event.preventDefault()
    if (!dependencyTarget) return
    try { await api.post('/v1/task-dependencies/', { predecessor: selected.id, successor: dependencyTarget, kind: 'finish_start' }); setDependencyTarget('') }
    catch (err) { setError(err.response?.data?.detail || 'Dependency could not be added.') }
  }
  const timer = async (action) => {
    try { await api.post(`/v1/tasks/${selected.id}/timer/`, { action }); setError('') }
    catch (err) { setError(err.response?.data?.detail || 'Timer action failed.') }
  }
  const openTask = async (task) => {
    setSelected(task)
    try {
      const { data } = await api.get('/v1/employees/')
      setMembers(data.results || data.data || [])
    } catch { setMembers([]) }
  }

  const card = (task) => <button key={task.id} onClick={() => openTask(task)} className="w-full rounded-lg border border-slate-200 bg-white p-3 text-left shadow-sm hover:border-indigo-300"><div className="flex items-center justify-between gap-2"><span className="text-[10px] font-bold text-indigo-700">{task.task_code}</span><span className={`rounded-full px-2 py-0.5 text-[9px] font-semibold uppercase ${priorityClasses[task.priority]}`}>{task.priority}</span></div><span className="mt-2 block text-sm font-semibold text-slate-800">{task.title}</span><span className="mt-2 flex items-center gap-1 text-[10px] text-slate-500"><CalendarClock size={12} /> {task.due_date || 'No due date'}</span></button>

  return <section className="mt-6">
    {error && <div className="mb-4 flex items-start justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}<button onClick={() => setError('')} aria-label="Dismiss error"><X size={16} /></button></div>}
    <div className="mb-4 flex items-center justify-between gap-3"><div><h2 className="font-bold text-slate-900">{view} tasks</h2><p className="mt-1 text-xs text-slate-500">{tasks.length} tasks · one shared project task list</p></div><button onClick={() => setShowCreate(true)} className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700"><Plus size={15} /> Add task</button></div>
    {view === 'Kanban' ? <div className="flex gap-3 overflow-x-auto pb-3">{statuses.map((status) => <section key={status.id} className="min-w-64 flex-1 rounded-xl bg-slate-100 p-3"><header className="mb-3 flex items-center justify-between"><h3 className="text-xs font-bold text-slate-700">{status.name}</h3><span className="rounded-full bg-white px-2 py-0.5 text-[10px] text-slate-500">{byStatus[status.id]?.length || 0}</span></header><div className="space-y-2">{byStatus[status.id]?.map(card)}</div></section>)}</div> : view === 'List' ? <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white"><table className="w-full min-w-[780px] text-left text-xs"><thead className="bg-slate-50 text-slate-500"><tr>{['Task', 'Status', 'Priority', 'Owner', 'Start', 'Due', 'Estimate'].map((label) => <th key={label} className="px-4 py-3 font-semibold">{label}</th>)}</tr></thead><tbody>{tasks.map((task) => <tr key={task.id} className="border-t border-slate-100"><td className="px-4 py-3"><button onClick={() => openTask(task)} className="text-left"><strong className="text-indigo-700">{task.task_code}</strong><span className="ml-2 font-semibold text-slate-800">{task.title}</span></button></td><td className="px-4 py-3"><select value={task.status} onChange={(event) => move(task, event.target.value)} className="rounded border border-slate-200 bg-white px-2 py-1">{statuses.map((status) => <option key={status.id} value={status.id}>{status.name}</option>)}</select></td><td className="px-4 py-3 capitalize">{task.priority}</td><td className="px-4 py-3">{task.owner || '—'}</td><td className="px-4 py-3">{task.start_date || '—'}</td><td className="px-4 py-3">{task.due_date || '—'}</td><td className="px-4 py-3">{task.estimated_minutes} min</td></tr>)}</tbody></table></div> : view === 'Calendar' ? <div className="space-y-2">{[...tasks].sort((a, b) => (a.due_date || '9999').localeCompare(b.due_date || '9999')).map((task) => <div key={task.id} className="flex items-center gap-4 rounded-lg border border-slate-200 bg-white p-3"><span className="w-28 text-xs font-semibold text-indigo-700">{task.due_date || 'Unscheduled'}</span><button onClick={() => openTask(task)} className="flex-1 text-left text-sm font-medium text-slate-800">{task.title}</button><span className="text-xs text-slate-500">{task.status_name}</span></div>)}</div> : <div className="space-y-2">{tasks.map((task) => <button key={task.id} onClick={() => openTask(task)} className="grid w-full grid-cols-[minmax(12rem,1fr)_9rem_9rem] items-center gap-3 rounded-lg border border-slate-200 bg-white p-3 text-left"><span className="truncate text-sm font-semibold text-slate-800">{task.task_code} · {task.title}</span><span className="text-xs text-slate-500">{task.start_date || 'No start'}</span><span className="text-xs text-slate-500">{task.due_date || 'No due date'}</span></button>)}</div>}

    {showCreate && <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/40 p-4" onClick={() => setShowCreate(false)}><form onSubmit={create} onClick={(event) => event.stopPropagation()} className="w-full max-w-lg rounded-xl bg-white p-6 shadow-2xl"><h3 className="mb-4 text-lg font-bold text-slate-900">New task</h3><label className="mb-3 block text-xs font-semibold text-slate-700">Title<input required value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm" /></label><label className="mb-3 block text-xs font-semibold text-slate-700">Description<textarea value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} rows="3" className="mt-1 w-full rounded-lg border border-slate-200 p-3 text-sm" /></label><div className="grid gap-3 sm:grid-cols-2"><label className="text-xs font-semibold text-slate-700">Priority<select value={form.priority} onChange={(event) => setForm({ ...form, priority: event.target.value })} className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-2">{['low', 'medium', 'high', 'urgent'].map((value) => <option key={value}>{value}</option>)}</select></label><label className="text-xs font-semibold text-slate-700">Estimate (minutes)<input type="number" min="0" value={form.estimated_minutes} onChange={(event) => setForm({ ...form, estimated_minutes: event.target.value })} className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-2" /></label><label className="text-xs font-semibold text-slate-700">Start<input type="date" value={form.start_date} onChange={(event) => setForm({ ...form, start_date: event.target.value })} className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-2" /></label><label className="text-xs font-semibold text-slate-700">Due<input type="date" value={form.due_date} onChange={(event) => setForm({ ...form, due_date: event.target.value })} className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-2" /></label></div><div className="mt-5 flex justify-end gap-2"><button type="button" onClick={() => setShowCreate(false)} className="rounded-lg px-3 py-2 text-sm text-slate-600">Cancel</button><button disabled={busy} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">{busy ? 'Saving…' : 'Create task'}</button></div></form></div>}

    {selected && <div className="fixed inset-0 z-40 flex justify-end bg-slate-950/40" onClick={() => setSelected(null)}><aside className="h-full w-full max-w-2xl overflow-y-auto bg-white p-5 shadow-2xl sm:p-7" onClick={(event) => event.stopPropagation()}><header className="flex items-start justify-between gap-4"><div><div className="text-xs font-bold text-indigo-700">{selected.task_code}</div><h2 className="mt-1 text-xl font-bold text-slate-900">{selected.title}</h2></div><button onClick={() => setSelected(null)} aria-label="Close task details" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><X size={18} /></button></header><textarea value={selected.description || ''} onChange={(event) => setSelected({ ...selected, description: event.target.value })} onBlur={() => editTask({ description: selected.description })} placeholder="Add a task description" rows="4" className="mt-5 w-full rounded-lg border border-slate-200 p-3 text-sm" /><div className="mt-4 grid gap-3 sm:grid-cols-2"><label className="text-xs font-semibold text-slate-600">Status<select value={selected.status} onChange={(event) => move(selected, event.target.value).then(() => setSelected({ ...selected, status: event.target.value }))} className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-2">{statuses.map((status) => <option key={status.id} value={status.id}>{status.name}</option>)}</select></label><label className="text-xs font-semibold text-slate-600">Priority<select value={selected.priority} onChange={(event) => { const priority = event.target.value; setSelected({ ...selected, priority }); editTask({ priority }) }} className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-2">{['low', 'medium', 'high', 'urgent'].map((value) => <option key={value}>{value}</option>)}</select></label><label className="text-xs font-semibold text-slate-600">Assign employee<select value="" onChange={async (event) => { if (!event.target.value) return; await api.post(`/v1/tasks/${selected.id}/assignments/`, { kind: 'assignee', employee_ids: [...(selected.assignees || []).filter((member) => member.kind === 'assignee').map((member) => member.id), event.target.value] }); await load() }} className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-2"><option value="">Select employee…</option>{members.map((member) => <option key={member.id} value={member.id}>{member.display_name || member.user?.email || member.employee_id}</option>)}</select></label><div className="text-xs text-slate-600"><span className="font-semibold">Assigned:</span><p className="mt-1">{selected.assignees?.filter((person) => person.kind === 'assignee').map((person) => person.name).join(', ') || 'No assignees'}</p></div></div>
      <div className="mt-6 rounded-xl border border-slate-200 p-4"><h3 className="flex items-center gap-2 text-sm font-bold text-slate-800"><ListChecks size={16} /> Checklists</h3><form onSubmit={addChecklist} className="mt-3 flex gap-2"><input value={checklistTitle} onChange={(event) => setChecklistTitle(event.target.value)} placeholder="Checklist name" className="h-9 min-w-0 flex-1 rounded-lg border border-slate-200 px-3 text-xs" /><button className="rounded-lg bg-slate-100 px-3 text-xs font-semibold">Add</button></form>{checklists.map((checklist) => <div key={checklist.id} className="mt-3 border-t border-slate-100 pt-3"><div className="text-xs font-semibold text-slate-700">{checklist.title} · {checklist.completed_count?.completed || 0}/{checklist.completed_count?.total || 0}</div>{checklist.items?.map((item) => <button key={item.id} onClick={() => toggleItem(item)} className="mt-2 flex items-center gap-2 text-left text-xs text-slate-600">{item.is_completed ? <CheckSquare size={15} className="text-emerald-600" /> : <Square size={15} />}{item.title}</button>)}<form onSubmit={(event) => addItem(event, checklist.id)} className="mt-2 flex gap-2"><input value={itemTitle} onChange={(event) => setItemTitle(event.target.value)} placeholder="Add checklist item" className="h-8 min-w-0 flex-1 rounded border border-slate-200 px-2 text-xs" /><button className="text-xs font-semibold text-indigo-700">Add item</button></form></div>)}</div>
      <div className="mt-6 rounded-xl border border-slate-200 p-4"><h3 className="flex items-center gap-2 text-sm font-bold text-slate-800"><MessageSquare size={16} /> Discussion</h3><form onSubmit={addComment} className="mt-3 flex gap-2"><input value={comment} onChange={(event) => setComment(event.target.value)} placeholder="Write a comment" className="h-9 min-w-0 flex-1 rounded-lg border border-slate-200 px-3 text-xs" /><button className="rounded-lg bg-indigo-600 px-3 text-xs font-semibold text-white">Send</button></form><div className="mt-3 space-y-2">{comments.map((entry) => <article key={entry.id} className="rounded-lg bg-slate-50 p-3"><div className="text-[10px] font-semibold text-slate-600">{entry.author_name || 'Teammate'}</div><p className="mt-1 whitespace-pre-wrap text-xs text-slate-700">{entry.body}</p></article>)}</div></div>
      <div className="mt-6 grid gap-4 sm:grid-cols-2"><section className="rounded-xl border border-slate-200 p-4"><h3 className="flex items-center gap-2 text-sm font-bold text-slate-800"><GitBranch size={16} /> Dependency</h3><form onSubmit={addDependency} className="mt-3 flex gap-2"><select value={dependencyTarget} onChange={(event) => setDependencyTarget(event.target.value)} className="h-9 min-w-0 flex-1 rounded border border-slate-200 bg-white px-2 text-xs"><option value="">Select successor</option>{tasks.filter((task) => task.id !== selected.id).map((task) => <option key={task.id} value={task.id}>{task.task_code} · {task.title}</option>)}</select><button className="rounded-lg bg-slate-100 px-3 text-xs font-semibold">Link</button></form></section><section className="rounded-xl border border-slate-200 p-4"><h3 className="flex items-center gap-2 text-sm font-bold text-slate-800"><Timer size={16} /> Time tracking</h3><p className="mt-2 text-xs text-slate-500">Timer state is saved by the server.</p><div className="mt-3 flex flex-wrap gap-2">{['start', 'pause', 'resume', 'stop'].map((action) => <button key={action} onClick={() => timer(action)} className="rounded-lg bg-slate-100 px-3 py-2 text-xs font-semibold capitalize text-slate-700 hover:bg-indigo-50">{action}</button>)}</div></section></div>
      <div className="mt-5 flex items-center gap-2 text-xs text-slate-400"><Activity size={14} /> Updates and activity persist to the task history.</div></aside></div>}
  </section>
}

export default TaskWorkspace
