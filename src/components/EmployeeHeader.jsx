import { Link, useNavigate } from 'react-router-dom'
import { useEffect, useRef } from 'react'
import { LogOut, Moon, Sun } from 'lucide-react'
import { cls, displayName } from '../lib/format'
import { useAuth } from '../context/AuthContext'
import { useOrganization } from '../context/OrganizationContext'
import { Avatar, useTheme } from './ui'
import NotificationBell from './NotificationBell'

export const EMPLOYEE_NAV_ITEMS = [
  { key: 'overview', label: 'Dashboard' },
  { key: 'tasks', label: 'My Tasks' },
  { key: 'work-updates', label: 'Work reports' },
  { key: 'projects', label: 'Projects' },
  { key: 'documents', label: 'Documents' },
  { key: 'communication', label: 'Communication' },
  { key: 'time', label: 'My time' },
]

export function employeeSectionPath(key) {
  return key === 'overview' ? '/employee/dashboard' : `/employee/${key}`
}

const ACTION_BUTTON =
  'relative flex size-9 items-center justify-center rounded-full border border-white bg-white/95 text-[#23252f] shadow-[0_4px_15px_rgba(0,0,0,0.03)] transition hover:bg-white sm:size-10 dark:border-slate-700 dark:bg-slate-900/90 dark:text-slate-100 dark:hover:bg-slate-800'

