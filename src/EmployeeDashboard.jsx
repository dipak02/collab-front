import { useEffect, useMemo, useState } from 'react'
import {
  ArrowUpRight,
  Building2,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  FileText,
  Link2,
  Monitor,
  MoreVertical,
  Pause,
  Play,
  Timer,
  TrendingUp,
  Users,
  UsersRound,
  Zap,
} from 'lucide-react'
import api from './lib/api'
import { cls, displayName, getList, todayISO } from './lib/format'
import EmployeeHeader, { EMPLOYEE_GRADIENT } from './components/EmployeeHeader'

/* ------------------------------------------------------------------ */
/* Design tokens                                                       */
/* ------------------------------------------------------------------ */

const STRIPES = 'repeating-linear-gradient(-45deg, transparent, transparent 5px, rgba(160, 158, 185, 0.16) 5px, rgba(160, 158, 185, 0.16) 7px)'

const WEEKDAYS = [
  { day: 'Mon', label: 'Monday' },
  { day: 'Tue', label: 'Tuesday' },
  { day: 'Wed', label: 'Wednesday' },
  { day: 'Thu', label: 'Thursday' },
  { day: 'Fri', label: 'Friday' },
  { day: 'Sat', label: 'Saturday' },
]

const INITIAL_TASKS = [
  { id: 1, title: 'Welcome Kit', date: 'Sep 12, 09:30', completed: true, icon: Monitor },
  { id: 2, title: 'Team Meeting', date: 'Sep 13, 10:30', completed: true, icon: Zap },
  { id: 3, title: 'Project Update', date: 'Sep 14, 12:00', completed: false, icon: FileText },
  { id: 4, title: 'Discuss OK Goals', date: 'Sep 15, 14:45', completed: false, icon: Link2 },
  { id: 5, title: 'HR Policy Review', date: 'Sep 16, 16:00', completed: false, icon: FileText },
]

const HIRING_BARS = [
  { day: 'S', value: 14, height: '42%' },
  { day: 'M', value: 21, height: '62%' },
  { day: 'T', value: 27, height: '78%' },
  { day: 'W', value: 21, height: '62%' },
  { day: 'T', value: 28, height: '82%' },
  { day: 'F', value: 24, height: '70%' },
  { day: 'S', value: 33, height: '94%', active: true },
]

const TIME_SLOTS = ['09:00 am', '10:00 am', '11:00 am', '12:00 pm', '01:00 pm']

/* ------------------------------------------------------------------ */
/* Small helpers                                                       */
/* ------------------------------------------------------------------ */

function initials(name, fallback = '?') {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean)
  if (!parts.length) return fallback
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

function formatClock(totalSeconds) {
  const safe = Math.max(0, Math.floor(totalSeconds))
  const mins = Math.floor(safe / 60)
  const secs = safe % 60
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
}

function monthLabel(date) {
  return date.toLocaleDateString('en-US', { month: 'long' })
}

function sameDay(a, b) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  )
}

/* Read a paginated DRF total, falling back to the current page length. */
function payloadCount(payload, fallback) {
  if (!payload || typeof payload !== 'object') return fallback
  if (typeof payload.count === 'number') return payload.count
  if (payload.data && typeof payload.data.count === 'number') return payload.data.count
  return fallback
}

