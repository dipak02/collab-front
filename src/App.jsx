import { useState } from 'react'
import { BrowserRouter, Link, Navigate, Route, Routes, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowRight, Building2, Check, ChevronDown, CircleHelp, LayoutDashboard, LogOut, Plus, ShieldCheck, Users } from 'lucide-react'
import { z } from 'zod'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { AuthProvider, useAuth } from './context/AuthContext'
import { OrganizationProvider, useOrganization } from './context/OrganizationContext'
import api from './lib/api'
import './App.css'

const loginSchema = z.object({ email: z.string().email('Enter a valid email'), password: z.string().min(1, 'Enter your password') })
const registerSchema = z.object({ first_name: z.string().min(1, 'First name is required'), last_name: z.string().min(1, 'Last name is required'), email: z.string().email('Enter a valid email'), password: z.string().min(10, 'Use at least 10 characters'), password_confirm: z.string(), accept_terms: z.boolean().refine(Boolean, 'Accept the terms to continue') }).refine((value) => value.password === value.password_confirm, { path: ['password_confirm'], message: 'Passwords do not match' })

function Field({ label, error, ...props }) {
  return <label className="field"><span>{label}</span><input {...props} />{error && <small>{error.message || error}</small>}</label>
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
  return <main className="auth-page"><section className="auth-card">
    <div className="brand"><span className="brand-mark"><Building2 size={19} /></span><span>Collab<span className="brand-dot">.</span></span></div>
    <div className="eyebrow">WORKSPACE PLATFORM</div><h1>{register ? 'Create your account' : 'Welcome back'}</h1>
    <p className="muted">{register ? 'Set up your account to start building a better way to work.' : 'Sign in to continue to your workspace.'}</p>
    {error && <div className="message error">{error}</div>}{notice && <div className="message success">{notice}</div>}
    <form onSubmit={handleSubmit(submit)} noValidate>
      {register && <div className="two-fields"><Field label="First name" autoComplete="given-name" error={errors.first_name} {...bind('first_name')} /><Field label="Last name" autoComplete="family-name" error={errors.last_name} {...bind('last_name')} /></div>}
      <Field label="Work email" type="email" autoComplete="email" placeholder="you@company.com" error={errors.email} {...bind('email')} />
      <Field label="Password" type="password" autoComplete={register ? 'new-password' : 'current-password'} placeholder={register ? 'At least 10 characters' : 'Your password'} error={errors.password} {...bind('password')} />
      {register && <><Field label="Confirm password" type="password" autoComplete="new-password" error={errors.password_confirm} {...bind('password_confirm')} /><label className="check"><input type="checkbox" {...bind('accept_terms')} /><span>I accept the terms and conditions</span></label>{errors.accept_terms && <small>{errors.accept_terms.message}</small>}</>}
      <button className="primary full" disabled={busy}>{busy ? 'Please wait…' : register ? 'Create account' : 'Sign in'} <ArrowRight size={17} /></button>
    </form>
    {!register && <Link className="subtle-link" to="/forgot-password">Forgot password?</Link>}
    <p className="auth-foot">{register ? 'Already have an account?' : 'New to Collab?'} <Link to={register ? '/login' : '/register'}>{register ? 'Sign in' : 'Create account'}</Link></p>
    <div className="secure-note"><ShieldCheck size={15} /> Your account is protected with secure authentication</div>
  </section></main>
}

function Protected({ children }) {
  const { user, loading } = useAuth()
  if (loading) return <div className="page-loading">Loading your workspace…</div>
  return user ? children : <Navigate to="/login" replace />
}

