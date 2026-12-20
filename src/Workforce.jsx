import { useEffect, useMemo, useState } from 'react'
import { ArrowRight, Plus, RefreshCw, Search, Users } from 'lucide-react'
import api from './lib/api'

const pages = {
  employees: { title: 'Employees', endpoint: '/v1/employees/', columns: ['employee_id', 'first_name', 'last_name', 'job_title', 'employment_status', 'department_name'], fields: [['email', 'Registered user email'], ['job_title', 'Job title']] },
  departments: { title: 'Departments', endpoint: '/v1/departments/', columns: ['name', 'code', 'status', 'employee_count'], fields: [['name', 'Department name'], ['code', 'Code']] },
  teams: { title: 'Teams', endpoint: '/v1/teams/', columns: ['name', 'code', 'description', 'status', 'member_count'], fields: [['name', 'Team name'], ['code', 'Team code'], ['description', 'Description'], ['color', 'Color (hex)']] },
  schedules: { title: 'Work schedules', endpoint: '/v1/schedules/', columns: ['name', 'timezone', 'effective_from', 'status'], action: 'Configure schedule templates and assignment precedence from organization to employee.' },
  shifts: { title: 'Shifts', endpoint: '/v1/shifts/', columns: ['name', 'start_time', 'end_time', 'timezone', 'status'], action: 'Manage shifts and assign a shift to employees from the shift detail workflow.' },
  attendance: { title: 'Attendance', endpoint: '/v1/attendance/', columns: ['employee_name', 'work_date', 'check_in', 'check_out', 'worked_minutes', 'status'], action: 'Attendance records use organization permissions and are scoped to your employee access.' },
  leave: { title: 'Leave requests', endpoint: '/v1/leave/requests/', columns: ['employee_name', 'leave_type', 'start_date', 'end_date', 'status'], action: 'Employees can submit leave requests; HR can approve or reject pending requests.' },
  availability: { title: 'Availability', endpoint: '/v1/availability/', columns: ['employee', 'status', 'custom_message', 'starts_at', 'ends_at'], action: 'Set a time-bounded availability status for your profile.' },
  'org-chart': { title: 'Organization chart', endpoint: '/v1/employees/org-chart/', columns: [], action: 'Reporting lines in the active organization.' },
}

function label(value) { return value?.replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase()) }
function display(value) {
  if (value == null || value === '') return '—'
  if (typeof value === 'object') return value.name || value.email || value.id || JSON.stringify(value)
  if (typeof value === 'string' && value.length > 34) return `${value.slice(0, 32)}…`
  return String(value).replaceAll('_', ' ')
}
function errorText(error, fallback) {
  const data = error.response?.data || {}
  const details = data.errors || data.detail || data.message
  return typeof details === 'string' ? details : details ? Object.values(details).flat().join(' ') : fallback
}