function EventAvatars({ people, ring, extra }) {
  const shown = people.slice(0, 3)
  return (
    <div className="flex shrink-0 items-center -space-x-2">
      {shown.map((person, index) => (
        <span
          key={`${person?.id || person?.name || 'person'}-${index}`}
          className="inline-flex size-6 items-center justify-center rounded-full bg-white text-[9px] font-bold text-[#1e1948] ring-2"
          style={{ '--tw-ring-color': ring }}
        >
          <span className="grid size-6 place-items-center rounded-full bg-gradient-to-br from-[#a78bfa] to-[#432c85] text-white">
            {initials(person?.display_name || displayName(person, 'Member'), 'M').slice(0, 1)}
          </span>
        </span>
      ))}
      {extra > 0 ? (
        <span
          className="inline-flex size-6 items-center justify-center rounded-full bg-white text-[9.5px] font-bold text-[#1e1948] ring-2"
          style={{ '--tw-ring-color': ring }}
        >
          +{extra}
        </span>
      ) : null}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Dashboard                                                           */
/* ------------------------------------------------------------------ */

export default function EmployeeDashboard({ user, section = 'overview' }) {
  const [data, setData] = useState({
    employees: [],
    departments: [],
    teams: [],
    attendance: [],
    leave: [],
    availability: [],
    totals: {},
  })
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    const endpoints = {
      employees: '/v1/employees/',
      departments: '/v1/departments/',
      teams: '/v1/teams/',
      attendance: '/v1/attendance/',
      leave: '/v1/leave/requests/',
      availability: '/v1/availability/',
    }
    const keys = Object.keys(endpoints)
    Promise.allSettled(keys.map((key) => api.get(endpoints[key]))).then((results) => {
      if (!active) return
      const next = {}
      const totals = {}
      keys.forEach((key, index) => {
        const result = results[index]
        if (result.status === 'fulfilled') {
          next[key] = getList(result.value.data)
          totals[key] = payloadCount(result.value.data, next[key].length)
        } else {
          next[key] = []
          totals[key] = 0
        }
      })
      setData({ ...next, totals })
      setLoading(false)
    })
    return () => {
      active = false
    }
  }, [])

  /* Interactive: accordion */
  const [openAccordion, setOpenAccordion] = useState('Devices')

  /* Interactive: time tracker */
  const [isTracking, setIsTracking] = useState(true)
  const [secondsElapsed, setSecondsElapsed] = useState(2 * 60 + 35)

  useEffect(() => {
    if (!isTracking) return undefined
    const interval = window.setInterval(() => {
      setSecondsElapsed((value) => value + 1)
    }, 1000)
    return () => window.clearInterval(interval)
  }, [isTracking])

  /* Interactive: onboarding tasks */
  const [tasks, setTasks] = useState(INITIAL_TASKS)
  const toggleTask = (id) => {
    setTasks((current) =>
      current.map((task) => (task.id === id ? { ...task, completed: !task.completed } : task)),
    )
  }
  const completedCount = tasks.filter((task) => task.completed).length

  /* Interactive: calendar week */
  const [weekOffset, setWeekOffset] = useState(0)

  const [today] = useState(() => new Date())

  const me = useMemo(() => {
    const rows = data.employees
    return (
      rows.find((row) => String(row.user_id) === String(user?.id)) ||
      rows.find(
        (row) =>
          (row.work_email || '').toLowerCase() === String(user?.email || '').toLowerCase(),
      ) ||
      null
    )
  }, [data.employees, user?.id, user?.email])

  const myName = me?.display_name || displayName(user, 'Employee')
  const firstName = String(myName).split(' ')[0] || 'there'
  const jobTitle = me?.job_title || 'Employee'
  const employeeCode = me?.employee_id || '—'

  /* Hires this month, derived from joining dates when available. */
  const hires = useMemo(() => {
    const now = today
    const currentKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
    const prevDate = new Date(now.getFullYear(), now.getMonth() - 1, 1)
    const prevKey = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}`
    const current = data.employees.filter((row) => String(row.joining_date || '').startsWith(currentKey)).length
    const previous = data.employees.filter((row) => String(row.joining_date || '').startsWith(prevKey)).length
    const delta = previous ? Math.round(((current - previous) / previous) * 100) : current ? 100 : 0
    return { current, previous, delta }
  }, [data.employees, today])

  /* Calendar week: Monday → Saturday. */
  const weekDays = useMemo(() => {
    const start = new Date(today)
    start.setHours(0, 0, 0, 0)
    const day = start.getDay()
    const diff = day === 0 ? -6 : 1 - day
    start.setDate(start.getDate() + diff + weekOffset * 7)
    return Array.from({ length: 6 }, (_, index) => {
      const date = new Date(start)
      date.setDate(start.getDate() + index)
      return date
    })
  }, [today, weekOffset])

  const weekMonth = weekDays[0]
  const prevMonth = new Date(weekMonth.getFullYear(), weekMonth.getMonth() - 1, 1)
  const nextMonth = new Date(weekMonth.getFullYear(), weekMonth.getMonth() + 1, 1)

  const calendarPeople = data.employees.slice(0, 3)
  const calendarExtra = Math.max(0, data.employees.length - 3)

  const employeeTotal = data.totals.employees ?? data.employees.length
  const teamTotal = data.totals.teams ?? data.teams.length
  const departmentTotal = data.totals.departments ?? data.departments.length
  const pendingLeave = data.leave.filter((row) => row.status === 'pending')
  const todayAttendance = data.attendance.filter((row) => row.work_date === todayISO())
  const attendanceRate = employeeTotal
    ? Math.round((todayAttendance.length / employeeTotal) * 100)
    : 0
  const onLeaveRate = employeeTotal
    ? Math.round(
        (data.leave.filter(
          (row) =>
            row.status === 'approved' &&
            String(row.start_date || '') <= todayISO() &&
            String(row.end_date || '') >= todayISO(),
        ).length /
          employeeTotal) *
          100,
      )
    : 0

  return (
    <div
      className="relative min-h-dvh w-full overflow-x-clip p-5 sm:p-7 md:p-9"
      style={{ background: EMPLOYEE_GRADIENT }}
    >
      {/* ---------------- Top navigation header ---------------- */}
      <div className="sticky top-0 z-50 -mx-5 mb-8 border-b border-white/70 bg-white/75 px-5 py-4 shadow-[0_8px_24px_rgba(24,20,58,0.04)] backdrop-blur-xl sm:-mx-7 sm:px-7 md:-mx-9 md:px-9">
        <EmployeeHeader section={section} />
      </div>

        {/* ---------------- Welcome & key metrics ---------------- */}
        <section className="mb-7">
          <h2 className="mb-5 text-[28px] font-bold tracking-tight text-[#14151a] sm:text-[32px] md:text-[38px]">
            Welcome in, <span className="text-[#432c85]">{firstName}</span>
          </h2>

          <div className="flex flex-col justify-between gap-6 xl:flex-row xl:items-end">
            {/* Left progress pills */}
            <div className="grid max-w-3xl flex-1 grid-cols-2 items-center gap-3 sm:flex sm:flex-wrap">
              <div className="flex min-w-[115px] flex-col gap-1.5">
                <span className="pl-1 text-[12px] font-medium text-[#545663]">Attendance</span>
                <div className="flex h-10 items-center rounded-full bg-[#1e1948] px-4 text-[13px] font-semibold text-white shadow-sm">
                  {attendanceRate}%
                </div>
              </div>

              <div className="flex min-w-[135px] flex-col gap-1.5">
                <span className="pl-1 text-[12px] font-medium text-[#545663]">On leave</span>
                <div className="flex h-10 items-center rounded-full bg-[#784ef2] px-4 text-[13px] font-semibold text-white shadow-sm">
                  {onLeaveRate}%
                </div>
              </div>

              <div className="flex min-w-[220px] flex-1 flex-col gap-1.5">
                <span className="pl-1 text-[12px] font-medium text-[#545663]">Project time</span>
                <div
                  className="relative flex h-10 items-center overflow-hidden rounded-full border border-[#e3e1ee] bg-white/60 px-4"
                  style={{ backgroundImage: STRIPES }}
                >
                  <span className="relative z-10 text-[13px] font-semibold text-[#1e1f26]">65%</span>
                </div>
              </div>

              <div className="flex min-w-[95px] flex-col gap-1.5">
                <span className="pl-1 text-[12px] font-medium text-[#545663]">Output</span>
                <div className="flex h-10 items-center rounded-full border border-[#dad8e6] bg-white/40 px-4 text-[13px] font-semibold text-[#1e1f26]">
                  12%
                </div>
              </div>
            </div>

            {/* Right KPI counters */}
            <div className="flex flex-wrap items-center gap-6 sm:gap-9">
              <div className="flex flex-col items-start">
                <div className="flex items-center gap-2.5">
                  <div className="flex size-9 items-center justify-center rounded-full bg-[#ebe6fc] text-[#784ef2]">
                    <Users className="size-[18px]" />
                  </div>
                  <span className="text-[32px] font-semibold leading-none tracking-tight text-[#14151a]">
                    {loading ? '—' : employeeTotal}
                  </span>
                </div>
                <span className="mt-1.5 pl-1 text-[12px] font-medium text-[#5c5e6b]">Employees</span>
              </div>

              <div className="flex flex-col items-start">
                <div className="flex items-center gap-2.5">
                  <div className="flex size-9 items-center justify-center rounded-full bg-[#ebe6fc] text-[#784ef2]">
                    <UsersRound className="size-[18px]" />
                  </div>
                  <span className="text-[32px] font-semibold leading-none tracking-tight text-[#14151a]">
                    {loading ? '—' : teamTotal}
                  </span>
                </div>
                <span className="mt-1.5 pl-1 text-[12px] font-medium text-[#5c5e6b]">Teams</span>
              </div>

              <div className="flex flex-col items-start">
                <div className="flex items-center gap-2.5">
                  <div className="flex size-9 items-center justify-center rounded-full bg-[#ebe6fc] text-[#784ef2]">
                    <Building2 className="size-[18px]" />
                  </div>
                  <span className="text-[32px] font-semibold leading-none tracking-tight text-[#14151a]">
                    {loading ? '—' : departmentTotal}
                  </span>
                </div>
                <span className="mt-1.5 pl-1 text-[12px] font-medium text-[#5c5e6b]">Departments</span>
              </div>
            </div>
          </div>
        </section>

        {/* ---------------- Bento grid ---------------- */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Column 1: profile + accordion */}
          <div className="flex flex-col gap-5 lg:col-span-3">
            {/* Profile card */}
            <div className="group relative h-[305px] overflow-hidden rounded-[26px] bg-gradient-to-br from-[#835af5] via-[#6d4bd0] to-[#2a2356] shadow-[0_10px_30px_rgba(30,25,72,0.06)]">
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="select-none text-[112px] font-bold leading-none tracking-tight text-white/20">
                  {initials(myName)}
                </span>
              </div>
              <div className="absolute inset-0 bg-gradient-to-t from-[#2a2356]/90 via-[#2a2356]/20 to-transparent" />

              <div className="absolute inset-x-4 bottom-4 flex items-end justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="truncate text-[16px] font-semibold leading-tight text-white">{myName}</h3>
                  <p className="mt-0.5 truncate text-[11.5px] text-white/80">{jobTitle}</p>
                </div>
                <div className="shrink-0 rounded-2xl border border-white/25 bg-white/20 px-3 py-1.5 text-right backdrop-blur-md">
                  <div className="text-[13px] font-semibold leading-tight text-white">{employeeCode}</div>
                  <div className="text-[9.5px] text-white/75">Employee ID</div>
                </div>
              </div>
            </div>

            {/* Accordion card */}
            <div className="flex flex-1 flex-col justify-between rounded-[26px] border border-white bg-white/95 p-5 shadow-[0_10px_30px_rgba(30,25,72,0.04)] backdrop-blur-sm">
              <div className="divide-y divide-[#f0eff5]">
                <div className="py-3 first:pt-1">
                  <button
                    type="button"
                    onClick={() => setOpenAccordion(openAccordion === 'Pension' ? '' : 'Pension')}
                    className="flex w-full cursor-pointer items-center justify-between text-left text-[13.5px] font-semibold text-[#1e1f26] transition hover:text-[#432c85]"
                  >
                    <span>Pension contributions</span>
                    {openAccordion === 'Pension' ? (
                      <ChevronUp className="size-4 text-[#5c5e6b]" />
                    ) : (
                      <ChevronDown className="size-4 text-[#5c5e6b]" />
                    )}
                  </button>
                  {openAccordion === 'Pension' ? (
                    <p className="mt-2 text-[12px] text-[#5c5e6b]">Employer match 8% • ₹7,600/mo</p>
                  ) : null}
                </div>

                <div className="py-3.5">
                  <button
                    type="button"
                    onClick={() => setOpenAccordion(openAccordion === 'Devices' ? '' : 'Devices')}
                    className="flex w-full cursor-pointer items-center justify-between text-left text-[13.5px] font-semibold text-[#1e1f26] transition hover:text-[#432c85]"
                  >
                    <span>Devices</span>
                    {openAccordion === 'Devices' ? (
                      <ChevronUp className="size-4 text-[#5c5e6b]" />
                    ) : (
                      <ChevronDown className="size-4 text-[#5c5e6b]" />
                    )}
                  </button>

                  {openAccordion === 'Devices' ? (
                    <div className="mt-3.5 flex items-center justify-between rounded-2xl bg-[#f7f7fb] p-2.5">
                      <div className="flex items-center gap-3">
                        <div className="relative flex h-8 w-11 flex-col items-center justify-center overflow-hidden rounded-lg bg-[#1d1e24] p-0.5 shadow-sm">
                          <div className="h-full w-full rounded-[4px] bg-gradient-to-tr from-[#3b82f6] via-[#ec4899] to-[#f59e0b] opacity-90" />
                          <div className="mt-0.5 h-0.5 w-12 rounded-full bg-gray-400" />
                        </div>
                        <div>
                          <div className="text-[13px] font-semibold leading-tight text-[#1e1f26]">
                            MacBook Air
                          </div>
                          <div className="mt-0.5 text-[11px] text-[#7a7d8c]">Version M1</div>
                        </div>
                      </div>
                      <button
                        type="button"
                        className="cursor-pointer rounded-lg p-1 text-[#5c5e6b] transition hover:text-[#14151a]"
                        aria-label="Device options"
                      >
                        <MoreVertical className="size-4" />
                      </button>
                    </div>
                  ) : null}
                </div>

                <div className="py-3.5">
                  <button
                    type="button"
                    onClick={() => setOpenAccordion(openAccordion === 'Compensation' ? '' : 'Compensation')}
                    className="flex w-full cursor-pointer items-center justify-between text-left text-[13.5px] font-semibold text-[#1e1f26] transition hover:text-[#432c85]"
                  >
                    <span>Compensation Summary</span>
                    {openAccordion === 'Compensation' ? (
                      <ChevronUp className="size-4 text-[#5c5e6b]" />
                    ) : (
                      <ChevronDown className="size-4 text-[#5c5e6b]" />
                    )}
                  </button>
                  {openAccordion === 'Compensation' ? (
                    <p className="mt-2 text-[12px] text-[#5c5e6b]">
                      Annual CTC: ₹11,40,000 + Performance Bonus
                    </p>
                  ) : null}
                </div>

                <div className="py-3 last:pb-1">
                  <button
                    type="button"
                    onClick={() => setOpenAccordion(openAccordion === 'Benefits' ? '' : 'Benefits')}
                    className="flex w-full cursor-pointer items-center justify-between text-left text-[13.5px] font-semibold text-[#1e1f26] transition hover:text-[#432c85]"
                  >
                    <span>Employee Benefits</span>
                    {openAccordion === 'Benefits' ? (
                      <ChevronUp className="size-4 text-[#5c5e6b]" />
                    ) : (
                      <ChevronDown className="size-4 text-[#5c5e6b]" />
                    )}
                  </button>
                  {openAccordion === 'Benefits' ? (
                    <p className="mt-2 text-[12px] text-[#5c5e6b]">
                      Health Insurance, Wellness Allowance, Paid Leave
                    </p>
                  ) : null}
                </div>
              </div>
            </div>
          </div>

          {/* Column 2: hiring + time tracker + calendar */}
          <div className="flex flex-col gap-5 lg:col-span-6">
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              {/* Hiring progress */}
              <div className="flex h-[305px] flex-col justify-between rounded-[26px] border border-white bg-white/95 p-5 shadow-[0_10px_30px_rgba(30,25,72,0.04)] backdrop-blur-sm">
                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <h3 className="text-[16px] font-semibold text-[#1e1f26]">Hiring Progress</h3>
                    <span className="flex size-8 items-center justify-center rounded-full bg-[#f5f5fa] text-[#1e1f26]">
                      <ArrowUpRight className="size-4" />
                    </span>
                  </div>

                  <div className="flex items-baseline gap-2.5">
                    <span className="text-[32px] font-semibold leading-none text-[#14151a]">
                      {loading ? '—' : hires.current}
                    </span>
                    <span className="text-[12px] font-medium text-[#5c5e6b]">Hires this month</span>
                  </div>

                  <div className="mt-1.5 flex items-center gap-1 text-[11.5px] font-medium text-[#784ef2]">
                    <TrendingUp className="size-3.5" />
                    <span>{hires.delta}% vs last month</span>
                  </div>
                </div>

                <div className="mt-4 flex h-[145px] items-end justify-between gap-2 pt-4">
                  <div className="flex h-[115px] flex-col justify-between pb-4 pr-1 text-[10.5px] font-medium text-[#8b8d9b]">
                    <span>30</span>
                    <span>20</span>
                    <span>10</span>
                    <span>0</span>
                  </div>

                  <div className="relative flex h-[125px] flex-1 items-end justify-between">
                    {HIRING_BARS.map((bar, index) => (
                      <div
                        key={`${bar.day}-${index}`}
                        className="group relative flex h-full flex-1 flex-col items-center justify-end"
                      >
                        {bar.active ? (
                          <div className="absolute -top-6 whitespace-nowrap rounded-full bg-[#784ef2] px-2.5 py-1 text-[10px] font-semibold text-white shadow-sm">
                            {hires.current} Hires
                          </div>
                        ) : null}

                        <div className="flex h-[100px] w-2.5 items-end justify-center">
                          <div
                            style={{ height: bar.height }}
                            className={cls(
                              'w-2 rounded-full transition-all duration-300',
                              bar.active
                                ? 'bg-gradient-to-t from-[#5e35dc] to-[#8c65f7]'
                                : 'bg-gradient-to-t from-[#5e35dc] to-[#835af5] opacity-90 group-hover:opacity-100',
                            )}
                          />
                        </div>
                        <span className="mt-2 text-[11px] font-medium text-[#5c5e6b]">{bar.day}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Time tracker */}
              <div className="flex h-[305px] flex-col justify-between rounded-[26px] border border-white bg-white/95 p-5 shadow-[0_10px_30px_rgba(30,25,72,0.04)] backdrop-blur-sm">
                <div className="flex items-center justify-between">
                  <h3 className="text-[16px] font-semibold text-[#1e1f26]">Time tracker</h3>
                  <span className="flex size-8 items-center justify-center rounded-full bg-[#f5f5fa] text-[#1e1f26]">
                    <ArrowUpRight className="size-4" />
                  </span>
                </div>

                <div className="relative mx-auto my-1 flex size-[156px] items-center justify-center">
                  <svg className="size-full -rotate-90" viewBox="0 0 140 140">
                    <circle
                      cx="70"
                      cy="70"
                      r="56"
                      fill="none"
                      stroke="#2a2845"
                      strokeWidth="3.5"
                      strokeDasharray="2 7"
                      strokeLinecap="round"
                    />
                    <circle
                      cx="70"
                      cy="70"
                      r="56"
                      fill="none"
                      stroke="#835af5"
                      strokeWidth="7.5"
                      strokeDasharray="351.8"
                      strokeDashoffset={351.8 * (1 - 0.56)}
                      strokeLinecap="round"
                      className="transition-all duration-500"
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span className="text-[26px] font-semibold leading-none tracking-tight text-[#14151a]">
                      {formatClock(secondsElapsed)}
                    </span>
                    <span className="mt-1.5 text-[11px] font-medium text-[#7a7d8c]">Work Time</span>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setIsTracking(true)}
                      title="Start timer"
                      aria-label="Start timer"
                      className={cls(
                        'flex size-9 cursor-pointer items-center justify-center rounded-full transition',
                        isTracking ? 'bg-[#f4f3fa] text-[#14151a]' : 'bg-[#ebe6fc] text-[#784ef2]',
                      )}
                    >
                      <Play className="ml-0.5 size-3.5 fill-current" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsTracking(false)}
                      title="Pause timer"
                      aria-label="Pause timer"
                      className={cls(
                        'flex size-9 cursor-pointer items-center justify-center rounded-full transition',
                        !isTracking ? 'bg-[#ebe6fc] text-[#784ef2]' : 'bg-[#f4f3fa] text-[#14151a]',
                      )}
                    >
                      <Pause className="size-3.5 fill-current" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setSecondsElapsed(155)}
                    title="Reset timer"
                    aria-label="Reset timer"
                    className="flex size-10 cursor-pointer items-center justify-center rounded-full bg-[#1e1948] text-white shadow-md transition hover:bg-[#2b2463]"
                  >
                    <Timer className="size-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* Calendar */}
            <div className="flex flex-1 flex-col justify-between rounded-[26px] border border-white bg-white/95 p-5 shadow-[0_10px_30px_rgba(30,25,72,0.04)] backdrop-blur-sm">
              <div className="mb-4 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setWeekOffset((value) => value - 4)}
                  className="flex cursor-pointer items-center gap-1 text-[11.5px] font-medium text-[#7a7d8c] transition hover:text-[#14151a]"
                >
                  <ChevronLeft className="size-3.5" />
                  <span>{monthLabel(prevMonth)}</span>
                </button>
                <h4 className="text-[14px] font-semibold text-[#1e1f26]">
                  {weekMonth.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
                </h4>
                <button
                  type="button"
                  onClick={() => setWeekOffset((value) => value + 4)}
                  className="flex cursor-pointer items-center gap-1 text-[11.5px] font-medium text-[#7a7d8c] transition hover:text-[#14151a]"
                >
                  <span>{monthLabel(nextMonth)}</span>
                  <ChevronRight className="size-3.5" />
                </button>
              </div>

              <div className="mb-3 grid grid-cols-[44px_repeat(6,1fr)] items-center text-center sm:grid-cols-[58px_repeat(6,1fr)]">
                <div />
                {weekDays.map((date, index) => {
                  const active = sameDay(date, today)
                  return (
                    <div key={date.toISOString()} className="flex flex-col items-center">
                      <div
                        className={cls(
                          'flex flex-col items-center rounded-xl px-2.5 py-1.5 transition',
                          active ? 'bg-[#784ef2] text-white shadow-sm' : 'text-[#5c5e6b]',
                        )}
                      >
                        <span className={cls('text-[11px] font-medium', active ? 'text-white/90' : 'text-[#7a7d8c]')}>
                          {WEEKDAYS[index].day}
                        </span>
                        <span className={cls('mt-0.5 text-[12px] font-semibold', active ? 'text-white' : 'text-[#1e1f26]')}>
                          {date.getDate()}
                        </span>
                      </div>
                    </div>
                  )
                })}
              </div>

              <div className="relative flex min-h-[165px] flex-1 flex-col justify-between">
                <div className="pointer-events-none absolute inset-0 grid grid-cols-[44px_repeat(6,1fr)] sm:grid-cols-[58px_repeat(6,1fr)]">
                  <div />
                  {[0, 1, 2, 3, 4, 5].map((index) => (
                    <div key={index} className="mx-auto h-full border-l border-dashed border-[#eceaf4]" />
                  ))}
                </div>

                {TIME_SLOTS.map((time) => (
                  <div key={time} className="relative z-10 flex h-8 items-center">
                    <span className="w-[44px] shrink-0 text-[10.5px] font-medium text-[#8b8d9b] sm:w-[58px]">{time}</span>
                    <div className="flex-1 border-b border-[#f5f4fa]" />
                  </div>
                ))}

                <div className="absolute left-[23%] right-[13%] top-[16px] z-20 flex items-center justify-between rounded-2xl border border-[#d2c3fb] bg-[#dfd5fc] px-3.5 py-2 shadow-sm">
                  <div className="min-w-0 pr-2">
                    <div className="truncate text-[12px] font-semibold text-[#1e1948]">Weekly Team Sync</div>
                    <div className="truncate text-[10px] text-[#544d7a]">Discuss progress on projects</div>
                  </div>
                  <EventAvatars people={calendarPeople} ring="#dfd5fc" extra={calendarExtra} />
                </div>

                <div className="absolute bottom-[22px] left-[45%] right-[1%] z-20 flex items-center justify-between rounded-2xl border border-[#f5e3be] bg-[#faefd9] px-3.5 py-2 shadow-sm">
                  <div className="min-w-0 pr-2">
                    <div className="truncate text-[12px] font-semibold text-[#2d2414]">Onboarding Session</div>
                    <div className="truncate text-[10px] text-[#78684a]">Introduction for new hires</div>
                  </div>
                  <EventAvatars people={calendarPeople} ring="#faefd9" extra={calendarExtra} />
                </div>
              </div>
            </div>
          </div>

          {/* Column 3: onboarding summary + task list */}
          <div className="flex flex-col gap-5 lg:col-span-3">
            <div className="rounded-[26px] border border-white bg-white/95 p-5 shadow-[0_10px_30px_rgba(30,25,72,0.04)] backdrop-blur-sm">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-[16px] font-semibold text-[#1e1f26]">Onboarding</h3>
                <span className="text-[28px] font-semibold leading-none text-[#14151a]">18%</span>
              </div>

              <div className="mb-1.5 grid grid-cols-[46%_35%_19%] text-[11px] font-semibold text-[#1e1f26]">
                <div className="border-l border-[#d8d6e4] pb-1 pl-1.5">30%</div>
                <div className="border-l border-[#d8d6e4] pb-1 pl-1.5">25%</div>
                <div className="border-l border-[#d8d6e4] pb-1 pl-1.5">0%</div>
              </div>

              <div className="grid grid-cols-[46%_35%_19%] gap-1">
                <div className="flex h-10 items-center rounded-xl bg-[#835af5] px-3 text-[12px] font-medium text-white shadow-xs">
                  Task
                </div>
                <div className="h-10 rounded-xl bg-[#1e1948]" />
                <div className="h-10 rounded-xl bg-[#c2c3cc]" />
              </div>
            </div>

            <div className="flex flex-1 flex-col justify-between rounded-[26px] bg-[#1e1948] p-5 text-white shadow-[0_14px_34px_rgba(30,25,72,0.18)]">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-[16px] font-semibold text-white">Onboarding Task</h3>
                <span className="text-[20px] font-medium text-white/95">
                  {completedCount}/{tasks.length}
                </span>
              </div>

              <div className="my-auto flex flex-col gap-3.5">
                {tasks.map((task) => {
                  const Icon = task.icon
                  return (
                    <div
                      key={task.id}
                      onClick={() => toggleTask(task.id)}
                      className="group flex cursor-pointer items-center justify-between py-0.5"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-white/10 transition group-hover:bg-white/15">
                          <Icon className="size-4 text-white/80" />
                        </div>
                        <div className="min-w-0">
                          <div className="truncate text-[13.5px] font-medium text-white">{task.title}</div>
                          <div className="mt-0.5 text-[10.5px] text-white/55">{task.date}</div>
                        </div>
                      </div>

                      <span
                        className={cls(
                          'flex size-6 shrink-0 items-center justify-center rounded-full transition',
                          task.completed
                            ? 'bg-[#835af5] text-white'
                            : 'border border-white/35 text-transparent group-hover:border-white/60',
                        )}
                      >
                        <Check className="size-3.5 stroke-[2.5]" />
                      </span>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Live summary footer */}
        <p className="mt-6 text-[11.5px] text-[#7a7d8c]">
          {loading
            ? 'Loading your workspace…'
            : `${pendingLeave.length} pending leave ${pendingLeave.length === 1 ? 'request' : 'requests'} · ${todayAttendance.length} attendance ${todayAttendance.length === 1 ? 'record' : 'records'} today · ${data.availability.length} availability updates`}
      </p>
    </div>
  )
}
