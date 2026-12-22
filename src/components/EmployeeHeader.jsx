import { Link, useNavigate } from 'react-router-dom'
import { useEffect, useRef } from 'react'
import { Bell, LogOut, Moon, Settings, Sun } from 'lucide-react'
import { cls, displayName } from '../lib/format'
import { useAuth } from '../context/AuthContext'
import { useOrganization } from '../context/OrganizationContext'
import { Avatar, useTheme } from './ui'

export const EMPLOYEE_NAV_ITEMS = [
  { key: 'overview', label: 'Dashboard' },
  { key: 'projects', label: 'Projects' },
  { key: 'documents', label: 'Documents' },
  { key: 'communication', label: 'Communication' },
  { key: 'attendance', label: 'Attendance' },
  { key: 'leave', label: 'Leave' },
  { key: 'availability', label: 'Availability' },
]

export const EMPLOYEE_GRADIENT = 'linear-gradient(125deg, #f3f2fc 0%, #f7f6fb 48%, #fbf2e4 100%)'

export function employeeSectionPath(key) {
  return key === 'overview' ? '/employee/dashboard' : `/employee/${key}`
}

export default function EmployeeHeader({ section = 'overview', badge = 0, className = '' }) {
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
      if (event.key === 'Escape' && menuRef.current) menuRef.current.open = false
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
    <header className={cls('flex flex-wrap items-center justify-between gap-4', className)}>
      {/* Brand */}
      <Link
        to="/employee/dashboard"
        className="order-1 flex min-w-0 items-center gap-3 rounded-2xl outline-none focus-visible:ring-4 focus-visible:ring-[#784ef2]/20"
      >
        <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-white shadow-[0_4px_15px_rgba(0,0,0,0.04)]">
          <img src="/logo.png" alt="Collab" className="h-8 w-auto object-contain" />
        </span>
        <span className="min-w-0">
          <span className="block truncate text-[22px] font-bold leading-none tracking-tight text-[#14151a]">
            {current?.name || 'Collab'}
          </span>
          <span className="mt-1 block truncate text-[11px] font-medium text-[#5c5e6b]">
            Empower. Engage. Elevate.
          </span>
        </span>
      </Link>

      {/* Right action controls (first row on small screens) */}
      <div className="order-2 flex shrink-0 items-center gap-2.5 xl:order-3">
        {/* Settings */}
        <details className="group relative">
          <summary
            className="flex cursor-pointer list-none items-center gap-2 rounded-full border border-white bg-white/95 px-4 py-2.5 text-[13.5px] font-medium text-[#23252f] shadow-[0_4px_15px_rgba(0,0,0,0.03)] transition hover:bg-white [&::-webkit-details-marker]:hidden"
            title="Settings"
          >
            <Settings className="size-4 text-[#3c3e49]" />
            <span className="hidden sm:inline">Settings</span>
          </summary>
          <div className="absolute right-0 z-30 mt-2 w-56 rounded-2xl border border-white bg-white p-2 shadow-[0_18px_45px_rgba(24,20,58,0.16)]">
            <button
              type="button"
              onClick={toggleTheme}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[13px] font-medium text-[#23252f] transition hover:bg-[#f5f3fc]"
            >
              {theme === 'dark' ? (
                <Sun className="size-4 text-[#784ef2]" />
              ) : (
                <Moon className="size-4 text-[#784ef2]" />
              )}
              Switch to {theme === 'dark' ? 'light' : 'dark'} mode
            </button>
          </div>
        </details>

        {/* Notifications / communication */}
        <button
          type="button"
          onClick={() => navigate('/employee/communication')}
          title="Open team communication"
          aria-label="Open team communication"
          className="relative flex size-10 items-center justify-center rounded-full border border-white bg-white/95 text-[#23252f] shadow-[0_4px_15px_rgba(0,0,0,0.03)] transition hover:bg-white"
        >
          <Bell className="size-[18px]" />
          {badge > 0 ? (
            <span className="absolute -right-0.5 -top-0.5 flex size-4 items-center justify-center rounded-full bg-[#432c85] text-[10px] font-bold text-white">
              {badge > 9 ? '9+' : badge}
            </span>
          ) : null}
        </button>

        {/* User menu */}
        <details ref={menuRef} className="group relative">
          <summary
            className="flex cursor-pointer list-none items-center gap-2 rounded-full border border-white bg-white/95 py-1 pl-1 pr-3 text-[#23252f] shadow-[0_4px_15px_rgba(0,0,0,0.03)] transition hover:bg-white [&::-webkit-details-marker]:hidden"
            aria-label="Account menu"
            title="Account"
          >
            <Avatar name={name} src={user?.avatar} size="sm" className="size-8" />
            <span className="flex max-w-[140px] flex-col items-start leading-tight">
              <span className="truncate text-[13px] font-medium">{name}</span>
              {current?.role ? <span className="truncate text-[11px] text-[#5c5e6b]">{current.role}</span> : null}
            </span>
          </summary>
          <div className="absolute right-0 z-30 mt-2 w-72 rounded-2xl border border-white bg-white p-4 shadow-[0_18px_45px_rgba(24,20,58,0.16)]">
            <div className="flex items-center gap-3">
              <Avatar name={name} src={user?.avatar} size="md" className="size-10 bg-gradient-to-br from-[#835af5] to-[#432c85] text-sm text-white" />
              <div className="min-w-0">
                <div className="truncate text-sm font-semibold text-[#14151a]">{name}</div>
                <div className="truncate text-xs text-[#5c5e6b]">{user?.email}</div>
              </div>
            </div>

            <Link to="/employee/profile" className="mt-3 block rounded-xl px-3 py-2 text-center text-[13px] font-semibold text-[#2f285f] transition hover:bg-[#f5f3fc]">
              My profile
            </Link>

            {organizations.length > 1 ? (
              <label className="mt-3 block text-[11px] font-medium text-[#7a7d8c]">
                Workspace
                <select
                  value={current?.id || ''}
                  onChange={(event) => switchOrganization(event.target.value)}
                  className="mt-1 h-9 w-full rounded-lg border border-[#e3e1ee] bg-[#f7f6fb] px-2 text-[12.5px] font-medium text-[#1e1f26] outline-none focus:border-[#784ef2]"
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
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-[#1e1948] px-3 py-2 text-[13px] font-semibold text-white transition hover:bg-[#2b2463]"
            >
              <LogOut className="size-4" />
              Sign out
            </button>
          </div>
        </details>
      </div>

      {/* Pill navigation */}
      <nav
        className="order-3 flex w-full items-center gap-1 overflow-x-auto rounded-full border border-white bg-white/95 p-1.5 shadow-[0_4px_20px_rgba(0,0,0,0.03)] backdrop-blur-sm xl:order-2 xl:w-auto xl:overflow-visible"
        aria-label="Employee navigation"
      >
        {EMPLOYEE_NAV_ITEMS.map((item) => {
          const active = item.key === section
          return (
            <Link
              key={item.key}
              to={employeeSectionPath(item.key)}
              aria-current={active ? 'page' : undefined}
              className={cls(
                'shrink-0 rounded-full px-4 py-2.5 text-[13.5px] font-medium transition-all duration-200 xl:px-5',
                active
                  ? 'bg-[#432c85] text-white shadow-sm'
                  : 'text-[#3c3e49] hover:bg-gray-100/60 hover:text-[#14151a]',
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
