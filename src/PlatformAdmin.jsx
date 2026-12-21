import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Activity, Building2, Check, CircleDollarSign, CreditCard, Gauge, LayoutDashboard, Plus, RefreshCw, ShieldCheck } from 'lucide-react'
import api from './lib/api'
import { useAuth } from './context/AuthContext'

const rows = (data) => data?.results || data?.data || data || []
const message = (error) => error.response?.data?.detail || Object.values(error.response?.data || {}).flat().join(' ') || 'Request failed.'
const sections = [['dashboard', 'Dashboard', LayoutDashboard], ['organizations', 'Organizations', Building2], ['plans', 'Plans', CircleDollarSign], ['requests', 'Subscription requests', CreditCard], ['usage', 'Usage', Gauge]]

export function PlatformAdminLogin() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (event) => {
    event.preventDefault(); setBusy(true); setError('')
    try { await login({ email, password }); await api.get('/v1/platform-admin/dashboard/'); navigate('/platform-admin', { replace: true }) }
    catch (err) { setError(err.response?.status === 403 ? 'This account does not have a platform administration assignment.' : message(err)) }
    finally { setBusy(false) }
  }
  return <main className="grid min-h-screen place-items-center bg-slate-50 px-4"><section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7 shadow-xl"><div className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-xl bg-indigo-50 text-indigo-600"><ShieldCheck size={20} /></span><div><div className="text-[10px] font-bold uppercase tracking-widest text-indigo-600">Restricted console</div><h1 className="text-xl font-bold text-slate-900">Platform admin sign in</h1></div></div><p className="my-5 text-sm text-slate-500">Sign in with an account assigned a platform role. Organization ownership does not grant platform access.</p>{error && <div role="alert" className="mb-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">{error}</div>}<form onSubmit={submit} className="space-y-3"><label className="block text-xs font-semibold text-slate-600">Email<input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-normal" /></label><label className="block text-xs font-semibold text-slate-600">Password<input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-normal" /></label><button disabled={busy} className="h-10 w-full rounded-lg bg-indigo-600 text-xs font-bold text-white disabled:opacity-50">{busy ? 'Checking access…' : 'Sign in to platform admin'}</button></form></section></main>
}

