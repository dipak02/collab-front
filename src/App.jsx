import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { BrowserRouter, Link, Navigate, Route, Routes, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowRight,
  Activity,
  BarChart3,
  BookOpen,
  Building2,
  CalendarCheck,
  CalendarDays,
  CalendarOff,
  Check,
  CheckCircle2,
  ClipboardList,
  ChevronDown,
  ChevronRight,
  Clock3,
  CreditCard,
  Download,
  Eye,
  EyeOff,
  FileText,
  Flag,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  MailCheck,
  Menu,
  MessageCircle,
  Network,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Send,
  Sparkles,
  UserCheck,
  Users,
  UsersRound,
  Upload,
  X,
} from 'lucide-react'
import { z } from 'zod'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { AuthProvider, useAuth } from './context/AuthContext'
import { OrganizationProvider, useOrganization } from './context/OrganizationContext'
import api, { getAccessToken, setAccessToken } from './lib/api'
import { cls, displayName, errorMessage, formatDate, humanize } from './lib/format'
import { lazyWithPreload } from './lib/lazy'
import {
  Alert,
  Avatar,
  Button,
  ErrorAlert,
  Field,
  FormActions,
  LoadingCircle,
  Modal,
  PageHeader,
  StatCard,
  StatusBadge,
  ThemeToggle,
  Toaster,
  toast,
  useTheme,
} from './components/ui'
import EmployeeHeader from './components/EmployeeHeader'
import NotificationBell from './components/NotificationBell'
/* Heavy feature modules are code-split and fetched only when first needed. */
const ProvidedLogin = lazyWithPreload(() => import('./ProvidedLogin'))
const Workforce = lazyWithPreload(() => import('./Workforce'))
const EmployeeDashboard = lazyWithPreload(() => import('./EmployeeDashboard'))
const Communication = lazyWithPreload(() => import('./Communication'))
const Projects = lazyWithPreload(() => import('./Projects'))
const Documents = lazyWithPreload(() => import('./Documents'))
const Analytics = lazyWithPreload(() => import('./Analytics'))
const Billing = lazyWithPreload(() => import('./Billing'))
const PlatformAdmin = lazyWithPreload(() => import('./PlatformAdmin'))
const Legal = lazyWithPreload(() => import('./Legal'))
const ProfilePage = lazyWithPreload(() => import('./Profile'))
const WorkReports = lazyWithPreload(() => import('./WorkReports'))

const SECTION_PRELOADERS = {
  projects: Projects,
  documents: Documents,
  communication: Communication,
  analytics: Analytics,
  billing: Billing,
  'task-reviews': WorkReports,
  'daily-reports': WorkReports,
  tasks: WorkReports,
  'daily-summary': WorkReports,
  profile: ProfilePage,
}

/* ------------------------------------------------------------------ */
/* Schemas                                                             */
/* ------------------------------------------------------------------ */

const loginSchema = z.object({
  email: z.string().min(1, 'Enter your email address').email('Enter a valid email address'),
  password: z.string().min(1, 'Enter your password'),
})

const registerSchema = z
  .object({
    first_name: z.string().trim().min(1, 'First name is required'),
    last_name: z.string().trim().min(1, 'Last name is required'),
    organization_name: z.string().trim().min(2, 'Organization name is required'),
    email: z.string().min(1, 'Enter your email address').email('Enter a valid email address'),
    password: z.string().min(10, 'Use at least 10 characters'),
    password_confirm: z.string().min(1, 'Confirm your password'),
    accept_terms: z.boolean().refine(Boolean, 'Accept the terms to continue'),
  })
  .refine((value) => value.password === value.password_confirm, {
    path: ['password_confirm'],
    message: 'Passwords do not match',
  })

/* ------------------------------------------------------------------ */
/* Shared auth pieces                                                  */
/* ------------------------------------------------------------------ */

function Logo({ light: _light = false, to = '/login', onClick }) {
  return (
    <Link to={to} onClick={onClick} aria-label="SahaCollab home" className="inline-flex items-center rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-primary">
      <img src="/logo.png" alt="SahaCollab — Work. Collaborate. Achieve." className="h-10 w-auto max-w-[210px] object-contain dark:hidden" />
      <img src="/light_logo.png" alt="" aria-hidden="true" className="hidden h-10 w-auto max-w-[210px] object-contain dark:block" />
    </Link>
  )
}

function PasswordInput({ visible, onToggle, className = '', ...props }) {
  return (
    <div className="relative">
      <input {...props} type={visible ? 'text' : 'password'} className={cls('input pr-11', className)} />
      <button
        type="button"
        onClick={onToggle}
        tabIndex={-1}
        aria-label={visible ? 'Hide password' : 'Show password'}
        className="absolute right-1.5 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-md text-muted transition hover:bg-surface-2 hover:text-heading"
      >
        {visible ? <EyeOff size={17} /> : <Eye size={17} />}
      </button>
    </div>
  )
}

const AUTH_FEATURES = [
  { icon: FolderKanban, title: 'Projects & tasks', text: 'Plan delivery with Kanban, list, Gantt, and calendar views.' },
  { icon: Users, title: 'People operations', text: 'Employees, teams, schedules, attendance, and leave in one place.' },
  { icon: BookOpen, title: 'Documents & knowledge', text: 'Collaborative editing with comments and version history.' },
  { icon: MessageCircle, title: 'Team communication', text: 'Channels and direct messages that stay in sync in real time.' },
]

const AUTH_SCENES = [
  { kicker: 'Plan with clarity', title: 'Work moves forward when the whole team can see it.', description: 'Projects, tasks, and milestones stay connected in one shared workspace.', icon: FolderKanban, rows: [['Website refresh', 'In progress', 68], ['Mobile launch', 'Planning', 42], ['Customer portal', 'On track', 84]] },
  { kicker: 'Stay in sync', title: 'Keep people and priorities moving together.', description: 'Give every teammate a clear view of what is next and who owns it.', icon: UsersRound, rows: [['Design review', 'Today', 72], ['API handoff', 'In progress', 54], ['Sprint planning', 'Tomorrow', 36]] },
  { kicker: 'See the progress', title: 'Turn daily work into a clear picture of delivery.', description: 'Follow updates, surface blockers, and make confident decisions sooner.', icon: CheckCircle2, rows: [['Completed this week', 'Tasks', 86], ['Team capacity', 'Available', 82], ['Open blockers', 'Needs attention', 24]] },
]

