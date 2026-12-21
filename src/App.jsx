import { useState } from 'react'
import { BrowserRouter, Link, Navigate, Route, Routes, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ArrowRight, BarChart3, BookOpen, Building2, CalendarDays, Check, ChevronDown, CircleHelp, Clock3, CreditCard, FolderKanban, LayoutDashboard, LogOut, MessageCircle, Plus, ShieldCheck, Users, UsersRound } from 'lucide-react'
import { z } from 'zod'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { AuthProvider, useAuth } from './context/AuthContext'
import { OrganizationProvider, useOrganization } from './context/OrganizationContext'
import api from './lib/api'
import Workforce from './Workforce'
import Communication from './Communication'
import Projects from './Projects'
import Documents from './Documents'
import Analytics from './Analytics'
import Billing from './Billing'
import PlatformAdmin, { PlatformAdminLogin } from './PlatformAdmin'

const loginSchema = z.object({ email: z.string().email('Enter a valid email'), password: z.string().min(1, 'Enter your password') })
const registerSchema = z.object({ first_name: z.string().min(1, 'First name is required'), last_name: z.string().min(1, 'Last name is required'), email: z.string().email('Enter a valid email'), password: z.string().min(10, 'Use at least 10 characters'), password_confirm: z.string(), accept_terms: z.boolean().refine(Boolean, 'Accept the terms to continue') }).refine((value) => value.password === value.password_confirm, { path: ['password_confirm'], message: 'Passwords do not match' })

function Field({ label, error, ...props }) {
  return <label className="mb-4 flex flex-col gap-2 text-xs font-semibold text-slate-700 [&_input]:h-11 [&_input]:rounded-lg [&_input]:border [&_input]:border-slate-200 [&_input]:bg-white [&_input]:px-3 [&_input]:text-slate-800 [&_input]:outline-none [&_input:focus]:border-indigo-500 [&_input:focus]:ring-4 [&_input:focus]:ring-indigo-100 [&_small]:text-rose-600"><span>{label}</span><input {...props} />{error && <small>{error.message || error}</small>}</label>
}