export default function EmployeeHeader({ section = 'overview', className = '' }) {
  const navigate = useNavigate()
  const { user, logout } = useAuth()
  const { organizations, current, switchOrganization } = useOrganization()
  const { theme, toggle: toggleTheme } = useTheme()
  const name = user?.username || displayName(user, 'Employee')
  const menuRef = useRef(null)

  useEffect(() => {
    const closeOnOutsideClick = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) menuRef.current.open = false
    }
    const closeOnEscape = (event) => {
      if (event.key !== 'Escape') return
      if (menuRef.current) menuRef.current.open = false
    }
    document.addEventListener('pointerdown', closeOnOutsideClick)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [])

  const signOut = async () => {
    try {
      await logout()
    } finally {
      navigate('/login', { replace: true })
    }
  }

  return (
    <header className={cls('relative flex w-full flex-wrap items-center justify-between gap-x-3 gap-y-2.5 lg:flex-nowrap lg:gap-4', className)}>
      {/* Brand */}
      <Link
        to="/employee/dashboard"
        className="order-1 flex min-w-0 flex-1 items-center gap-2.5 rounded-2xl outline-none focus-visible:ring-4 focus-visible:ring-[#784ef2]/20 sm:gap-3 lg:flex-none"
      >
        <span className="flex size-9 shrink-0 items-center justify-center rounded-2xl bg-white shadow-[0_4px_15px_rgba(0,0,0,0.04)] sm:size-11 dark:bg-slate-800 dark:shadow-none">
          <img src="/logo.png" alt="SahaCollab" className="h-7 w-auto object-contain sm:h-8 dark:hidden" />
          <img src="/light_logo.png" alt="" aria-hidden="true" className="hidden h-7 w-auto object-contain sm:h-8 dark:block" />
        </span>
        <span className="min-w-0">
          <span className="block truncate text-lg font-bold leading-none tracking-tight text-[#14151a] sm:text-[22px] dark:text-slate-50">
            {current?.name || 'SahaCollab'}
          </span>
          <span className="mt-1 hidden truncate text-[11px] font-medium text-[#5c5e6b] sm:block dark:text-slate-400">
            Empower. Engage. Elevate.
          </span>
        </span>
      </Link>

      {/* Right action controls (first row on small screens) */}
      <div className="order-2 flex shrink-0 items-center gap-1.5 sm:gap-2 lg:order-3">
        {/* Light / dark mode */}
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
          className={ACTION_BUTTON}
        >
          {theme === 'dark' ? <Sun className="size-[18px]" aria-hidden="true" /> : <Moon className="size-[18px]" aria-hidden="true" />}
        </button>

        {/* Notifications */}
        <NotificationBell portal="employee" buttonClassName={ACTION_BUTTON} />

        {/* User menu */}
        <details ref={menuRef} className="group relative">
          <summary
            className="flex cursor-pointer list-none items-center gap-2 rounded-full border border-white bg-white/95 py-1 pl-1 pr-1 text-[#23252f] shadow-[0_4px_15px_rgba(0,0,0,0.03)] transition hover:bg-white sm:pr-2 md:pr-3 dark:border-slate-700 dark:bg-slate-900/90 dark:text-slate-100 dark:hover:bg-slate-800 [&::-webkit-details-marker]:hidden"
            aria-label="Account menu"
            title="Account"
          >
            <Avatar name={name} src={user?.avatar} size="sm" className="size-8" />
            <span className="hidden max-w-[140px] flex-col items-start leading-tight md:flex">
              <span className="truncate text-[13px] font-medium">{name}</span>
              {current?.role ? <span className="truncate text-[11px] text-[#5c5e6b] dark:text-slate-400">{current.role}</span> : null}
            </span>
          </summary>
          <div className="absolute right-0 z-50 mt-2 w-[min(18rem,calc(100vw-2rem))] rounded-2xl border border-white bg-white p-4 shadow-[0_18px_45px_rgba(24,20,58,0.16)] dark:border-slate-700 dark:bg-slate-900 dark:shadow-[0_18px_45px_rgba(0,0,0,0.45)]">
            <div className="flex items-center gap-3">
              <Avatar name={name} src={user?.avatar} size="md" className="size-10 bg-gradient-to-br from-[#835af5] to-[#432c85] text-sm text-white" />
              <div className="min-w-0">
                <div className="truncate text-sm font-semibold text-[#14151a] dark:text-slate-50">{name}</div>
                <div className="truncate text-xs text-[#5c5e6b] dark:text-slate-400">{user?.email}</div>
              </div>
            </div>

            <Link
              to="/employee/profile"
              className="mt-3 block rounded-xl px-3 py-2 text-center text-[13px] font-semibold text-[#2f285f] transition hover:bg-[#f5f3fc] dark:text-indigo-200 dark:hover:bg-slate-800"
            >
              My profile
            </Link>

            {organizations.length > 1 ? (
              <label className="mt-3 block text-[11px] font-medium text-[#7a7d8c] dark:text-slate-400">
                Workspace
                <select
                  value={current?.id || ''}
                  onChange={(event) => switchOrganization(event.target.value)}
                  className="mt-1 h-9 w-full rounded-lg border border-[#e3e1ee] bg-[#f7f6fb] px-2 text-[12.5px] font-medium text-[#1e1f26] outline-none focus:border-[#784ef2] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  {organizations.map((org) => (
                    <option key={org.id} value={org.id}>
                      {org.name}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}

            <button
              type="button"
              onClick={signOut}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-[#1e1948] px-3 py-2 text-[13px] font-semibold text-white transition hover:bg-[#2b2463] dark:bg-indigo-600 dark:hover:bg-indigo-500"
            >
              <LogOut className="size-4" />
              Sign out
            </button>
          </div>
        </details>
      </div>

      {/* Pill navigation */}
      <nav
        className="hide-scrollbar order-3 flex w-full min-w-0 items-center gap-1 overflow-x-auto rounded-full border border-white bg-white/95 p-1 shadow-[0_4px_20px_rgba(0,0,0,0.03)] backdrop-blur-sm sm:p-1.5 lg:order-2 lg:w-auto lg:flex-1 lg:basis-0 dark:border-slate-700 dark:bg-slate-900/90 dark:shadow-none"
        aria-label="Employee navigation"
      >
        {EMPLOYEE_NAV_ITEMS.map((item) => {
          const active = item.key === section || (item.key === 'work-updates' && section === 'daily-summary')
          return (
            <Link
              key={item.key}
              to={employeeSectionPath(item.key)}
              aria-current={active ? 'page' : undefined}
              className={cls(
                'shrink-0 rounded-full px-3 py-2 text-[13px] font-medium transition-all duration-200 sm:px-3.5 sm:py-2.5 xl:px-4 min-[1700px]:px-5 min-[1700px]:text-[13.5px]',
                active
                  ? 'bg-[#432c85] text-white shadow-sm dark:bg-indigo-600'
                  : 'text-[#3c3e49] hover:bg-gray-100/60 hover:text-[#14151a] dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white',
              )}
            >
              {item.label}
            </Link>
          )
        })}
      </nav>
    </header>
  )
}