function AuthShowcase() {
  const [active, setActive] = useState(0)
  useEffect(() => {
    const timer = window.setInterval(() => setActive((current) => (current + 1) % AUTH_SCENES.length), 6500)
    return () => window.clearInterval(timer)
  }, [])
  const scene = AUTH_SCENES[active]
  const SceneIcon = scene.icon
  return (
    <aside className="relative hidden min-h-dvh overflow-hidden border-l border-indigo-100/70 bg-[#f1f3ff] p-8 lg:flex lg:flex-col lg:justify-between xl:p-12">
      <div className="pointer-events-none absolute -right-20 -top-24 size-[390px] rounded-full bg-indigo-300/35 blur-3xl" aria-hidden="true" />
      <div className="pointer-events-none absolute -bottom-24 -left-20 size-[340px] rounded-full bg-blue-300/30 blur-3xl" aria-hidden="true" />
      <div className="relative z-10 flex items-center justify-between"><span className="inline-flex items-center gap-2 rounded-full border border-white/80 bg-white/75 px-3 py-1.5 text-xs font-semibold text-indigo-700 shadow-sm"><Sparkles size={14} aria-hidden="true" /> SahaCollab workspace</span><span className="text-xs font-medium text-slate-500">{String(active + 1).padStart(2, '0')} / {String(AUTH_SCENES.length).padStart(2, '0')}</span></div>
      <div className="relative z-10 mx-auto flex w-full max-w-[630px] flex-1 flex-col justify-center py-8">
        <div key={scene.title} className="mb-7 max-w-lg animate-fade-up"><p className="text-xs font-bold uppercase tracking-[0.18em] text-indigo-600">{scene.kicker}</p><h2 className="mt-3 text-3xl font-bold leading-tight tracking-tight text-slate-900 xl:text-[40px]">{scene.title}</h2><p className="mt-3 max-w-lg text-sm leading-6 text-slate-600">{scene.description}</p></div>
        <div className="relative rounded-[28px] border border-white/90 bg-white/70 p-4 shadow-[0_24px_70px_rgba(48,55,120,0.14)] backdrop-blur-xl sm:p-6">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4"><div className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-xl bg-indigo-600 text-white shadow-lg shadow-indigo-600/20"><SceneIcon size={19} aria-hidden="true" /></span><div><p className="text-sm font-bold text-slate-900">Team workspace</p><p className="mt-0.5 text-xs text-slate-500">A clear view of what matters</p></div></div><div className="flex -space-x-2" aria-label="Team members"><span className="grid size-8 place-items-center rounded-full border-2 border-white bg-sky-100 text-[10px] font-bold text-sky-700">AM</span><span className="grid size-8 place-items-center rounded-full border-2 border-white bg-violet-100 text-[10px] font-bold text-violet-700">JL</span><span className="grid size-8 place-items-center rounded-full border-2 border-white bg-amber-100 text-[10px] font-bold text-amber-700">+4</span></div></div>
          <div className="mt-4 flex items-end justify-between"><div><p className="text-xs font-medium text-slate-500">Weekly overview</p><p className="mt-1 text-2xl font-bold tracking-tight text-slate-900">Delivery snapshot</p></div><span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">Live updates</span></div>
          <div className="mt-4 space-y-2.5">{scene.rows.map(([label, status, progress], index) => <div key={label} className="rounded-2xl border border-slate-100 bg-white px-3.5 py-3 sm:px-4"><div className="flex items-center justify-between gap-3"><div className="min-w-0"><p className="truncate text-xs font-semibold text-slate-800 sm:text-sm">{label}</p><p className="mt-1 text-[10px] text-slate-500 sm:text-xs">{status}</p></div><span className="shrink-0 text-xs font-bold text-indigo-700">{progress}%</span></div><div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-slate-100"><div className={cls('h-full rounded-full transition-[width] duration-700', index === 0 ? 'bg-indigo-600' : index === 1 ? 'bg-sky-500' : 'bg-emerald-500')} style={{ width: `${progress}%` }} /></div></div>)}</div>
          <div className="mt-4 grid grid-cols-3 gap-2"><div className="rounded-xl bg-indigo-50/80 px-3 py-2.5"><p className="text-[10px] text-slate-500">Projects</p><p className="mt-0.5 text-sm font-bold text-slate-900">12 active</p></div><div className="rounded-xl bg-sky-50/80 px-3 py-2.5"><p className="text-[10px] text-slate-500">Tasks done</p><p className="mt-0.5 text-sm font-bold text-slate-900">86 this week</p></div><div className="rounded-xl bg-emerald-50/80 px-3 py-2.5"><p className="text-[10px] text-slate-500">Team health</p><p className="mt-0.5 text-sm font-bold text-slate-900">On track</p></div></div>
        </div>
        <div className="mt-5 flex items-center justify-between gap-4"><div className="flex gap-1.5" aria-label="Choose workspace preview">{AUTH_SCENES.map((item, index) => <button key={item.kicker} type="button" aria-label={`Show ${item.kicker}`} aria-pressed={active === index} onClick={() => setActive(index)} className={cls('h-2 rounded-full transition-all', active === index ? 'w-8 bg-indigo-600' : 'w-2 bg-indigo-300 hover:bg-indigo-500')} />)}</div><p className="text-right text-xs font-medium text-slate-500">{scene.kicker} · Built for focused teams</p></div>
      </div>
      <p className="relative z-10 text-xs text-slate-500">Projects, people, and communication — together in one workspace.</p>
    </aside>
  )
}

function _AuthLayoutLegacy({ children, footer }) {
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
        <div className="pointer-events-none absolute -left-24 -top-24 size-[420px] rounded-full bg-indigo-600/40 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute -bottom-32 -right-20 size-[380px] rounded-full bg-blue-600/25 blur-3xl" aria-hidden="true" />

        <div className="relative">
          <Logo light to="/login" />
        </div>

        <div className="relative my-10 max-w-xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-semibold text-indigo-200">
            <Sparkles size={14} aria-hidden="true" /> Workspace platform
          </span>
          <h2 className="mt-5 text-[34px] font-bold leading-[1.15] tracking-tight text-white xl:text-[42px]">
            Everything your team needs to plan, build, and deliver.
          </h2>
          <p className="mt-4 text-[15px] leading-7 text-slate-300">
            Projects, tasks, documents, people operations, and team messaging — together in one fast, focused workspace.
          </p>

          <ul className="mt-9 space-y-4">
            {AUTH_FEATURES.map(({ icon: Icon, title, text }) => (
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

        <div className="relative grid grid-cols-3 gap-3">
          {[
            ['10+', 'Integrated modules'],
            ['Real-time', 'Messaging & presence'],
            ['Role-based', 'Access control'],
          ].map(([value, label]) => (
            <div key={label} className="rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3">
              <div className="text-lg font-bold tracking-tight text-white">{value}</div>
              <div className="mt-0.5 text-xs text-slate-400">{label}</div>
            </div>
          ))}
        </div>
      </aside>

      <div className="relative flex min-h-dvh flex-col">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-[radial-gradient(ellipse_at_top,rgba(79,70,229,0.10),transparent_65%)]" aria-hidden="true" />
        <header className="relative flex items-center justify-between px-5 py-5 lg:hidden">
          <Logo to="/login" />
          <Link to="/login" className="text-xs font-semibold text-muted transition hover:text-primary">
            Sign in
          </Link>
        </header>
        <main className="relative flex flex-1 items-center justify-center px-4 py-6 sm:px-8 lg:px-12">
          <div className="w-full max-w-[460px]">{children}</div>
        </main>
        <footer className="relative px-6 pb-6 text-center text-xs text-muted">
          {footer || (
            <span className="inline-flex flex-wrap items-center justify-center gap-x-2 gap-y-1">
              <span>© {new Date().getFullYear()} SahaCollab.</span>
              <span className="text-border-strong">·</span>
              <Link to="/terms" onMouseEnter={() => Legal.preload()} className="font-medium text-muted transition hover:text-primary">
                Terms & Conditions
              </Link>
              <span className="text-border-strong">·</span>
              <Link to="/privacy" onMouseEnter={() => Legal.preload()} className="font-medium text-muted transition hover:text-primary">
                Privacy Policy
              </Link>
              <span className="hidden text-border-strong sm:inline">·</span>
              <Link to="/login" className="hidden font-medium text-muted transition hover:text-primary sm:inline">
                Sign in
              </Link>
            </span>
          )}
        </footer>
      </div>
    </div>
  )
}

function AuthLayout({ children, footer }) {
  return (
    <div className="grid min-h-dvh bg-app-bg lg:grid-cols-[minmax(420px,0.92fr)_minmax(0,1.08fr)]">
      <div className="relative flex min-h-dvh flex-col bg-surface">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-[radial-gradient(ellipse_at_top,rgba(79,70,229,0.10),transparent_65%)]" aria-hidden="true" />
        <header className="relative flex items-center justify-between px-5 py-5 sm:px-8 lg:px-12"><Logo to="/login" /><span className="hidden text-xs font-medium text-muted sm:inline">Your work, in sync</span><Link to="/login" className="text-xs font-semibold text-muted transition hover:text-primary">Sign in</Link></header>
        <main className="relative flex flex-1 items-center justify-center px-4 py-6 sm:px-8 lg:px-12"><div className="w-full max-w-[460px]">{children}</div></main>
        <footer className="relative px-6 pb-6 text-center text-xs text-muted">{footer || <span className="inline-flex flex-wrap items-center justify-center gap-x-2 gap-y-1"><span>Copyright © {new Date().getFullYear()} SahaCollab.</span><span className="text-border-strong">·</span><Link to="/terms" onMouseEnter={() => Legal.preload()} className="font-medium text-muted transition hover:text-primary">Terms & Conditions</Link><span className="text-border-strong">·</span><Link to="/privacy" onMouseEnter={() => Legal.preload()} className="font-medium text-muted transition hover:text-primary">Privacy Policy</Link></span>}</footer>
      </div>
      <AuthShowcase />
    </div>
  )
}

function AuthCard({ children, className = '' }) {
  return <section className={cls('surface animate-fade-up p-6 sm:p-8', className)}>{children}</section>
}

/* ------------------------------------------------------------------ */
/* Auth pages                                                          */
/* ------------------------------------------------------------------ */

function AuthPage({ register = false }) {
  const { user, loading: authLoading, login, register: signup } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const from = location.state?.from || '/app'
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [registered, setRegistered] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)

  const schema = register ? registerSchema : loginSchema
  const {
    register: bind,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(schema),
    mode: 'onTouched',
    defaultValues: register
      ? { first_name: '', last_name: '', organization_name: '', email: '', password: '', password_confirm: '', accept_terms: false }
      : { email: '', password: '' },
  })

  const passwordValue = watch('password') || ''

  const passwordStrength = useMemo(() => {
    let score = 0
    if (passwordValue.length >= 10) score += 1
    if (/[A-Z]/.test(passwordValue) && /[a-z]/.test(passwordValue)) score += 1
    if (/\d/.test(passwordValue) || /[^A-Za-z0-9]/.test(passwordValue)) score += 1
    return score
  }, [passwordValue])

  if (!authLoading && user && !registered) return <Navigate to={user.is_superuser ? '/super-admin/dashboard' : from} replace />

  const submit = async (values) => {
    setError('')
    setBusy(true)
    try {
      if (register) {
        await signup({
          first_name: values.first_name,
          last_name: values.last_name,
          organization_name: values.organization_name,
          email: values.email,
          password: values.password,
          password_confirm: values.password_confirm,
          accept_terms: values.accept_terms,
        })
        setRegistered(true)
      } else {
        const profile = await login(values)
        if (profile?.password_change_required) {
          navigate('/force-change-password', { replace: true })
          return
        }
        toast.success(`Welcome back, ${profile?.first_name || 'there'}!`)
        const target = profile?.is_superuser
          ? (typeof from === 'string' && from.startsWith('/super-admin') ? from : '/super-admin/dashboard')
          : from
        navigate(target, { replace: true })
      }
    } catch (err) {
      setError(errorMessage(err, register ? 'Unable to create your account. Please try again.' : 'Unable to sign in. Check your details and try again.'))
    } finally {
      setBusy(false)
    }
  }

  if (registered) {
    return (
      <AuthLayout>
        <AuthCard className="text-center">
          <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300">
            <CheckCircle2 size={28} aria-hidden="true" />
          </span>
          <h1 className="mt-5 text-2xl font-bold tracking-tight text-heading">Your account is ready</h1>
          <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-muted">
            Your business owner account and organization are ready. Sign in to open your workspace.
          </p>
          <Link to="/login" className="btn btn-primary btn-lg mt-6 w-full">
            Continue to sign in <ArrowRight size={17} aria-hidden="true" />
          </Link>
          <p className="mt-4 text-xs leading-5 text-muted">
            By continuing, you agree to our{' '}
            <Link
              to="/terms"
              onMouseEnter={() => Legal.preload()}
              className="font-semibold text-primary transition hover:text-primary-hover hover:underline"
            >
              Terms & Conditions
            </Link>{' '}
            and acknowledge our{' '}
            <Link
              to="/privacy"
              onMouseEnter={() => Legal.preload()}
              className="font-semibold text-primary transition hover:text-primary-hover hover:underline"
            >
              Privacy Policy
            </Link>
            .
          </p>
          <button
            type="button"
            onClick={() => setRegistered(false)}
            className="mt-4 text-sm font-medium text-muted transition hover:text-heading"
          >
            Use a different email
          </button>
        </AuthCard>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout>
      <AuthCard>
        <div className="eyebrow">{register ? 'Get started' : 'Welcome back'}</div>
        <h1 className="mt-2 text-[26px] font-bold leading-tight tracking-tight text-heading sm:text-[28px]">
          {register ? 'Create your account' : 'Sign in to your workspace'}
        </h1>
        <p className="mt-2 text-sm leading-6 text-muted">
          {register
            ? 'Set up your account to start planning projects and collaborating with your team.'
            : 'Manage projects, collaborate with your team, and get things done.'}
        </p>

        {error ? (
          <div className="mt-5">
            <ErrorAlert message={error} onDismiss={() => setError('')} className="!mb-0" />
          </div>
        ) : null}

        <form onSubmit={handleSubmit(submit)} noValidate className="mt-6 space-y-4">
          {register ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="First name" htmlFor="first_name" error={errors.first_name} required>
                <input id="first_name" className="input" autoComplete="given-name" placeholder="Ada" {...bind('first_name')} />
              </Field>
              <Field label="Last name" htmlFor="last_name" error={errors.last_name} required>
                <input id="last_name" className="input" autoComplete="family-name" placeholder="Lovelace" {...bind('last_name')} />
              </Field>
            </div>
          ) : null}

          {register ? <Field label="Organization name" htmlFor="organization_name" error={errors.organization_name} required>
            <input id="organization_name" className="input" autoComplete="organization" placeholder="Acme Studio" {...bind('organization_name')} />
          </Field> : null}

          <Field label="Work email" htmlFor="email" error={errors.email} required>
            <input id="email" type="email" className="input" autoComplete="email" placeholder="you@company.com" {...bind('email')} />
          </Field>

          <Field
            label="Password"
            htmlFor="password"
            error={errors.password}
            required
            hint={register && passwordValue ? undefined : register ? 'Use at least 10 characters.' : undefined}
          >
            <PasswordInput
              id="password"
              visible={showPassword}
              onToggle={() => setShowPassword((value) => !value)}
              autoComplete={register ? 'new-password' : 'current-password'}
              placeholder={register ? 'At least 10 characters' : 'Enter your password'}
              {...bind('password')}
            />
          </Field>

          {register && passwordValue ? (
            <div className="flex items-center gap-2" aria-live="polite">
              <div className="grid flex-1 grid-cols-3 gap-1.5">
                {[0, 1, 2].map((index) => (
                  <span
                    key={index}
                    className={cls(
                      'h-1.5 rounded-full transition-colors',
                      index < passwordStrength
                        ? passwordStrength === 1
                          ? 'bg-rose-500'
                          : passwordStrength === 2
                            ? 'bg-amber-500'
                            : 'bg-emerald-500'
                        : 'bg-surface-2',
                    )}
                  />
                ))}
              </div>
              <span className="w-16 text-right text-xs font-medium text-muted">
                {passwordStrength <= 1 ? 'Weak' : passwordStrength === 2 ? 'Good' : 'Strong'}
              </span>
            </div>
          ) : null}

          {register ? (
            <Field label="Confirm password" htmlFor="password_confirm" error={errors.password_confirm} required>
              <PasswordInput
                id="password_confirm"
                visible={showConfirm}
                onToggle={() => setShowConfirm((value) => !value)}
                autoComplete="new-password"
                placeholder="Re-enter your password"
                {...bind('password_confirm')}
              />
            </Field>
          ) : (
            <div className="-mt-1 flex justify-end">
              <Link to="/forgot-password" className="text-[13px] font-semibold text-primary transition hover:text-primary-hover hover:underline">
                Forgot password?
              </Link>
            </div>
          )}

          {register ? (
            <div>
              <label className="flex items-start gap-2.5 text-sm leading-6 text-body">
                <input type="checkbox" className="mt-1 size-4 rounded border-border accent-indigo-600" {...bind('accept_terms')} />
                <span>
                  I accept the{' '}
                  <Link
                    to="/terms"
                    target="_blank"
                    rel="noopener noreferrer"
                    onMouseEnter={() => Legal.preload()}
                    className="font-semibold text-primary transition hover:text-primary-hover hover:underline"
                  >
                    Terms & Conditions
                  </Link>{' '}
                  and{' '}
                  <Link
                    to="/privacy"
                    target="_blank"
                    rel="noopener noreferrer"
                    onMouseEnter={() => Legal.preload()}
                    className="font-semibold text-primary transition hover:text-primary-hover hover:underline"
                  >
                    Privacy Policy
                  </Link>
                  .
                </span>
              </label>
              {errors.accept_terms ? (
                <p className="field-error" role="alert">
                  {errors.accept_terms.message}
                </p>
              ) : null}
            </div>
          ) : null}

          <Button type="submit" size="lg" className="w-full" loading={busy} iconRight={ArrowRight}>
            {busy ? (register ? 'Creating account…' : 'Signing in…') : register ? 'Create account' : 'Sign in'}
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-muted">
          {register ? 'Already have an account?' : 'New to SahaCollab?'}{' '}
          <Link to={register ? '/login' : '/register'} className="font-semibold text-primary transition hover:text-primary-hover hover:underline">
            {register ? 'Sign in' : 'Create an account'}
          </Link>
        </p>

        <div className="mt-6 flex items-center justify-center gap-2 border-t border-border pt-5 text-xs text-muted">
          <ShieldCheck size={15} className="text-emerald-500" aria-hidden="true" />
          Your account is protected with secure authentication
        </div>
      </AuthCard>
    </AuthLayout>
  )
}

function ForceChangePasswordPage() {
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const { setUser, logout } = useAuth()
  useEffect(() => {
    if (!getAccessToken()) navigate('/login', { replace: true })
  }, [navigate])
  const score = [password.length >= 10, /[A-Z]/.test(password) && /[a-z]/.test(password), /\d|[^A-Za-z0-9]/.test(password)].filter(Boolean).length
  const submit = async (event) => {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      const { data: changeResult } = await api.post('/auth/force-change-password/', { new_password: password, confirm_password: confirm })
      const access = changeResult?.data?.access
      if (access) setAccessToken(access)
      const { data } = await api.get('/auth/me/')
      setUser(data)
      toast.success('Password updated. Your account is ready.')
      navigate(data?.is_superuser ? '/super-admin/dashboard' : '/app', { replace: true })
    } catch (err) {
      setError(errorMessage(err, 'Unable to update your password.'))
    } finally { setBusy(false) }
  }
  return <AuthLayout><AuthCard>
    <div className="mb-6"><h1 className="text-2xl font-bold tracking-tight text-heading">Secure your account</h1><p className="mt-2 text-sm leading-6 text-muted">Your account was created with a temporary password. Choose a new password to continue.</p></div>
    <form onSubmit={submit} className="space-y-4">
      <label className="block text-sm font-medium text-heading">New password<div className="relative mt-1.5"><input autoFocus required minLength={10} type={showPassword ? 'text' : 'password'} value={password} onChange={event => setPassword(event.target.value)} className="input w-full pr-12" autoComplete="new-password"/><button type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword(value => !value)} className="absolute inset-y-0 right-3 text-muted">{showPassword ? <EyeOff size={17}/> : <Eye size={17}/>}</button></div></label>
      <div className="text-xs text-muted">Use at least 10 characters, with mixed case and a number or symbol. Strength: {['Weak', 'Fair', 'Good', 'Strong'][score]}</div>
      <label className="block text-sm font-medium text-heading">Confirm new password<input required minLength={10} type={showPassword ? 'text' : 'password'} value={confirm} onChange={event => setConfirm(event.target.value)} className="input mt-1.5 w-full" autoComplete="new-password"/></label>
      {error ? <p role="alert" className="text-sm text-red-600">{error}</p> : null}
      <button disabled={busy} className="btn btn-primary btn-lg w-full" type="submit">{busy ? 'Updating…' : 'Change password'}</button>
    </form>
    <button className="mt-4 w-full text-sm text-muted hover:text-heading" onClick={() => logout().then(() => navigate('/login', {replace:true}))}>Sign out</button>
  </AuthCard></AuthLayout>
}