function AuthPage({ register = false }) {
  const { login, register: signup } = useAuth()
  const navigate = useNavigate()
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const schema = register ? registerSchema : loginSchema
  const { register: bind, handleSubmit, formState: { errors } } = useForm({ resolver: zodResolver(schema), defaultValues: { accept_terms: false } })
  const submit = async (values) => {
    setError(''); setNotice(''); setBusy(true)
    try {
      if (register) {
        await signup(values)
        setNotice('Your account is ready. You can sign in now.')
      } else {
        await login(values)
        navigate('/app')
      }
    } catch (err) { setError(err.response?.data?.message || Object.values(err.response?.data || {}).flat().join(' ') || 'Something went wrong. Please try again.') }
    finally { setBusy(false) }
  }
  return <main className="grid min-h-screen place-items-center bg-[radial-gradient(ellipse_at_50%_-25%,#e3e8ff,transparent_55%),#f7f8fb] px-5 py-10"><section className="w-full max-w-[460px] rounded-2xl border border-slate-200 bg-white px-7 py-9 shadow-xl sm:px-11">
    <div className="flex items-center gap-2.5 font-bold tracking-tight text-slate-800"><span className="grid size-[34px] place-items-center rounded-xl bg-indigo-50 text-indigo-600"><Building2 size={19} /></span><span>Collab<span className="text-indigo-600">.</span></span></div>
    <div className="mt-9 text-[10px] font-bold tracking-[1.35px] text-slate-400">WORKSPACE PLATFORM</div><h1>{register ? 'Create your account' : 'Welcome back'}</h1>
    <p className="mb-5 text-[13px] leading-relaxed text-slate-500">{register ? 'Set up your account to start building a better way to work.' : 'Sign in to continue to your workspace.'}</p>
    {error && <div className="my-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs leading-relaxed text-rose-700">{error}</div>}{notice && <div className="my-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs leading-relaxed text-emerald-700">{notice}</div>}
    <form onSubmit={handleSubmit(submit)} noValidate>
      {register && <div className="grid grid-cols-1 gap-3 sm:grid-cols-2"><Field label="First name" autoComplete="given-name" error={errors.first_name} {...bind('first_name')} /><Field label="Last name" autoComplete="family-name" error={errors.last_name} {...bind('last_name')} /></div>}
      <Field label="Work email" type="email" autoComplete="email" placeholder="you@company.com" error={errors.email} {...bind('email')} />
      <Field label="Password" type="password" autoComplete={register ? 'new-password' : 'current-password'} placeholder={register ? 'At least 10 characters' : 'Your password'} error={errors.password} {...bind('password')} />
      {register && <><Field label="Confirm password" type="password" autoComplete="new-password" error={errors.password_confirm} {...bind('password_confirm')} /><label className="mt-2 flex items-center gap-2 text-xs text-slate-500 [&_input]:accent-indigo-600"><input type="checkbox" {...bind('accept_terms')} /><span>I accept the terms and conditions</span></label>{errors.accept_terms && <small>{errors.accept_terms.message}</small>}</>}
      <button className="mt-4 inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 text-xs font-bold text-white shadow-md shadow-indigo-200 transition hover:bg-indigo-700 disabled:cursor-wait disabled:opacity-60" disabled={busy}>{busy ? 'Please wait…' : register ? 'Create account' : 'Sign in'} <ArrowRight size={17} /></button>
    </form>
    {!register && <Link className="my-3 block text-right text-xs text-indigo-600 no-underline" to="/forgot-password">Forgot password?</Link>}
    <p className="my-6 text-center text-xs text-slate-500 [&_a]:font-bold [&_a]:text-indigo-600 [&_a]:no-underline">{register ? 'Already have an account?' : 'New to Collab?'} <Link to={register ? '/login' : '/register'}>{register ? 'Sign in' : 'Create account'}</Link></p>
    <div className="flex items-center justify-center gap-2 border-t border-slate-100 pt-4 text-[10px] text-slate-400"><ShieldCheck size={15} /> Your account is protected with secure authentication</div>
  </section></main>
}

function Protected({ children }) {
  const { user, loading } = useAuth()
  if (loading) return <div className="grid min-h-screen place-items-center text-sm text-slate-500">Loading your workspace…</div>
  return user ? children : <Navigate to="/login" replace />
}

