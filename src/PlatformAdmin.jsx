import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import {
  Archive,
  ArrowLeft,
  Ban,
  Building2,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  Clock3,
  CreditCard,
  Eye,
  EyeOff,
  FolderKanban,
  Gauge,
  HardDrive,
  Layers,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  Package,
  Plus,
  RefreshCw,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
  TriangleAlert,
  UploadCloud,
  Users,
  X,
  Zap,
} from 'lucide-react'
import api from './lib/api'
import { useAuth } from './context/AuthContext'
import {
  Alert,
  Avatar,
  Badge,
  Button,
  ConfirmDialog,
  EmptyState,
  Field,
  IconButton,
  LoadingCircle,
  Modal,
  PageHeader,
  SearchInput,
  StatCard,
  StatusBadge,
  ThemeToggle,
  toast,
  useTheme,
} from './components/ui'
import {
  cls,
  compact,
  errorMessage,
  formatBytes,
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

const SECTIONS = [
  { group: 'OVERVIEW', key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, description: 'Platform overview' },
  { group: 'PLATFORM MANAGEMENT', key: 'organizations', label: 'Organizations', icon: Building2, description: 'Accounts and access' },
  { group: 'PLATFORM MANAGEMENT', key: 'users', label: 'User Management', icon: Users, description: 'Platform accounts' },
  { group: 'PLATFORM MANAGEMENT', key: 'staff', label: 'Admin Staff & Roles', icon: ShieldCheck, description: 'Platform access assignments' },
  { group: 'SAAS & BILLING', key: 'plans', label: 'Subscription Plans', icon: Package, description: 'Catalog and pricing' },
  { group: 'SAAS & BILLING', key: 'subscriptions', label: 'Subscriptions', icon: CreditCard, description: 'Subscription records' },
  { group: 'SAAS & BILLING', key: 'billing', label: 'Billing & Invoices', icon: CreditCard, description: 'Invoice records' },
  { group: 'MONITORING & ANALYTICS', key: 'analytics', label: 'Platform Analytics', icon: Layers, description: 'Platform trends' },
  { group: 'MONITORING & ANALYTICS', key: 'usage', label: 'Usage & Storage', icon: Gauge, description: 'Resource oversight' },
  { group: 'MONITORING & ANALYTICS', key: 'system-health', label: 'System Health', icon: CircleCheck, description: 'Verified service checks' },
  { group: 'CUSTOMER OPERATIONS', key: 'support', label: 'Support & Tickets', icon: Send, description: 'Support requests' },
  { group: 'CUSTOMER OPERATIONS', key: 'announcements', label: 'Announcements', icon: Sparkles, description: 'Organization communications' },
  { group: 'CUSTOMER OPERATIONS', key: 'integrations', label: 'Integrations', icon: Zap, description: 'Configured providers' },
  { group: 'SECURITY & CONFIGURATION', key: 'security', label: 'Security Monitoring', icon: Lock, description: 'Recorded security events' },
  { group: 'SECURITY & CONFIGURATION', key: 'audit-logs', label: 'Audit Logs', icon: Layers, description: 'Platform actions' },
  { group: 'SECURITY & CONFIGURATION', key: 'settings', label: 'Platform Settings', icon: ShieldCheck, description: 'Global settings' },
  { group: 'SECURITY & CONFIGURATION', key: 'maintenance', label: 'Maintenance & Backups', icon: RotateCcw, description: 'Operations status' },
  { group: 'ACCOUNT', key: 'profile', label: 'My Profile', icon: Users, description: 'Super Admin profile' },
]

const ORG_TONES = { active: 'green', suspended: 'rose', deactivated: 'slate' }
const REQUEST_STATUS_TONES = { pending: 'amber', approved: 'sky', rejected: 'rose', cancelled: 'slate' }
const PLAN_TONES = { draft: 'slate', published: 'green', archived: 'slate' }
const REQUEST_TYPE_TONES = { selection: 'indigo', upgrade: 'blue', downgrade: 'amber' }

const ORG_STATUSES = [
  ['', 'All statuses'],
  ['active', 'Active'],
  ['suspended', 'Suspended'],
  ['deactivated', 'Deactivated'],
]

const REQUEST_STATUSES = [
  ['', 'All statuses'],
  ['pending', 'Pending'],
  ['approved', 'Approved'],
  ['rejected', 'Rejected'],
  ['cancelled', 'Cancelled'],
]

const RESOURCE_LABELS = {
  employees: 'Team members',
  projects: 'Projects',
  storage_bytes: 'Storage',
  upload_size_bytes: 'Max upload size',
}

const PAGE_SIZE = 25

function PlatformUsers({ canCreate }) {
  const [rows, setRows] = useState([])
  const [count, setCount] = useState(0)
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [form, setForm] = useState({ first_name: '', last_name: '', email: '', organization_name: '' })
  const [createOpen, setCreateOpen] = useState(false)
  const [viewing, setViewing] = useState(null)
  const [creating, setCreating] = useState(false)
  const [success, setSuccess] = useState('')
  const load = () => {
    setLoading(true)
    api.get('/v1/platform-admin/users/', { params: { q: query, status } }).then(({ data }) => {
      const result = data?.results || []
      setRows(result); setCount(data?.count ?? result.length); setError('')
    }).catch(err => setError(adminError(err, 'Could not load platform accounts.'))).finally(() => setLoading(false))
  }
  useEffect(() => { load() }, [query, status])
  const userAction = async (row, action) => {
    if (['deactivate','suspend'].includes(action) && !window.confirm(`${humanize(action)} ${row.email}?`)) return
    setError('')
    try { await api.post(`/v1/platform-admin/users/${row.id}/${action}/`); toast.success(`User ${humanize(action).toLowerCase()} completed.`); load() }
    catch (err) { setError(adminError(err, 'Could not update this account.')) }
  }
  const create = async (event) => {
    event.preventDefault(); setCreating(true); setError(''); setSuccess('')
    try {
      await api.post('/v1/platform-admin/users/', form)
      setForm({ first_name: '', last_name: '', email: '', organization_name: '' })
      setCreateOpen(false)
      setSuccess('Business owner and organization created. Temporary sign-in details were emailed to the owner.')
      load()
    } catch (err) { setError(adminError(err, 'Could not create this account.')) }
    finally { setCreating(false) }
  }
  return <>
    <PageHeader
      eyebrow="Platform administration"
      title="User accounts"
      description="Review global Collab accounts. A user can belong to more than one organization."
      actions={
        canCreate ? (
          <Button icon={Plus} onClick={() => setCreateOpen(true)}>
            Create business owner
          </Button>
        ) : null
      }
    />
    {error ? <Alert tone="error" className="mb-4">{error}</Alert> : null}
    {success ? <Alert tone="success" className="mb-4">{success}</Alert> : null}
    <AdminPanel title="All platform users" description={`${formatNumber(count)} global accounts`} icon={Users} action={<div className="flex flex-col gap-2 sm:flex-row"><SearchInput value={query} onChange={setQuery} placeholder="Search name, email, or ID" ariaLabel="Search platform users"/><select className="select" value={status} onChange={e=>setStatus(e.target.value)} aria-label="Filter user status"><option value="">All statuses</option><option value="active">Active</option><option value="suspended">Suspended</option><option value="deactivated">Deactivated</option></select></div>}>
      {loading ? (
        <ListLoading label="Loading platform users…" />
      ) : !rows.length ? (
        <EmptyState icon={Users} title="No accounts found" description="No user accounts match this search." />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] text-left text-sm">
            <thead>
              <tr className="border-b border-border text-xs uppercase tracking-wide text-muted">
                <th className="px-3 py-3">User</th>
                <th className="px-3 py-3">Account type</th>
                <th className="px-3 py-3">Organization</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3">Created</th>
                <th className="px-3 py-3">Last login</th>
                <th className="px-3 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr
                  key={row.id}
                  className="cursor-pointer border-b border-border/70 transition-colors hover:bg-surface-2/60"
                  onClick={() => setViewing(row)}
                >
                  <td className="px-3 py-3">
                    <div className="font-semibold text-heading">{platformUserName(row)}</div>
                    <div className="text-xs text-muted">{row.email}</div>
                  </td>
                  <td className="px-3 py-3">{row.account_type || (row.is_superuser ? 'Super Admin' : 'User')}</td>
                  <td className="px-3 py-3">{row.organizations?.join(', ') || '—'}</td>
                  <td className="px-3 py-3">
                    <StatusBadge status={platformUserStatus(row)} />
                  </td>
                  <td className="px-3 py-3 text-muted">{formatDateTime(row.date_joined)}</td>
                  <td className="px-3 py-3 text-muted">{row.last_login ? formatDateTime(row.last_login) : 'Never'}</td>
                  <td className="px-3 py-3" onClick={(event) => event.stopPropagation()}>
                    <div className="flex flex-wrap justify-end gap-1.5">
                      <Button size="sm" variant="soft" onClick={() => userAction(row, 'reset-password')}>
                        Reset
                      </Button>
                      <Button size="sm" variant="secondary" onClick={() => userAction(row, 'revoke-sessions')}>
                        Revoke sessions
                      </Button>
                      {!row.is_superuser ? (
                        <Button
                          size="sm"
                          variant={row.is_active ? 'danger' : 'primary'}
                          onClick={() => userAction(row, row.is_active ? 'deactivate' : 'activate')}
                        >
                          {row.is_active ? 'Deactivate' : 'Activate'}
                        </Button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </AdminPanel>
    <Modal
      open={Boolean(viewing)}
      onClose={() => setViewing(null)}
      title={viewing ? platformUserName(viewing) : 'User details'}
      description={viewing?.email || ''}
      size="md"
      footer={
        <Button variant="secondary" onClick={() => setViewing(null)}>
          Close
        </Button>
      }
    >
      {viewing ? (
        <dl className="space-y-3.5">
          <DetailRow label="Full name">{platformUserName(viewing)}</DetailRow>
          <DetailRow label="Email">
            <span className="break-all">{viewing.email || '—'}</span>
          </DetailRow>
          <DetailRow label="Account type">
            {viewing.account_type || (viewing.is_superuser ? 'Super Admin' : 'User')}
          </DetailRow>
          <DetailRow label="Organizations">{viewing.organizations?.join(', ') || '—'}</DetailRow>
          <DetailRow label="Status">
            <StatusBadge status={platformUserStatus(viewing)} />
          </DetailRow>
          <DetailRow label="Superuser">{viewing.is_superuser ? 'Yes' : 'No'}</DetailRow>
          <DetailRow label="Created">
            <span className="tabular-nums">{formatDateTime(viewing.date_joined)}</span>
          </DetailRow>
          <DetailRow label="Last login">
            <span className="tabular-nums">{viewing.last_login ? formatDateTime(viewing.last_login) : 'Never'}</span>
          </DetailRow>
          {viewing.id != null ? <DetailRow label="User ID">{String(viewing.id)}</DetailRow> : null}
        </dl>
      ) : null}
    </Modal>
    <Modal
      open={createOpen}
      onClose={creating ? undefined : () => setCreateOpen(false)}
      title="Create a business owner"
      description="Create the owner account and its organization together. A secure temporary password is emailed and must be changed at first sign in."
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={() => setCreateOpen(false)} disabled={creating}>
            Cancel
          </Button>
          <Button type="submit" form="create-owner-form" icon={Plus} loading={creating}>
            Create account
          </Button>
        </>
      }
    >
      <form id="create-owner-form" onSubmit={create} className="grid gap-4 sm:grid-cols-2">
        <Field label="First name" htmlFor="owner-first-name" required>
          <input id="owner-first-name" className="input w-full" required maxLength={150} value={form.first_name} onChange={e => setForm({ ...form, first_name: e.target.value })} />
        </Field>
        <Field label="Last name" htmlFor="owner-last-name" required>
          <input id="owner-last-name" className="input w-full" required maxLength={150} value={form.last_name} onChange={e => setForm({ ...form, last_name: e.target.value })} />
        </Field>
        <Field label="Email address" htmlFor="owner-email" required className="sm:col-span-2">
          <input id="owner-email" className="input w-full" required type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} />
        </Field>
        <Field label="Organization name" htmlFor="owner-org" required className="sm:col-span-2">
          <input id="owner-org" className="input w-full" required maxLength={160} value={form.organization_name} onChange={e => setForm({ ...form, organization_name: e.target.value })} />
        </Field>
      </form>
    </Modal>
  </>
}

function PlatformRemoteTable({ title, description, endpoint, columns }) {
  const [rows, setRows] = useState([])
  const [count, setCount] = useState(0)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [viewing, setViewing] = useState(null)
  useEffect(() => {
    let live = true
    setLoading(true)
    api.get(endpoint, { params: { page, page_size: PAGE_SIZE } }).then(({ data }) => {
      if (!live) return
      setRows(data?.results || []); setCount(data?.count || 0); setError('')
    }).catch(err => { if (live) setError(adminError(err, `Could not load ${title.toLowerCase()}.`)) }).finally(() => { if (live) setLoading(false) })
    return () => { live = false }
  }, [endpoint, page, title])
  return <>
    <PageHeader eyebrow="Platform administration" title={title} description={description}/>
    {error ? <Alert tone="error" className="mb-4">{error}</Alert> : null}
    <AdminPanel title={title} description={`${formatNumber(count)} records`} icon={Layers}>
      {loading ? (
        <ListLoading label={`Loading ${title.toLowerCase()}…`} />
      ) : !rows.length ? (
        <EmptyState
          icon={Layers}
          title={`No ${title.toLowerCase()} yet`}
          description="There are no matching records in the platform database."
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead>
              <tr className="border-b border-border text-xs uppercase tracking-wide text-muted">
                {columns.map(([key, label]) => (
                  <th className="px-3 py-3" key={key}>
                    {label}
                  </th>
                ))}
                <th className="px-3 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, index) => (
                <tr
                  key={row.id || index}
                  className="cursor-pointer border-b border-border/70 transition-colors hover:bg-surface-2/60"
                  onClick={() => setViewing(row)}
                >
                  {columns.map(([key]) => (
                    <td key={key} className="px-3 py-3 text-body">
                      {remoteCellValue(row, key)}
                    </td>
                  ))}
                  <td className="px-3 py-3 text-right" onClick={(event) => event.stopPropagation()}>
                    <Button size="sm" variant="soft" icon={Eye} onClick={() => setViewing(row)}>
                      View
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {count > PAGE_SIZE ? (
        <div className="mt-4 flex items-center justify-between border-t border-border pt-3">
          <span className="text-xs text-muted">
            Page {page} · {formatNumber(count)} records
          </span>
          <div className="flex gap-2">
            <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>
              Previous
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={page * PAGE_SIZE >= count}
              onClick={() => setPage((value) => value + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      ) : null}
    </AdminPanel>
    <Modal
      open={Boolean(viewing)}
      onClose={() => setViewing(null)}
      title={`${title} details`}
      description="Full details for the selected record."
      size="md"
      footer={
        <Button variant="secondary" onClick={() => setViewing(null)}>
          Close
        </Button>
      }
    >
      {viewing ? (
        <dl className="space-y-3.5">
          {columns.map(([key, label]) => (
            <DetailRow key={key} label={label}>
              {remoteCellValue(viewing, key)}
            </DetailRow>
          ))}
          {Object.keys(viewing)
            .filter((key) => !columns.some(([columnKey]) => columnKey === key))
            .map((key) => (
              <DetailRow key={key} label={humanize(key)}>
                {remoteCellValue(viewing, key)}
              </DetailRow>
            ))}
        </dl>
      ) : null}
    </Modal>
  </>
}

function PlatformHealthPage() {
  const [health, setHealth] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => { api.get('/v1/platform-admin/health/').then(({data}) => setHealth(data)).catch(err => setError(adminError(err, 'Health checks could not be loaded.'))) }, [])
  return <><PageHeader eyebrow="Platform administration" title="System health" description="Service states come from live database, Redis, and file-storage checks. Unconfigured monitors are identified explicitly."/>{error ? <Alert tone="error">{error}</Alert> : null}<AdminPanel title="Verified infrastructure checks" description={health?.checked_at ? `Checked ${formatDateTime(health.checked_at)}` : 'Checking services…'} icon={CircleCheck}>{!health ? <ListLoading label="Checking services…" /> : <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{Object.entries(health.checks || {}).map(([name,check]) => <div key={name} className="rounded-xl border border-border p-4"><div className="font-semibold text-heading">{humanize(name)}</div><div className="mt-2"><StatusBadge status={check.status}/></div>{check.detail ? <p className="mt-2 text-xs leading-5 text-muted">{check.detail}</p> : null}</div>)}</div>}</AdminPanel></>
}

function PlatformAnnouncementPage() {
  const [rows, setRows] = useState([])
  const [organizations, setOrganizations] = useState([])
  const [organizationsLoaded, setOrganizationsLoaded] = useState(false)
  const [organizationsLoading, setOrganizationsLoading] = useState(false)
  const [form, setForm] = useState({title:'',body:'',target:'all',target_plan_code:'',organization_ids:[],scheduled_at:''})
  const [loading,setLoading]=useState(true)
  const [busy,setBusy]=useState(false)
  const [createOpen,setCreateOpen]=useState(false)
  const [error,setError]=useState('')
  const load=()=>{setLoading(true);api.get('/v1/platform-admin/announcements/').then(({data})=>setRows(data?.results||[])).catch(err=>setError(adminError(err,'Could not load announcements.'))).finally(()=>setLoading(false))}
  useEffect(()=>{load()},[])
  useEffect(()=>{
    if(!createOpen || form.target!=='selected' || organizationsLoaded) return undefined
    let live=true
    setOrganizationsLoading(true)
    api.get('/v1/platform-admin/organizations/',{params:{page_size:100}})
      .then(({data})=>{ if(live){ setOrganizations(data?.results||[]); setOrganizationsLoaded(true) } })
      .catch(()=>{})
      .finally(()=>{ if(live) setOrganizationsLoading(false) })
    return ()=>{ live=false }
  },[createOpen, form.target, organizationsLoaded])
  const create=async event=>{event.preventDefault();setBusy(true);setError('');try{const payload={...form,publish:true,scheduled_at:form.scheduled_at?new Date(form.scheduled_at).toISOString():null};await api.post('/v1/platform-admin/announcements/',payload);setForm({title:'',body:'',target:'all',target_plan_code:'',organization_ids:[],scheduled_at:''});setCreateOpen(false);toast.success(payload.scheduled_at?'Announcement scheduled. Schedule the publish-due command to deliver it automatically.':'Announcement published through organization notifications.');load()}catch(err){setError(adminError(err,'Could not save announcement.'))}finally{setBusy(false)}}
  return <><PageHeader eyebrow="Platform administration" title="Announcements" description="Publish or schedule notices through organization notifications." actions={<Button icon={Plus} onClick={()=>setCreateOpen(true)}>Create announcement</Button>}/>{error?<Alert tone="error" className="mb-4">{error}</Alert>:null}<AdminPanel title="Announcements" description="Delivery and read counts use actual notification records." icon={Layers}>{loading?<ListLoading label="Loading announcements…"/>:rows.length?<ul className="divide-y divide-border">{rows.map(row=><li key={row.id} className="py-3"><div className="flex flex-wrap items-center justify-between gap-2"><strong className="text-heading">{row.title}</strong><StatusBadge status={row.status}/></div><p className="mt-1 text-sm text-body">{row.body}</p><p className="mt-2 text-xs text-muted">Delivered {formatNumber(row.delivered)} · Read {formatNumber(row.read)} · {row.target==='all'?'All organizations':row.target==='plan'?`Plan: ${row.target_plan_code}`:`${row.organizations?.length||0} selected organizations`}</p></li>)}</ul>:<EmptyState icon={Sparkles} title="No announcements" description="Announcements will appear here."/>}</AdminPanel>
    <Modal
      open={createOpen}
      onClose={busy ? undefined : () => setCreateOpen(false)}
      title="Create announcement"
      description="Target all organizations, one plan, or selected organizations."
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={() => setCreateOpen(false)} disabled={busy}>
            Cancel
          </Button>
          <Button type="submit" form="create-announcement-form" icon={Send} loading={busy}>
            {form.scheduled_at ? 'Schedule' : 'Publish'}
          </Button>
        </>
      }
    >
      <form id="create-announcement-form" onSubmit={create} className="space-y-4">
        <Field label="Title" htmlFor="announcement-title" required>
          <input id="announcement-title" className="input w-full" required maxLength={180} value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} />
        </Field>
        <Field label="Message" htmlFor="announcement-body" required>
          <textarea id="announcement-body" className="textarea w-full" required rows={4} value={form.body} onChange={e => setForm({ ...form, body: e.target.value })} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Audience" htmlFor="announcement-target">
            <select id="announcement-target" className="select w-full" value={form.target} onChange={e => setForm({ ...form, target: e.target.value })}>
              <option value="all">All active organizations</option>
              <option value="plan">Subscription plan</option>
              <option value="selected">Selected organizations</option>
            </select>
          </Field>
          {form.target === 'plan' ? (
            <Field label="Plan code" htmlFor="announcement-plan" required>
              <input id="announcement-plan" className="input w-full" required value={form.target_plan_code} onChange={e => setForm({ ...form, target_plan_code: e.target.value })} />
            </Field>
          ) : null}
          {form.target === 'selected' ? (
            <Field label="Organizations" htmlFor="announcement-orgs" required className="sm:col-span-2">
              <select
                id="announcement-orgs"
                multiple
                className="select min-h-32 w-full"
                value={form.organization_ids}
                onChange={e => setForm({ ...form, organization_ids: Array.from(e.target.selectedOptions, option => option.value) })}
              >
                {organizationsLoading ? <option value="" disabled>Loading organizations…</option> : organizations.map(org => <option key={org.id} value={org.id}>{org.name}</option>)}
              </select>
            </Field>
          ) : null}
          <Field label="Schedule (optional)" htmlFor="announcement-schedule">
            <input id="announcement-schedule" className="input w-full" type="datetime-local" value={form.scheduled_at} onChange={e => setForm({ ...form, scheduled_at: e.target.value })} />
          </Field>
        </div>
      </form>
    </Modal>
  </>
}

function PlatformSupportPage() {
  const [rows,setRows]=useState([])
  const [loading,setLoading]=useState(true)
  const [error,setError]=useState('')
  const [drafts,setDrafts]=useState({})
  const [busy,setBusy]=useState('')
  const load=()=>{setLoading(true);api.get('/v1/platform-admin/support/tickets/').then(({data})=>setRows(data?.results||[])).catch(err=>setError(adminError(err,'Could not load support tickets.'))).finally(()=>setLoading(false))}
  useEffect(()=>{load()},[])
  const patch=async(id,payload)=>{setBusy(id);setError('');try{await api.patch(`/v1/platform-admin/support/tickets/${id}/`,payload);load()}catch(err){setError(adminError(err,'Could not update ticket.'))}finally{setBusy('')}}
  const reply=async(ticket,isInternal)=>{const body=drafts[ticket.id]?.body||'';if(!body.trim())return;setBusy(ticket.id);setError('');try{await api.post(`/v1/platform-admin/support/tickets/${ticket.id}/`,{body,is_internal:isInternal});setDrafts({...drafts,[ticket.id]:{...drafts[ticket.id],body:''}});load()}catch(err){setError(adminError(err,'Could not add message.'))}finally{setBusy('')}}
  return <><PageHeader eyebrow="Customer operations" title="Support & tickets" description="Review real support records, update their status and priority, and send replies or internal notes."/>{error?<Alert tone="error" className="mb-4">{error}</Alert>:null}{loading?<ListLoading label="Loading support tickets…"/>:rows.length?<div className="space-y-3">{rows.map(ticket=><AdminPanel key={ticket.id} title={ticket.subject} description={`${ticket.organization_name} · ${ticket.submitted_by} · ${formatDateTime(ticket.created_at)}`} icon={Send}><p className="whitespace-pre-wrap text-sm leading-6 text-body">{ticket.description}</p><div className="mt-4 grid gap-3 sm:grid-cols-2"><Field label="Status"><select className="select w-full" value={ticket.status} disabled={busy===ticket.id} onChange={e=>patch(ticket.id,{status:e.target.value})}>{[['open','Open'],['in_progress','In progress'],['waiting_customer','Waiting for customer'],['escalated','Escalated'],['resolved','Resolved'],['closed','Closed']].map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></Field><Field label="Priority"><select className="select w-full" value={ticket.priority} disabled={busy===ticket.id} onChange={e=>patch(ticket.id,{priority:e.target.value})}>{['low','medium','high','urgent'].map(value=><option key={value} value={value}>{humanize(value)}</option>)}</select></Field></div>{ticket.messages?.length?<div className="mt-4 space-y-2 border-t border-border pt-3">{ticket.messages.map(message=><div key={message.id} className="rounded-lg bg-surface-2 p-3"><div className="flex justify-between text-xs text-muted"><span>{message.author}{message.is_internal?' · Internal note':''}</span><span>{formatDateTime(message.created_at)}</span></div><p className="mt-1 whitespace-pre-wrap text-sm text-body">{message.body}</p></div>)}</div>:null}<div className="mt-4 border-t border-border pt-3"><textarea className="textarea w-full" rows={3} placeholder="Reply or internal note" value={drafts[ticket.id]?.body||''} onChange={e=>setDrafts({...drafts,[ticket.id]:{...drafts[ticket.id],body:e.target.value}})}/><div className="mt-2 flex justify-end gap-2"><Button size="sm" variant="secondary" disabled={busy===ticket.id} onClick={()=>reply(ticket,true)}>Internal note</Button><Button size="sm" icon={Send} loading={busy===ticket.id} onClick={()=>reply(ticket,false)}>Send reply</Button></div></div></AdminPanel>)}</div>:<EmptyState icon={Send} title="No support tickets" description="Tickets submitted by organizations will appear here."/>}</>
}

function PlatformUnavailablePage({ title, description, detail }) {
  return <><PageHeader eyebrow="Platform administration" title={title} description={description}/><Alert tone="info">{detail}</Alert></>
}

const PLAN_BAR_TONES = [
  'bg-indigo-500',
  'bg-blue-500',
  'bg-violet-500',
  'bg-teal-500',
  'bg-amber-500',
  'bg-rose-500',
]

const LOGIN_FEATURES = [
  {
    icon: Building2,
    title: 'Organization oversight',
    text: 'Search accounts, review owners and plans, and suspend or reactivate access.',
  },
  {
    icon: Package,
    title: 'Plan catalog control',
    text: 'Create draft plans, set pricing, and publish or archive offerings.',
  },
  {
    icon: CreditCard,
    title: 'Manual subscription approvals',
    text: 'Approve, reject, and activate paid plan requests with a clear audit trail.',
  },
  {
    icon: Gauge,
    title: 'Usage visibility',
    text: 'Compare employee, project, and storage consumption across every organization.',
  },
]

const EMPTY_PLAN_FORM = {
  name: '',
  code: '',
  short_description: '',
  description: '',
  currency: 'USD',
  monthly_price: '',
  annual_price: '',
  trial_days: '0',
  display_order: '0',
  is_featured: false,
}

const PLAN_ACTION_LABELS = { publish: 'published', unpublish: 'unpublished', archive: 'archived' }
const REQUEST_ACTION_LABELS = { approve: 'approved', reject: 'rejected', activate: 'activated' }

function adminError(error, fallback = 'Request failed. Please try again.') {
  if (error?.response?.status === 403) {
    const detail = error.response?.data?.detail
    if (typeof detail === 'string' && detail.trim()) return detail
    return 'Your platform role does not include permission for this action.'
  }
  return errorMessage(error, fallback)
}

function slugify(value) {
  return String(value || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
}

function toDateTimeLocal(date = new Date()) {
  const pad = (value) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function resourceLabel(code) {
  return RESOURCE_LABELS[code] || humanize(code, 'Resource')
}

function resourceValue(value, unit) {
  const number = Number(value)
  if (!Number.isFinite(number)) return '—'
  return unit === 'bytes' ? formatBytes(number) : formatNumber(number)
}

function planPriceLabel(value, currency, emptyLabel = 'Custom') {
  if (value == null || value === '') return emptyLabel
  const number = Number(value)
  if (!Number.isFinite(number)) return String(value)
  if (number === 0) return 'Free'
  return formatMoney(number, currency || 'USD')
}

function requestModalCopy(dialog) {
  const { request, action } = dialog
  if (action === 'approve') {
    return {
      title: `Approve ${request.plan_name} for ${request.organization_name}?`,
      description: 'Approving marks the request as approved. The plan is not active until you activate it manually.',
    }
  }
  if (action === 'reject') {
    return {
      title: `Reject the request from ${request.organization_name}?`,
      description: 'The organization will see this request as rejected. They can submit a new request afterwards.',
    }
  }
  return {
    title: `Activate ${request.plan_name} for ${request.organization_name}`,
    description: 'Manual activation applies the plan immediately and replaces the current active subscription.',
  }
}

/* ------------------------------------------------------------------ */
/* Presentational building blocks                                      */
/* ------------------------------------------------------------------ */

function AdminPanel({ title, description, icon: Icon, action, children, className = '', bodyClassName = '' }) {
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
            <h2 className="card-title">{title}</h2>
            {description ? <p className="mt-1 text-xs leading-5 text-muted">{description}</p> : null}
          </div>
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </div>
      <div className={cls('min-w-0 flex-1', bodyClassName)}>{children}</div>
    </section>
  )
}

function DetailRow({ label, children }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 text-sm">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="min-w-0 text-right font-medium text-heading">{children}</dd>
    </div>
  )
}

function platformUserName(row) {
  return [row?.first_name, row?.last_name].filter(Boolean).join(' ') || 'Unnamed user'
}

function platformUserStatus(row) {
  return row?.account_status === 'suspended' ? 'suspended' : row?.is_active ? 'active' : 'deactivated'
}

function remoteCellValue(row, key) {
  if (key === 'created_at' || key.endsWith('_at')) return row?.[key] ? formatDateTime(row[key]) : '—'
  if (key === 'total') return `${row?.currency || ''} ${row?.[key] ?? '—'}`.trim()
  const value = row?.[key]
  if (value == null || value === '') return '—'
  if (typeof value === 'boolean') return value ? 'Yes' : 'No'
  if (typeof value === 'object') return JSON.stringify(value)
  return String(value)
}

function DistributionBars({ rows }) {
  if (!rows?.length) {
    return (
      <div className="grid min-h-[180px] place-items-center rounded-xl border border-dashed border-border bg-surface-2/40 px-4 py-6 text-center text-sm leading-6 text-muted">
        No active subscriptions yet. Activate a plan for an organization to see the distribution here.
      </div>
    )
  }
  const max = Math.max(...rows.map((row) => Number(row.total) || 0), 1)
  return (
    <ul className="space-y-4">
      {rows.map((row, index) => {
        const value = Number(row.total) || 0
        return (
          <li key={row.plan__code || index}>
            <div className="mb-1.5 flex items-baseline justify-between gap-3">
              <span className="truncate text-sm font-medium text-body" title={row.plan__name || row.plan__code}>
                {row.plan__name || humanize(row.plan__code, 'Plan')}
              </span>
              <span className="shrink-0 text-sm font-semibold tabular-nums text-heading">
                {formatNumber(value)}{' '}
                <span className="font-normal text-muted">{value === 1 ? 'subscription' : 'subscriptions'}</span>
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-surface-2">
              <div
                className={cls(
                  'h-full rounded-full transition-all duration-700',
                  PLAN_BAR_TONES[index % PLAN_BAR_TONES.length],
                )}
                style={{ width: `${Math.max((value / max) * 100, value > 0 ? 3 : 0)}%` }}
              />
            </div>
          </li>
        )
      })}
    </ul>
  )
}

function DashboardLoading({ label = 'Loading platform data…' }) {
  return <LoadingCircle label={label} minHeight="360px" />
}

function ListLoading({ label = 'Loading records…' }) {
  return <LoadingCircle label={label} minHeight="220px" />
}

function AdminBrand() {
  return (
    <div className="flex items-center gap-3">
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white/10 text-indigo-300">
        <ShieldCheck size={20} aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <div className="truncate text-sm font-semibold text-white">Platform admin</div>
        <div className="truncate text-[11px] text-slate-400">Collab operations console</div>
      </div>
    </div>
  )
}

function AdminNav({ section, onNavigate, pendingCount }) {
  const groups = [...new Set(SECTIONS.map(item => item.group))]
  return (
    <nav className="space-y-1" aria-label="Platform admin sections">
      {groups.map(group => <div key={group} className="pt-3 first:pt-0"><div className="px-3 pb-1.5 text-[10px] font-bold tracking-[0.14em] text-slate-500">{group}</div>{SECTIONS.filter(item => item.group === group).map((item) => {
        const Icon = item.icon
        const active = item.key === section
        const badge = item.key === 'requests' && pendingCount > 0 ? pendingCount : null
        return (
          <button
            key={item.key}
            type="button"
            onClick={() => onNavigate(item.key)}
            aria-current={active ? 'page' : undefined}
            className={cls(
              'flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition',
              active
                ? 'bg-indigo-500/15 text-white shadow-[inset_2px_0_0_0_#818cf8]'
                : 'text-slate-400 hover:bg-white/[0.06] hover:text-slate-100',
            )}
          >
            <Icon size={17} aria-hidden="true" className={active ? 'text-indigo-300' : undefined} />
            <span className="min-w-0 flex-1 truncate">{item.label}</span>
            {badge != null ? (
              <span className="rounded-full bg-amber-400/20 px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-amber-300">
                {badge > 99 ? '99+' : badge}
              </span>
            ) : null}
          </button>
        )
      })}</div>)}
    </nav>
  )
}

/* ------------------------------------------------------------------ */
/* Platform admin sign in                                              */
/* ------------------------------------------------------------------ */

export function PlatformAdminLogin() {
  const { login, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const { theme, toggle: toggleTheme } = useTheme()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [busy, setBusy] = useState(false)

  const submit = async (event) => {
    event.preventDefault()
    if (busy) return
    const nextErrors = {}
    const trimmedEmail = email.trim()
    if (!trimmedEmail) nextErrors.email = 'Enter your work email.'
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) nextErrors.email = 'Enter a valid email address.'
    if (!password) nextErrors.password = 'Enter your password.'
    setFieldErrors(nextErrors)
    if (Object.keys(nextErrors).length) return

    setBusy(true)
    setError('')
    try {
      await login({ email: trimmedEmail, password })
      try {
        await api.get('/v1/platform-admin/dashboard/')
      } catch (accessError) {
        await logout()
        if (accessError?.response?.status === 403) {
          setError(
            'This account is not assigned a platform administration role. Sign in with a platform admin account or contact a platform owner.',
          )
        } else {
          setError(errorMessage(accessError, 'Platform access could not be verified. Please try again.'))
        }
        return
      }
      const from = location.state?.from
      const target =
        typeof from === 'string' && from.startsWith('/super-admin') && !from.startsWith('/super-admin/login')
          ? from
          : '/super-admin/dashboard'
      navigate(target, { replace: true })
    } catch (err) {
      setError(adminError(err, 'Sign in failed. Check your email and password and try again.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="grid min-h-dvh bg-app-bg lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden overflow-hidden bg-sidebar p-10 text-white lg:flex lg:flex-col lg:justify-between xl:p-14">
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              'linear-gradient(to right, #ffffff 1px, transparent 1px), linear-gradient(to bottom, #ffffff 1px, transparent 1px)',
            backgroundSize: '44px 44px',
          }}
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -left-24 -top-24 size-[420px] rounded-full bg-indigo-600/40 blur-3xl"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-32 -right-20 size-[380px] rounded-full bg-blue-600/25 blur-3xl"
          aria-hidden="true"
        />

        <div className="relative">
          <Link to="/login" className="inline-flex items-center gap-2.5">
            <span className="grid size-9 place-items-center rounded-xl bg-white/10 text-indigo-300">
              <Building2 size={19} aria-hidden="true" />
            </span>
            <span className="text-lg font-bold tracking-tight text-white">
              Collab<span className="text-indigo-400">.</span>
            </span>
          </Link>
        </div>

        <div className="relative my-10 max-w-xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-semibold text-indigo-200">
            <ShieldCheck size={14} aria-hidden="true" /> Restricted console
          </span>
          <h2 className="mt-5 text-[34px] font-bold leading-[1.15] tracking-tight text-white xl:text-[42px]">
            Operate every organization on the platform.
          </h2>
          <p className="mt-4 text-[15px] leading-7 text-slate-300">
            Review organizations, manage the plan catalog, and activate approved subscriptions manually — with full
            visibility into resource usage.
          </p>
          <ul className="mt-9 space-y-4">
            {LOGIN_FEATURES.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex items-start gap-3.5">
                <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-white/[0.07] text-indigo-300">
                  <Icon size={19} aria-hidden="true" />
                </span>
                <div>
                  <div className="text-sm font-semibold text-white">{title}</div>
                  <div className="mt-0.5 text-sm leading-6 text-slate-400">{text}</div>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <div className="relative rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-xs leading-5 text-slate-300">
          <span className="font-semibold text-white">No payment processing.</span> Paid plans are reviewed and
          activated manually by platform administrators.
        </div>
      </aside>

      <div className="flex min-h-dvh flex-col">
        <header className="flex items-center justify-between gap-3 px-5 py-5 sm:px-8">
          <Link to="/login" className="inline-flex items-center gap-2.5 lg:hidden">
            <span className="grid size-9 place-items-center rounded-xl bg-indigo-50 text-primary dark:bg-indigo-500/15 dark:text-indigo-300">
              <Building2 size={19} aria-hidden="true" />
            </span>
            <span className="text-lg font-bold tracking-tight text-heading">
              Collab<span className="text-primary">.</span>
            </span>
          </Link>
          <div className="ml-auto flex items-center gap-1.5">
            <ThemeToggle theme={theme} onToggle={toggleTheme} />
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-muted transition hover:bg-surface-2 hover:text-heading"
            >
              <ArrowLeft size={15} aria-hidden="true" />
              <span className="hidden sm:inline">Back to sign in</span>
              <span className="sm:hidden">Sign in</span>
            </Link>
          </div>
        </header>

        <main className="flex flex-1 items-center justify-center px-5 pb-10 sm:px-8">
          <div className="w-full max-w-[440px]">
            <div className="surface p-6 sm:p-8">
              <span className="grid size-12 place-items-center rounded-xl bg-indigo-50 text-primary dark:bg-indigo-500/15 dark:text-indigo-300">
                <ShieldCheck size={24} aria-hidden="true" />
              </span>
              <div className="eyebrow mt-5">Restricted console</div>
              <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-heading sm:text-3xl">
                Platform admin sign in
              </h1>
              <p className="mt-2 text-sm leading-6 text-muted">
                Sign in with an account assigned a platform role. Organization ownership does not grant platform
                access.
              </p>

              {error ? (
                <Alert tone="error" className="mt-5" onDismiss={() => setError('')}>
                  {error}
                </Alert>
              ) : null}

              <form onSubmit={submit} noValidate className="mt-5 space-y-4">
                <Field label="Email" htmlFor="platform_email" error={fieldErrors.email}>
                  <input
                    id="platform_email"
                    type="email"
                    className="input"
                    autoComplete="email"
                    placeholder="admin@collab.io"
                    value={email}
                    onChange={(event) => {
                      setEmail(event.target.value)
                      if (fieldErrors.email) setFieldErrors((current) => ({ ...current, email: undefined }))
                    }}
                    disabled={busy}
                    autoFocus
                  />
                </Field>

                <Field label="Password" htmlFor="platform_password" error={fieldErrors.password}>
                  <div className="relative">
                    <input
                      id="platform_password"
                      type={showPassword ? 'text' : 'password'}
                      className="input pr-11"
                      autoComplete="current-password"
                      placeholder="Enter your password"
                      value={password}
                      onChange={(event) => {
                        setPassword(event.target.value)
                        if (fieldErrors.password) setFieldErrors((current) => ({ ...current, password: undefined }))
                      }}
                      disabled={busy}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((visible) => !visible)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-1.5 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-md text-muted transition hover:bg-surface-2 hover:text-heading"
                    >
                      {showPassword ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
                    </button>
                  </div>
                </Field>

                <Button type="submit" icon={ShieldCheck} loading={busy} className="w-full">
                  {busy ? 'Checking access…' : 'Sign in to platform admin'}
                </Button>
              </form>

              <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-border bg-surface-2/50 p-3.5 text-xs leading-5 text-muted">
                <Lock size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
                <span>
                  Platform access is granted through role assignment. Contact a platform owner if you need access for
                  your account.
                </span>
              </div>
            </div>

          </div>
        </main>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Platform admin console                                              */
/* ------------------------------------------------------------------ */

export default function PlatformAdmin() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const params = useParams()
  const { theme, toggle: toggleTheme } = useTheme()

  const section = SECTIONS.some((item) => item.key === params.section) ? params.section : 'dashboard'
  const sectionMeta = SECTIONS.find((item) => item.key === section) || SECTIONS[0]

  const [navOpen, setNavOpen] = useState(false)
  const [refreshKey, setRefreshKey] = useState(0)

  /* Overview data loaded lazily per active section */
  const [overviewLoading, setOverviewLoading] = useState(false)
  const [overviewSection, setOverviewSection] = useState('')
  const [overviewError, setOverviewError] = useState('')
  const [dashboard, setDashboard] = useState(null)
  const [plans, setPlans] = useState([])
  const [usage, setUsage] = useState([])
  const [pendingPreview, setPendingPreview] = useState([])

  /* Organization directory (server-side search, filters, pagination) */
  const [orgData, setOrgData] = useState({ count: 0, results: [] })
  const [orgLoading, setOrgLoading] = useState(false)
  const [orgLoaded, setOrgLoaded] = useState(false)
  const [orgError, setOrgError] = useState('')
  const [orgSearch, setOrgSearch] = useState('')
  const [orgQuery, setOrgQuery] = useState('')
  const [orgStatus, setOrgStatus] = useState('')
  const [orgPlan, setOrgPlan] = useState('')
  const [orgPage, setOrgPage] = useState(1)

  /* Subscription requests (status filter) */
  const [requests, setRequests] = useState([])
  const [requestsCount, setRequestsCount] = useState(0)
  const [requestsLoading, setRequestsLoading] = useState(false)
  const [requestsLoaded, setRequestsLoaded] = useState(false)
  const [requestsError, setRequestsError] = useState('')
  const [requestStatus, setRequestStatus] = useState('')

  /* Usage tab search */
  const [usageSearch, setUsageSearch] = useState('')

  /* Row detail view modals */
  const [viewOrg, setViewOrg] = useState(null)
  const [viewPlan, setViewPlan] = useState(null)
  const [viewRequest, setViewRequest] = useState(null)
  const [viewUsage, setViewUsage] = useState(null)

  /* Organization suspend / reactivate dialog */
  const [orgDialog, setOrgDialog] = useState(null)
  const [orgDialogError, setOrgDialogError] = useState('')
  const [orgActionBusy, setOrgActionBusy] = useState(false)

  /* Plan actions & create dialog */
  const [planDialog, setPlanDialog] = useState(null)
  const [planDialogError, setPlanDialogError] = useState('')
  const [planBusyKey, setPlanBusyKey] = useState('')
  const [createOpen, setCreateOpen] = useState(false)
  const [planForm, setPlanForm] = useState(EMPTY_PLAN_FORM)
  const [planFormErrors, setPlanFormErrors] = useState({})
  const [planFormError, setPlanFormError] = useState('')
  const [creatingPlan, setCreatingPlan] = useState(false)
  const [codeTouched, setCodeTouched] = useState(false)

  /* Request review / activation dialog */
  const [requestDialog, setRequestDialog] = useState(null)
  const [requestNote, setRequestNote] = useState('')
  const [activation, setActivation] = useState({ reason: '', ends_at: '', notes: '' })
  const [requestActionError, setRequestActionError] = useState('')
  const [requestActionBusy, setRequestActionBusy] = useState(false)

  const refreshAll = () => setRefreshKey((key) => key + 1)

  const goTo = (key) => {
    setNavOpen(false)
    navigate(`/super-admin/${key}`)
  }

  const signOut = async () => {
    await logout()
    navigate('/super-admin/login', { replace: true })
  }

  /* ----------------------------- Effects ----------------------------- */

  useEffect(() => {
    if (!navOpen) return undefined
    const onKey = (event) => {
      if (event.key === 'Escape') setNavOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [navOpen])

  /* Debounce the organization search box before querying the server. */
  useEffect(() => {
    const next = orgSearch.trim()
    const timer = window.setTimeout(() => {
      setOrgQuery((current) => (current === next ? current : next))
      setOrgPage(1)
    }, 300)
    return () => window.clearTimeout(timer)
  }, [orgSearch])

  /* Dashboard / plans / usage / analytics each fetch only their own endpoints. */
  useEffect(() => {
    if (!['dashboard', 'analytics', 'plans', 'usage'].includes(section)) return undefined
    let active = true
    setOverviewLoading(true)
    setOverviewError('')
    const requests =
      section === 'dashboard'
        ? [
            api.get('/v1/platform-admin/dashboard/'),
            api.get('/v1/platform-admin/subscription-requests/', { params: { status: 'pending', page_size: 5 } }),
          ]
        : section === 'analytics'
          ? [api.get('/v1/platform-admin/dashboard/')]
          : section === 'plans'
            ? [api.get('/v1/platform-admin/plans/')]
            : [api.get('/v1/platform-admin/usage/')]
    Promise.allSettled(requests).then((results) => {
      if (!active) return
      const failures = []
      const first = results[0]
      if (section === 'dashboard') {
        if (first.status === 'fulfilled') setDashboard(unwrap(first.value.data) || null)
        else failures.push(first.reason)
        const pendingRes = results[1]
        if (pendingRes.status === 'fulfilled') setPendingPreview(getList(pendingRes.value.data))
        else failures.push(pendingRes.reason)
      } else if (section === 'analytics') {
        if (first.status === 'fulfilled') setDashboard(unwrap(first.value.data) || null)
        else failures.push(first.reason)
      } else if (section === 'plans') {
        if (first.status === 'fulfilled') setPlans(getList(first.value.data))
        else failures.push(first.reason)
      } else if (first.status === 'fulfilled') {
        setUsage(getList(first.value.data))
      } else {
        failures.push(first.reason)
      }
      if (failures.length) {
        setOverviewError(adminError(failures[0], 'Some platform data could not be loaded. Please try again.'))
      }
      setOverviewSection(section)
      setOverviewLoading(false)
    })
    return () => {
      active = false
    }
  }, [section, refreshKey])

  /* Organizations load only when their section is active (plus plans for the filter). */
  useEffect(() => {
    if (section !== 'organizations') return undefined
    let active = true
    api
      .get('/v1/platform-admin/plans/')
      .then(({ data }) => {
        if (active) setPlans(getList(data))
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [section, refreshKey])

  useEffect(() => {
    if (section !== 'organizations') return undefined
    let active = true
    setOrgLoading(true)
    setOrgError('')
    api
      .get('/v1/platform-admin/organizations/', {
        params: compact({ q: orgQuery, status: orgStatus, plan: orgPlan, page: orgPage, page_size: PAGE_SIZE }),
      })
      .then(({ data }) => {
        if (!active) return
        setOrgData({ count: Number(data?.count) || 0, results: getList(data) })
      })
      .catch((err) => {
        if (active) setOrgError(adminError(err, 'Organizations could not be loaded. Please try again.'))
      })
      .finally(() => {
        if (!active) return
        setOrgLoaded(true)
        setOrgLoading(false)
      })
    return () => {
      active = false
    }
  }, [section, refreshKey, orgQuery, orgStatus, orgPlan, orgPage])

  /* Subscription requests load only when their section is active. */
  useEffect(() => {
    if (section !== 'requests') return undefined
    let active = true
    setRequestsLoading(true)
    setRequestsError('')
    api
      .get('/v1/platform-admin/subscription-requests/', {
        params: compact({ status: requestStatus, page_size: 100 }),
      })
      .then(({ data }) => {
        if (!active) return
        const list = getList(data)
        setRequests(list)
        setRequestsCount(Number(data?.count) || list.length)
      })
      .catch((err) => {
        if (active) setRequestsError(adminError(err, 'Subscription requests could not be loaded. Please try again.'))
      })
      .finally(() => {
        if (!active) return
        setRequestsLoaded(true)
        setRequestsLoading(false)
      })
    return () => {
      active = false
    }
  }, [section, refreshKey, requestStatus])

  /* ----------------------------- Derived data ----------------------------- */

  const overviewLoaded = overviewSection === section
  const overviewActive = ['dashboard', 'analytics', 'plans', 'usage'].includes(section)
  const busy =
    (overviewActive && (overviewLoading || !overviewLoaded)) ||
    (section === 'organizations' && (orgLoading || !orgLoaded)) ||
    (section === 'requests' && (requestsLoading || !requestsLoaded))
  const pendingCount = Number(dashboard?.subscriptions?.pending) || 0
  const orgFiltersActive = Boolean(orgQuery || orgStatus || orgPlan)
  const orgTotalPages = Math.max(1, Math.ceil((Number(orgData.count) || 0) / PAGE_SIZE))
  const orgCurrentPage = Math.min(Math.max(1, orgPage), orgTotalPages)

  const usageView = useMemo(() => {
    const query = usageSearch.trim().toLowerCase()
    const rows = query
      ? usage.filter((row) => String(row.organization_name || '').toLowerCase().includes(query))
      : usage
    const totals = rows.reduce(
      (acc, row) => ({
        employees: acc.employees + (Number(row.employees) || 0),
        projects: acc.projects + (Number(row.projects) || 0),
        storage: acc.storage + (Number(row.storage_bytes) || 0),
      }),
      { employees: 0, projects: 0, storage: 0 },
    )
    const maxStorage = Math.max(...rows.map((row) => Number(row.storage_bytes) || 0), 1)
    return { rows, totals, maxStorage, query }
  }, [usage, usageSearch])

  const requestDialogCopy = useMemo(
    () => (requestDialog ? requestModalCopy(requestDialog) : { title: '', description: '' }),
    [requestDialog],
  )

  /* ----------------------------- Organization handlers ----------------------------- */

  const openOrgDialog = (organization) => {
    setOrgDialogError('')
    setOrgDialog({ organization, action: organization.status === 'active' ? 'suspend' : 'activate' })
  }

  const closeOrgDialog = () => {
    if (orgActionBusy) return
    setOrgDialog(null)
    setOrgDialogError('')
  }

  const confirmOrgAction = async () => {
    if (!orgDialog || orgActionBusy) return
    const { organization, action } = orgDialog
    setOrgActionBusy(true)
    setOrgDialogError('')
    try {
      await api.post(`/v1/platform-admin/organizations/${organization.id}/${action}/`)
      toast.success(
        action === 'suspend' ? `${organization.name} has been suspended.` : `${organization.name} is active again.`,
      )
      setOrgDialog(null)
      refreshAll()
    } catch (err) {
      setOrgDialogError(
        adminError(err, `The organization could not be ${action === 'suspend' ? 'suspended' : 'reactivated'}.`),
      )
    } finally {
      setOrgActionBusy(false)
    }
  }

  const clearOrgFilters = () => {
    setOrgSearch('')
    setOrgQuery('')
    setOrgStatus('')
    setOrgPlan('')
    setOrgPage(1)
  }

  /* ----------------------------- Plan handlers ----------------------------- */

  const openPlanDialog = (plan, action) => {
    if (action === 'archive') {
      setPlanDialogError('')
      setPlanDialog({ plan, action })
      return
    }
    runPlanAction(plan, action)
  }

  const closePlanDialog = () => {
    if (planBusyKey) return
    setPlanDialog(null)
    setPlanDialogError('')
  }

  const runPlanAction = async (plan, action) => {
    if (planBusyKey) return
    const key = `${plan.id}:${action}`
    setPlanBusyKey(key)
    setPlanDialogError('')
    try {
      await api.post(`/v1/platform-admin/plans/${plan.id}/${action}/`)
      const messages = {
        publish: `${plan.name} is now published and visible to organizations.`,
        unpublish: `${plan.name} has been unpublished and hidden from organizations.`,
        archive: `${plan.name} has been archived.`,
      }
      toast.success(messages[action] || 'Plan updated.')
      setPlanDialog(null)
      refreshAll()
    } catch (err) {
      const message = adminError(err, `The plan could not be ${PLAN_ACTION_LABELS[action] || 'updated'}.`)
      if (action === 'archive') setPlanDialogError(message)
      else toast.error(message)
    } finally {
      setPlanBusyKey('')
    }
  }

  const openCreatePlan = () => {
    setPlanForm(EMPTY_PLAN_FORM)
    setPlanFormErrors({})
    setPlanFormError('')
    setCodeTouched(false)
    setCreateOpen(true)
  }

  const closeCreatePlan = () => {
    if (creatingPlan) return
    setCreateOpen(false)
  }

  const updatePlanField = (key, value) => {
    setPlanForm((current) => {
      const next = { ...current, [key]: value }
      if (key === 'name' && !codeTouched) next.code = slugify(value)
      return next
    })
    setPlanFormErrors((current) => {
      const keys = key === 'name' && !codeTouched ? ['name', 'code'] : [key]
      if (!keys.some((item) => current[item])) return current
      const next = { ...current }
      for (const item of keys) delete next[item]
      return next
    })
  }

  const submitCreatePlan = async (event) => {
    event.preventDefault()
    if (creatingPlan) return

    const name = planForm.name.trim()
    const code = planForm.code.trim().toLowerCase()
    const shortDescription = planForm.short_description.trim()
    const description = planForm.description.trim()
    const currency = planForm.currency.trim().toUpperCase()
    const monthlyRaw = String(planForm.monthly_price).trim()
    const annualRaw = String(planForm.annual_price).trim()
    const trialRaw = String(planForm.trial_days).trim()
    const orderRaw = String(planForm.display_order).trim()

    const errors = {}
    if (!name) errors.name = 'Plan name is required.'
    else if (name.length > 100) errors.name = 'Keep the name under 100 characters.'
    if (!code) errors.code = 'A unique code is required.'
    else if (code.length > 40) errors.code = 'Keep the code under 40 characters.'
    else if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(code)) {
      errors.code = 'Use lowercase letters, numbers, and single hyphens, e.g. business-plus.'
    }
    if (shortDescription.length > 300) errors.short_description = 'Keep the short description under 300 characters.'
    if (description.length > 2000) errors.description = 'Keep the description under 2,000 characters.'
    if (!/^[A-Z]{3}$/.test(currency)) errors.currency = 'Use a 3-letter currency code, e.g. USD.'

    const monthly = monthlyRaw === '' ? null : Number(monthlyRaw)
    if (monthly !== null && (!Number.isFinite(monthly) || monthly < 0)) {
      errors.monthly_price = 'Enter a price of 0 or more, or leave blank for custom pricing.'
    }
    const annual = annualRaw === '' ? null : Number(annualRaw)
    if (annual !== null && (!Number.isFinite(annual) || annual < 0)) {
      errors.annual_price = 'Enter a price of 0 or more, or leave blank for custom pricing.'
    }
    const trial = trialRaw === '' ? 0 : Number(trialRaw)
    if (!Number.isInteger(trial) || trial < 0 || trial > 32767) {
      errors.trial_days = 'Enter a whole number of days between 0 and 32,767.'
    }
    const order = orderRaw === '' ? 0 : Number(orderRaw)
    if (!Number.isInteger(order) || order < 0 || order > 32767) {
      errors.display_order = 'Enter a whole number between 0 and 32,767.'
    }

    setPlanFormErrors(errors)
    if (Object.keys(errors).length) {
      setPlanFormError('Please fix the highlighted fields before creating the plan.')
      return
    }

    setCreatingPlan(true)
    setPlanFormError('')
    try {
      await api.post('/v1/platform-admin/plans/', {
        name,
        code,
        short_description: shortDescription,
        description,
        currency,
        monthly_price: monthly === null ? null : monthly.toFixed(2),
        annual_price: annual === null ? null : annual.toFixed(2),
        trial_days: trial,
        display_order: order,
        is_featured: Boolean(planForm.is_featured),
        status: 'draft',
        is_public: false,
        features: [],
        limits: [],
      })
      toast.success(`Draft plan "${name}" created. Configure limits and features before publishing.`)
      setCreateOpen(false)
      refreshAll()
    } catch (err) {
      setPlanFormError(adminError(err, 'The draft plan could not be created. Please try again.'))
      const body = err?.response?.data
      if (body && typeof body === 'object' && !Array.isArray(body)) {
        const mapped = {}
        const keys = [
          'name',
          'code',
          'short_description',
          'description',
          'currency',
          'monthly_price',
          'annual_price',
          'trial_days',
          'display_order',
          'is_featured',
        ]
        for (const key of keys) {
          const value = body[key]
          if (Array.isArray(value) && value.length) mapped[key] = String(value[0])
          else if (typeof value === 'string' && value) mapped[key] = value
        }
        if (Object.keys(mapped).length) setPlanFormErrors(mapped)
      }
    } finally {
      setCreatingPlan(false)
    }
  }

  /* ----------------------------- Request handlers ----------------------------- */

  const openRequestDialog = (request, action) => {
    setRequestDialog({ request, action })
    setRequestNote('')
    setActivation({ reason: '', ends_at: '', notes: '' })
    setRequestActionError('')
  }

  const closeRequestDialog = () => {
    if (requestActionBusy) return
    setRequestDialog(null)
    setRequestActionError('')
  }

  const submitRequestAction = async () => {
    if (!requestDialog || requestActionBusy) return
    const { request, action } = requestDialog
    let payload = {}

    if (action === 'approve' || action === 'reject') {
      payload = { note: requestNote.trim() }
    } else if (action === 'activate') {
      const reason = activation.reason.trim()
      if (!reason) {
        setRequestActionError('An activation reason is required to activate this plan manually.')
        return
      }
      payload = { reason, notes: activation.notes.trim() }
      if (activation.ends_at) {
        const parsed = new Date(activation.ends_at)
        if (Number.isNaN(parsed.getTime())) {
          setRequestActionError('Enter a valid access end date, or leave it blank to use the default period.')
          return
        }
        if (parsed.getTime() <= Date.now()) {
          setRequestActionError(
            'The access end date must be in the future. Leave it blank to use the default period.',
          )
          return
        }
        payload.ends_at = parsed.toISOString()
      }
    }

    setRequestActionBusy(true)
    setRequestActionError('')
    try {
      await api.post(`/v1/platform-admin/subscription-requests/${request.id}/${action}/`, payload)
      const messages = {
        approve: `${request.plan_name} approved for ${request.organization_name}. Activate it manually to apply the plan.`,
        reject: `The request from ${request.organization_name} has been rejected.`,
        activate: `${request.plan_name} activated for ${request.organization_name}. No payment was processed.`,
      }
      toast.success(messages[action] || 'Request updated.')
      setRequestDialog(null)
      refreshAll()
    } catch (err) {
      setRequestActionError(
        adminError(err, `The request could not be ${REQUEST_ACTION_LABELS[action] || 'updated'}.`),
      )
    } finally {
      setRequestActionBusy(false)
    }
  }

  /* ----------------------------- Render ----------------------------- */

  const sidebarInner = (
    <>
      <div className="border-b border-white/10 px-5 py-5">
        <AdminBrand />
      </div>
      <div className="flex-1 overflow-y-auto px-3 py-4">
        <div className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">Console</div>
        <AdminNav section={section} onNavigate={goTo} pendingCount={pendingCount} />
      </div>
      <div className="border-t border-white/10 p-4">
        <div className="flex items-center gap-3">
          <Avatar name={user?.email || 'Admin'} size="sm" />
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-medium text-white" title={user?.email || undefined}>
              {user?.email || 'Platform administrator'}
            </div>
            <div className="text-[11px] text-slate-400">Platform administrator</div>
          </div>
        </div>
        <Button
          variant="ghost"
          size="sm"
          icon={LogOut}
          onClick={signOut}
          className="mt-3 w-full border border-white/10 text-slate-200 hover:bg-white/10 hover:text-white"
        >
          Sign out
        </Button>
      </div>
    </>
  )

  const topbar = (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-border bg-surface/85 px-4 backdrop-blur sm:px-6 lg:px-8">
      <button
        type="button"
        onClick={() => setNavOpen(true)}
        className="btn-icon lg:hidden"
        aria-label="Open navigation"
      >
        <Menu size={19} />
      </button>
      <div className="min-w-0 flex-1">
        <div className="hidden items-center gap-1.5 text-xs text-muted sm:flex">
          <span>Platform administration</span>
          <ChevronRight size={12} aria-hidden="true" />
          <span className="font-medium text-body">{sectionMeta.label}</span>
        </div>
        <div className="truncate text-sm font-semibold text-heading sm:hidden">{sectionMeta.label}</div>
      </div>
      <div className="flex items-center gap-1.5">
        {pendingCount > 0 && section !== 'requests' ? (
          <button
            type="button"
            onClick={() => goTo('requests')}
            className="hidden items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-800 transition hover:bg-amber-100 sm:inline-flex dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300 dark:hover:bg-amber-500/15"
          >
            <Clock3 size={14} aria-hidden="true" />
            {pendingCount} pending
          </button>
        ) : null}
        <ThemeToggle theme={theme} onToggle={toggleTheme} />
        <Button
          variant="secondary"
          size="sm"
          icon={RefreshCw}
          loading={busy}
          disabled={busy}
          onClick={refreshAll}
          className="hidden sm:inline-flex"
        >
          Refresh
        </Button>
        <IconButton
          icon={RefreshCw}
          label="Refresh data"
          onClick={refreshAll}
          disabled={busy}
          className={cls('sm:hidden', busy && 'animate-spin')}
        />
      </div>
    </header>
  )

  let content = null

  /* ----------------------------- Dashboard ----------------------------- */

  if (section === 'dashboard') {
    const orgStats = dashboard?.organizations || {}
    const subStats = dashboard?.subscriptions || {}
    const byPlan = Array.isArray(subStats.by_plan) ? subStats.by_plan : []
    const pendingStat = Number(subStats.pending) || 0

    content = (
      <>
        <PageHeader
          eyebrow="Platform administration"
          title="Operations dashboard"
          description="A live view of organizations, subscriptions, and manual activation work across Collab."
        />

        {overviewError ? (
          <Alert
            tone="error"
            className="mb-4"
            onDismiss={() => setOverviewError('')}
            action={
              <Button size="sm" variant="secondary" icon={RefreshCw} onClick={refreshAll} className="shrink-0">
                Retry
              </Button>
            }
          >
            {overviewError}
          </Alert>
        ) : null}

        {!overviewLoaded ? (
          <DashboardLoading />
        ) : (
          <div className={cls('transition-opacity duration-200', overviewLoading && 'opacity-60')} aria-busy={overviewLoading}>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard
                label="Organizations"
                value={formatNumber(orgStats.total ?? 0)}
                hint={`${formatNumber(orgStats.new_this_month ?? 0)} new this month`}
                icon={Building2}
                tone="indigo"
                onClick={() => goTo('organizations')}
              />
              <StatCard
                label="Active organizations"
                value={formatNumber(orgStats.active ?? 0)}
                hint={`${formatNumber(orgStats.suspended ?? 0)} suspended`}
                icon={CircleCheck}
                tone="green"
                onClick={() => goTo('organizations')}
              />
              <StatCard
                label="Active subscriptions"
                value={formatNumber(subStats.active ?? 0)}
                hint={`${formatNumber(subStats.trialing ?? 0)} trialing`}
                icon={CreditCard}
                tone="blue"
                onClick={() => goTo('plans')}
              />
              <StatCard
                label="Pending requests"
                value={formatNumber(pendingStat)}
                hint={pendingStat > 0 ? 'Waiting for manual review' : 'Nothing waiting for review'}
                icon={Clock3}
                tone={pendingStat > 0 ? 'amber' : 'slate'}
                onClick={() => goTo('requests')}
              />
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard label="Registered users" value={formatNumber(dashboard?.users?.total ?? 0)} hint={`${formatNumber(dashboard?.users?.active ?? 0)} active accounts`} icon={Users} tone="blue" onClick={() => goTo('users')} />
              <StatCard label="Employees" value={formatNumber(dashboard?.employees?.total ?? 0)} hint={`${formatNumber(dashboard?.employees?.active ?? 0)} active memberships`} icon={Users} tone="green" />
              <StatCard label="Platform storage" value={formatBytes(dashboard?.storage_bytes ?? 0)} hint="Measured across organizations" icon={HardDrive} tone="amber" onClick={() => goTo('usage')} />
              <StatCard label="Recurring revenue" value={dashboard?.revenue?.available ? formatMoney(dashboard.revenue.mrr) : 'Unavailable'} hint={dashboard?.revenue?.reason || 'No verified payment records'} icon={CreditCard} tone="slate" onClick={() => goTo('billing')} />
            </div>

            <div className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,.85fr)]">
              <AdminPanel title="Subscription distribution" description="Active subscriptions grouped by plan." icon={Layers}>
                <DistributionBars rows={byPlan} />
              </AdminPanel>

              <AdminPanel
                title="Commercial reporting"
                description="How billing and revenue are handled on Collab."
                icon={ShieldCheck}
              >
                <Alert tone="info">
                  {dashboard?.commercial_note || 'Payment processing is not configured. No collected revenue is reported.'}
                </Alert>
                <ul className="mt-4 space-y-3 text-sm leading-6 text-body">
                  <li className="flex gap-2.5">
                    <span className="mt-2 size-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />
                    <span>
                      <strong className="font-semibold text-heading">Manual activation.</strong> Paid plan requests are
                      approved and activated by a platform administrator.
                    </span>
                  </li>
                  <li className="flex gap-2.5">
                    <span className="mt-2 size-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />
                    <span>
                      <strong className="font-semibold text-heading">No card processing.</strong> Collab never collects
                      card details or charges organizations directly.
                    </span>
                  </li>
                  <li className="flex gap-2.5">
                    <span className="mt-2 size-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />
                    <span>
                      <strong className="font-semibold text-heading">No revenue reporting.</strong> Subscription counts
                      reflect active access, not collected revenue.
                    </span>
                  </li>
                </ul>
              </AdminPanel>

              <AdminPanel
                title="Requests needing attention"
                description="Pending plan change requests across all organizations."
                icon={Clock3}
                className="xl:col-span-2"
                action={
                  <Button size="sm" variant="secondary" iconRight={ChevronRight} onClick={() => goTo('requests')}>
                    View all requests
                  </Button>
                }
              >
                {pendingPreview.length ? (
                  <ul className="divide-y divide-border">
                    {pendingPreview.map((request) => {
                      const conflicts = Array.isArray(request.usage_conflicts) ? request.usage_conflicts : []
                      return (
                        <li
                          key={request.id}
                          className="flex flex-col gap-3 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="flex min-w-0 items-start gap-3">
                            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300">
                              <Send size={16} aria-hidden="true" />
                            </span>
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="truncate text-sm font-semibold text-heading">
                                  {request.organization_name}
                                </span>
                                <Badge tone="indigo">{request.plan_name}</Badge>
                                <Badge tone={REQUEST_TYPE_TONES[request.request_type] || 'slate'}>
                                  {humanize(request.request_type || 'request')}
                                </Badge>
                                {conflicts.length ? (
                                  <Badge tone="amber">
                                    <TriangleAlert size={11} aria-hidden="true" />
                                    {conflicts.length} usage {conflicts.length === 1 ? 'conflict' : 'conflicts'}
                                  </Badge>
                                ) : null}
                              </div>
                              <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted">
                                <span>{humanize(request.interval || 'monthly')} billing</span>
                                <span aria-hidden="true">·</span>
                                <span className="truncate">Requested by {request.requested_by}</span>
                                <span aria-hidden="true">·</span>
                                <span className="tabular-nums">{formatDateTime(request.created_at)}</span>
                              </div>
                            </div>
                          </div>
                          <Button
                            size="sm"
                            icon={Check}
                            onClick={() => openRequestDialog(request, 'approve')}
                            className="shrink-0 self-start sm:self-auto"
                          >
                            Review
                          </Button>
                        </li>
                      )
                    })}
                  </ul>
                ) : (
                  <EmptyState
                    icon={CircleCheck}
                    title="No requests waiting"
                    description="Every subscription request has been reviewed. New requests appear here as organizations submit them."
                    className="py-6"
                  />
                )}
              </AdminPanel>
            </div>
          </div>
        )}
      </>
    )
  } else if (section === 'organizations') {
    /* ----------------------------- Organizations ----------------------------- */

    const rows = orgData.results
    const orgStart = orgData.count ? (orgCurrentPage - 1) * PAGE_SIZE + 1 : 0
    const orgEnd = Math.min(orgCurrentPage * PAGE_SIZE, Number(orgData.count) || 0)

    content = (
      <>
        <PageHeader
          eyebrow="Platform administration"
          title="Organizations"
          description="Every organization on Collab with its owner, current plan, live resource counts, and account status."
        />

        <AdminPanel
          title="Organization directory"
          description={
            orgLoaded
              ? `${formatNumber(orgData.count)} ${Number(orgData.count) === 1 ? 'organization' : 'organizations'}${
                  orgFiltersActive ? ' match your filters' : ' on the platform'
                }`
              : 'Search and manage organization access.'
          }
          icon={Building2}
        >
          <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)_auto]">
            <SearchInput
              value={orgSearch}
              onChange={setOrgSearch}
              placeholder="Search by name, slug, or owner email…"
              ariaLabel="Search organizations"
              onClear={() => setOrgSearch('')}
              className="sm:col-span-2 lg:col-span-1"
            />
            <select
              className="select"
              value={orgStatus}
              onChange={(event) => {
                setOrgStatus(event.target.value)
                setOrgPage(1)
              }}
              aria-label="Filter organizations by status"
            >
              {ORG_STATUSES.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
            <select
              className="select"
              value={orgPlan}
              onChange={(event) => {
                setOrgPlan(event.target.value)
                setOrgPage(1)
              }}
              aria-label="Filter organizations by plan"
            >
              <option value="">All plans</option>
              {plans.map((plan) => (
                <option key={plan.id} value={plan.code}>
                  {plan.name}
                </option>
              ))}
            </select>
            <Button
              variant="ghost"
              icon={RotateCcw}
              onClick={clearOrgFilters}
              disabled={!orgFiltersActive}
              className="justify-center"
            >
              Clear
            </Button>
          </div>

          {orgError ? (
            <Alert
              tone="error"
              className="mb-4"
              onDismiss={() => setOrgError('')}
              action={
                <Button size="sm" variant="secondary" icon={RefreshCw} onClick={refreshAll} className="shrink-0">
                  Retry
                </Button>
              }
            >
              {orgError}
            </Alert>
          ) : null}

          {!orgLoaded ? (
            <ListLoading label="Loading organizations…" />
          ) : !rows.length ? (
            <EmptyState
              icon={Building2}
              title={orgFiltersActive ? 'No organizations match these filters' : 'No organizations yet'}
              description={
                orgFiltersActive
                  ? 'Try a different search term, status, or plan — or clear the filters to see every organization.'
                  : 'Organizations appear here as soon as business owners create their accounts.'
              }
              action={
                orgFiltersActive ? (
                  <Button variant="secondary" icon={RotateCcw} onClick={clearOrgFilters}>
                    Clear filters
                  </Button>
                ) : null
              }
              className="py-10"
            />
          ) : (
            <div className={cls('transition-opacity duration-200', orgLoading && 'opacity-60')} aria-busy={orgLoading}>
              <div className="table-shell hidden lg:block">
                <div className="overflow-x-auto">
                  <table className="data-table min-w-[920px]">
                    <thead>
                      <tr>
                        <th>Organization</th>
                        <th>Owner</th>
                        <th>Status</th>
                        <th>Plan</th>
                        <th className="text-right">Employees</th>
                        <th className="text-right">Projects</th>
                        <th className="text-right">Storage</th>
                        <th className="text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((row) => (
                        <tr
                          key={row.id}
                          className="cursor-pointer transition-colors hover:bg-surface-2/60"
                          onClick={() => setViewOrg(row)}
                        >
                          <td>
                            <div className="flex items-center gap-3">
                              <Avatar name={row.name} size="sm" />
                              <div className="min-w-0">
                                <div className="max-w-[220px] truncate font-semibold text-heading" title={row.name}>
                                  {row.name}
                                </div>
                                <div className="mt-0.5 max-w-[220px] truncate text-xs text-muted">{row.slug}</div>
                              </div>
                            </div>
                          </td>
                          <td className="max-w-[220px] truncate" title={row.owner_email || undefined}>
                            {row.owner_email || '—'}
                          </td>
                          <td>
                            <StatusBadge status={row.status} tone={ORG_TONES[row.status]} />
                          </td>
                          <td>
                            {row.subscription ? (
                              <Badge tone="indigo">{row.subscription}</Badge>
                            ) : (
                              <span className="text-muted">No active plan</span>
                            )}
                          </td>
                          <td className="text-right tabular-nums">{formatNumber(row.employees ?? 0)}</td>
                          <td className="text-right tabular-nums">{formatNumber(row.projects ?? 0)}</td>
                          <td className="text-right tabular-nums">{formatBytes(row.storage_bytes || 0)}</td>
                          <td className="text-right" onClick={(event) => event.stopPropagation()}>
                            {row.status === 'active' ? (
                              <Button
                                size="sm"
                                variant="danger"
                                icon={Ban}
                                onClick={() => openOrgDialog(row)}
                              >
                                Suspend
                              </Button>
                            ) : (
                              <Button size="sm" variant="primary" icon={RotateCcw} onClick={() => openOrgDialog(row)}>
                                Reactivate
                              </Button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <ul className="space-y-3 lg:hidden">
                {rows.map((row) => (
                  <li
                    key={row.id}
                    className="cursor-pointer rounded-xl border border-border bg-surface-2/40 p-4 transition hover:border-indigo-300 hover:shadow-lift"
                    onClick={() => setViewOrg(row)}
                  >
                    <div className="flex items-start gap-3">
                      <Avatar name={row.name} size="md" />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="min-w-0 truncate text-sm font-semibold text-heading">{row.name}</span>
                          <StatusBadge status={row.status} tone={ORG_TONES[row.status]} />
                        </div>
                        <div className="mt-0.5 truncate text-xs text-muted">{row.slug}</div>
                        <div className="mt-1 truncate text-xs text-muted">{row.owner_email || 'No owner email'}</div>
                      </div>
                    </div>

                    <dl className="mt-3.5 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-border pt-3.5 text-sm sm:grid-cols-4">
                      <div>
                        <dt className="text-xs text-muted">Plan</dt>
                        <dd className="mt-0.5 font-medium text-heading">
                          {row.subscription || <span className="font-normal text-muted">No active plan</span>}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-muted">Employees</dt>
                        <dd className="mt-0.5 font-semibold tabular-nums text-heading">
                          {formatNumber(row.employees ?? 0)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-muted">Projects</dt>
                        <dd className="mt-0.5 font-semibold tabular-nums text-heading">
                          {formatNumber(row.projects ?? 0)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-muted">Storage</dt>
                        <dd className="mt-0.5 font-semibold tabular-nums text-heading">
                          {formatBytes(row.storage_bytes || 0)}
                        </dd>
                      </div>
                    </dl>

                    <div
                      className="mt-4 flex justify-end border-t border-border pt-3.5"
                      onClick={(event) => event.stopPropagation()}
                    >
                      {row.status === 'active' ? (
                        <Button
                          size="sm"
                          variant="danger"
                          icon={Ban}
                          onClick={() => openOrgDialog(row)}
                        >
                          Suspend organization
                        </Button>
                      ) : (
                        <Button size="sm" variant="primary" icon={RotateCcw} onClick={() => openOrgDialog(row)}>
                          Reactivate organization
                        </Button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>

              {Number(orgData.count) > PAGE_SIZE ? (
                <div className="mt-4 flex flex-col-reverse items-center justify-between gap-3 border-t border-border pt-4 sm:flex-row">
                  <p className="text-xs tabular-nums text-muted">
                    Showing {orgStart}–{orgEnd} of {formatNumber(orgData.count)} organizations
                  </p>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      icon={ChevronLeft}
                      disabled={orgCurrentPage <= 1 || orgLoading}
                      onClick={() => setOrgPage(Math.max(1, orgCurrentPage - 1))}
                    >
                      Previous
                    </Button>
                    <span className="px-1 text-xs font-medium tabular-nums text-body">
                      Page {orgCurrentPage} of {orgTotalPages}
                    </span>
                    <Button
                      size="sm"
                      variant="secondary"
                      iconRight={ChevronRight}
                      disabled={orgCurrentPage >= orgTotalPages || orgLoading}
                      onClick={() => setOrgPage(Math.min(orgTotalPages, orgCurrentPage + 1))}
                    >
                      Next
                    </Button>
                  </div>
                </div>
              ) : null}
            </div>
          )}
        </AdminPanel>
      </>
    )
  } else if (section === 'users') {
    content = <PlatformUsers canCreate={Boolean(user?.is_superuser)} />
  } else if (section === 'subscriptions') {
    content = <PlatformRemoteTable title="Subscriptions" description="Current and historical organization subscription records. No payment status is inferred from subscription status." endpoint="/v1/platform-admin/subscriptions/" columns={[["organization_name","Organization"],["plan_name","Plan"],["status","Status"],["interval","Interval"],["renewal_at","Renewal"],["trial_ends_at","Trial ends"]]} />
  } else if (section === 'billing') {
    content = <PlatformRemoteTable title="Billing & invoices" description="Actual invoice records from the billing module. Invoice status is shown without inventing payment events." endpoint="/v1/platform-admin/invoices/" columns={[["invoice_number","Invoice"],["organization_name","Organization"],["status","Status"],["total","Total"],["issued_at","Issued"],["due_at","Due"]]} />
  } else if (section === 'audit-logs' || section === 'security') {
    content = <><PlatformRemoteTable title={section === 'security' ? 'Security monitoring' : 'Platform audit logs'} description={section === 'security' ? 'Recorded platform actions. Failed-login and suspicious-activity events are unavailable because the project has no security-event store.' : 'Sensitive platform actions recorded with actor, resource, timestamp, and safe metadata.'} endpoint="/v1/platform-admin/audit-logs/" columns={[["action","Action"],["actor","Actor"],["resource_type","Resource"],["resource_id","Resource ID"],["created_at","Timestamp"]]} />{section === 'security' ? <Alert tone="info" className="mt-4">Failed login attempts, lockouts, and API anomalies are not currently captured as queryable security events.</Alert> : null}</>
  } else if (section === 'system-health') {
    content = <PlatformHealthPage />
  } else if (section === 'announcements') {
    content = <PlatformAnnouncementPage />
  } else if (section === 'analytics') {
    const trends = dashboard?.trends || {}
    content = (
      <>
        <PageHeader
          eyebrow="Platform administration"
          title="Platform analytics"
          description="Registration and subscription trends are aggregated from database records. Revenue remains unavailable without verified payment records."
        />
        {overviewError ? (
          <Alert
            tone="error"
            className="mb-4"
            onDismiss={() => setOverviewError('')}
            action={
              <Button size="sm" variant="secondary" icon={RefreshCw} onClick={refreshAll} className="shrink-0">
                Retry
              </Button>
            }
          >
            {overviewError}
          </Alert>
        ) : null}
        {!overviewLoaded ? (
          <DashboardLoading label="Loading platform analytics…" />
        ) : (
          <div className={cls('transition-opacity duration-200', overviewLoading && 'opacity-60')} aria-busy={overviewLoading}>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard label="Organizations" value={formatNumber(dashboard?.organizations?.total || 0)} icon={Building2} tone="indigo" />
              <StatCard label="Users" value={formatNumber(dashboard?.users?.total || 0)} icon={Users} tone="blue" />
              <StatCard label="Employees" value={formatNumber(dashboard?.employees?.total || 0)} icon={Users} tone="green" />
              <StatCard label="Storage" value={formatBytes(dashboard?.storage_bytes || 0)} icon={HardDrive} tone="amber" />
            </div>
            <div className="mt-4 grid gap-4 xl:grid-cols-2">
              {[
                ['organizations', 'Organization registrations'],
                ['users', 'User registrations'],
                ['subscriptions', 'Subscription growth'],
                ['storage', 'Recorded storage consumption'],
              ].map(([key, title]) => (
                <AdminPanel key={key} title={title} description="Monthly totals from available records." icon={Layers}>
                  {trends[key]?.length ? (
                    <div className="space-y-2">
                      {trends[key].map((row) => (
                        <div key={String(row.month)} className="flex justify-between gap-3 border-b border-border py-2 text-sm">
                          <span className="text-body">{formatDateTime(row.month)}</span>
                          <strong className="text-heading">{formatNumber(row.total)}</strong>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <EmptyState icon={Layers} title="No trend records" description="No records are available for this period." />
                  )}
                </AdminPanel>
              ))}
            </div>
            <Alert tone="info" className="mt-4">
              Retention, active-user cohorts, and trial conversion are unavailable because the current database does not record the required historical events.
            </Alert>
          </div>
        )}
      </>
    )
  } else if (section === 'support') {
    content = <PlatformSupportPage />
  } else if (section === 'staff') {
    content = <PlatformUnavailablePage title="Admin staff & roles" description="Platform role assignments are stored in the existing platform RBAC models." detail="Staff role assignment management is not exposed yet. Platform APIs now require is_superuser=True, so assigned staff roles cannot grant Super Admin access." />
  } else if (section === 'integrations') {
    content = <PlatformUnavailablePage title="Integrations" description="Provider configuration and connection status." detail="No payment, SMS, error-monitoring, or external analytics providers are configured. Email and Redis are checked under System Health; no successful provider connection is assumed here." />
  } else if (section === 'settings') {
    content = <PlatformUnavailablePage title="Platform settings" description="Global platform configuration." detail="Global settings are environment-driven in this project. They cannot be safely changed through a persistent admin settings API yet." />
  } else if (section === 'maintenance') {
    content = <PlatformUnavailablePage title="Maintenance & backups" description="Verified maintenance and backup operations." detail="No backup, restore, or maintenance scheduler is configured. No operation is reported as successful without an underlying service." />
  } else if (section === 'profile') {
    content = <><PageHeader eyebrow="Account" title="My Profile" description="Authenticated Super Admin account details."/><AdminPanel title={user?.email || 'Super Admin'} description="Django superuser account" icon={ShieldCheck}><dl className="grid gap-3 sm:grid-cols-2"><div><dt className="text-xs text-muted">Name</dt><dd className="mt-1 text-sm font-medium text-heading">{[user?.first_name,user?.last_name].filter(Boolean).join(' ') || '—'}</dd></div><div><dt className="text-xs text-muted">Email</dt><dd className="mt-1 text-sm font-medium text-heading">{user?.email}</dd></div><div><dt className="text-xs text-muted">Super Admin access</dt><dd className="mt-1 text-sm font-medium text-heading">{user?.is_superuser ? 'Enabled' : 'Not authorized'}</dd></div></dl></AdminPanel></>
  } else if (section === 'plans') {
    /* ----------------------------- Plans ----------------------------- */

    content = (
      <>
        <PageHeader
          eyebrow="Platform administration"
          title="Subscription plans"
          description="Create draft plans, manage pricing, and control which plans organizations can request."
          actions={
            <Button icon={Plus} onClick={openCreatePlan}>
              Create plan
            </Button>
          }
        />

        {overviewError ? (
          <Alert
            tone="error"
            className="mb-4"
            onDismiss={() => setOverviewError('')}
            action={
              <Button size="sm" variant="secondary" icon={RefreshCw} onClick={refreshAll} className="shrink-0">
                Retry
              </Button>
            }
          >
            {overviewError}
          </Alert>
        ) : null}

        <AdminPanel
          title="Plan catalog"
          description="Published, public plans appear in the organization plan picker. Drafts and archived plans stay hidden."
          icon={Package}
          action={
            plans.length ? (
              <Badge tone="slate">
                {plans.length} {plans.length === 1 ? 'plan' : 'plans'}
              </Badge>
            ) : null
          }
        >
          {!overviewLoaded ? (
            <ListLoading label="Loading subscription plans…" />
          ) : !plans.length ? (
            <EmptyState
              icon={Package}
              title="No plans yet"
              description="Create your first draft plan, set its pricing, then publish it when it's ready for organizations."
              action={
                <Button icon={Plus} onClick={openCreatePlan}>
                  Create plan
                </Button>
              }
              className="py-10"
            />
          ) : (
            <div className={cls('transition-opacity duration-200', overviewLoading && 'opacity-60')} aria-busy={overviewLoading}>
              <div className="table-shell hidden lg:block">
                <div className="overflow-x-auto">
                  <table className="data-table min-w-[980px]">
                    <thead>
                      <tr>
                        <th>Plan</th>
                        <th className="text-right">Monthly</th>
                        <th className="text-right">Annual</th>
                        <th>Status</th>
                        <th>Visibility</th>
                        <th className="text-right">Subscribers</th>
                        <th className="text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {plans.map((plan) => {
                        const publishBusy = planBusyKey === `${plan.id}:publish`
                        const unpublishBusy = planBusyKey === `${plan.id}:unpublish`
                        const actionBusy = Boolean(planBusyKey)
                        return (
                          <tr
                            key={plan.id}
                            className="cursor-pointer transition-colors hover:bg-surface-2/60"
                            onClick={() => setViewPlan(plan)}
                          >
                            <td>
                              <div className="flex items-center gap-2">
                                <span className="font-semibold text-heading">{plan.name}</span>
                                {plan.is_featured ? (
                                  <Badge tone="indigo">
                                    <Sparkles size={11} aria-hidden="true" />
                                    Featured
                                  </Badge>
                                ) : null}
                              </div>
                              <div className="mt-0.5 text-xs text-muted">
                                <span className="font-mono">{plan.code}</span>
                                {plan.short_description ? ` · ${plan.short_description}` : ''}
                              </div>
                            </td>
                            <td className="text-right font-medium tabular-nums text-heading">
                              {planPriceLabel(plan.monthly_price, plan.currency)}
                            </td>
                            <td className="text-right font-medium tabular-nums text-heading">
                              {planPriceLabel(plan.annual_price, plan.currency)}
                            </td>
                            <td>
                              <StatusBadge status={plan.status} tone={PLAN_TONES[plan.status]} />
                            </td>
                            <td>
                              {plan.status === 'published' && plan.is_public ? (
                                <Badge tone="green" dot>
                                  Public
                                </Badge>
                              ) : (
                                <Badge tone="slate">Hidden</Badge>
                              )}
                            </td>
                            <td className="text-right tabular-nums">{formatNumber(plan.subscriber_count ?? 0)}</td>
                            <td onClick={(event) => event.stopPropagation()}>
                              <div className="flex flex-wrap justify-end gap-1.5">
                                {plan.status === 'published' ? (
                                  <Button
                                    size="sm"
                                    variant="soft"
                                    icon={EyeOff}
                                    loading={unpublishBusy}
                                    disabled={actionBusy && !unpublishBusy}
                                    onClick={() => openPlanDialog(plan, 'unpublish')}
                                  >
                                    Unpublish
                                  </Button>
                                ) : plan.status === 'draft' ? (
                                  <Button
                                    size="sm"
                                    icon={UploadCloud}
                                    loading={publishBusy}
                                    disabled={actionBusy && !publishBusy}
                                    onClick={() => openPlanDialog(plan, 'publish')}
                                  >
                                    Publish
                                  </Button>
                                ) : null}
                                {plan.status !== 'archived' ? (
                                  <Button
                                    size="sm"
                                    variant="danger"
                                    icon={Archive}
                                    disabled={actionBusy}
                                    onClick={() => openPlanDialog(plan, 'archive')}
                                  >
                                    Archive
                                  </Button>
                                ) : (
                                  <span className="text-xs text-muted">Read-only</span>
                                )}
                              </div>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              <ul className="space-y-3 lg:hidden">
                {plans.map((plan) => {
                  const publishBusy = planBusyKey === `${plan.id}:publish`
                  const unpublishBusy = planBusyKey === `${plan.id}:unpublish`
                  const actionBusy = Boolean(planBusyKey)
                  return (
                    <li
                      key={plan.id}
                      className="cursor-pointer rounded-xl border border-border bg-surface-2/40 p-4 transition hover:border-indigo-300 hover:shadow-lift"
                      onClick={() => setViewPlan(plan)}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-semibold text-heading">{plan.name}</span>
                            {plan.is_featured ? (
                              <Badge tone="indigo">
                                <Sparkles size={11} aria-hidden="true" />
                                Featured
                              </Badge>
                            ) : null}
                          </div>
                          <div className="mt-0.5 text-xs text-muted">
                            <span className="font-mono">{plan.code}</span>
                            {plan.short_description ? ` · ${plan.short_description}` : ''}
                          </div>
                        </div>
                        <StatusBadge status={plan.status} tone={PLAN_TONES[plan.status]} />
                      </div>

                      <dl className="mt-3.5 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-border pt-3.5 text-sm sm:grid-cols-4">
                        <div>
                          <dt className="text-xs text-muted">Monthly</dt>
                          <dd className="mt-0.5 font-semibold tabular-nums text-heading">
                            {planPriceLabel(plan.monthly_price, plan.currency)}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-xs text-muted">Annual</dt>
                          <dd className="mt-0.5 font-semibold tabular-nums text-heading">
                            {planPriceLabel(plan.annual_price, plan.currency)}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-xs text-muted">Visibility</dt>
                          <dd className="mt-0.5 font-medium text-heading">
                            {plan.status === 'published' && plan.is_public ? 'Public' : 'Hidden'}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-xs text-muted">Subscribers</dt>
                          <dd className="mt-0.5 font-semibold tabular-nums text-heading">
                            {formatNumber(plan.subscriber_count ?? 0)}
                          </dd>
                        </div>
                      </dl>

                      <div
                        className="mt-4 flex flex-wrap justify-end gap-2 border-t border-border pt-3.5"
                        onClick={(event) => event.stopPropagation()}
                      >
                        {plan.status === 'published' ? (
                          <Button
                            size="sm"
                            variant="soft"
                            icon={EyeOff}
                            loading={unpublishBusy}
                            disabled={actionBusy && !unpublishBusy}
                            onClick={() => openPlanDialog(plan, 'unpublish')}
                          >
                            Unpublish
                          </Button>
                        ) : plan.status === 'draft' ? (
                          <Button
                            size="sm"
                            icon={UploadCloud}
                            loading={publishBusy}
                            disabled={actionBusy && !publishBusy}
                            onClick={() => openPlanDialog(plan, 'publish')}
                          >
                            Publish
                          </Button>
                        ) : null}
                        {plan.status !== 'archived' ? (
                          <Button
                            size="sm"
                            variant="danger"
                            icon={Archive}
                            disabled={actionBusy}
                            onClick={() => openPlanDialog(plan, 'archive')}
                          >
                            Archive
                          </Button>
                        ) : (
                          <span className="self-center text-xs text-muted">Archived plans are read-only.</span>
                        )}
                      </div>
                    </li>
                  )
                })}
              </ul>
            </div>
          )}
        </AdminPanel>
      </>
    )
  } else if (section === 'requests') {
    /* ----------------------------- Requests ----------------------------- */

    const statusLabel = REQUEST_STATUSES.find(([value]) => value === requestStatus)?.[1]
    const hasFilter = Boolean(requestStatus)

    content = (
      <>
        <PageHeader
          eyebrow="Platform administration"
          title="Subscription requests"
          description="Review plan change requests from organizations and activate approved plans manually. No payments are processed here."
        />

        <AdminPanel
          title="Manual subscription requests"
          description="Pending requests need approval before they can be activated. Activation immediately replaces the organization's current plan."
          icon={CreditCard}
        >
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm tabular-nums text-muted">
              {requestsLoaded ? (
                <>
                  <strong className="font-semibold text-heading">{formatNumber(requestsCount)}</strong>{' '}
                  {requestsCount === 1 ? 'request' : 'requests'}
                  {hasFilter ? ` · ${statusLabel}` : ''}
                </>
              ) : (
                'Loading requests…'
              )}
            </p>
            <div className="flex items-center gap-2">
              <select
                className="select w-full sm:w-48"
                value={requestStatus}
                onChange={(event) => setRequestStatus(event.target.value)}
                aria-label="Filter requests by status"
              >
                {REQUEST_STATUSES.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
              {hasFilter ? (
                <Button variant="ghost" size="sm" icon={RotateCcw} onClick={() => setRequestStatus('')}>
                  Clear
                </Button>
              ) : null}
            </div>
          </div>

          {requestsError ? (
            <Alert
              tone="error"
              className="mb-4"
              onDismiss={() => setRequestsError('')}
              action={
                <Button size="sm" variant="secondary" icon={RefreshCw} onClick={refreshAll} className="shrink-0">
                  Retry
                </Button>
              }
            >
              {requestsError}
            </Alert>
          ) : null}

          {!requestsLoaded ? (
            <ListLoading label="Loading subscription requests…" />
          ) : !requests.length ? (
            <EmptyState
              icon={CreditCard}
              title={hasFilter ? `No ${statusLabel.toLowerCase()} requests` : 'No subscription requests yet'}
              description={
                hasFilter
                  ? 'No requests match this status. Try another status or clear the filter to see every request.'
                  : 'When an organization requests a paid plan, it appears here for review and manual activation.'
              }
              action={
                hasFilter ? (
                  <Button variant="secondary" icon={RotateCcw} onClick={() => setRequestStatus('')}>
                    Clear status filter
                  </Button>
                ) : null
              }
              className="py-10"
            />
          ) : (
            <div
              className={cls('transition-opacity duration-200', requestsLoading && 'opacity-60')}
              aria-busy={requestsLoading}
            >
              <div className="table-shell hidden lg:block">
                <div className="overflow-x-auto">
                  <table className="data-table min-w-[1040px]">
                    <thead>
                      <tr>
                        <th>Organization</th>
                        <th>Plan</th>
                        <th>Type</th>
                        <th>Interval</th>
                        <th>Requested by</th>
                        <th>Requested at</th>
                        <th>Status</th>
                        <th className="text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {requests.map((row) => {
                        const conflicts = Array.isArray(row.usage_conflicts) ? row.usage_conflicts : []
                        const rowBusy = requestActionBusy && requestDialog?.request?.id === row.id
                        const disabled = requestActionBusy && !rowBusy
                        return (
                          <tr
                            key={row.id}
                            className="cursor-pointer transition-colors hover:bg-surface-2/60"
                            onClick={() => setViewRequest(row)}
                          >
                            <td>
                              <div className="flex items-center gap-3">
                                <Avatar name={row.organization_name || 'Organization'} size="sm" />
                                <span
                                  className="max-w-[200px] truncate font-semibold text-heading"
                                  title={row.organization_name || undefined}
                                >
                                  {row.organization_name || 'Organization'}
                                </span>
                              </div>
                            </td>
                            <td>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <Badge tone="indigo">{row.plan_name || 'Plan'}</Badge>
                                {conflicts.length ? (
                                  <Badge tone="amber">
                                    <TriangleAlert size={11} aria-hidden="true" />
                                    {conflicts.length} {conflicts.length === 1 ? 'conflict' : 'conflicts'}
                                  </Badge>
                                ) : null}
                              </div>
                            </td>
                            <td>
                              <Badge tone={REQUEST_TYPE_TONES[row.request_type] || 'slate'}>
                                {humanize(row.request_type || 'request')}
                              </Badge>
                            </td>
                            <td className="capitalize">{humanize(row.interval || 'monthly')}</td>
                            <td className="max-w-[180px] truncate" title={row.requested_by || undefined}>
                              {row.requested_by || '—'}
                            </td>
                            <td className="whitespace-nowrap tabular-nums">{formatDateTime(row.created_at)}</td>
                            <td>
                              <StatusBadge status={row.status} tone={REQUEST_STATUS_TONES[row.status]} />
                            </td>
                            <td onClick={(event) => event.stopPropagation()}>
                              <div className="flex flex-wrap justify-end gap-1.5">
                                {row.status === 'pending' ? (
                                  <>
                                    <Button
                                      size="sm"
                                      icon={Check}
                                      disabled={disabled}
                                      loading={rowBusy && requestDialog?.action === 'approve'}
                                      onClick={() => openRequestDialog(row, 'approve')}
                                    >
                                      Approve
                                    </Button>
                                    <Button
                                      size="sm"
                                      variant="danger"
                                      icon={X}
                                      disabled={disabled}
                                      onClick={() => openRequestDialog(row, 'reject')}
                                    >
                                      Reject
                                    </Button>
                                  </>
                                ) : row.status === 'approved' ? (
                                  <Button
                                    size="sm"
                                    icon={Zap}
                                    disabled={disabled}
                                    loading={rowBusy && requestDialog?.action === 'activate'}
                                    onClick={() => openRequestDialog(row, 'activate')}
                                  >
                                    Activate manually
                                  </Button>
                                ) : (
                                  <span className="text-muted">—</span>
                                )}
                              </div>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              <ul className="space-y-3 lg:hidden">
                {requests.map((row) => {
                  const conflicts = Array.isArray(row.usage_conflicts) ? row.usage_conflicts : []
                  const rowBusy = requestActionBusy && requestDialog?.request?.id === row.id
                  const disabled = requestActionBusy && !rowBusy
                  return (
                    <li
                      key={row.id}
                      className="cursor-pointer rounded-xl border border-border bg-surface-2/40 p-4 transition hover:border-indigo-300 hover:shadow-lift"
                      onClick={() => setViewRequest(row)}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-start gap-3">
                          <Avatar name={row.organization_name || 'Organization'} size="md" />
                          <div className="min-w-0">
                            <div className="truncate text-sm font-semibold text-heading">
                              {row.organization_name || 'Organization'}
                            </div>
                            <div className="mt-1 flex flex-wrap items-center gap-1.5">
                              <Badge tone="indigo">{row.plan_name || 'Plan'}</Badge>
                              <Badge tone={REQUEST_TYPE_TONES[row.request_type] || 'slate'}>
                                {humanize(row.request_type || 'request')}
                              </Badge>
                            </div>
                          </div>
                        </div>
                        <StatusBadge status={row.status} tone={REQUEST_STATUS_TONES[row.status]} />
                      </div>

                      {conflicts.length ? (
                        <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50/70 p-3 text-xs leading-5 dark:border-amber-500/30 dark:bg-amber-500/10">
                          <div className="flex items-center gap-1.5 font-semibold text-amber-800 dark:text-amber-300">
                            <TriangleAlert size={13} aria-hidden="true" />
                            {conflicts.length} usage {conflicts.length === 1 ? 'conflict' : 'conflicts'} with current plan
                          </div>
                          <ul className="mt-1 space-y-0.5 text-body">
                            {conflicts.map((conflict, index) => (
                              <li
                                key={`${conflict.resource_code || 'resource'}-${index}`}
                                className="flex flex-wrap items-baseline justify-between gap-x-3"
                              >
                                <span>{resourceLabel(conflict.resource_code)}</span>
                                <span className="tabular-nums text-muted">
                                  {resourceValue(conflict.used, conflict.unit)} used · limit{' '}
                                  {resourceValue(conflict.limit, conflict.unit)}
                                </span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ) : null}

                      <dl className="mt-3.5 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-border pt-3.5 text-sm">
                        <div>
                          <dt className="text-xs text-muted">Interval</dt>
                          <dd className="mt-0.5 font-medium capitalize text-heading">
                            {humanize(row.interval || 'monthly')}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-xs text-muted">Requested at</dt>
                          <dd className="mt-0.5 font-medium tabular-nums text-heading">
                            {formatDateTime(row.created_at)}
                          </dd>
                        </div>
                        <div className="col-span-2">
                          <dt className="text-xs text-muted">Requested by</dt>
                          <dd className="mt-0.5 truncate font-medium text-heading">{row.requested_by || '—'}</dd>
                        </div>
                      </dl>

                      {row.status === 'pending' ? (
                        <div
                          className="mt-4 flex flex-wrap justify-end gap-2 border-t border-border pt-3.5"
                          onClick={(event) => event.stopPropagation()}
                        >
                          <Button
                            size="sm"
                            variant="danger"
                            icon={X}
                            disabled={disabled}
                            onClick={() => openRequestDialog(row, 'reject')}
                          >
                            Reject
                          </Button>
                          <Button
                            size="sm"
                            icon={Check}
                            disabled={disabled}
                            loading={rowBusy && requestDialog?.action === 'approve'}
                            onClick={() => openRequestDialog(row, 'approve')}
                          >
                            Approve
                          </Button>
                        </div>
                      ) : row.status === 'approved' ? (
                        <div
                          className="mt-4 flex justify-end border-t border-border pt-3.5"
                          onClick={(event) => event.stopPropagation()}
                        >
                          <Button
                            size="sm"
                            icon={Zap}
                            disabled={disabled}
                            loading={rowBusy && requestDialog?.action === 'activate'}
                            onClick={() => openRequestDialog(row, 'activate')}
                          >
                            Activate manually
                          </Button>
                        </div>
                      ) : null}
                    </li>
                  )
                })}
              </ul>

              {requestsCount > requests.length ? (
                <p className="mt-4 border-t border-border pt-4 text-xs leading-5 text-muted">
                  Showing the first {formatNumber(requests.length)} of {formatNumber(requestsCount)} requests. Filter by
                  status to narrow the list.
                </p>
              ) : null}
            </div>
          )}
        </AdminPanel>
      </>
    )
  } else {
    /* ----------------------------- Usage ----------------------------- */

    const { rows, totals, maxStorage, query } = usageView

    content = (
      <>
        <PageHeader
          eyebrow="Platform administration"
          title="Usage oversight"
          description="Resource consumption for every organization on Collab. Figures are live and count active records only."
        />

        {overviewError ? (
          <Alert
            tone="error"
            className="mb-4"
            onDismiss={() => setOverviewError('')}
            action={
              <Button size="sm" variant="secondary" icon={RefreshCw} onClick={refreshAll} className="shrink-0">
                Retry
              </Button>
            }
          >
            {overviewError}
          </Alert>
        ) : null}

        {!overviewLoaded ? (
          <DashboardLoading label="Loading usage data…" />
        ) : (
          <div className={cls('transition-opacity duration-200', overviewLoading && 'opacity-60')} aria-busy={overviewLoading}>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard
                label="Organizations"
                value={formatNumber(rows.length)}
                hint={query ? 'Matching your search' : 'Organizations with usage records'}
                icon={Building2}
                tone="indigo"
              />
              <StatCard
                label="Employees"
                value={formatNumber(totals.employees)}
                hint="Active employee records"
                icon={Users}
                tone="blue"
              />
              <StatCard
                label="Projects"
                value={formatNumber(totals.projects)}
                hint="Active, non-archived projects"
                icon={FolderKanban}
                tone="green"
              />
              <StatCard
                label="Storage used"
                value={formatBytes(totals.storage)}
                hint="Documents, versions, and attachments"
                icon={HardDrive}
                tone="amber"
              />
            </div>

            <AdminPanel
              title="Organization resource consumption"
              description="Compare usage across organizations. Storage totals include documents, versions, and attachments."
              icon={Gauge}
              className="mt-4"
              action={
                <SearchInput
                  value={usageSearch}
                  onChange={setUsageSearch}
                  placeholder="Search organizations…"
                  className="w-full sm:w-64"
                  ariaLabel="Search usage by organization"
                  onClear={() => setUsageSearch('')}
                />
              }
            >
              {!rows.length ? (
                <EmptyState
                  icon={Gauge}
                  title={query ? 'No matching organizations' : 'No usage records'}
                  description={
                    query
                      ? 'No organization name matches your search. Try a different term or clear the search.'
                      : 'Usage appears here as organizations add employees, projects, and documents.'
                  }
                  action={
                    query ? (
                      <Button variant="secondary" icon={RotateCcw} onClick={() => setUsageSearch('')}>
                        Clear search
                      </Button>
                    ) : null
                  }
                  className="py-10"
                />
              ) : (
                <>
                  <div className="table-shell hidden lg:block">
                    <div className="overflow-x-auto">
                      <table className="data-table min-w-[760px]">
                        <thead>
                          <tr>
                            <th>Organization</th>
                            <th className="text-right">Employees</th>
                            <th className="text-right">Projects</th>
                            <th className="w-[30%] text-right">Storage</th>
                          </tr>
                        </thead>
                        <tbody>
                          {rows.map((row) => {
                            const storage = Number(row.storage_bytes) || 0
                            const width = Math.max((storage / maxStorage) * 100, storage > 0 ? 2 : 0)
                            return (
                              <tr
                                key={row.organization_id}
                                className="cursor-pointer transition-colors hover:bg-surface-2/60"
                                onClick={() => setViewUsage(row)}
                              >
                                <td>
                                  <div className="flex items-center gap-3">
                                    <Avatar name={row.organization_name || 'Organization'} size="sm" />
                                    <span
                                      className="max-w-[280px] truncate font-semibold text-heading"
                                      title={row.organization_name || undefined}
                                    >
                                      {row.organization_name || 'Organization'}
                                    </span>
                                  </div>
                                </td>
                                <td className="text-right font-medium tabular-nums text-heading">
                                  {formatNumber(row.employees ?? 0)}
                                </td>
                                <td className="text-right font-medium tabular-nums text-heading">
                                  {formatNumber(row.projects ?? 0)}
                                </td>
                                <td>
                                  <div className="flex items-center justify-end gap-3">
                                    <div className="h-1.5 w-full max-w-[140px] overflow-hidden rounded-full bg-surface-2">
                                      <div
                                        className="h-full rounded-full bg-indigo-500 transition-all duration-500"
                                        style={{ width: `${width}%` }}
                                      />
                                    </div>
                                    <span className="w-20 shrink-0 text-right font-medium tabular-nums text-heading">
                                      {formatBytes(storage)}
                                    </span>
                                  </div>
                                </td>
                              </tr>
                            )
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <ul className="space-y-3 lg:hidden">
                    {rows.map((row) => {
                      const storage = Number(row.storage_bytes) || 0
                      const width = Math.max((storage / maxStorage) * 100, storage > 0 ? 2 : 0)
                      return (
                        <li
                          key={row.organization_id}
                          className="cursor-pointer rounded-xl border border-border bg-surface-2/40 p-4 transition hover:border-indigo-300 hover:shadow-lift"
                          onClick={() => setViewUsage(row)}
                        >
                          <div className="flex items-center gap-3">
                            <Avatar name={row.organization_name || 'Organization'} size="md" />
                            <span className="min-w-0 flex-1 truncate text-sm font-semibold text-heading">
                              {row.organization_name || 'Organization'}
                            </span>
                          </div>
                          <dl className="mt-3.5 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-border pt-3.5 text-sm">
                            <div>
                              <dt className="text-xs text-muted">Employees</dt>
                              <dd className="mt-0.5 font-semibold tabular-nums text-heading">
                                {formatNumber(row.employees ?? 0)}
                              </dd>
                            </div>
                            <div>
                              <dt className="text-xs text-muted">Projects</dt>
                              <dd className="mt-0.5 font-semibold tabular-nums text-heading">
                                {formatNumber(row.projects ?? 0)}
                              </dd>
                            </div>
                            <div className="col-span-2">
                              <dt className="flex items-baseline justify-between text-xs text-muted">
                                <span>Storage</span>
                                <span className="font-semibold tabular-nums text-heading">{formatBytes(storage)}</span>
                              </dt>
                              <dd className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-surface-2">
                                <div
                                  className="h-full rounded-full bg-indigo-500"
                                  style={{ width: `${width}%` }}
                                />
                              </dd>
                            </div>
                          </dl>
                        </li>
                      )
                    })}
                  </ul>
                </>
              )}
            </AdminPanel>
          </div>
        )}
      </>
    )
  }

  /* ----------------------------- Return + overlays ----------------------------- */

  const orgDialogBusy = orgActionBusy
  const archiveBusy = Boolean(planDialog && planBusyKey === `${planDialog.plan?.id}:archive`)
  const requestBusy = requestActionBusy
  const requestAction = requestDialog?.action
  const requestTarget = requestDialog?.request

  return (
    <div className="min-h-dvh bg-app-bg">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[272px] flex-col bg-sidebar lg:flex">{sidebarInner}</aside>

      {navOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation">
          <div
            className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm"
            onClick={() => setNavOpen(false)}
            aria-hidden="true"
          />
          <aside className="animate-slide-in-left absolute inset-y-0 left-0 flex w-[min(300px,86vw)] flex-col bg-sidebar shadow-2xl">
            <button
              type="button"
              onClick={() => setNavOpen(false)}
              className="absolute right-3 top-4 grid size-9 place-items-center rounded-lg text-slate-400 transition hover:bg-white/10 hover:text-white"
              aria-label="Close navigation"
            >
              <X size={18} />
            </button>
            {sidebarInner}
          </aside>
        </div>
      ) : null}

      <main className="min-h-dvh lg:pl-[272px]">
        {topbar}
        <div className="page-shell">{content}</div>
      </main>

      <ConfirmDialog
        open={Boolean(orgDialog)}
        onClose={closeOrgDialog}
        onConfirm={confirmOrgAction}
        title={
          orgDialog
            ? `${orgDialog.action === 'suspend' ? 'Suspend' : 'Reactivate'} ${orgDialog.organization?.name || 'organization'}?`
            : ''
        }
        description={
          orgDialog
            ? orgDialog.action === 'suspend'
              ? 'Members of this organization will lose access until a platform administrator reactivates the organization. No data is deleted.'
              : 'Members of this organization will be able to sign in again with their existing plan and data.'
            : ''
        }
        confirmLabel={
          orgDialog?.action === 'suspend'
            ? orgDialogBusy
              ? 'Suspending…'
              : 'Suspend organization'
            : orgDialogBusy
              ? 'Reactivating…'
              : 'Reactivate organization'
        }
        cancelLabel={orgDialog?.action === 'suspend' ? 'Keep active' : 'Cancel'}
        tone={orgDialog?.action === 'suspend' ? 'danger' : 'primary'}
        busy={orgDialogBusy}
      >
        {orgDialogError ? (
          <Alert tone="error" className="mt-4" onDismiss={() => setOrgDialogError('')}>
            {orgDialogError}
          </Alert>
        ) : null}
      </ConfirmDialog>

      <ConfirmDialog
        open={Boolean(planDialog)}
        onClose={closePlanDialog}
        onConfirm={() => planDialog && runPlanAction(planDialog.plan, planDialog.action)}
        title={planDialog ? `Archive ${planDialog.plan?.name || 'plan'}?` : ''}
        description={
          planDialog
            ? `Archived plans are hidden from organizations and become read-only. Existing subscriptions on ${planDialog.plan?.name || 'this plan'} are not changed.`
            : ''
        }
        confirmLabel={archiveBusy ? 'Archiving…' : 'Archive plan'}
        cancelLabel="Keep plan"
        tone="danger"
        busy={archiveBusy}
      >
        {planDialogError ? (
          <Alert tone="error" className="mt-4" onDismiss={() => setPlanDialogError('')}>
            {planDialogError}
          </Alert>
        ) : null}
      </ConfirmDialog>

      <Modal
        open={createOpen}
        onClose={closeCreatePlan}
        title="Create a draft plan"
        description="Draft plans stay hidden from organizations until you publish them."
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={closeCreatePlan} disabled={creatingPlan}>
              Cancel
            </Button>
            <Button type="submit" form="create-plan-form" icon={Plus} loading={creatingPlan}>
              {creatingPlan ? 'Creating…' : 'Create draft plan'}
            </Button>
          </>
        }
      >
        <form id="create-plan-form" onSubmit={submitCreatePlan} noValidate className="space-y-4">
          {planFormError ? (
            <Alert tone="error" onDismiss={() => setPlanFormError('')}>
              {planFormError}
            </Alert>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Plan name" htmlFor="plan_name" error={planFormErrors.name} required>
              <input
                id="plan_name"
                className="input"
                type="text"
                value={planForm.name}
                onChange={(event) => updatePlanField('name', event.target.value)}
                placeholder="Business Plus"
                maxLength={100}
                disabled={creatingPlan}
                data-autofocus
              />
            </Field>
            <Field
              label="Plan code"
              htmlFor="plan_code"
              error={planFormErrors.code}
              hint="Lowercase letters, numbers, and hyphens. Must be unique."
              required
            >
              <input
                id="plan_code"
                className="input font-mono"
                type="text"
                value={planForm.code}
                onChange={(event) => {
                  setCodeTouched(true)
                  updatePlanField('code', event.target.value)
                }}
                placeholder="business-plus"
                maxLength={40}
                disabled={creatingPlan}
              />
            </Field>
          </div>

          <Field
            label="Short description"
            htmlFor="plan_short_description"
            error={planFormErrors.short_description}
            hint="Shown on the plan card in the organization plan picker."
          >
            <input
              id="plan_short_description"
              className="input"
              type="text"
              value={planForm.short_description}
              onChange={(event) => updatePlanField('short_description', event.target.value)}
              placeholder="For growing teams that need more capacity."
              maxLength={300}
              disabled={creatingPlan}
            />
          </Field>

          <Field
            label="Description"
            htmlFor="plan_description"
            error={planFormErrors.description}
            hint="Optional longer description shown on the plan details."
          >
            <textarea
              id="plan_description"
              className="textarea"
              rows={3}
              value={planForm.description}
              onChange={(event) => updatePlanField('description', event.target.value)}
              placeholder="Describe who this plan is for and what it includes."
              maxLength={2000}
              disabled={creatingPlan}
            />
          </Field>

          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Currency" htmlFor="plan_currency" error={planFormErrors.currency} required>
              <input
                id="plan_currency"
                className="input uppercase tabular-nums"
                type="text"
                value={planForm.currency}
                onChange={(event) =>
                  updatePlanField('currency', event.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3))
                }
                placeholder="USD"
                maxLength={3}
                disabled={creatingPlan}
              />
            </Field>
            <Field label="Monthly price" htmlFor="plan_monthly_price" error={planFormErrors.monthly_price}>
              <input
                id="plan_monthly_price"
                className="input tabular-nums"
                type="number"
                min="0"
                step="0.01"
                inputMode="decimal"
                value={planForm.monthly_price}
                onChange={(event) => updatePlanField('monthly_price', event.target.value)}
                placeholder="Leave blank for custom"
                disabled={creatingPlan}
              />
            </Field>
            <Field label="Annual price" htmlFor="plan_annual_price" error={planFormErrors.annual_price}>
              <input
                id="plan_annual_price"
                className="input tabular-nums"
                type="number"
                min="0"
                step="0.01"
                inputMode="decimal"
                value={planForm.annual_price}
                onChange={(event) => updatePlanField('annual_price', event.target.value)}
                placeholder="Leave blank for custom"
                disabled={creatingPlan}
              />
            </Field>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Trial days" htmlFor="plan_trial_days" error={planFormErrors.trial_days}>
              <input
                id="plan_trial_days"
                className="input tabular-nums"
                type="number"
                min="0"
                max="32767"
                step="1"
                inputMode="numeric"
                value={planForm.trial_days}
                onChange={(event) => updatePlanField('trial_days', event.target.value)}
                disabled={creatingPlan}
              />
            </Field>
            <Field
              label="Display order"
              htmlFor="plan_display_order"
              error={planFormErrors.display_order}
              hint="Lower numbers appear first."
            >
              <input
                id="plan_display_order"
                className="input tabular-nums"
                type="number"
                min="0"
                max="32767"
                step="1"
                inputMode="numeric"
                value={planForm.display_order}
                onChange={(event) => updatePlanField('display_order', event.target.value)}
                disabled={creatingPlan}
              />
            </Field>
            <div className="flex flex-col justify-center pt-1 sm:pt-6">
              <label
                htmlFor="plan_featured"
                className="inline-flex cursor-pointer items-center gap-2.5 text-sm font-medium text-body"
              >
                <input
                  id="plan_featured"
                  type="checkbox"
                  className="size-4 rounded border-border-strong accent-indigo-600"
                  checked={planForm.is_featured}
                  onChange={(event) => updatePlanField('is_featured', event.target.checked)}
                  disabled={creatingPlan}
                />
                Feature this plan
              </label>
              <p className="mt-1 text-xs text-muted">Featured plans are highlighted in the picker.</p>
            </div>
          </div>

          <Alert tone="info" title="Draft only">
            This creates a draft plan with no limits or features. Configure them through the plan API before
            publishing.
          </Alert>
        </form>
      </Modal>

      <Modal
        open={Boolean(requestDialog)}
        onClose={closeRequestDialog}
        title={requestDialogCopy.title}
        description={requestDialogCopy.description}
        size="md"
        footer={
          <>
            <Button variant="secondary" onClick={closeRequestDialog} disabled={requestBusy}>
              Cancel
            </Button>
            {requestAction === 'approve' ? (
              <Button icon={CircleCheck} loading={requestBusy} onClick={submitRequestAction}>
                {requestBusy ? 'Approving…' : 'Approve request'}
              </Button>
            ) : requestAction === 'reject' ? (
              <Button variant="danger" icon={X} loading={requestBusy} onClick={submitRequestAction}>
                {requestBusy ? 'Rejecting…' : 'Reject request'}
              </Button>
            ) : (
              <Button icon={Zap} loading={requestBusy} onClick={submitRequestAction}>
                {requestBusy ? 'Activating…' : 'Activate plan'}
              </Button>
            )}
          </>
        }
      >
        {requestDialog && requestTarget ? (
          <div className="space-y-4">
            {requestActionError ? (
              <Alert tone="error" onDismiss={() => setRequestActionError('')}>
                {requestActionError}
              </Alert>
            ) : null}

            <div className="rounded-xl border border-border bg-surface-2/50 p-4">
              <dl className="space-y-2.5">
                <DetailRow label="Organization">
                  <span className="inline-flex items-center gap-2">
                    <Avatar name={requestTarget.organization_name || 'Organization'} size="xs" />
                    <span className="truncate">{requestTarget.organization_name || 'Organization'}</span>
                  </span>
                </DetailRow>
                <DetailRow label="Plan">
                  <Badge tone="indigo">{requestTarget.plan_name || 'Plan'}</Badge>
                </DetailRow>
                <DetailRow label="Request type">
                  <Badge tone={REQUEST_TYPE_TONES[requestTarget.request_type] || 'slate'}>
                    {humanize(requestTarget.request_type || 'request')}
                  </Badge>
                </DetailRow>
                <DetailRow label="Interval">
                  <span className="capitalize">{humanize(requestTarget.interval || 'monthly')}</span>
                </DetailRow>
                <DetailRow label="Requested by">
                  <span className="break-all">{requestTarget.requested_by || '—'}</span>
                </DetailRow>
                <DetailRow label="Requested at">
                  <span className="tabular-nums">{formatDateTime(requestTarget.created_at)}</span>
                </DetailRow>
              </dl>

              {Array.isArray(requestTarget.usage_conflicts) && requestTarget.usage_conflicts.length ? (
                <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50/70 p-3 dark:border-amber-500/30 dark:bg-amber-500/10">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-800 dark:text-amber-300">
                    <TriangleAlert size={13} aria-hidden="true" />
                    Current usage exceeds the requested plan
                  </div>
                  <ul className="mt-1.5 space-y-1 text-xs leading-5 text-body">
                    {requestTarget.usage_conflicts.map((conflict, index) => (
                      <li
                        key={`${conflict.resource_code || 'resource'}-${index}`}
                        className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5"
                      >
                        <span>{resourceLabel(conflict.resource_code)}</span>
                        <span className="tabular-nums text-muted">
                          <strong className="font-semibold text-heading">{resourceValue(conflict.used, conflict.unit)}</strong>{' '}
                          used · limit {resourceValue(conflict.limit, conflict.unit)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>

            {requestAction === 'activate' ? (
              <>
                <Field
                  label="Activation reason"
                  htmlFor="activation_reason"
                  hint="Recorded in the subscription history for this organization."
                  required
                >
                  <textarea
                    id="activation_reason"
                    className="textarea"
                    rows={3}
                    value={activation.reason}
                    onChange={(event) => {
                      setActivation((current) => ({ ...current, reason: event.target.value }))
                      if (requestActionError) setRequestActionError('')
                    }}
                    placeholder="e.g. Payment confirmed by finance on invoice #1042"
                    maxLength={500}
                    disabled={requestBusy}
                    data-autofocus
                  />
                </Field>

                <div className="grid gap-4 sm:grid-cols-2">
                  <Field
                    label="Access ends (optional)"
                    htmlFor="activation_ends_at"
                    hint="Leave blank to default to 30 days for monthly or 365 days for annual plans."
                  >
                    <input
                      id="activation_ends_at"
                      type="datetime-local"
                      className="input tabular-nums"
                      min={toDateTimeLocal()}
                      value={activation.ends_at}
                      onChange={(event) => {
                        setActivation((current) => ({ ...current, ends_at: event.target.value }))
                        if (requestActionError) setRequestActionError('')
                      }}
                      disabled={requestBusy}
                    />
                  </Field>
                  <Field
                    label="Internal notes (optional)"
                    htmlFor="activation_notes"
                    hint="Only visible to platform administrators."
                  >
                    <input
                      id="activation_notes"
                      type="text"
                      className="input"
                      value={activation.notes}
                      onChange={(event) => setActivation((current) => ({ ...current, notes: event.target.value }))}
                      placeholder="Reference or handover notes"
                      maxLength={500}
                      disabled={requestBusy}
                    />
                  </Field>
                </div>

                <Alert tone="info" title="This is not a payment confirmation">
                  Activating applies {requestTarget.plan_name || 'the plan'} immediately and replaces the organization's
                  current active subscription. No charge is recorded in Collab.
                </Alert>
              </>
            ) : (
              <Field
                label={requestAction === 'reject' ? 'Rejection note (optional)' : 'Approval note (optional)'}
                htmlFor="request_note"
                hint={
                  requestAction === 'reject'
                    ? 'Shared with the organization so they understand why the request was rejected.'
                    : 'Recorded on the request for other platform administrators.'
                }
              >
                <textarea
                  id="request_note"
                  className="textarea"
                  rows={3}
                  value={requestNote}
                  onChange={(event) => setRequestNote(event.target.value)}
                  placeholder={
                    requestAction === 'reject'
                      ? 'e.g. Requested limits are not available on your account yet.'
                      : 'e.g. Verified against invoice #1042.'
                  }
                  maxLength={1000}
                  disabled={requestBusy}
                />
              </Field>
            )}
          </div>
        ) : null}
      </Modal>

      <Modal
        open={Boolean(viewOrg)}
        onClose={() => setViewOrg(null)}
        title={viewOrg?.name || 'Organization details'}
        description={viewOrg?.slug ? `Organization · ${viewOrg.slug}` : 'Organization details'}
        size="md"
        footer={
          <Button variant="secondary" onClick={() => setViewOrg(null)}>
            Close
          </Button>
        }
      >
        {viewOrg ? (
          <dl className="space-y-3.5">
            <DetailRow label="Organization">
              <span className="inline-flex items-center gap-2">
                <Avatar name={viewOrg.name || 'Organization'} size="xs" />
                <span>{viewOrg.name || '—'}</span>
              </span>
            </DetailRow>
            <DetailRow label="Slug">{viewOrg.slug || '—'}</DetailRow>
            <DetailRow label="Status">
              <StatusBadge status={viewOrg.status} tone={ORG_TONES[viewOrg.status]} />
            </DetailRow>
            <DetailRow label="Owner">
              <span className="break-all">{viewOrg.owner_email || '—'}</span>
            </DetailRow>
            <DetailRow label="Plan">
              {viewOrg.subscription ? (
                <Badge tone="indigo">{viewOrg.subscription}</Badge>
              ) : (
                'No active plan'
              )}
            </DetailRow>
            <DetailRow label="Employees">
              <span className="tabular-nums">{formatNumber(viewOrg.employees ?? 0)}</span>
            </DetailRow>
            <DetailRow label="Projects">
              <span className="tabular-nums">{formatNumber(viewOrg.projects ?? 0)}</span>
            </DetailRow>
            <DetailRow label="Storage">
              <span className="tabular-nums">{formatBytes(viewOrg.storage_bytes || 0)}</span>
            </DetailRow>
            {viewOrg.id != null ? <DetailRow label="Organization ID">{String(viewOrg.id)}</DetailRow> : null}
            {viewOrg.created_at ? (
              <DetailRow label="Created">
                <span className="tabular-nums">{formatDateTime(viewOrg.created_at)}</span>
              </DetailRow>
            ) : null}
          </dl>
        ) : null}
      </Modal>

      <Modal
        open={Boolean(viewPlan)}
        onClose={() => setViewPlan(null)}
        title={viewPlan?.name || 'Plan details'}
        description={viewPlan?.code ? `Plan · ${viewPlan.code}` : 'Plan details'}
        size="md"
        footer={
          <Button variant="secondary" onClick={() => setViewPlan(null)}>
            Close
          </Button>
        }
      >
        {viewPlan ? (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={viewPlan.status} tone={PLAN_TONES[viewPlan.status]} />
              {viewPlan.is_featured ? (
                <Badge tone="indigo">
                  <Sparkles size={11} aria-hidden="true" />
                  Featured
                </Badge>
              ) : null}
              {viewPlan.status === 'published' && viewPlan.is_public ? (
                <Badge tone="green" dot>
                  Public
                </Badge>
              ) : (
                <Badge tone="slate">Hidden</Badge>
              )}
            </div>

            {viewPlan.short_description || viewPlan.description ? (
              <div className="rounded-xl border border-border bg-surface-2/40 p-4">
                {viewPlan.short_description ? (
                  <p className="text-sm font-medium text-heading">{viewPlan.short_description}</p>
                ) : null}
                {viewPlan.description ? (
                  <p className="mt-1.5 whitespace-pre-wrap text-sm leading-6 text-body">
                    {viewPlan.description}
                  </p>
                ) : null}
              </div>
            ) : null}

            <dl className="space-y-3.5">
              <DetailRow label="Code">
                <span className="font-mono">{viewPlan.code || '—'}</span>
              </DetailRow>
              <DetailRow label="Monthly price">
                {planPriceLabel(viewPlan.monthly_price, viewPlan.currency)}
              </DetailRow>
              <DetailRow label="Annual price">
                {planPriceLabel(viewPlan.annual_price, viewPlan.currency)}
              </DetailRow>
              <DetailRow label="Currency">{viewPlan.currency || 'USD'}</DetailRow>
              <DetailRow label="Trial days">
                <span className="tabular-nums">{formatNumber(viewPlan.trial_days ?? 0)}</span>
              </DetailRow>
              <DetailRow label="Display order">
                <span className="tabular-nums">{formatNumber(viewPlan.display_order ?? 0)}</span>
              </DetailRow>
              <DetailRow label="Subscribers">
                <span className="tabular-nums">{formatNumber(viewPlan.subscriber_count ?? 0)}</span>
              </DetailRow>
              {viewPlan.created_at ? (
                <DetailRow label="Created">
                  <span className="tabular-nums">{formatDateTime(viewPlan.created_at)}</span>
                </DetailRow>
              ) : null}
              {viewPlan.updated_at ? (
                <DetailRow label="Last updated">
                  <span className="tabular-nums">{formatDateTime(viewPlan.updated_at)}</span>
                </DetailRow>
              ) : null}
            </dl>
          </div>
        ) : null}
      </Modal>

      <Modal
        open={Boolean(viewRequest)}
        onClose={() => setViewRequest(null)}
        title={viewRequest?.organization_name || 'Subscription request'}
        description={
          viewRequest ? `Subscription request · ${formatDateTime(viewRequest.created_at)}` : ''
        }
        size="md"
        footer={
          <Button variant="secondary" onClick={() => setViewRequest(null)}>
            Close
          </Button>
        }
      >
        {viewRequest ? (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge
                status={viewRequest.status}
                tone={REQUEST_STATUS_TONES[viewRequest.status]}
              />
              <Badge tone="indigo">{viewRequest.plan_name || 'Plan'}</Badge>
              <Badge tone={REQUEST_TYPE_TONES[viewRequest.request_type] || 'slate'}>
                {humanize(viewRequest.request_type || 'request')}
              </Badge>
            </div>

            <dl className="space-y-3.5 rounded-xl border border-border bg-surface-2/40 p-4">
              <DetailRow label="Organization">
                <span className="inline-flex items-center gap-2">
                  <Avatar name={viewRequest.organization_name || 'Organization'} size="xs" />
                  <span className="truncate">{viewRequest.organization_name || 'Organization'}</span>
                </span>
              </DetailRow>
              <DetailRow label="Plan">
                <Badge tone="indigo">{viewRequest.plan_name || 'Plan'}</Badge>
              </DetailRow>
              <DetailRow label="Request type">
                <Badge tone={REQUEST_TYPE_TONES[viewRequest.request_type] || 'slate'}>
                  {humanize(viewRequest.request_type || 'request')}
                </Badge>
              </DetailRow>
              <DetailRow label="Interval">
                <span className="capitalize">{humanize(viewRequest.interval || 'monthly')}</span>
              </DetailRow>
              <DetailRow label="Requested by">
                <span className="break-all">{viewRequest.requested_by || '—'}</span>
              </DetailRow>
              <DetailRow label="Requested at">
                <span className="tabular-nums">{formatDateTime(viewRequest.created_at)}</span>
              </DetailRow>
            </dl>

            {Array.isArray(viewRequest.usage_conflicts) && viewRequest.usage_conflicts.length ? (
              <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3 dark:border-amber-500/30 dark:bg-amber-500/10">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-800 dark:text-amber-300">
                  <TriangleAlert size={13} aria-hidden="true" />
                  Current usage exceeds the requested plan
                </div>
                <ul className="mt-1.5 space-y-1 text-xs leading-5 text-body">
                  {viewRequest.usage_conflicts.map((conflict, index) => (
                    <li
                      key={`${conflict.resource_code || 'resource'}-${index}`}
                      className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5"
                    >
                      <span>{resourceLabel(conflict.resource_code)}</span>
                      <span className="tabular-nums text-muted">
                        <strong className="font-semibold text-heading">
                          {resourceValue(conflict.used, conflict.unit)}
                        </strong>{' '}
                        used · limit {resourceValue(conflict.limit, conflict.unit)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        ) : null}
      </Modal>

      <Modal
        open={Boolean(viewUsage)}
        onClose={() => setViewUsage(null)}
        title={viewUsage?.organization_name || 'Organization usage'}
        description="Resource consumption for this organization."
        size="md"
        footer={
          <Button variant="secondary" onClick={() => setViewUsage(null)}>
            Close
          </Button>
        }
      >
        {viewUsage ? (
          <dl className="space-y-3.5">
            <DetailRow label="Organization">
              <span className="inline-flex items-center gap-2">
                <Avatar name={viewUsage.organization_name || 'Organization'} size="xs" />
                <span>{viewUsage.organization_name || 'Organization'}</span>
              </span>
            </DetailRow>
            <DetailRow label="Employees">
              <span className="tabular-nums">{formatNumber(viewUsage.employees ?? 0)}</span>
            </DetailRow>
            <DetailRow label="Projects">
              <span className="tabular-nums">{formatNumber(viewUsage.projects ?? 0)}</span>
            </DetailRow>
            <DetailRow label="Storage">
              <span className="tabular-nums">{formatBytes(Number(viewUsage.storage_bytes) || 0)}</span>
            </DetailRow>
            {viewUsage.organization_id != null ? (
              <DetailRow label="Organization ID">{String(viewUsage.organization_id)}</DetailRow>
            ) : null}
          </dl>
        ) : null}
      </Modal>
    </div>
  )
}