export default function Workforce({ section = 'overview', user }) {
  const [rows, setRows] = useState([])
  const [search, setSearch] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [leaveTypes, setLeaveTypes] = useState([])
  const page = pages[section]
  const load = async () => {
    if (!page) return
    setBusy(true); setError('')
    try { const { data } = await api.get(page.endpoint); setRows(Array.isArray(data.data) ? data.data : data.data?.results || []) }
    catch (err) { setError(errorText(err, 'Could not load this workspace data.')) }
    finally { setBusy(false) }
  }
  useEffect(() => { load() }, [section])
  useEffect(() => {
    if (section === 'leave') api.get('/v1/leave/types/').then(({ data }) => setLeaveTypes(data.data || [])).catch(() => {})
  }, [section])
  const visible = useMemo(() => rows.filter((row) => JSON.stringify(row).toLowerCase().includes(search.toLowerCase())), [rows, search])
  if (section === 'overview') return <Overview user={user} />
  if (!page) return <section className="mx-auto max-w-[1060px] px-5 py-8 sm:px-12 sm:py-11 [&_h1]:my-2 [&_h1]:font-bold [&_h1]:tracking-tight [&_h1]:text-slate-800 [&_h1]:text-2xl [&_h2]:font-bold [&_h2]:text-slate-800 [&_h3]:font-bold [&_h3]:text-slate-800 [&_p]:text-slate-500"><h1>Page not found</h1></section>
  const columns = page.columns.filter((key) => visible.some((row) => key in row))
  return <section className="mx-auto max-w-[1060px] px-5 py-8 sm:px-12 sm:py-11">
    <div className="mb-7 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center"><div><div className="mt-9 text-[10px] font-bold tracking-[1.35px] text-slate-400">PEOPLE OPERATIONS</div><h1>{page.title}</h1><p className="mb-5 text-[13px] leading-relaxed text-slate-500">Manage workforce records for the active organization.</p></div><button className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-60" onClick={load} disabled={busy}><RefreshCw size={15} /> Refresh</button></div>
    {page.action && <div className="mb-4 rounded-lg border border-indigo-100 bg-indigo-50 px-4 py-3 text-xs text-indigo-700">{page.action}</div>}
    {page.fields && <button className="mb-3 inline-flex h-10 items-center gap-2 rounded-lg bg-indigo-600 px-4 text-xs font-bold text-white hover:bg-indigo-700" onClick={() => setShowForm(true)}><Plus size={16} /> Add {page.title.slice(0, -1).toLowerCase()}</button>}
    {section === 'attendance' && <div className="mb-3 inline-flex items-center gap-2"><button className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 text-xs font-bold text-white shadow-md shadow-indigo-200 transition hover:bg-indigo-700 disabled:cursor-wait disabled:opacity-60" onClick={async () => { try { await api.post('/v1/attendance/check-in/', {}); load() } catch (err) { setError(errorText(err, 'Unable to check in.')) } }}>Check in</button><button className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-60" onClick={async () => { try { await api.post('/v1/attendance/check-out/', {}); load() } catch (err) { setError(errorText(err, 'Unable to check out.')) } }}>Check out</button></div>}
    {(section === 'leave' || section === 'availability') && <button className="mb-3 inline-flex h-10 items-center gap-2 rounded-lg bg-indigo-600 px-4 text-xs font-bold text-white hover:bg-indigo-700" onClick={() => setShowForm(true)}><Plus size={16} /> {section === 'leave' ? 'Request leave' : 'Update availability'}</button>}
    {error && <div className="my-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs leading-relaxed text-rose-700">{error}</div>}
    {section === 'org-chart' && <div className="flex flex-col gap-3">{rows.length ? rows.map((node) => <ChartNode key={node.id} node={node} />) : <div className="flex min-h-48 flex-col items-center justify-center gap-2 text-xs text-slate-400 [&_strong]:text-xs [&_strong]:text-slate-600">No reporting hierarchy is available.</div>}</div>}
    {section !== 'org-chart' && <div className="overflow-hidden rounded-xl border border-slate-200 bg-white"><div className="flex min-h-14 items-center justify-between border-b border-slate-100 px-4 py-2"><div className="text-[11px] text-slate-400 [&_strong]:mr-1 [&_strong]:text-sm [&_strong]:text-slate-700"><strong>{rows.length}</strong> records</div><label className="flex h-9 w-56 items-center gap-2 rounded-lg border border-slate-200 px-2.5 text-slate-400 [&_input]:w-full [&_input]:border-0 [&_input]:text-[10px] [&_input]:outline-none"><Search size={15} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={`Search ${page.title.toLowerCase()}`} /></label></div>
      {busy ? <div className="flex min-h-48 flex-col items-center justify-center gap-2 text-xs text-slate-400 [&_strong]:text-xs [&_strong]:text-slate-600">Loading records…</div> : visible.length ? <div className="overflow-auto [&_table]:w-full [&_table]:border-collapse [&_table]:whitespace-nowrap [&_th]:bg-slate-50 [&_th]:px-4 [&_th]:py-3 [&_th]:text-left [&_th]:text-[9px] [&_th]:font-bold [&_th]:uppercase [&_th]:tracking-wide [&_th]:text-slate-400 [&_td]:border-t [&_td]:border-slate-100 [&_td]:px-4 [&_td]:py-3 [&_td]:text-[11px] [&_td]:text-slate-600"><table><thead><tr>{columns.map((column) => <th key={column}>{label(column)}</th>)}{section === 'leave' && <th>Review</th>}</tr></thead><tbody>{visible.map((row, index) => <tr key={row.id || index}>{columns.map((column) => <td key={column}>{display(row[column])}</td>)}{section === 'leave' && <td>{row.status === 'pending' && <span className="mb-3 inline-flex items-center gap-2"><button className="mr-1 rounded-md bg-emerald-50 px-2 py-1.5 text-[9px] font-bold text-emerald-700" onClick={async () => { try { await api.post(`/v1/leave/requests/${row.id}/decision/`, { decision: 'approved' }); load() } catch (err) { setError(err.response?.data?.detail || 'Unable to approve request.') } }}>Approve</button><button className="mr-1 rounded-md bg-rose-50 px-2 py-1.5 text-[9px] font-bold text-rose-700" onClick={async () => { try { await api.post(`/v1/leave/requests/${row.id}/decision/`, { decision: 'rejected' }); load() } catch (err) { setError(err.response?.data?.detail || 'Unable to reject request.') } }}>Reject</button></span>}</td>}</tr>)}</tbody></table></div> : <div className="flex min-h-48 flex-col items-center justify-center gap-2 text-xs text-slate-400 [&_strong]:text-xs [&_strong]:text-slate-600"><span className="mb-1 grid size-9 place-items-center rounded-lg bg-indigo-50 text-indigo-600"><Users size={18} /></span><strong>{rows.length ? 'No matching records' : `No ${page.title.toLowerCase()} yet`}</strong><span>Records you can access will appear here.</span></div>}
    </div>}
    {showForm && <QuickCreate page={page} section={section} leaveTypes={leaveTypes} onClose={() => setShowForm(false)} onCreated={() => { setShowForm(false); load() }} />}
  </section>
}