function AppShell() {
  const { user, logout } = useAuth()
  const { organizations, current, switchOrganization, refresh } = useOrganization()
  const navigate = useNavigate()
  const { section = 'overview' } = useParams()
  const [showCreate, setShowCreate] = useState(false)
  const [name, setName] = useState('')
  const [slug, setSlug] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const create = async (event) => {
    event.preventDefault(); setBusy(true); setError('')
    try { await api.post('/organizations/', { name, slug }); await refresh(); setShowCreate(false); setName(''); setSlug('') }
    catch (err) { setError(err.response?.data?.slug?.[0] || 'Unable to create workspace.') }
    finally { setBusy(false) }
  }
  const signOut = async () => { await logout(); navigate('/login') }
  const nav = [['overview', 'Overview', LayoutDashboard], ['projects', 'Projects', FolderKanban], ['documents', 'Documents & knowledge', BookOpen], ['analytics', 'Analytics & reports', BarChart3], ['communication', 'Team communication', MessageCircle], ['billing', 'Plan & billing', CreditCard], ['employees', 'Employees', Users], ['departments', 'Departments', Building2], ['teams', 'Teams', UsersRound], ['org-chart', 'Organization chart', UsersRound], ['schedules', 'Schedules', CalendarDays], ['shifts', 'Shifts', Clock3], ['attendance', 'Attendance', Check], ['leave', 'Leave', CalendarDays], ['availability', 'Availability', ShieldCheck]]
  return <div className="min-h-screen bg-slate-50 md:flex"><aside className="z-10 flex w-full flex-col border-r border-slate-200 bg-white p-4 md:fixed md:inset-y-0 md:left-0 md:w-[245px] md:p-5"><Link className="mb-3 flex items-center gap-2.5 border-b border-slate-100 pb-4 font-bold tracking-tight text-slate-800 md:mb-0 md:pb-6" to="/app"><span className="grid size-[34px] place-items-center rounded-xl bg-indigo-50 text-indigo-600"><Building2 size={18} /></span><span>Collab<span className="text-indigo-600">.</span></span></Link>
    <div className="border-b border-slate-100 px-1 py-4 [&>label]:mb-2 [&>label]:block [&>label]:text-[9px] [&>label]:font-bold [&>label]:tracking-widest [&>label]:text-slate-400"><label>WORKSPACE</label><div className="relative [&_select]:h-10 [&_select]:w-full [&_select]:appearance-none [&_select]:rounded-lg [&_select]:border [&_select]:border-slate-200 [&_select]:bg-white [&_select]:pl-3 [&_select]:pr-9 [&_select]:text-xs [&_svg]:pointer-events-none [&_svg]:absolute [&_svg]:right-3 [&_svg]:top-3 [&_svg]:text-slate-400"><select value={current?.id || ''} onChange={(event) => switchOrganization(event.target.value)}><option value="">Select a workspace</option>{organizations.map((org) => <option key={org.id} value={org.id}>{org.name}</option>)}</select><ChevronDown size={15} /></div><button className="mt-2 inline-flex items-center gap-2 rounded-md px-2 py-2 text-xs font-semibold text-indigo-600 hover:bg-indigo-50" onClick={() => setShowCreate(true)}><Plus size={16} /> Create workspace</button></div>
    <div className="hidden space-y-1 pt-5 md:block"><div className="mb-2 ml-2 text-[9px] font-bold tracking-widest text-slate-400">PEOPLE & OPERATIONS</div>{nav.map(([path, title, Icon]) => <Link key={path} className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-xs no-underline transition ${section === path ? 'bg-indigo-50 font-bold text-indigo-700' : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'}`} to={path === 'overview' ? '/app' : `/app/${path}`}><Icon size={17} /> {title}</Link>)}</div>
    <div className="mt-auto hidden md:block"><button className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-xs text-slate-500 no-underline hover:bg-slate-50 hover:text-slate-800" onClick={signOut}><LogOut size={17} /> Sign out</button><div className="mt-3 flex items-center gap-2 border-t border-slate-100 px-1 pt-4"><div className="grid size-8 shrink-0 place-items-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-700">{user?.first_name?.[0] || user?.email?.[0] || 'U'}</div><div className="flex min-w-0 flex-1 flex-col gap-1 [&_strong]:text-[11px] [&_span]:overflow-hidden [&_span]:text-ellipsis [&_span]:text-[9px] [&_span]:text-slate-400"><strong>{user?.first_name || 'Your account'}</strong><span>{user?.email}</span></div><CircleHelp size={16} /></div></div>
  </aside><main className="w-full md:ml-[245px] md:w-[calc(100%-245px)]"><header className="flex h-[76px] items-center justify-between border-b border-slate-200 bg-white px-5 sm:px-12"><div><div className="text-[10px] text-slate-400 [&_span]:px-1.5 [&_span]:text-slate-300">Workspace <span>/</span> {section}</div><h2>{current?.name || 'Welcome to Collab'}</h2></div><span className="rounded-full border border-slate-200 px-3 py-1.5 text-[10px] font-semibold text-slate-500">{current?.role || 'Personal account'}</span></header>
    {current ? section === 'communication' ? <Communication /> : section === 'projects' ? <Projects /> : section === 'documents' ? <Documents /> : section === 'analytics' ? <Analytics /> : section === 'billing' ? <Billing /> : <Workforce section={section} user={user} /> : <section className="mx-auto max-w-[1060px] px-5 py-8 sm:px-12 sm:py-11 [&_h1]:my-2 [&_h1]:font-bold [&_h1]:tracking-tight [&_h1]:text-slate-800 [&_h1]:text-2xl [&_h2]:font-bold [&_h2]:text-slate-800 [&_h3]:font-bold [&_h3]:text-slate-800 [&_p]:text-slate-500"><div className="mb-7 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center"><div><div className="mt-9 text-[10px] font-bold tracking-[1.35px] text-slate-400">YOUR WORKSPACE</div><h1>Start with a workspace.</h1><p className="mb-5 text-[13px] leading-relaxed text-slate-500">Create your organization to bring your team together.</p></div><button className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 text-xs font-bold text-white shadow-md shadow-indigo-200 transition hover:bg-indigo-700 disabled:cursor-wait disabled:opacity-60" onClick={() => setShowCreate(true)}><Plus size={17} /> Create workspace</button></div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"><article className="flex min-h-36 flex-col items-start rounded-xl border border-slate-200 bg-white p-5 [&_strong]:my-1 [&_strong]:text-xl [&_strong]:font-bold [&_span:last-child]:text-[10px] [&_span:last-child]:text-slate-400"><span className="mb-3 grid size-8 place-items-center rounded-lg bg-indigo-50 text-indigo-600"><Building2 size={18} /></span><div className="text-[9px] font-bold tracking-widest text-slate-400">WORKSPACES</div><strong>{organizations.length}</strong><span>Connected to your account</span></article><article className="flex min-h-36 flex-col items-start rounded-xl border border-slate-200 bg-white p-5 [&_strong]:my-1 [&_strong]:text-xl [&_strong]:font-bold [&_span:last-child]:text-[10px] [&_span:last-child]:text-slate-400"><span className="mb-3 grid size-8 place-items-center rounded-lg bg-emerald-50 text-emerald-600"><Users size={18} /></span><div className="text-[9px] font-bold tracking-widest text-slate-400">YOUR ROLE</div><strong className="text-base">{current?.role || '—'}</strong><span>{current ? 'In this workspace' : 'Create a workspace to begin'}</span></article><article className="flex min-h-36 flex-col items-start rounded-xl border border-slate-200 bg-white p-5 [&_strong]:my-1 [&_strong]:text-xl [&_strong]:font-bold [&_span:last-child]:text-[10px] [&_span:last-child]:text-slate-400"><span className="mb-3 grid size-8 place-items-center rounded-lg bg-amber-50 text-amber-600"><ShieldCheck size={18} /></span><div className="text-[9px] font-bold tracking-widest text-slate-400">ACCOUNT</div><strong className="text-base">Verified</strong><span>Secure access enabled</span></article></div>
      <section className="mt-6 rounded-xl border border-slate-200 bg-white px-5 pb-2 pt-5"><div className="flex items-center gap-3 border-b border-slate-100 pb-4"><span className="grid size-9 place-items-center rounded-lg bg-indigo-50 text-indigo-600"><Check size={19} /></span><div><h3>Workspace foundation</h3><p>Core account and organization setup</p></div><span className="ml-auto rounded-full bg-emerald-50 px-2.5 py-1 text-[8px] font-bold tracking-wide text-emerald-700">READY</span></div><div className="flex items-center gap-3 border-b border-slate-100 py-4 last:border-0 [&_strong]:text-[11px] [&_p]:mt-1 [&_p]:text-[10px]"><span className="grid size-5 shrink-0 place-items-center rounded-full bg-emerald-50 text-[10px] font-bold text-emerald-700"><Check size={13} /></span><div><strong>Account created</strong><p>Your profile is ready to use</p></div><span className="ml-auto text-[9px] text-emerald-600">Complete</span></div><div className="flex items-center gap-3 border-b border-slate-100 py-4 last:border-0 [&_strong]:text-[11px] [&_p]:mt-1 [&_p]:text-[10px]"><span className={`grid size-5 shrink-0 place-items-center rounded-full text-[10px] font-bold ${current ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>{current ? <Check size={13} /> : '2'}</span><div><strong>Organization workspace</strong><p>{current ? `${current.name} is active` : 'Create your first organization'}</p></div>{!current && <button className="ml-auto inline-flex items-center gap-1.5 border-0 bg-transparent text-[10px] font-bold text-indigo-600" onClick={() => setShowCreate(true)}>Set up <ArrowRight size={14} /></button>}</div><div className="flex items-center gap-3 border-b border-slate-100 py-4 last:border-0 [&_strong]:text-[11px] [&_p]:mt-1 [&_p]:text-[10px]"><span className="grid size-5 shrink-0 place-items-center rounded-full bg-slate-100 text-[10px] font-bold text-slate-500">3</span><div><strong>Invite your team</strong><p>Team invitations are the next foundation step</p></div><span className="ml-auto text-[9px] text-slate-400">Next</span></div></section>
    </section>}</main>
    {showCreate && <div className="fixed inset-0 z-50 grid place-items-center bg-slate-900/50 p-5" onClick={() => setShowCreate(false)}><section className="relative w-full max-w-md rounded-xl bg-white p-7 shadow-2xl [&_.eyebrow]:mt-0 [&_h2]:my-2 [&_.muted]:mb-4" onClick={(event) => event.stopPropagation()}><button className="absolute right-4 top-3 border-0 bg-transparent text-2xl text-slate-400 hover:text-slate-700" onClick={() => setShowCreate(false)}>×</button><div className="mt-9 text-[10px] font-bold tracking-[1.35px] text-slate-400">NEW WORKSPACE</div><h2>Create your organization</h2><p className="mb-5 text-[13px] leading-relaxed text-slate-500">You’ll become the organization owner.</p>{error && <div className="my-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs leading-relaxed text-rose-700">{error}</div>}<form onSubmit={create}><Field label="Organization name" value={name} onChange={(e) => { setName(e.target.value); if (!slug) setSlug(e.target.value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')) }} required /><Field label="Workspace URL slug" value={slug} onChange={(e) => setSlug(e.target.value)} required /><button className="mt-4 inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 text-xs font-bold text-white shadow-md shadow-indigo-200 transition hover:bg-indigo-700 disabled:cursor-wait disabled:opacity-60" disabled={busy || !name || !slug}>{busy ? 'Creating…' : 'Create organization'} <ArrowRight size={17} /></button></form></section></div>}
  </div>
}

function ForgotPassword() {
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const { register: bind, handleSubmit } = useForm()
  const submit = async ({ email }) => {
    setError(''); setBusy(true)
    try { await api.post('/auth/forgot-password/', { email }); setSent(true) }
    catch { setError('Unable to request a reset email. Please try again.') }
    finally { setBusy(false) }
  }
  return <main className="grid min-h-screen place-items-center bg-[radial-gradient(ellipse_at_50%_-25%,#e3e8ff,transparent_55%),#f7f8fb] px-5 py-10"><section className="w-full max-w-[460px] rounded-2xl border border-slate-200 bg-white px-7 py-9 shadow-xl sm:px-11"><div className="flex items-center gap-2.5 font-bold tracking-tight text-slate-800"><span className="grid size-[34px] place-items-center rounded-xl bg-indigo-50 text-indigo-600"><Building2 size={19} /></span><span>Collab<span className="text-indigo-600">.</span></span></div><div className="mt-9 text-[10px] font-bold tracking-[1.35px] text-slate-400">ACCOUNT SECURITY</div><h1>Password recovery</h1><p className="mb-5 text-[13px] leading-relaxed text-slate-500">{sent ? 'If an eligible account exists, reset instructions are on their way.' : 'Enter your account email and we’ll send you a reset link.'}</p>{error && <div className="my-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs leading-relaxed text-rose-700">{error}</div>}{!sent && <form onSubmit={handleSubmit(submit)}><Field label="Work email" type="email" autoComplete="email" placeholder="you@company.com" required {...bind('email', { required: true })} /><button className="mt-4 inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 text-xs font-bold text-white shadow-md shadow-indigo-200 transition hover:bg-indigo-700 disabled:cursor-wait disabled:opacity-60" disabled={busy}>{busy ? 'Sending…' : 'Send reset link'} <ArrowRight size={17} /></button></form>}<p className="my-6 text-center text-xs text-slate-500 [&_a]:font-bold [&_a]:text-indigo-600 [&_a]:no-underline"><Link to="/login">Back to sign in</Link></p></section></main>
}

function ResetPassword() {
  const [params] = useSearchParams()
  const [done, setDone] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const { register: bind, handleSubmit } = useForm()
  const submit = async ({ password, password_confirm }) => {
    if (password.length < 10) { setError('Use at least 10 characters.'); return }
    if (password !== password_confirm) { setError('Passwords do not match.'); return }
    setError(''); setBusy(true)
    try { await api.post('/auth/reset-password/', { token: params.get('token') || '', new_password: password, confirm_password: password_confirm }); setDone(true) }
    catch (err) { setError(err.response?.data?.message || err.response?.data?.new_password?.join(' ') || 'This reset link is invalid or expired.') }
    finally { setBusy(false) }
  }
  return <main className="grid min-h-screen place-items-center bg-[radial-gradient(ellipse_at_50%_-25%,#e3e8ff,transparent_55%),#f7f8fb] px-5 py-10"><section className="w-full max-w-[460px] rounded-2xl border border-slate-200 bg-white px-7 py-9 shadow-xl sm:px-11"><div className="flex items-center gap-2.5 font-bold tracking-tight text-slate-800"><span className="grid size-[34px] place-items-center rounded-xl bg-indigo-50 text-indigo-600"><Building2 size={19} /></span><span>Collab<span className="text-indigo-600">.</span></span></div><div className="mt-9 text-[10px] font-bold tracking-[1.35px] text-slate-400">ACCOUNT SECURITY</div><h1>{done ? 'Password updated' : 'Choose a new password'}</h1><p className="mb-5 text-[13px] leading-relaxed text-slate-500">{done ? 'You can now sign in with your new password.' : 'Use a strong password with at least 10 characters.'}</p>{error && <div className="my-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs leading-relaxed text-rose-700">{error}</div>}{!done && <form onSubmit={handleSubmit(submit)}><Field label="New password" type="password" autoComplete="new-password" required {...bind('password', { required: true })} /><Field label="Confirm new password" type="password" autoComplete="new-password" required {...bind('password_confirm', { required: true })} /><button className="mt-4 inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 text-xs font-bold text-white shadow-md shadow-indigo-200 transition hover:bg-indigo-700 disabled:cursor-wait disabled:opacity-60" disabled={busy}>{busy ? 'Updating…' : 'Update password'} <ArrowRight size={17} /></button></form>}<p className="my-6 text-center text-xs text-slate-500 [&_a]:font-bold [&_a]:text-indigo-600 [&_a]:no-underline"><Link to="/login">Continue to sign in</Link></p></section></main>
}

function Root() {
  return <AuthProvider><OrganizationProvider><BrowserRouter><Routes><Route path="/login" element={<AuthPage />} /><Route path="/register" element={<AuthPage register />} /><Route path="/forgot-password" element={<ForgotPassword />} /><Route path="/reset-password" element={<ResetPassword />} /><Route path="/platform-admin/login" element={<PlatformAdminLogin />} /><Route path="/platform-admin/:section?" element={<Protected><PlatformAdmin /></Protected>} /><Route path="/app/:section?" element={<Protected><AppShell /></Protected>} /><Route path="*" element={<Navigate to="/app" replace />} /></Routes></BrowserRouter></OrganizationProvider></AuthProvider>
}

export default Root