function ForgotPassword() {
  const [sent, setSent] = useState(false)
  const [sentEmail, setSentEmail] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const {
    register: bind,
    handleSubmit,
    formState: { errors },
  } = useForm({ defaultValues: { email: '' }, mode: 'onTouched' })

  const submit = async ({ email }) => {
    setError('')
    setBusy(true)
    try {
      await api.post('/auth/forgot-password/', { email: email.trim() })
      setSentEmail(email.trim())
      setSent(true)
    } catch (err) {
      setError(errorMessage(err, 'Unable to request a reset email. Please try again.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthLayout>
      <AuthCard>
        {sent ? (
          <div className="py-2 text-center">
            <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-indigo-50 text-primary dark:bg-indigo-500/15 dark:text-indigo-300">
              <MailCheck size={28} aria-hidden="true" />
            </span>
            <h1 className="mt-5 text-2xl font-bold tracking-tight text-heading">Check your inbox</h1>
            <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-muted">
              If an account exists for <span className="font-semibold text-heading">{sentEmail}</span>, reset instructions are on their way.
            </p>
            <div className="mt-7 space-y-3">
              <Link to="/login" className="btn btn-primary btn-lg w-full">
                Back to sign in <ArrowRight size={17} aria-hidden="true" />
              </Link>
              <button
                type="button"
                onClick={() => {
                  setSent(false)
                  setError('')
                }}
                className="text-sm font-medium text-muted transition hover:text-heading"
              >
                Use a different email
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="eyebrow">Account security</div>
            <h1 className="mt-2 text-[26px] font-bold leading-tight tracking-tight text-heading sm:text-[28px]">Forgot your password?</h1>
            <p className="mt-2 max-w-sm text-sm leading-6 text-muted">Enter the email you use for SahaCollab and we&apos;ll send a secure reset link.</p>
            <ErrorAlert message={error} onDismiss={() => setError('')} className="mt-5 !mb-0" />
            <form onSubmit={handleSubmit(submit)} noValidate className="mt-6 space-y-5">
              <Field label="Work email" htmlFor="reset-email" error={errors.email} required>
                <input
                  id="reset-email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@company.com"
                  className="input"
                  {...bind('email', {
                    required: 'Enter your email address',
                    pattern: { value: /\S+@\S+\.\S+/, message: 'Enter a valid email address' },
                  })}
                />
              </Field>
              <Button type="submit" size="lg" className="w-full" loading={busy} iconRight={ArrowRight}>
                {busy ? 'Sending link…' : 'Send reset link'}
              </Button>
            </form>
            <div className="mt-6 border-t border-border pt-5 text-center">
              <Link to="/login" className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary transition hover:text-primary-hover hover:underline">
                <ArrowLeft size={15} aria-hidden="true" /> Back to sign in
              </Link>
            </div>
          </>
        )}
      </AuthCard>
    </AuthLayout>
  )
}

function ResetPassword() {
  const [params] = useSearchParams()
  const token = params.get('token') || ''
  const [done, setDone] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const {
    register: bind,
    handleSubmit,
    formState: { errors },
  } = useForm({ defaultValues: { password: '', password_confirm: '' }, mode: 'onTouched' })

  const submit = async ({ password, password_confirm }) => {
    if (!token) {
      setError('This reset link is missing its token. Request a new reset email.')
      return
    }
    if (password.length < 10) {
      setError('Use at least 10 characters.')
      return
    }
    if (password !== password_confirm) {
      setError('Passwords do not match.')
      return
    }
    setError('')
    setBusy(true)
    try {
      await api.post('/auth/reset-password/', { token, new_password: password, confirm_password: password_confirm })
      setDone(true)
    } catch (err) {
      setError(errorMessage(err, 'This reset link is invalid or expired.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthLayout>
      <AuthCard>
        {done ? (
          <div className="text-center">
            <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300">
              <CheckCircle2 size={28} aria-hidden="true" />
            </span>
            <h1 className="mt-5 text-2xl font-bold tracking-tight text-heading">Password updated</h1>
            <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-muted">Your password has been changed. You can now sign in with your new credentials.</p>
            <Link to="/login" className="btn btn-primary btn-lg mt-6 w-full">
              Continue to sign in <ArrowRight size={17} aria-hidden="true" />
            </Link>
          </div>
        ) : (
          <>
            <div className="eyebrow">Account security</div>
            <h1 className="mt-2 text-[26px] font-bold leading-tight tracking-tight text-heading sm:text-[28px]">Choose a new password</h1>
            <p className="mt-2 text-sm leading-6 text-muted">Use a strong password with at least 10 characters.</p>
            {!token ? (
              <div className="mt-5">
                <Alert tone="warning" title="Reset link incomplete">
                  This link does not include a reset token. Request a new email to continue.
                </Alert>
              </div>
            ) : null}
            <ErrorAlert message={error} onDismiss={() => setError('')} className="mt-5 !mb-0" />
            <form onSubmit={handleSubmit(submit)} noValidate className="mt-6 space-y-4">
              <Field label="New password" htmlFor="new-password" error={errors.password} required>
                <PasswordInput
                  id="new-password"
                  visible={showPassword}
                  onToggle={() => setShowPassword((value) => !value)}
                  autoComplete="new-password"
                  placeholder="At least 10 characters"
                  {...bind('password', { required: 'Enter a new password' })}
                />
              </Field>
              <Field label="Confirm new password" htmlFor="confirm-password" error={errors.password_confirm} required>
                <PasswordInput
                  id="confirm-password"
                  visible={showConfirm}
                  onToggle={() => setShowConfirm((value) => !value)}
                  autoComplete="new-password"
                  placeholder="Re-enter your new password"
                  {...bind('password_confirm', { required: 'Confirm your new password' })}
                />
              </Field>
              <Button type="submit" size="lg" className="w-full" loading={busy} iconRight={ArrowRight} disabled={!token}>
                {busy ? 'Updating…' : 'Update password'}
              </Button>
            </form>
            <p className="mt-6 text-center text-sm">
              <Link to="/login" className="inline-flex items-center gap-1.5 font-semibold text-primary transition hover:text-primary-hover hover:underline">
                <ArrowLeft size={15} aria-hidden="true" /> Back to sign in
              </Link>
            </p>
          </>
        )}
      </AuthCard>
    </AuthLayout>
  )
}

/* ------------------------------------------------------------------ */
/* Route guard                                                         */
/* ------------------------------------------------------------------ */

function Protected({ children, redirect = '/login', requireSuperuser = false, denySuperuser = false }) {
  const { user, loading } = useAuth()
  const location = useLocation()
  if (loading) {
    return (
      <div className="grid min-h-dvh place-items-center bg-app-bg px-6">
        <LoadingCircle label="Loading your workspace…" />
      </div>
    )
  }
  if (!user) return <Navigate to={redirect} replace state={{ from: location.pathname + location.search }} />
  if (requireSuperuser && !user.is_superuser) return <Navigate to="/app" replace />
  if (denySuperuser && user.is_superuser) return <Navigate to="/super-admin/dashboard" replace />
  return children
}

function organizationPortalPath(role, section) {
  const page = section && section !== 'overview' ? section : 'dashboard'
  if (role === 'client') return `/client/${page}`
  if (role === 'owner' || role === 'admin') return `/business/${page}`
  return `/employee/${page}`
}

function NoOrganizationAccess() {
  return <div className="grid min-h-dvh place-items-center bg-app-bg p-6"><div className="surface max-w-lg p-7 text-center"><h1 className="text-xl font-semibold text-heading">No active organization access</h1><p className="mt-2 text-sm leading-6 text-muted">Ask an organization owner to invite or reactivate your account.</p><Link to="/login" className="btn btn-primary mt-5">Return to sign in</Link></div></div>
}

function RolePortalRedirect() {
  const { user, loading } = useAuth()
  const { current, ready } = useOrganization()
  const { section } = useParams()
  if (loading || (user && !user.is_superuser && !ready)) return <WorkspaceLoading />
  if (!user) return <Navigate to="/login" replace />
  if (user.is_superuser) return <Navigate to="/super-admin/dashboard" replace />
  if (!current) return <NoOrganizationAccess />
  return <Navigate to={organizationPortalPath(current.role_slug, section)} replace />
}

function OrganizationRoleProtected({ portal, children }) {
  const { user, loading } = useAuth()
  const { current, ready } = useOrganization()
  const location = useLocation()
  if (loading || (user && !user.is_superuser && !ready)) return <WorkspaceLoading />
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  if (user.is_superuser) return <Navigate to="/super-admin/dashboard" replace />
  if (!current) return <NoOrganizationAccess />
  const role = current.role_slug
  const allowed = portal === 'client'
    ? role === 'client'
    : portal === 'business'
      ? role === 'owner' || role === 'admin'
      : role !== 'client' && role !== 'owner' && role !== 'admin'
  if (!allowed) return <Navigate to={organizationPortalPath(role, 'dashboard')} replace />
  return children
}

function ClientLayout() {
  const { user, logout } = useAuth()
  const { current } = useOrganization()
  const { section = 'dashboard' } = useParams()
  const navigate = useNavigate()
  const { theme, toggle: toggleTheme } = useTheme()
  const [projects, setProjects] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [drafts, setDrafts] = useState({})
  const [commentBusy, setCommentBusy] = useState('')
  const [uploadBusy, setUploadBusy] = useState('')
  const [query, setQuery] = useState('')
  const clientSections = new Set(['dashboard', 'projects', 'tasks', 'milestones', 'profile'])
  const validSection = clientSections.has(section)
  useEffect(() => {
    if (!validSection || section === 'profile') return undefined
    let live = true
    setLoading(true)
    api.get('/v1/client/projects/')
      .then(({ data }) => { if (live) { setProjects(Array.isArray(data) ? data : data?.results || []); setError('') } })
      .catch((err) => { if (live) setError(errorMessage(err, 'Shared client projects could not be loaded.')) })
      .finally(() => { if (live) setLoading(false) })
    return () => { live = false }
  }, [current?.id, validSection, section])
  if (!validSection) return <Navigate to="/client/dashboard" replace />
  const nav = [
    { key: 'dashboard', label: 'Overview', icon: LayoutDashboard },
    { key: 'projects', label: 'Projects', icon: FolderKanban },
    { key: 'tasks', label: 'Shared tasks', icon: ClipboardList },
    { key: 'milestones', label: 'Milestones', icon: Flag },
    { key: 'profile', label: 'My profile', icon: UserCheck },
  ]
  const allTasks = projects.flatMap((project) => (project.tasks || []).map((task) => ({ ...task, project })))
  const allMilestones = projects.flatMap((project) => (project.milestones || []).map((milestone) => ({ ...milestone, project })))
  const allDocuments = projects.flatMap((project) => (project.documents || []).map((document) => ({ ...document, project })))
  const activeProjects = projects.filter((project) => !['completed', 'cancelled'].includes(project.status))
  const completedTasks = allTasks.filter((task) => task.status__category === 'completed').length
  const normalizedQuery = query.trim().toLowerCase()
  const shownProjects = projects.filter((project) => {
    if (section === 'tasks' && !project.tasks?.length) return false
    if (section === 'milestones' && !project.milestones?.length) return false
    if (!normalizedQuery) return true
    return `${project.name} ${project.code || ''} ${project.description || ''}`.toLowerCase().includes(normalizedQuery)
  })
  const sendComment = async (project, task) => {
    const body = String(drafts[task.id] || '').trim()
    if (!body) return
    setCommentBusy(task.id)
    try {
      await api.post(`/v1/client/projects/${project.id}/comments/`, { task_id: task.id, body })
      setDrafts(current => ({ ...current, [task.id]: '' }))
      toast.success('Comment sent to the project team.')
    } catch (err) { setError(errorMessage(err, 'Comment could not be sent.')) }
    finally { setCommentBusy('') }
  }
  const downloadClientDocument = async (project, document) => {
    try {
      const { data } = await api.get(`/v1/client/projects/${project.id}/documents/${document.id}/`, { responseType: 'blob' })
      const url = URL.createObjectURL(data)
      const anchor = window.document.createElement('a')
      anchor.href = url
      anchor.download = document.original_filename || document.title
      anchor.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (err) { setError(errorMessage(err, 'Shared document could not be downloaded.')) }
  }
  const uploadClientDocument = async (project, file) => {
    if (!file) return
    const form = new FormData()
    form.append('file', file)
    setUploadBusy(project.id)
    try {
      await api.post(`/v1/client/projects/${project.id}/upload/`, form)
      const { data } = await api.get('/v1/client/projects/')
      setProjects(Array.isArray(data) ? data : data?.results || [])
      toast.success('File shared with the project team.')
    } catch (err) { setError(errorMessage(err, 'File could not be uploaded.')) }
    finally { setUploadBusy('') }
  }
  const signOut = async () => { await logout(); navigate('/login', { replace: true }) }
  const refresh = async () => {
    setLoading(true)
    setError('')
    try {
      const { data } = await api.get('/v1/client/projects/')
      setProjects(Array.isArray(data) ? data : data?.results || [])
    } catch (err) { setError(errorMessage(err, 'Shared client projects could not be loaded.')) }
    finally { setLoading(false) }
  }
  const pageTitle = {
    dashboard: `Welcome back${user?.first_name ? `, ${user.first_name}` : ''}`,
    projects: 'Shared projects',
    tasks: 'Shared tasks',
    milestones: 'Milestones',
    profile: 'My profile',
  }[section]
  const pageDescription = {
    dashboard: 'A clear view of the project work and resources shared with you.',
    projects: 'Project scope, timelines, progress, and files shared by your project teams.',
    tasks: 'Follow the tasks your organization has shared and send comments when enabled.',
    milestones: 'Track the shared project checkpoints, progress, and target dates.',
    profile: 'Manage your account details and security settings.',
  }[section]

  const renderTask = (task, project, compact = false) => (
    <article key={`${project.id}-${task.id}`} className={cls('rounded-2xl border border-border bg-surface p-4', compact && 'p-3.5 sm:p-4')}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            {task.task_code ? <span className="font-mono text-[11px] font-semibold text-primary">{task.task_code}</span> : null}
            <span className="max-w-full truncate text-xs text-muted">{project.name}</span>
          </div>
          <h3 className="mt-1 text-sm font-semibold text-heading sm:text-[15px]">{task.title}</h3>
          {!compact && task.description ? <p className="mt-1.5 line-clamp-3 text-sm leading-6 text-muted">{task.description}</p> : null}
        </div>
        <div className="shrink-0"><StatusBadge status={task.status__category || task.status__name} /></div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted">
        {task.priority ? <span>Priority: <span className="font-medium text-body">{humanize(task.priority)}</span></span> : null}
        {task.due_date ? <span>Due {formatDate(task.due_date)}</span> : <span>No due date</span>}
        {project.can_view_progress ? <span>{Number(task.progress_percent) || 0}% complete</span> : null}
      </div>
      {project.can_comment ? (
        <div className="mt-3 flex flex-col gap-2 border-t border-border pt-3 sm:flex-row" onClick={(event) => event.stopPropagation()}>
          <input className="input min-w-0 flex-1" aria-label={`Comment on ${task.title}`} value={drafts[task.id] || ''} onChange={(event) => setDrafts((current) => ({ ...current, [task.id]: event.target.value }))} onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); sendComment(project, task) } }} placeholder="Write a comment to the team" />
          <Button size="sm" icon={Send} loading={commentBusy === task.id} disabled={!String(drafts[task.id] || '').trim()} onClick={() => sendComment(project, task)} className="sm:self-auto">Send</Button>
        </div>
      ) : null}
    </article>
  )

  const renderMilestone = (milestone, project) => (
    <article key={`${project.id}-${milestone.id}`} className="rounded-2xl border border-border bg-surface p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            {milestone.code ? <span className="font-mono text-[11px] font-semibold text-primary">{milestone.code}</span> : null}
            <span className="max-w-full truncate text-xs text-muted">{project.name}</span>
          </div>
          <h3 className="mt-1 text-sm font-semibold text-heading sm:text-[15px]">{milestone.name}</h3>
          {milestone.description ? <p className="mt-1.5 line-clamp-3 text-sm leading-6 text-muted">{milestone.description}</p> : null}
        </div>
        <div className="shrink-0"><StatusBadge status={milestone.status} /></div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted">
        {milestone.priority ? <span>Priority: <span className="font-medium text-body">{humanize(milestone.priority)}</span></span> : null}
        {milestone.start_date ? <span>Starts {formatDate(milestone.start_date)}</span> : null}
        {milestone.deadline ? <span>Due {formatDate(milestone.deadline)}</span> : <span>No target date</span>}
        <span>{milestone.progress || 0}% complete</span>
      </div>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-surface-2"><div className="h-full rounded-full bg-primary transition-all" style={{ width: `${Math.min(100, Math.max(0, Number(milestone.progress) || 0))}%` }} /></div>
    </article>
  )

  const renderProjectCard = (project) => (
    <article key={project.id} className="surface overflow-hidden">
      <div className="border-b border-border bg-gradient-to-r from-indigo-50/80 via-surface to-sky-50/50 p-4 dark:from-indigo-500/10 dark:via-surface dark:to-sky-500/5 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              {project.code ? <span className="rounded-md bg-surface px-2 py-1 font-mono text-[11px] font-semibold text-primary">{project.code}</span> : null}
              {project.priority ? <span className="text-xs text-muted">{humanize(project.priority)} priority</span> : null}
            </div>
            <h2 className="mt-2 text-base font-bold tracking-tight text-heading sm:text-lg">{project.name}</h2>
          </div>
          <div className="shrink-0"><StatusBadge status={project.status} dot /></div>
        </div>
        {project.can_view_details ? <p className="mt-3 line-clamp-3 text-sm leading-6 text-muted">{project.description || 'The project team has not added a description yet.'}</p> : <p className="mt-3 text-sm text-muted">Your team shared selected project resources with you.</p>}
        {project.can_view_details ? (
          <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted">
            <span>Start: <span className="font-medium text-body">{formatDate(project.start_date, 'Not set')}</span></span>
            <span>Deadline: <span className="font-medium text-body">{formatDate(project.deadline, 'Not set')}</span></span>
          </div>
        ) : null}
        {project.can_view_progress ? (
          <div className="mt-4">
            <div className="mb-1.5 flex items-center justify-between gap-3 text-xs"><span className="font-medium text-body">Shared task progress</span><span className="font-semibold tabular-nums text-heading">{project.progress_percent || 0}%</span></div>
            <div className="h-2 overflow-hidden rounded-full bg-surface-2"><div className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-sky-400" style={{ width: `${Math.min(100, Math.max(0, Number(project.progress_percent) || 0))}%` }} /></div>
          </div>
        ) : null}
      </div>
      <div className="grid gap-5 p-4 sm:p-6 xl:grid-cols-2">
        {project.can_view_progress && project.tasks?.length ? (
          <section className="min-w-0">
            <div className="mb-3 flex items-center justify-between gap-2"><h3 className="text-sm font-semibold text-heading">Shared tasks</h3><span className="text-xs text-muted">{project.tasks.length}</span></div>
            <div className="space-y-2">{project.tasks.slice(0, 3).map((task) => <div key={task.id} className="flex items-start justify-between gap-3 rounded-xl bg-surface-2/60 px-3 py-2.5 sm:items-center"><div className="min-w-0"><p className="truncate text-sm font-medium text-heading">{task.title}</p><p className="mt-0.5 text-xs text-muted">{task.due_date ? `Due ${formatDate(task.due_date)}` : 'No due date'}</p></div><div className="shrink-0"><StatusBadge status={task.status__category || task.status__name} /></div></div>)}</div>
          </section>
        ) : null}
        {project.can_view_progress && project.milestones?.length ? (
          <section className="min-w-0">
            <div className="mb-3 flex items-center justify-between gap-2"><h3 className="text-sm font-semibold text-heading">Milestones</h3><span className="text-xs text-muted">{project.milestones.length}</span></div>
            <div className="space-y-2">{project.milestones.slice(0, 3).map((milestone) => <div key={milestone.id} className="flex items-start justify-between gap-3 rounded-xl bg-surface-2/60 px-3 py-2.5 sm:items-center"><div className="min-w-0"><p className="truncate text-sm font-medium text-heading">{milestone.name}</p><p className="mt-0.5 text-xs text-muted">{milestone.deadline ? `Due ${formatDate(milestone.deadline)}` : 'No target date'}</p></div><div className="shrink-0"><StatusBadge status={milestone.status} /></div></div>)}</div>
          </section>
        ) : null}
        {project.documents?.length || project.can_upload ? (
          <section className="min-w-0 xl:col-span-2">
            <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between"><div className="min-w-0"><h3 className="text-sm font-semibold text-heading">Project files</h3><p className="mt-0.5 text-xs text-muted">Files selected by your project team.</p></div>{project.can_upload ? <label className={cls('inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-border bg-surface px-3 py-2 text-xs font-semibold text-heading transition hover:bg-surface-2 sm:w-auto', uploadBusy === project.id && 'pointer-events-none opacity-60')}><Upload size={14} aria-hidden="true" />{uploadBusy === project.id ? 'Uploading…' : 'Share a file'}<input className="sr-only" type="file" disabled={uploadBusy === project.id} onChange={(event) => { uploadClientDocument(project, event.target.files?.[0]); event.target.value = '' }} /></label> : null}</div>
            {project.documents?.length ? <div className="grid gap-2 sm:grid-cols-2">{project.documents.map((document) => <button key={document.id} type="button" onClick={() => downloadClientDocument(project, document)} className="flex min-w-0 items-center gap-3 rounded-xl border border-border p-3 text-left transition hover:border-primary/30 hover:bg-surface-2"><span className="grid size-9 shrink-0 place-items-center rounded-lg bg-indigo-50 text-primary dark:bg-indigo-500/15 dark:text-indigo-300"><FileText size={17} aria-hidden="true" /></span><span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium text-heading">{document.title}</span><span className="mt-0.5 block truncate text-xs text-muted">{document.document_type ? humanize(document.document_type) : 'Shared file'}{document.file_size ? ` · ${Math.max(1, Math.round(document.file_size / 1024))} KB` : ''}</span></span><Download size={15} className="shrink-0 text-muted" aria-hidden="true" /></button>)}</div> : <p className="rounded-xl border border-dashed border-border px-4 py-3 text-sm text-muted">No project files have been shared yet.</p>}
          </section>
        ) : null}
      </div>
    </article>
  )

  const emptyState = (title, description) => <div className="surface px-6 py-12 text-center"><span className="mx-auto grid size-12 place-items-center rounded-2xl bg-indigo-50 text-primary dark:bg-indigo-500/15 dark:text-indigo-300"><FolderKanban size={21} aria-hidden="true" /></span><h2 className="mt-4 text-lg font-semibold text-heading">{title}</h2><p className="mx-auto mt-1.5 max-w-md text-sm leading-6 text-muted">{description}</p></div>

  return <div className="min-h-dvh bg-app-bg lg:flex">
    <aside className="border-b border-border bg-sidebar text-slate-200 lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:flex lg:w-[270px] lg:flex-col lg:border-b-0 lg:border-r lg:border-white/10">
      <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-4 sm:px-5">
        <Link to="/client/dashboard" className="flex min-w-0 items-center gap-3" aria-label="SahaCollab client portal home">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white"><img src="/logo.png" alt="" className="h-8 w-8 object-contain" /></span>
          <span className="min-w-0"><span className="block truncate text-sm font-bold text-white">SahaCollab</span><span className="mt-0.5 block truncate text-[11px] text-slate-400">Client workspace</span></span>
        </Link>
        <div className="flex shrink-0 items-center gap-2 lg:hidden">
          <ThemeToggle theme={theme} onToggle={toggleTheme} className="border-white/10 bg-white/5 text-slate-200 hover:bg-white/10 hover:text-white" />
          <NotificationBell portal="client" buttonClassName="border-white/10 bg-white/5 text-slate-200 hover:bg-white/10 hover:text-white" />
        </div>
      </div>
      <div className="hidden px-5 pb-2 pt-6 text-[10px] font-bold uppercase tracking-[0.15em] text-slate-500 lg:block">Workspace</div>
      <nav className="flex gap-1 overflow-x-auto px-3 py-3 scrollbar-hide lg:flex-col lg:overflow-visible lg:px-3 lg:py-1" aria-label="Client navigation">
        {nav.map(({ key, label, icon: Icon }) => <Link key={key} to={key === 'dashboard' ? '/client/dashboard' : `/client/${key}`} className={cls('inline-flex shrink-0 items-center gap-2.5 whitespace-nowrap rounded-xl px-3 py-2.5 text-sm font-medium transition lg:w-full lg:gap-3', section === key ? 'bg-sidebar-active text-white shadow-sm' : 'text-slate-300 hover:bg-sidebar-hover hover:text-white')} aria-current={section === key ? 'page' : undefined}><Icon size={17} aria-hidden="true" /><span>{label}</span></Link>)}
      </nav>
      <div className="hidden px-4 pt-5 lg:mt-auto lg:block">
        <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3"><div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Workspace</div><div className="mt-1 truncate text-sm font-medium text-slate-200">{current?.name || 'Client account'}</div></div>
        <Button variant="ghost" size="sm" icon={LogOut} onClick={signOut} className="mb-4 mt-3 w-full justify-start text-slate-300 hover:bg-sidebar-hover hover:text-white">Sign out</Button>
      </div>
      <div className="border-t border-white/10 px-3 py-3 lg:hidden">
        <div className="flex items-center justify-between gap-3 rounded-xl bg-white/[0.04] px-3 py-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <Avatar name={displayName(user)} src={user?.avatar} size="xs" />
            <div className="min-w-0">
              <div className="truncate text-sm font-medium text-white">{displayName(user, 'Client')}</div>
              <div className="truncate text-[11px] text-slate-400">{current?.name || 'Client account'}</div>
            </div>
          </div>
          <Button variant="ghost" size="sm" icon={LogOut} onClick={signOut} className="shrink-0 text-slate-200 hover:bg-sidebar-hover hover:text-white">Sign out</Button>
        </div>
      </div>
    </aside>
    <main className="min-w-0 flex-1 px-4 pb-8 pt-4 sm:px-6 sm:pb-10 sm:pt-5 lg:ml-[270px] lg:px-9 xl:px-12">
      <header className="mb-6 flex flex-col gap-4 border-b border-border pb-4 sm:mb-7 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="truncate text-xs font-medium text-muted">{current?.name || 'Client workspace'}</div>
          <div className="mt-0.5 truncate text-sm font-semibold text-heading">{humanize(section === 'dashboard' ? 'overview' : section)}</div>
        </div>
        <div className="flex flex-wrap items-center gap-2 sm:shrink-0 sm:justify-end">
          <Button variant="ghost" size="sm" icon={RefreshCw} loading={loading} onClick={refresh} className="sm:inline-flex">Refresh</Button>
          <div className="hidden lg:contents">
            <ThemeToggle theme={theme} onToggle={toggleTheme} />
            <NotificationBell portal="client" />
          </div>
          <div className="hidden h-9 items-center gap-2 rounded-full border border-border bg-surface px-3 sm:flex"><Avatar name={displayName(user)} src={user?.avatar} size="xs" /><span className="max-w-36 truncate text-xs font-medium text-heading">{displayName(user, 'Client')}</span></div>
        </div>
      </header>
      <PageHeader eyebrow="SahaCollab · Client portal" title={pageTitle} description={pageDescription} />
      {error ? <div className="mb-5"><ErrorAlert message={error} onDismiss={() => setError('')} /></div> : null}
      {section === 'profile' ? <Suspense fallback={<WorkspaceLoading />}><ProfilePage /></Suspense> : loading ? <WorkspaceLoading /> : (
        <div className="space-y-6">
          {section === 'dashboard' ? (
            <>
              <section className="overflow-hidden rounded-3xl bg-gradient-to-r from-indigo-600 via-indigo-600 to-blue-500 p-5 text-white shadow-lg shadow-indigo-900/10 sm:p-8">
                <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
                  <div className="max-w-2xl">
                    <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-medium"><CheckCircle2 size={14} aria-hidden="true" /> Your shared workspace</div>
                    <h2 className="mt-4 text-2xl font-bold tracking-tight sm:text-3xl">Project updates, all in one place.</h2>
                    <p className="mt-2 max-w-xl text-sm leading-6 text-indigo-100">Review the projects, checkpoints, and files your team has shared with you.</p>
                  </div>
                  <Link to="/client/projects" className="inline-flex w-full items-center justify-center rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-indigo-700 shadow-sm transition hover:bg-indigo-50 sm:w-fit">View projects <ChevronRight size={16} className="ml-1" aria-hidden="true" /></Link>
                </div>
              </section>
              <div className="grid gap-3 grid-cols-1 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard label="Shared projects" value={projects.length} icon={FolderKanban} tone="indigo" hint={`${activeProjects.length} active`} />
                <StatCard label="Shared tasks" value={allTasks.length} icon={ClipboardList} tone="blue" hint={`${completedTasks} completed`} />
                <StatCard label="Milestones" value={allMilestones.length} icon={Flag} tone="amber" hint="Project checkpoints" />
                <StatCard label="Project files" value={allDocuments.length} icon={FileText} tone="green" hint="Available to view" />
              </div>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between"><div><h2 className="text-lg font-semibold tracking-tight text-heading">Your projects</h2><p className="mt-1 text-sm text-muted">The latest shared project information and progress.</p></div><Link to="/client/projects" className="text-sm font-semibold text-primary hover:underline">See all projects</Link></div>
              {projects.length ? <div className="grid gap-5 xl:grid-cols-2">{projects.slice(0, 4).map(renderProjectCard)}</div> : emptyState('Nothing has been shared yet', 'When your project team shares a project or resource, it will appear here.')}
              {allTasks.length ? <section><div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"><h2 className="text-lg font-semibold tracking-tight text-heading">Recent shared tasks</h2><Link to="/client/tasks" className="text-sm font-semibold text-primary hover:underline">View all tasks</Link></div><div className="grid gap-3 xl:grid-cols-2">{allTasks.slice(0, 4).map(({ project, ...task }) => renderTask(task, project, true))}</div></section> : null}
            </>
          ) : null}
          {section === 'projects' ? (
            <>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><div className="text-sm text-muted">{shownProjects.length} {shownProjects.length === 1 ? 'project' : 'projects'} shared with your account</div><label className="relative block w-full sm:max-w-xs"><Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden="true" /><input className="input pl-9" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search shared projects" aria-label="Search shared projects" /></label></div>
              {shownProjects.length ? <div className="grid gap-5 xl:grid-cols-2">{shownProjects.map(renderProjectCard)}</div> : emptyState(projects.length ? 'No matching projects' : 'No shared projects yet', projects.length ? 'Try another project name or code.' : 'An organization member must share a project with your account before it appears here.')}
            </>
          ) : null}
          {section === 'tasks' ? (
            <>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><div className="text-sm text-muted">Only tasks explicitly shared with your client account are listed.</div><label className="relative block w-full sm:max-w-xs"><Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden="true" /><input className="input pl-9" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search projects" aria-label="Search task projects" /></label></div>
              {allTasks.filter(({ project }) => !normalizedQuery || `${project.name} ${project.code || ''}`.toLowerCase().includes(normalizedQuery)).length ? <div className="grid gap-3 xl:grid-cols-2">{allTasks.filter(({ project }) => !normalizedQuery || `${project.name} ${project.code || ''}`.toLowerCase().includes(normalizedQuery)).map(({ project, ...task }) => renderTask(task, project))}</div> : emptyState('No shared tasks yet', 'Tasks appear here when a project team explicitly shares them with you.')}
            </>
          ) : null}
          {section === 'milestones' ? (
            <>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><div className="text-sm text-muted">Milestones shared with your client account.</div><label className="relative block w-full sm:max-w-xs"><Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden="true" /><input className="input pl-9" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search projects" aria-label="Search milestone projects" /></label></div>
              {allMilestones.filter(({ project }) => !normalizedQuery || `${project.name} ${project.code || ''}`.toLowerCase().includes(normalizedQuery)).length ? <div className="grid gap-3 xl:grid-cols-2">{allMilestones.filter(({ project }) => !normalizedQuery || `${project.name} ${project.code || ''}`.toLowerCase().includes(normalizedQuery)).map(({ project, ...milestone }) => renderMilestone(milestone, project))}</div> : emptyState('No shared milestones yet', 'Milestones appear here when a project team selects them for your client view.')}
            </>
          ) : null}
        </div>
      )}
    </main>
  </div>
}

/* ------------------------------------------------------------------ */
/* App shell                                                           */
/* ------------------------------------------------------------------ */

const NAV_GROUPS = [
  {
    label: 'Workspace',
    items: [
      { key: 'overview', label: 'Overview', icon: LayoutDashboard },
      { key: 'projects', label: 'Projects', icon: FolderKanban },
      { key: 'daily-reports', label: 'Employee work reports', icon: CalendarDays },
      { key: 'documents', label: 'Documents & knowledge', icon: BookOpen },
      { key: 'communication', label: 'Team communication', icon: MessageCircle },
      { key: 'analytics', label: 'Analytics & reports', icon: BarChart3 },
      { key: 'billing', label: 'Plan & billing', icon: CreditCard },
    ],
  },
  {
    label: 'People',
    items: [
      { key: 'employees', label: 'Employees', icon: Users },
      { key: 'clients', label: 'Clients', icon: UserCheck },
      { key: 'departments', label: 'Departments', icon: Building2 },
      { key: 'teams', label: 'Teams', icon: UsersRound },
      { key: 'org-chart', label: 'Organization chart', icon: Network },
    ],
  },
  {
    label: 'Time & attendance',
    items: [
      { key: 'schedules', label: 'Schedules', icon: CalendarDays },
      { key: 'shifts', label: 'Shifts', icon: Clock3 },
      { key: 'attendance', label: 'Attendance', icon: CalendarCheck },
      { key: 'leave', label: 'Leave', icon: CalendarOff },
      { key: 'availability', label: 'Availability', icon: ShieldCheck },
    ],
  },
]

const SECTION_META = Object.fromEntries(
  NAV_GROUPS.flatMap((group) => group.items.map((item) => [item.key, { label: item.label, group: group.label }])),
)
SECTION_META.profile = { label: 'My profile', group: 'Account' }
SECTION_META.tasks = { label: 'My Tasks', group: 'My Work' }
SECTION_META['work-updates'] = { label: 'Work reports', group: 'My Work' }
SECTION_META['daily-summary'] = { label: 'Work History', group: 'My Work' }

const WORKFORCE_SECTIONS = new Set([
  'overview',
  'tasks',
  'time',
  'employees',
  'clients',
  'departments',
  'teams',
  'org-chart',
  'schedules',
  'shifts',
  'attendance',
  'leave',
  'availability',
])

/* Start fetching a section's chunk as soon as the user shows intent to open it. */
function preloadSection(section, portal = 'business') {
  if (portal === 'employee' && section === 'overview') EmployeeDashboard.preload()
  else if (['tasks', 'work-updates', 'daily-summary', 'task-reviews', 'daily-reports'].includes(section)) WorkReports.preload()
  else if (WORKFORCE_SECTIONS.has(section)) Workforce.preload()
  else SECTION_PRELOADERS[section]?.preload()
}

const EMPLOYEE_NAV_GROUPS = [
  { label: 'My Work', items: [
    { key: 'overview', label: 'Dashboard', icon: LayoutDashboard },
    { key: 'tasks', label: 'My Tasks', icon: ClipboardList },
    { key: 'work-updates', label: 'Work reports', icon: Activity },
    ...NAV_GROUPS[0].items.filter((item) => ['projects', 'documents', 'communication'].includes(item.key)),
  ] },
  { label: 'My time', items: NAV_GROUPS[2].items.filter((item) => ['attendance', 'leave', 'availability'].includes(item.key)) },
]

function slugify(value) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
}

function Sidebar({ section, onNavigate, onClose, onCreate, portal = 'business' }) {
  const { organizations, current, switchOrganization } = useOrganization()
  const basePath = portal === 'employee' ? '/employee' : '/business'
  const navGroups = portal === 'employee'
    ? EMPLOYEE_NAV_GROUPS
    : ['owner', 'admin', 'project-manager', 'team-leader'].includes(current?.role_slug)
      ? NAV_GROUPS
      : NAV_GROUPS.map((group) => ({ ...group, items: group.items.filter((item) => !['task-reviews', 'daily-reports'].includes(item.key)) }))

  return (
    <div className="flex h-full flex-col bg-sidebar text-slate-300">
      <div className="flex items-center justify-between px-5 pb-1 pt-5">
        <Link to={basePath} onClick={onNavigate} className="inline-flex items-center rounded-lg bg-white px-3 py-2 dark:bg-transparent">
          <img src="/logo.png" alt="SahaCollab" className="h-10 w-auto object-contain dark:hidden" decoding="async" fetchPriority="high" />
          <img src="/light_logo.png" alt="" aria-hidden="true" className="hidden h-10 w-auto object-contain dark:block" decoding="async" />
        </Link>
        {onClose ? (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation"
            className="grid size-9 place-items-center rounded-lg text-slate-400 transition hover:bg-sidebar-hover hover:text-white"
          >
            <X size={18} />
          </button>
        ) : null}
      </div>

      <div className="mx-4 mt-4 rounded-xl border border-white/10 bg-[#1f2937] p-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400">Workspace</span>
          {current?.role ? (
            <span className="max-w-[120px] truncate rounded-full bg-sidebar-active px-2 py-0.5 text-[11px] font-medium capitalize text-indigo-200">
              {current.role}
            </span>
          ) : null}
        </div>
        <div className="relative mt-2">
          <select
            value={current?.id || ''}
            onChange={(event) => switchOrganization(event.target.value)}
            aria-label="Active workspace"
            className="h-10 w-full appearance-none rounded-lg border border-white/10 bg-sidebar pl-3 pr-9 text-sm font-medium text-white outline-none transition hover:border-white/20 focus:border-indigo-400 focus:ring-2 focus:ring-indigo-500/30"
          >
            {!organizations.length ? <option value="">No workspaces yet</option> : null}
            {organizations.map((org) => (
              <option key={org.id} value={org.id} className="bg-sidebar text-white">
                {org.name}
              </option>
            ))}
          </select>
          <ChevronDown size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" />
        </div>
        {portal === 'business' ? <button
          type="button"
          onClick={onCreate}
          className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-white/15 px-3 py-2 text-[13px] font-medium text-slate-300 transition hover:border-indigo-400/60 hover:bg-sidebar-hover hover:text-white"
        >
          <Plus size={15} aria-hidden="true" /> New workspace
        </button> : null}
      </div>

      <nav className="hide-scrollbar mt-4 flex-1 space-y-5 overflow-y-auto px-4 pb-4" aria-label="Main navigation">
        {navGroups.map((group) => (
          <div key={group.label}>
            <div className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">{group.label}</div>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon
                const active = section === item.key || (portal === 'employee' && item.key === 'work-updates' && section === 'daily-summary')
                return (
                  <Link
                    key={item.key}
                    to={item.key === 'overview' ? basePath : `${basePath}/${item.key}`}
                    onClick={onNavigate}
                    onMouseEnter={() => preloadSection(item.key, portal)}
                    onPointerEnter={() => preloadSection(item.key, portal)}
                    onFocus={() => preloadSection(item.key, portal)}
                    aria-current={active ? 'page' : undefined}
                    className={cls(
                      'group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition',
                      active ? 'bg-sidebar-active text-white shadow-sm' : 'text-slate-300 hover:bg-sidebar-hover hover:text-white',
                    )}
                  >
                    <Icon size={18} aria-hidden="true" className={cls('shrink-0 transition', active ? 'text-indigo-300' : 'text-slate-400 group-hover:text-slate-200')} />
                    <span className="truncate">{item.label}</span>
                    {active ? <span className="ml-auto size-1.5 rounded-full bg-indigo-300" aria-hidden="true" /> : null}
                  </Link>
                )
              })}
            </div>
          </div>
        ))}
      </nav>

    </div>
  )
}

function LegalPageLoading() {
  return (
    <div className="grid min-h-dvh place-items-center bg-app-bg px-6">
      <LoadingCircle label="Loading legal document…" />
    </div>
  )
}

function AuthPageLoading() {
  return (
    <div className="grid min-h-dvh place-items-center bg-app-bg px-6">
      <LoadingCircle label="Loading sign in…" fullScreen />
    </div>
  )
}

function WorkspaceLoading() {
  return (
    <div className="page-shell" aria-busy="true">
      <div className="surface mt-2">
        <LoadingCircle label="Loading workspace data…" minHeight="52vh" />
      </div>
    </div>
  )
}

function WorkspaceSetup({ organizations, user, onCreate }) {
  const steps = [
    { title: 'Account created', text: 'Your profile is ready to use.', done: true },
    { title: 'Organization workspace', text: 'Create your first workspace to unlock projects, people, and messaging.', done: false, active: true },
    { title: 'Invite your team', text: 'Add teammates once your workspace is ready.', done: false },
  ]
  return (
    <div className="page-shell">
      <PageHeader
        eyebrow="Your workspace"
        title="Start with a workspace."
        description="Create your organization to bring your team, projects, and conversations together in one place."
        actions={
          <Button icon={Plus} onClick={onCreate}>
            Create workspace
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Workspaces" value={organizations.length} hint="Connected to your account" icon={Building2} tone="indigo" />
        <StatCard label="Your role" value="Owner" hint="You'll own workspaces you create" icon={Users} tone="green" />
        <StatCard label="Account" value="Verified" hint={`Signed in as ${user?.email || 'your account'}`} icon={ShieldCheck} tone="amber" />
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <section className="surface p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3 border-b border-border pb-4">
            <div>
              <h2 className="card-title">Workspace foundation</h2>
              <p className="mt-0.5 text-sm text-muted">Core account and organization setup</p>
            </div>
            <span className="badge badge-indigo">Getting started</span>
          </div>
          <ol className="mt-1">
            {steps.map((step) => (
              <li key={step.title} className="flex items-start gap-3.5 border-b border-border py-4 last:border-0 last:pb-0">
                <span
                  className={cls(
                    'grid size-8 shrink-0 place-items-center rounded-full text-xs font-semibold',
                    step.done
                      ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300'
                      : step.active
                        ? 'bg-primary text-white'
                        : 'bg-surface-2 text-muted',
                  )}
                >
                  {step.done ? <Check size={16} aria-hidden="true" /> : step.active ? '2' : '3'}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold text-heading">{step.title}</div>
                  <p className="mt-0.5 text-sm leading-6 text-muted">{step.text}</p>
                </div>
                {step.done ? (
                  <span className="text-xs font-medium text-emerald-600 dark:text-emerald-300">Complete</span>
                ) : step.active ? (
                  <Button size="sm" variant="soft" onClick={onCreate} iconRight={ArrowRight}>
                    Set up
                  </Button>
                ) : (
                  <span className="text-xs font-medium text-muted">Next</span>
                )}
              </li>
            ))}
          </ol>
        </section>

        <section className="surface p-5 sm:p-6">
          <h2 className="card-title">What you unlock</h2>
          <p className="mt-0.5 text-sm text-muted">Every workspace includes the full collaboration suite.</p>
          <ul className="mt-5 space-y-4">
            {[
              { icon: FolderKanban, title: 'Projects & tasks', text: 'Kanban, list, Gantt, and calendar planning.' },
              { icon: Users, title: 'People operations', text: 'Employees, teams, schedules, and leave.' },
              { icon: MessageCircle, title: 'Team communication', text: 'Channels, direct messages, and search.' },
              { icon: BookOpen, title: 'Documents & knowledge', text: 'A collaborative editor with version history.' },
            ].map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex items-start gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-indigo-50 text-primary dark:bg-indigo-500/15 dark:text-indigo-300">
                  <Icon size={17} aria-hidden="true" />
                </span>
                <div>
                  <div className="text-sm font-semibold text-heading">{title}</div>
                  <div className="text-sm leading-6 text-muted">{text}</div>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  )
}

function SectionNotFound() {
  return (
    <div className="page-shell">
      <div className="surface">
        <div className="flex flex-col items-center px-6 py-16 text-center">
          <span className="grid size-12 place-items-center rounded-xl bg-indigo-50 text-primary dark:bg-indigo-500/15 dark:text-indigo-300">
            <Sparkles size={22} aria-hidden="true" />
          </span>
          <h1 className="mt-4 text-xl font-semibold text-heading">This page doesn&apos;t exist</h1>
          <p className="mt-1 max-w-sm text-sm text-muted">The section you&apos;re looking for isn&apos;t part of this workspace. Head back to your overview.</p>
          <Link to="/app" className="btn btn-primary mt-5">
            <LayoutDashboard size={16} aria-hidden="true" /> Back to overview
          </Link>
        </div>
      </div>
    </div>
  )
}

function EmployeeSectionShell({ section, children }) {
  return (
    <div className="employee-portal flex min-h-dvh w-full flex-col bg-app-bg">
      <div className="sticky top-0 z-50 w-full border-b border-white/70 bg-white/80 px-4 py-3 shadow-[0_8px_24px_rgba(24,20,58,0.04)] backdrop-blur-xl sm:px-6 sm:py-4 lg:px-8 dark:border-slate-800 dark:bg-slate-950/80 dark:shadow-none">
        <EmployeeHeader section={section} />
      </div>
      <div className="employee-portal-surface relative w-full flex-1">
        {children}
      </div>
    </div>
  )
}

function HeaderAccountMenu({ user, role, basePath, onSignOut }) {
  const name = user?.username || displayName(user, 'Your account')
  const menuRef = useRef(null)

  useEffect(() => {
    const closeOnOutsideClick = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) menuRef.current.open = false
    }
    const closeOnEscape = (event) => {
      if (event.key === 'Escape' && menuRef.current) menuRef.current.open = false
    }
    document.addEventListener('pointerdown', closeOnOutsideClick)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [])

  return (
    <details ref={menuRef} className="group relative">
      <summary className="flex list-none cursor-pointer items-center gap-2 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-primary [&::-webkit-details-marker]:hidden" aria-label="Account menu" title="Account">
        <Avatar name={name} src={user?.avatar} size="sm" />
        <span className="flex max-w-[150px] flex-col items-start leading-tight">
          <span className="truncate text-sm font-medium text-heading">{name}</span>
          {role ? <span className="truncate text-[11px] text-muted">{role}</span> : null}
        </span>
      </summary>
      <div className="absolute right-0 z-40 mt-2 w-64 rounded-xl border border-border bg-surface p-3 shadow-xl">
        <div className="flex items-center gap-3 border-b border-border px-1 pb-3">
          <Avatar name={name} src={user?.avatar} size="md" />
          <div className="min-w-0"><div className="truncate text-sm font-semibold text-heading">{name}</div><div className="truncate text-xs text-muted">{user?.email}</div></div>
        </div>
        <Link to={`${basePath}/profile`} className="mt-2 block rounded-lg px-3 py-2 text-sm font-medium text-body hover:bg-surface-2">My profile</Link>
        <button type="button" onClick={onSignOut} className="mt-1 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-medium text-body hover:bg-surface-2"><LogOut size={16} />Sign out</button>
      </div>
    </details>
  )
}

function AppShell({ portal = 'business' }) {
  const { user, logout } = useAuth()
  const { organizations, current, ready, refresh } = useOrganization()
  const navigate = useNavigate()
  const location = useLocation()
  const { section: requestedSection } = useParams()
  const section = requestedSection === 'dashboard' ? 'overview' : portal === 'employee' && ['attendance', 'leave', 'availability'].includes(requestedSection) ? 'time' : portal === 'employee' && requestedSection === 'my-tasks' ? 'tasks' : requestedSection || 'overview'
  const { theme, toggle: toggleTheme } = useTheme()

  const [mobileOpen, setMobileOpen] = useState(false)
  const [createOpen, setCreateOpen] = useState(false)
  const [name, setName] = useState('')
  const [slug, setSlug] = useState('')
  const [slugTouched, setSlugTouched] = useState(false)
  const [creating, setCreating] = useState(false)
  const [createError, setCreateError] = useState('')
  const nameRef = useRef(null)
  const basePath = portal === 'employee' ? '/employee' : '/business'
  const isEmployeePortal = portal === 'employee'
  const employeeSections = new Set([...EMPLOYEE_NAV_GROUPS.flatMap((group) => group.items.map((item) => item.key)), 'daily-summary', 'time', 'profile'])

  const meta = SECTION_META[section] || { label: 'Not found', group: 'Workspace' }

  const signOut = async () => {
    try {
      await logout()
    } finally {
      navigate('/login', { replace: true })
    }
  }

  useEffect(() => {
    setMobileOpen(false)
  }, [location.pathname, location.search])

  useEffect(() => {
    if (!mobileOpen) return undefined
    const onKey = (event) => {
      if (event.key === 'Escape') setMobileOpen(false)
    }
    document.addEventListener('keydown', onKey)
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = previous
    }
  }, [mobileOpen])

  const openCreate = () => {
    setName('')
    setSlug('')
    setSlugTouched(false)
    setCreateError('')
    setMobileOpen(false)
    setCreateOpen(true)
    window.setTimeout(() => nameRef.current?.focus(), 120)
  }

  const closeCreate = () => {
    if (creating) return
    setCreateOpen(false)
  }

  const createWorkspace = async (event) => {
    event.preventDefault()
    const cleanName = name.trim()
    const cleanSlug = slugify(slug)
    if (!cleanName) {
      setCreateError('Enter a workspace name.')
      return
    }
    if (!cleanSlug) {
      setCreateError('Enter a workspace URL slug using letters, numbers, or hyphens.')
      return
    }
    setCreating(true)
    setCreateError('')
    try {
      const { data } = await api.post('/organizations/', { name: cleanName, slug: cleanSlug })
      const created = data?.data || data
      const items = await refresh(created?.id)
      const picked = Array.isArray(items) ? items.find((org) => String(org.id) === String(created?.id)) : null
      setCreateOpen(false)
      toast.success(picked ? `Workspace “${picked.name}” is ready.` : 'Workspace created.')
      navigate(basePath)
    } catch (err) {
      setCreateError(errorMessage(err, 'Unable to create workspace. Please try again.'))
    } finally {
      setCreating(false)
    }
  }

  const renderSection = () => {
    if (!ready) return <WorkspaceLoading />
    if (!current) return <WorkspaceSetup organizations={organizations} user={user} onCreate={openCreate} />
    if (portal === 'employee' && !employeeSections.has(section)) return <SectionNotFound />
    const loadSection = () => {
      if (section === 'communication') return <Communication />
      if (section === 'projects') return <Projects />
      if (section === 'tasks' && portal === 'employee') return <WorkReports section="tasks" />
      if (section === 'work-updates' && portal === 'employee') return <WorkReports section="work-updates" />
      if (section === 'daily-summary' && portal === 'employee') return <WorkReports section="employee-summary" />
      if (section === 'task-reviews' && portal === 'business') return <WorkReports section="task-reviews" />
      if (section === 'daily-reports' && portal === 'business') return <WorkReports section="daily-reports" />
      if (portal === 'employee' && section === 'time') return <Workforce section={section} user={user} />
      if (section === 'documents') return <Documents />
      if (section === 'analytics') return <Analytics />
      if (section === 'billing') return <Billing />
      if (section === 'profile') return <ProfilePage />
      if (portal === 'employee' && section === 'overview') return <EmployeeDashboard user={user} />
      if (WORKFORCE_SECTIONS.has(section)) return <Workforce section={section} user={user} />
      return <SectionNotFound />
    }
    return <Suspense fallback={<WorkspaceLoading />}>{loadSection()}</Suspense>
  }

  return (
    <div className={cls('min-h-dvh', isEmployeePortal ? 'bg-[#e8eaf0] dark:bg-app-bg' : 'bg-app-bg')}>
      {!isEmployeePortal ? (
        <>
          {/* Desktop sidebar */}
          <aside className="fixed inset-y-0 left-0 z-40 hidden w-[272px] lg:block">
            <Sidebar section={section} onCreate={openCreate} portal={portal} />
          </aside>

          {/* Mobile navigation drawer */}
          {mobileOpen
            ? createPortal(
                <div className="fixed inset-0 z-[65] lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation">
                  <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-[2px]" onClick={() => setMobileOpen(false)} aria-hidden="true" />
                  <aside className="animate-slide-in-left absolute inset-y-0 left-0 w-[288px] max-w-[86vw] shadow-2xl">
                    <Sidebar section={section} onNavigate={() => setMobileOpen(false)} onClose={() => setMobileOpen(false)} onCreate={openCreate} portal={portal} />
                  </aside>
                </div>,
                document.body,
              )
            : null}
        </>
      ) : null}

      <main className={cls('min-h-dvh', !isEmployeePortal && 'lg:pl-[272px]')}>
        {!isEmployeePortal ? (
          <>
            {/* Mobile top bar */}
            {/* Keep above page-level headers (e.g. Communication's z-30 topbar) so header dropdowns are never covered */}
            <header className="sticky top-0 z-40 flex h-16 items-center justify-between gap-3 border-b border-border bg-surface/95 px-4 backdrop-blur lg:hidden">
              <button type="button" onClick={() => setMobileOpen(true)} aria-label="Open navigation" className="btn-icon -ml-1.5">
                <Menu size={21} />
              </button>
              <div className="min-w-0 flex-1 text-center">
                <div className="truncate text-sm font-semibold text-heading">{current?.name || 'SahaCollab'}</div>
                <div className="truncate text-xs text-muted">{meta.label}</div>
              </div>
              <div className="flex items-center gap-2">
                <NotificationBell portal="business" />
                <ThemeToggle theme={theme} onToggle={toggleTheme} className="-mr-1.5" />
                <HeaderAccountMenu user={user} role={current?.role} basePath={basePath} onSignOut={signOut} />
              </div>
            </header>

            {/* Desktop top bar */}
            <header className="sticky top-0 z-40 hidden h-16 items-center justify-between gap-4 border-b border-border bg-surface/90 px-6 backdrop-blur lg:flex xl:px-8">
              <nav className="flex min-w-0 items-center gap-2 text-sm" aria-label="Breadcrumb">
                <span className="text-muted">Workspace</span>
                <ChevronRight size={14} className="shrink-0 text-muted/60" aria-hidden="true" />
                <span className="max-w-[220px] truncate font-medium text-heading">{current?.name || 'SahaCollab'}</span>
                <span className="text-border-strong" aria-hidden="true">
                  /
                </span>
                <span className="truncate text-muted">{meta.label}</span>
              </nav>
              <div className="flex shrink-0 items-center gap-2">
                <NotificationBell portal="business" />
                <ThemeToggle theme={theme} onToggle={toggleTheme} />
                <span className="mx-1 h-6 w-px bg-border" aria-hidden="true" />
                <HeaderAccountMenu user={user} role={current?.role} basePath={basePath} onSignOut={signOut} />
              </div>
            </header>
          </>
        ) : null}

        {isEmployeePortal ? (
          <EmployeeSectionShell section={section}>{renderSection()}</EmployeeSectionShell>
        ) : (
          renderSection()
        )}
      </main>

      <Modal
        open={createOpen}
        onClose={closeCreate}
        title="Create a new workspace"
        description="You'll become the organization owner and can invite your team afterwards."
      >
        <ErrorAlert message={createError} onDismiss={() => setCreateError('')} />
        <form onSubmit={createWorkspace} noValidate>
          <div className="space-y-4">
            <Field label="Organization name" htmlFor="workspace-name" required>
              <input
                id="workspace-name"
                ref={nameRef}
                value={name}
                onChange={(event) => {
                  const value = event.target.value
                  setName(value)
                  if (!slugTouched) setSlug(slugify(value))
                }}
                className="input"
                placeholder="Acme Inc."
                maxLength={120}
                autoComplete="organization"
              />
            </Field>
            <Field
              label="Workspace URL slug"
              htmlFor="workspace-slug"
              required
              hint="Lowercase letters, numbers, and hyphens. Used to identify your workspace."
            >
              <input
                id="workspace-slug"
                value={slug}
                onChange={(event) => {
                  setSlugTouched(true)
                  setSlug(slugify(event.target.value))
                }}
                className="input font-mono text-[13px]"
                placeholder="acme-inc"
                maxLength={60}
                autoCapitalize="none"
                spellCheck={false}
              />
            </Field>
          </div>
          <FormActions onCancel={closeCreate} busy={creating} submitLabel="Create workspace" />
        </form>
      </Modal>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Root                                                                */
/* ------------------------------------------------------------------ */

function Root() {
  return (
    <AuthProvider>
      <OrganizationProvider>
        <BrowserRouter>
          <Routes>
            <Route
              path="/login"
              element={
                <Suspense fallback={<AuthPageLoading />}>
                  <ProvidedLogin key="login" />
                </Suspense>
              }
            />
            <Route
              path="/register"
              element={
                <Suspense fallback={<AuthPageLoading />}>
                  <ProvidedLogin key="register" register />
                </Suspense>
              }
            />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/force-change-password" element={<ForceChangePasswordPage />} />
            <Route
              path="/terms"
              element={
                <Suspense fallback={<LegalPageLoading />}>
                  <Legal kind="terms" />
                </Suspense>
              }
            />
            <Route
              path="/privacy"
              element={
                <Suspense fallback={<LegalPageLoading />}>
                  <Legal kind="privacy" />
                </Suspense>
              }
            />
            <Route path="/terms-and-conditions" element={<Navigate to="/terms" replace />} />
            <Route path="/privacy-policy" element={<Navigate to="/privacy" replace />} />
            <Route path="/super-admin/login" element={<Navigate to="/login" replace />} />
            <Route path="/platform-admin/login" element={<Navigate to="/login" replace />} />
            <Route
              path="/super-admin/:section?"
              element={
                <Protected redirect="/login" requireSuperuser>
                  <Suspense fallback={<WorkspaceLoading />}>
                    <PlatformAdmin />
                  </Suspense>
                </Protected>
              }
            />
            <Route path="/platform-admin/:section?" element={<Navigate to="/super-admin/dashboard" replace />} />
            <Route path="/app/:section?" element={<RolePortalRedirect />} />
            <Route path="/business/:section?" element={<OrganizationRoleProtected portal="business"><AppShell portal="business" /></OrganizationRoleProtected>} />
            <Route path="/employee/:section?" element={<OrganizationRoleProtected portal="employee"><AppShell portal="employee" /></OrganizationRoleProtected>} />
            <Route path="/client/:section?" element={<OrganizationRoleProtected portal="client"><ClientLayout /></OrganizationRoleProtected>} />
            <Route path="*" element={<Navigate to="/app" replace />} />
          </Routes>
          <Toaster />
        </BrowserRouter>
      </OrganizationProvider>
    </AuthProvider>
  )
}

export default Root