function ChartNode({ node }) {
  return <div className="pl-0 [&_.chart-branch]:ml-6 [&_.chart-branch]:mt-2 [&_.chart-branch]:border-l [&_.chart-branch]:border-slate-200 [&_.chart-branch]:pl-4"><article className="flex min-h-14 max-w-xl items-center gap-3 rounded-lg border border-slate-200 bg-white px-3 py-2.5 [&_div]:flex [&_div]:min-w-0 [&_div]:flex-1 [&_div]:flex-col [&_div]:gap-1 [&_strong]:text-[11px] [&_strong]:text-slate-700 [&_span:not(.avatar)]:text-[10px] [&_span:not(.avatar)]:text-slate-400 [&_small]:text-[9px] [&_small]:text-slate-400"><span className="grid size-8 shrink-0 place-items-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-700">{node.name?.[0] || '?'}</span><div><strong>{node.name}</strong><span>{node.job_title || 'Employee'}{node.department ? ` · ${node.department}` : ''}</span></div><small>{node.employee_id}</small></article>{node.children?.map((child) => <ChartNode key={child.id} node={child} />)}</div>
}

function QuickCreate({ page, section, leaveTypes, onClose, onCreated }) {
  const [values, setValues] = useState({})
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (event) => {
    event.preventDefault(); setBusy(true); setError('')
    try { await api.post(page.endpoint, Object.fromEntries(Object.entries(values).filter(([, value]) => value !== ''))); onCreated() }
    catch (err) { setError(errorText(err, 'Could not create this record.')) }
    finally { setBusy(false) }
  }
  const fields = section === 'leave' ? [['leave_type', 'Leave type', 'select'], ['start_date', 'Start date', 'date'], ['end_date', 'End date', 'date'], ['reason', 'Reason', 'text']] : section === 'availability' ? [['status', 'Status', 'select-status'], ['custom_message', 'Message', 'text'], ['ends_at', 'Ends at', 'datetime-local']] : page.fields
  return <div className="fixed inset-0 z-50 grid place-items-center bg-slate-900/50 p-5" onClick={onClose}><section className="relative w-full max-w-md rounded-xl bg-white p-7 shadow-2xl [&_.eyebrow]:mt-0 [&_h2]:my-2 [&_.muted]:mb-4" onClick={(event) => event.stopPropagation()}><button className="absolute right-4 top-3 border-0 bg-transparent text-2xl text-slate-400 hover:text-slate-700" onClick={onClose}>×</button><div className="mt-9 text-[10px] font-bold tracking-[1.35px] text-slate-400">NEW RECORD</div><h2>{section === 'leave' ? 'Request leave' : section === 'availability' ? 'Update availability' : `Add ${page.title.toLowerCase().replace(/s$/, '')}`}</h2><p className="mb-5 text-[13px] leading-relaxed text-slate-500">The API validates organization membership and permissions.</p>{error && <div className="my-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs leading-relaxed text-rose-700">{error}</div>}<form onSubmit={submit}>{fields.map(([name, title, type]) => <label className="mb-4 flex flex-col gap-2 text-xs font-semibold text-slate-700 [&_input]:h-11 [&_input]:rounded-lg [&_input]:border [&_input]:border-slate-200 [&_input]:bg-white [&_input]:px-3 [&_input]:text-slate-800 [&_input]:outline-none [&_input:focus]:border-indigo-500 [&_input:focus]:ring-4 [&_input:focus]:ring-indigo-100 [&_small]:text-rose-600" key={name}><span>{title}</span>{type === 'select' || type === 'select-status' ? <select required value={values[name] || ''} onChange={(event) => setValues({ ...values, [name]: event.target.value })}><option value="">Choose {title.toLowerCase()}</option>{(type === 'select' ? leaveTypes.map((item) => [item.id, item.name]) : ['available', 'busy', 'away', 'on_leave', 'offline'].map((item) => [item, label(item)])).map(([value, text]) => <option key={value} value={value}>{text}</option>)}</select> : <input type={type || 'text'} required={name !== 'description' && name !== 'ends_at'} value={values[name] || ''} onChange={(event) => setValues({ ...values, [name]: event.target.value })} />}</label>)}<button className="mt-4 inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 text-xs font-bold text-white shadow-md shadow-indigo-200 transition hover:bg-indigo-700 disabled:cursor-wait disabled:opacity-60" disabled={busy}>{busy ? 'Saving…' : 'Save'} <ArrowRight size={16} /></button></form></section></div>
}