export default function PlatformAdmin() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [section, setSection] = useState('dashboard')
  const [dashboard, setDashboard] = useState(null)
  const [organizations, setOrganizations] = useState([])
  const [plans, setPlans] = useState([])
  const [requests, setRequests] = useState([])
  const [usage, setUsage] = useState([])
  const [query, setQuery] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [showCreate, setShowCreate] = useState(false)
  const [newPlan, setNewPlan] = useState({ name: '', code: '', short_description: '', currency: 'USD', monthly_price: '', annual_price: '' })

  const load = useCallback(async () => {
    setBusy(true); setError('')
    try {
      const [d, o, p, r, u] = await Promise.all([
        api.get('/v1/platform-admin/dashboard/'), api.get('/v1/platform-admin/organizations/', { params: query ? { q: query } : {} }),
        api.get('/v1/platform-admin/plans/'), api.get('/v1/platform-admin/subscription-requests/'), api.get('/v1/platform-admin/usage/'),
      ])
      setDashboard(d.data); setOrganizations(rows(o.data)); setPlans(rows(p.data)); setRequests(rows(r.data)); setUsage(rows(u.data))
    } catch (err) { setError(err.response?.status === 403 ? 'Platform role permission is required for this administrative console.' : message(err)) }
    finally { setBusy(false) }
  }, [query])
  useEffect(() => { load() }, [load])

  const requestAction = async (item, action) => {
    try {
      let payload = {}
      if (action === 'activate') { const reason = window.prompt('Manual activation reason (no payment was processed):'); if (!reason?.trim()) return; payload = { reason } }
      if (action === 'reject') { const note = window.prompt('Reason for rejection:') || ''; payload = { note } }
      await api.post(`/v1/platform-admin/subscription-requests/${item.id}/${action}/`, payload)
      setNotice(action === 'activate' ? 'Subscription activated manually; this is not a payment confirmation.' : `Request ${action}d.`); await load()
    } catch (err) { setError(message(err)) }
  }
  const orgAction = async (organization, action) => { if (!window.confirm(`${action === 'suspend' ? 'Suspend' : 'Reactivate'} ${organization.name}?`)) return; try { await api.post(`/v1/platform-admin/organizations/${organization.id}/${action}/`); await load() } catch (err) { setError(message(err)) } }
  const planAction = async (plan, action) => { try { await api.post(`/v1/platform-admin/plans/${plan.id}/${action}/`); await load() } catch (err) { setError(message(err)) } }
  const createPlan = async (event) => { event.preventDefault(); const payload = { ...newPlan, monthly_price: newPlan.monthly_price || null, annual_price: newPlan.annual_price || null, status: 'draft', is_public: false, features: [], limits: [] }; try { await api.post('/v1/platform-admin/plans/', payload); setShowCreate(false); setNewPlan({ name: '', code: '', short_description: '', currency: 'USD', monthly_price: '', annual_price: '' }); setNotice('Draft plan created. Add limits and features before publishing.'); await load() } catch (err) { setError(message(err)) } }
  const signOut = async () => { await logout(); navigate('/platform-admin/login', { replace: true }) }

  return <div className="min-h-screen bg-slate-50 md:flex"><aside className="flex w-full flex-col border-b border-slate-200 bg-white p-4 md:fixed md:inset-y-0 md:left-0 md:w-64 md:border-b-0 md:border-r md:p-5"><div className="mb-5 flex items-center gap-3 border-b border-slate-100 pb-5"><span className="grid size-9 place-items-center rounded-xl bg-indigo-50 text-indigo-600"><ShieldCheck size={19} /></span><div><strong className="block text-sm text-slate-900">Platform admin</strong><span className="text-[10px] text-slate-400">SaaS operations</span></div></div><nav className="grid grid-cols-2 gap-1 sm:grid-cols-3 md:block md:space-y-1">{sections.map(([key, title, Icon]) => <button key={key} onClick={() => setSection(key)} className={`flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-xs font-semibold ${section === key ? 'bg-indigo-50 text-indigo-700' : 'text-slate-500 hover:bg-slate-50'}`}><Icon size={16} />{title}</button>)}</nav><div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4 md:mt-auto"><span className="truncate pr-2 text-[10px] text-slate-400">{user?.email}</span><button onClick={signOut} className="rounded-lg border border-slate-200 px-2 py-1.5 text-[10px] font-semibold text-slate-600">Sign out</button></div></aside><main className="min-w-0 flex-1 md:ml-64"><header className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-4 sm:px-8"><div><div className="text-[10px] uppercase tracking-widest text-slate-400">Platform administration</div><h1 className="text-lg font-bold capitalize text-slate-900">{section.replaceAll('_', ' ')}</h1></div><button onClick={load} disabled={busy} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600"><RefreshCw size={14} className={busy ? 'animate-spin' : ''} />Refresh</button></header><div className="mx-auto max-w-7xl p-4 sm:p-8">{error && <div role="alert" className="mb-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}{notice && <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">{notice}</div>}
    {section === 'dashboard' && dashboard && <><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><Stat title="Organizations" value={dashboard.organizations.total} icon={<Building2 size={17} />} /><Stat title="Active organizations" value={dashboard.organizations.active} icon={<Check size={17} />} /><Stat title="Active subscriptions" value={dashboard.subscriptions.active} icon={<CreditCard size={17} />} /><Stat title="Pending requests" value={dashboard.subscriptions.pending} icon={<Activity size={17} />} /></div><div className="mt-4 grid gap-4 lg:grid-cols-2"><Panel title="Subscription distribution">{dashboard.subscriptions.by_plan?.length ? dashboard.subscriptions.by_plan.map((row) => <div key={row.plan__code} className="flex items-center justify-between border-b border-slate-100 py-3 text-xs"><span className="font-medium text-slate-700">{row.plan__name}</span><strong>{row.total}</strong></div>) : <Empty>No active subscriptions yet.</Empty>}</Panel><Panel title="Commercial reporting"><p className="text-sm text-slate-600">{dashboard.commercial_note}</p><p className="mt-2 text-xs text-slate-400">No payment processing is connected.</p></Panel></div></>}
    {section === 'organizations' && <Panel title="Organization directory" action={<input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search organizations" className="h-9 rounded-lg border border-slate-200 px-3 text-xs" />}><Table headers={['Organization', 'Owner', 'Status', 'Plan', 'Employees', 'Projects', 'Storage', 'Action']}>{organizations.map((row) => <tr key={row.id}><td className="font-semibold text-slate-800">{row.name}</td><td>{row.owner_email}</td><td className="capitalize">{row.status}</td><td>{row.subscription || '—'}</td><td>{row.employees}</td><td>{row.projects}</td><td>{(row.storage_bytes / 1024 ** 3).toFixed(2)} GB</td><td><button onClick={() => orgAction(row, row.status === 'suspended' ? 'activate' : 'suspend')} className="text-indigo-600">{row.status === 'suspended' ? 'Reactivate' : 'Suspend'}</button></td></tr>)}</Table></Panel>}
    {section === 'plans' && <Panel title="Subscription plans" action={<button onClick={() => setShowCreate(true)} className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-bold text-white"><Plus size={14} /> Create plan</button>}><Table headers={['Plan', 'Code', 'Monthly', 'Annual', 'Status', 'Subscribers', 'Actions']}>{plans.map((plan) => <tr key={plan.id}><td className="font-semibold text-slate-800">{plan.name}</td><td>{plan.code}</td><td>{plan.monthly_price == null ? 'Contact' : `${plan.currency} ${plan.monthly_price}`}</td><td>{plan.annual_price == null ? 'Contact' : `${plan.currency} ${plan.annual_price}`}</td><td className="capitalize">{plan.status}</td><td>{plan.subscriber_count || 0}</td><td className="space-x-2">{plan.status === 'published' ? <button onClick={() => planAction(plan, 'unpublish')} className="text-amber-700">Unpublish</button> : plan.status !== 'archived' ? <button onClick={() => planAction(plan, 'publish')} className="text-indigo-600">Publish</button> : null}{plan.status !== 'archived' && <button onClick={() => planAction(plan, 'archive')} className="text-rose-600">Archive</button>}</td></tr>)}</Table></Panel>}
    {section === 'requests' && <Panel title="Manual subscription requests"><Table headers={['Organization', 'Plan', 'Type', 'Interval', 'Requested by', 'Status', 'Action']}>{requests.map((row) => <tr key={row.id}><td className="font-semibold text-slate-800">{row.organization_name}</td><td>{row.plan_name}</td><td className="capitalize">{row.request_type}</td><td className="capitalize">{row.interval}</td><td>{row.requested_by}</td><td className="capitalize">{row.status}</td><td className="space-x-2">{row.status === 'pending' && <><button onClick={() => requestAction(row, 'approve')} className="text-emerald-700">Approve</button><button onClick={() => requestAction(row, 'reject')} className="text-rose-600">Reject</button></>}{row.status === 'approved' && <button onClick={() => requestAction(row, 'activate')} className="font-bold text-indigo-700">Activate manually</button>}</td></tr>)}</Table></Panel>}
    {section === 'usage' && <Panel title="Organization resource consumption"><Table headers={['Organization', 'Employees', 'Projects', 'Storage']} >{usage.map((row) => <tr key={row.organization_id}><td className="font-semibold text-slate-800">{row.organization_name}</td><td>{row.employees}</td><td>{row.projects}</td><td>{(row.storage_bytes / 1024 ** 3).toFixed(2)} GB</td></tr>)}</Table></Panel>}
    </div></main>{showCreate && <Modal close={() => setShowCreate(false)}><form onSubmit={createPlan} className="space-y-3"><h2 className="text-lg font-bold text-slate-900">Create a draft plan</h2><Field label="Plan name" value={newPlan.name} onChange={(value) => setNewPlan({ ...newPlan, name: value })} required /><Field label="Unique code" value={newPlan.code} onChange={(value) => setNewPlan({ ...newPlan, code: value.toLowerCase().replace(/[^a-z0-9-]/g, '-') })} required /><Field label="Short description" value={newPlan.short_description} onChange={(value) => setNewPlan({ ...newPlan, short_description: value })} /><div className="grid grid-cols-3 gap-2"><Field label="Currency" value={newPlan.currency} onChange={(value) => setNewPlan({ ...newPlan, currency: value.toUpperCase().slice(0, 3) })} /><Field label="Monthly price" type="number" value={newPlan.monthly_price} onChange={(value) => setNewPlan({ ...newPlan, monthly_price: value })} /><Field label="Annual price" type="number" value={newPlan.annual_price} onChange={(value) => setNewPlan({ ...newPlan, annual_price: value })} /></div><p className="text-[10px] text-slate-500">This creates a draft. Configure limits and features through the plan API before publishing.</p><div className="flex justify-end gap-2"><button type="button" onClick={() => setShowCreate(false)} className="rounded-lg border border-slate-200 px-3 py-2 text-xs">Cancel</button><button className="rounded-lg bg-indigo-600 px-3 py-2 text-xs font-bold text-white">Create draft</button></div></form></Modal>}</div>
}

function Stat({ title, value, icon }) { return <article className="rounded-xl border border-slate-200 bg-white p-4"><div className="flex justify-between text-xs text-slate-500"><span>{title}</span><span className="text-indigo-600">{icon}</span></div><strong className="mt-2 block text-2xl text-slate-900">{value}</strong></article> }
function Panel({ title, children, action }) { return <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"><header className="mb-4 flex flex-wrap items-center justify-between gap-3"><h2 className="text-sm font-bold text-slate-800">{title}</h2>{action}</header>{children}</section> }
function Empty({ children }) { return <p className="rounded-lg border border-dashed border-slate-200 bg-slate-50 p-5 text-center text-xs text-slate-500">{children}</p> }
function Table({ headers, children }) { return <div className="overflow-x-auto"><table className="w-full min-w-[700px] text-left text-xs"><thead className="text-[10px] uppercase tracking-wide text-slate-400"><tr>{headers.map((header) => <th key={header} className="pb-2 pr-3">{header}</th>)}</tr></thead><tbody className="divide-y divide-slate-100 text-slate-600">{children}</tbody></table></div> }
function Modal({ children, close }) { return <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/40 p-4" onMouseDown={close}><section className="w-full max-w-lg rounded-2xl bg-white p-5 shadow-2xl" onMouseDown={(event) => event.stopPropagation()}>{children}</section></div> }
function Field({ label, value, onChange, required = false, type = 'text' }) { return <label className="block text-xs font-semibold text-slate-600">{label}<input type={type} value={value} onChange={(e) => onChange(e.target.value)} required={required} className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-normal" /></label> }