function AppShell() {
  const { user, logout } = useAuth()
  const { organizations, current, switchOrganization, refresh } = useOrganization()
  const navigate = useNavigate()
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
  return <div className="app-layout"><aside className="sidebar"><Link className="brand side-brand" to="/app"><span className="brand-mark"><Building2 size={18} /></span><span>Collab<span className="brand-dot">.</span></span></Link>
    <div className="workspace-select"><label>WORKSPACE</label><div className="select-wrap"><select value={current?.id || ''} onChange={(event) => switchOrganization(event.target.value)}><option value="">Select a workspace</option>{organizations.map((org) => <option key={org.id} value={org.id}>{org.name}</option>)}</select><ChevronDown size={15} /></div><button className="create-workspace" onClick={() => setShowCreate(true)}><Plus size={16} /> Create workspace</button></div>
    <div className="nav-group"><div className="nav-label">WORKSPACE</div><a className="nav-item active" href="#overview"><LayoutDashboard size={17} /> Overview</a><a className="nav-item disabled" href="#members"><Users size={17} /> Members <span>Coming soon</span></a></div>
    <div className="sidebar-bottom"><button className="nav-item" onClick={signOut}><LogOut size={17} /> Sign out</button><div className="user-card"><div className="avatar">{user?.first_name?.[0] || user?.email?.[0] || 'U'}</div><div className="user-copy"><strong>{user?.first_name || 'Your account'}</strong><span>{user?.email}</span></div><CircleHelp size={16} /></div></div>
  </aside><main className="main-area"><header className="topbar"><div><div className="crumb">Workspace <span>/</span> Overview</div><h2>{current?.name || 'Welcome to Collab'}</h2></div><span className="role-chip">{current?.role || 'Personal account'}</span></header>
    <section className="content"><div className="welcome-row"><div><div className="eyebrow">YOUR WORKSPACE</div><h1>{current ? `Good to have you here, ${user?.first_name || 'there'}.` : 'Start with a workspace.'}</h1><p className="muted">{current ? 'Your organization foundation is ready. Invite your team as the next step.' : 'Create your organization to bring your team together.'}</p></div>{!current && <button className="primary" onClick={() => setShowCreate(true)}><Plus size={17} /> Create workspace</button>}</div>
      <div className="stats-grid"><article className="stat-card"><span className="stat-icon indigo"><Building2 size={18} /></span><div className="stat-caption">WORKSPACES</div><strong>{organizations.length}</strong><span>Connected to your account</span></article><article className="stat-card"><span className="stat-icon green"><Users size={18} /></span><div className="stat-caption">YOUR ROLE</div><strong className="stat-role">{current?.role || '—'}</strong><span>{current ? 'In this workspace' : 'Create a workspace to begin'}</span></article><article className="stat-card"><span className="stat-icon amber"><ShieldCheck size={18} /></span><div className="stat-caption">ACCOUNT</div><strong className="stat-role">Verified</strong><span>Secure access enabled</span></article></div>
      <section className="setup-panel"><div className="setup-head"><span className="setup-icon"><Check size={19} /></span><div><h3>Workspace foundation</h3><p>Core account and organization setup</p></div><span className="complete-pill">READY</span></div><div className="setup-row"><span className="step-check"><Check size={13} /></span><div><strong>Account created</strong><p>Your profile is ready to use</p></div><span className="done-label">Complete</span></div><div className="setup-row"><span className={`step-check ${current ? '' : 'pending'}`}>{current ? <Check size={13} /> : '2'}</span><div><strong>Organization workspace</strong><p>{current ? `${current.name} is active` : 'Create your first organization'}</p></div>{!current && <button className="text-button" onClick={() => setShowCreate(true)}>Set up <ArrowRight size={14} /></button>}</div><div className="setup-row"><span className="step-check pending">3</span><div><strong>Invite your team</strong><p>Team invitations are the next foundation step</p></div><span className="soon-label">Next</span></div></section>
    </section></main>
    {showCreate && <div className="modal-backdrop" onClick={() => setShowCreate(false)}><section className="modal" onClick={(event) => event.stopPropagation()}><button className="modal-close" onClick={() => setShowCreate(false)}>×</button><div className="eyebrow">NEW WORKSPACE</div><h2>Create your organization</h2><p className="muted">You’ll become the organization owner.</p>{error && <div className="message error">{error}</div>}<form onSubmit={create}><Field label="Organization name" value={name} onChange={(e) => { setName(e.target.value); if (!slug) setSlug(e.target.value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')) }} required /><Field label="Workspace URL slug" value={slug} onChange={(e) => setSlug(e.target.value)} required /><button className="primary full" disabled={busy || !name || !slug}>{busy ? 'Creating…' : 'Create organization'} <ArrowRight size={17} /></button></form></section></div>}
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
  return <main className="auth-page"><section className="auth-card"><div className="brand"><span className="brand-mark"><Building2 size={19} /></span><span>Collab<span className="brand-dot">.</span></span></div><div className="eyebrow">ACCOUNT SECURITY</div><h1>Password recovery</h1><p className="muted">{sent ? 'If an eligible account exists, reset instructions are on their way.' : 'Enter your account email and we’ll send you a reset link.'}</p>{error && <div className="message error">{error}</div>}{!sent && <form onSubmit={handleSubmit(submit)}><Field label="Work email" type="email" autoComplete="email" placeholder="you@company.com" required {...bind('email', { required: true })} /><button className="primary full" disabled={busy}>{busy ? 'Sending…' : 'Send reset link'} <ArrowRight size={17} /></button></form>}<p className="auth-foot"><Link to="/login">Back to sign in</Link></p></section></main>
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
  return <main className="auth-page"><section className="auth-card"><div className="brand"><span className="brand-mark"><Building2 size={19} /></span><span>Collab<span className="brand-dot">.</span></span></div><div className="eyebrow">ACCOUNT SECURITY</div><h1>{done ? 'Password updated' : 'Choose a new password'}</h1><p className="muted">{done ? 'You can now sign in with your new password.' : 'Use a strong password with at least 10 characters.'}</p>{error && <div className="message error">{error}</div>}{!done && <form onSubmit={handleSubmit(submit)}><Field label="New password" type="password" autoComplete="new-password" required {...bind('password', { required: true })} /><Field label="Confirm new password" type="password" autoComplete="new-password" required {...bind('password_confirm', { required: true })} /><button className="primary full" disabled={busy}>{busy ? 'Updating…' : 'Update password'} <ArrowRight size={17} /></button></form>}<p className="auth-foot"><Link to="/login">Continue to sign in</Link></p></section></main>
}

function Root() {
  return <AuthProvider><OrganizationProvider><BrowserRouter><Routes><Route path="/login" element={<AuthPage />} /><Route path="/register" element={<AuthPage register />} /><Route path="/forgot-password" element={<ForgotPassword />} /><Route path="/reset-password" element={<ResetPassword />} /><Route path="/app" element={<Protected><AppShell /></Protected>} /><Route path="*" element={<Navigate to="/app" replace />} /></Routes></BrowserRouter></OrganizationProvider></AuthProvider>
}

export default Root