function Overview({ user }) {
  const [counts, setCounts] = useState({})
  const [error, setError] = useState('')
  useEffect(() => {
    Promise.all(Object.entries(pages).map(async ([key, page]) => {
      try { const { data } = await api.get(page.endpoint); return [key, Array.isArray(data.data) ? data.data.length : data.data?.count || 0] }
      catch { return [key, null] }
    })).then((entries) => setCounts(Object.fromEntries(entries))).catch(() => setError('Could not load workforce overview.'))
  }, [])
  return <section className="mx-auto max-w-[1060px] px-5 py-8 sm:px-12 sm:py-11 [&_h1]:my-2 [&_h1]:font-bold [&_h1]:tracking-tight [&_h1]:text-slate-800 [&_h1]:text-2xl [&_h2]:font-bold [&_h2]:text-slate-800 [&_h3]:font-bold [&_h3]:text-slate-800 [&_p]:text-slate-500"><div className="mb-7 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center"><div><div className="mt-9 text-[10px] font-bold tracking-[1.35px] text-slate-400">WORKFORCE OVERVIEW</div><h1>Good to have you here, {user?.first_name || 'there'}.</h1><p className="mb-5 text-[13px] leading-relaxed text-slate-500">A live snapshot of people and operations in your organization.</p></div></div>{error && <div className="my-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs leading-relaxed text-rose-700">{error}</div>}<div className="stats-grid workforce-stats">{[['employees', 'Employees'], ['departments', 'Departments'], ['teams', 'Teams'], ['attendance', 'Attendance records'], ['leave', 'Leave requests'], ['availability', 'Availability updates']].map(([key, title]) => <article className="flex min-h-36 flex-col items-start rounded-xl border border-slate-200 bg-white p-5 [&_strong]:my-1 [&_strong]:text-xl [&_strong]:font-bold [&_span:last-child]:text-[10px] [&_span:last-child]:text-slate-400" key={key}><span className="mb-3 grid size-8 place-items-center rounded-lg bg-indigo-50 text-indigo-600"><Users size={17} /></span><div className="text-[9px] font-bold tracking-widest text-slate-400">{title.toUpperCase()}</div><strong>{counts[key] == null ? '—' : counts[key]}</strong><span>Current accessible records</span></article>)}</div><p className="mt-4 text-[10px] text-slate-400">Counts follow the active organization and your role’s access scope.</p></section>
}

