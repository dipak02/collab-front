import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowUpRight,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Eye,
  FileText,
  FolderKanban,
  Link2,
  ListTodo,
  Monitor,
  MoreVertical,
  Pause,
  Play,
  Timer,
  TrendingUp,
  Zap,
} from 'lucide-react'
import api from './lib/api'
import {
  cls,
  displayName,
  errorMessage,
  formatDateShort,
  getList,
  humanize,
  todayISO,
  unwrap,
} from './lib/format'
import { toast } from './components/ui'
import { AttendanceCalendar } from './Workforce'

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

const TIME_SLOTS = ['09:00 am', '10:00 am', '11:00 am', '12:00 pm', '01:00 pm']

const PRIORITY_WEIGHT = { urgent: 0, high: 1, medium: 2, low: 3 }

const EMPTY_DATA = {
  employees: [],
  attendance: [],
  leave: [],
  availability: [],
  projects: [],
  projectDashboard: null,
  tasks: [],
  taskStatuses: [],
  documents: [],
  timeEntries: [],
  activeTimer: null,
  workspaces: [],
  channels: [],
  conversations: [],
  totals: {},
}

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
  const hours = Math.floor(safe / 3600)
  const mins = Math.floor((safe % 3600) / 60)
  const secs = safe % 60
  if (hours > 0) {
    return `${hours}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
  }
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

function dayKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function localDateKey(value) {
  if (!value) return ''
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return dayKey(date)
}

/* Read a paginated DRF total, falling back to the current page length. */
function payloadCount(payload, fallback) {
  if (!payload || typeof payload !== 'object') return fallback
  if (typeof payload.count === 'number') return payload.count
  if (payload.data && typeof payload.data.count === 'number') return payload.data.count
  return fallback
}

/* The active-timer endpoint returns the timer object directly (or null). */
function normalizeTimer(payload) {
  if (!payload || typeof payload !== 'object') return null
  if ('data' in payload) return payload.data || null
  return payload
}

function taskCategory(task, categoryByStatus) {
  const mapped = categoryByStatus[String(task.status)]
  if (mapped) return mapped
  const name = String(task.status_name || '').toLowerCase()
  if (name.includes('complete') || name.includes('done')) return 'completed'
  if (name.includes('cancel') || name.includes('reject')) return 'cancelled'
  if (name.includes('progress') || name.includes('review') || name.includes('test')) return 'active'
  if (name.includes('backlog')) return 'backlog'
  return task.completed_at ? 'completed' : 'active'
}

function compareTasks(a, b) {
  const aDue = a.due_date || '9999-12-31'
  const bDue = b.due_date || '9999-12-31'
  if (aDue !== bDue) return aDue < bDue ? -1 : 1
  return (PRIORITY_WEIGHT[a.priority] ?? 2) - (PRIORITY_WEIGHT[b.priority] ?? 2)
}

function taskIcon(task, index) {
  const title = String(task.title || '').toLowerCase()
  if (task.priority === 'urgent') return Zap
  if (/(file|doc|brief|report|policy|prd|spec|contract)/.test(title)) return FileText
  if (/(meeting|sync|call|review|discuss|interview)/.test(title)) return Link2
  return index % 2 === 0 ? Monitor : FileText
}

function EventAvatars({ people = [], ring, extra = 0 }) {
  const shown = people.slice(0, 3)
  if (!shown.length && extra <= 0) return null
  return (
    <div className="flex shrink-0 items-center -space-x-2">
      {shown.map((person, index) => (
        <span
          key={`${person?.id || person?.name || 'person'}-${index}`}
          className="inline-flex size-6 items-center justify-center rounded-full bg-white dark:bg-slate-800 text-[9px] font-bold text-[#1e1948] dark:text-indigo-200 ring-2"
          style={{ '--tw-ring-color': ring }}
        >
          <span className="grid size-6 place-items-center rounded-full bg-gradient-to-br from-[#a78bfa] to-[#432c85] text-white">
            {initials(displayName(person, 'Member'), 'M').slice(0, 1)}
          </span>
        </span>
      ))}
      {extra > 0 ? (
        <span
          className="inline-flex size-6 items-center justify-center rounded-full bg-white dark:bg-slate-800 text-[9.5px] font-bold text-[#1e1948] dark:text-indigo-200 ring-2"
          style={{ '--tw-ring-color': ring }}
        >
          +{extra}
        </span>
      ) : null}
    </div>
  )
}

function CalendarChip({ event, variant }) {
  if (!event) return null
  const purple = variant === 'purple'
  const people = event.people || []
  return (
    <div
      className={cls(
        'absolute z-20 flex items-center justify-between rounded-2xl border px-3.5 py-2 shadow-sm',
        purple
          ? 'left-[23%] right-[13%] top-[16px] border-[#d2c3fb] dark:border-indigo-500/40 bg-[#dfd5fc] dark:bg-indigo-500/20'
          : 'bottom-[22px] left-[45%] right-[1%] border-[#f5e3be] dark:border-amber-500/30 bg-[#faefd9] dark:bg-amber-500/15',
      )}
    >
      <div className="min-w-0 pr-2">
        <div className={cls('truncate text-[12px] font-semibold', purple ? 'text-[#1e1948] dark:text-indigo-200' : 'text-[#2d2414] dark:text-amber-100')}>
          {event.title}
        </div>
        <div className={cls('truncate text-[10px]', purple ? 'text-[#544d7a] dark:text-indigo-200/80' : 'text-[#78684a] dark:text-amber-200/80')}>
          {event.subtitle}
        </div>
      </div>
      <EventAvatars people={people} ring={purple ? '#dfd5fc' : '#faefd9'} extra={Math.max(0, people.length - 3)} />
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Dashboard                                                           */
/* ------------------------------------------------------------------ */

export default function EmployeeDashboard({ user }) {
  const navigate = useNavigate()
  const [data, setData] = useState(EMPTY_DATA)
  const [loading, setLoading] = useState(true)
  const [today] = useState(() => new Date())

  useEffect(() => {
    let active = true
    const get = (url, config) => api.get(url, config).then((response) => response.data).catch(() => null)

    const load = async () => {
      const [
        employeesRaw,
        attendanceRaw,
        leaveRaw,
        availabilityRaw,
        projectsRaw,
        projectDashboardRaw,
        tasksRaw,
        statusesRaw,
        documentsRaw,
        timeEntriesRaw,
        activeTimerRaw,
        workspacesRaw,
      ] = await Promise.all([
        get('/v1/employees/'),
        get('/v1/attendance/'),
        get('/v1/leave/requests/'),
        get('/v1/availability/'),
        get('/v1/projects/'),
        get('/v1/project-dashboard/'),
        // Keep the employee dashboard scoped to the signed-in employee even
        // when this portal is used by a non-admin workspace role.
        get('/v1/tasks/', { params: { mine: 'true', page_size: 100 } }),
        get('/v1/task-statuses/'),
        get('/v1/documents/'),
        get('/v1/time-entries/'),
        get('/v1/active-timer/'),
        get('/v1/workspaces/'),
      ])
      if (!active) return

      const employees = getList(employeesRaw)
      const attendance = getList(attendanceRaw)
      const leave = getList(leaveRaw)
      const availability = getList(availabilityRaw)
      const projects = getList(projectsRaw)
      const tasks = getList(tasksRaw)
      const taskStatuses = getList(statusesRaw)
      const documents = getList(documentsRaw)
      const timeEntries = getList(timeEntriesRaw)
      const workspaces = getList(workspacesRaw)
      const projectDashboardRawObj = projectDashboardRaw && typeof projectDashboardRaw === 'object' && 'data' in projectDashboardRaw && projectDashboardRaw.data && typeof projectDashboardRaw.data === 'object' && !Array.isArray(projectDashboardRaw.data)
        ? projectDashboardRaw.data
        : projectDashboardRaw

      const commResults = await Promise.allSettled(
        workspaces.map((workspace) =>
          Promise.all([
            get(`/v1/workspaces/${workspace.id}/channels/`),
            get(`/v1/workspaces/${workspace.id}/conversations/`),
          ]),
        ),
      )
      if (!active) return

      const channels = []
      const conversations = []
      commResults.forEach((result) => {
        if (result.status !== 'fulfilled') return
        channels.push(...getList(result.value[0]))
        conversations.push(...getList(result.value[1]))
      })

      setData({
        employees,
        attendance,
        leave,
        availability,
        projects,
        projectDashboard: projectDashboardRawObj ? unwrap(projectDashboardRawObj) : null,
        tasks,
        taskStatuses,
        documents,
        timeEntries,
        activeTimer: normalizeTimer(activeTimerRaw),
        workspaces,
        channels,
        conversations,
        totals: {
          employees: payloadCount(employeesRaw, employees.length),
          attendance: payloadCount(attendanceRaw, attendance.length),
          leave: payloadCount(leaveRaw, leave.length),
          availability: payloadCount(availabilityRaw, availability.length),
          projects: payloadCount(projectsRaw, projects.length),
          tasks: payloadCount(tasksRaw, tasks.length),
          documents: payloadCount(documentsRaw, documents.length),
          timeEntries: payloadCount(timeEntriesRaw, timeEntries.length),
          workspaces: payloadCount(workspacesRaw, workspaces.length),
        },
      })
      setLoading(false)
    }

    load()
    return () => {
      active = false
    }
  }, [])

  /* Interactive: accordion */
  const [openAccordion, setOpenAccordion] = useState('Tasks')

  /* Interactive: time tracker */
  const [timerBusy, setTimerBusy] = useState('')
  const [timerNow, setTimerNow] = useState(() => Date.now())

  const activeTimer = data.activeTimer
  const timerRunning = activeTimer?.state === 'running'
  const timerPaused = activeTimer?.state === 'paused'
  const hasTimer = Boolean(activeTimer)

  useEffect(() => {
    if (!timerRunning) return undefined
    const interval = window.setInterval(() => setTimerNow(Date.now()), 1000)
    return () => window.clearInterval(interval)
  }, [timerRunning])

  /* Interactive: calendar week */
  const [weekOffset, setWeekOffset] = useState(0)

  const me = useMemo(() => {
    const rows = data.employees
    return (
      rows.find((row) => String(row.user_id) === String(user?.id)) ||
      rows.find(
        (row) => (row.work_email || '').toLowerCase() === String(user?.email || '').toLowerCase(),
      ) ||
      null
    )
  }, [data.employees, user?.id, user?.email])

  const avatarSource = me?.avatar || user?.avatar || ''
  const [profileImage, setProfileImage] = useState('')
  useEffect(() => {
    if (!avatarSource) {
      setProfileImage('')
      return undefined
    }
    if (/^https?:\/\//i.test(avatarSource)) {
      setProfileImage(avatarSource)
      return undefined
    }

    let cancelled = false
    let objectUrl = ''
    const endpoint = avatarSource.startsWith('/api/') ? avatarSource.slice(4) : avatarSource
    api.get(endpoint, { responseType: 'blob' })
      .then(({ data: blob }) => {
        if (cancelled) return
        objectUrl = URL.createObjectURL(blob)
        setProfileImage(objectUrl)
      })
      .catch(() => {
        if (!cancelled) setProfileImage('')
      })

    return () => {
      cancelled = true
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [avatarSource])

  const myName = me?.display_name || displayName(user, 'Employee')
  const firstName = String(myName).split(' ')[0] || 'there'
  const jobTitle = me?.job_title || 'Employee'
  const employeeCode = me?.employee_id || '—'

  const projectNames = useMemo(
    () => new Map(data.projects.map((project) => [String(project.id), project.name])),
    [data.projects],
  )
  const projectNameFor = (projectId) => projectNames.get(String(projectId)) || 'Project'

  const statusCategory = useMemo(() => {
    const map = {}
    data.taskStatuses.forEach((status) => {
      map[String(status.id)] = status.category
    })
    return map
  }, [data.taskStatuses])

  const myTasks = useMemo(() => {
    const myId = me?.id
    if (!myId) return []
    return data.tasks.filter(
      (task) =>
        String(task.owner || '') === String(myId) ||
        (task.assignees || []).some((person) => String(person.id) === String(myId)),
    )
  }, [data.tasks, me])

  // Never fall back to the unfiltered task payload: an empty assignment list
  // must render no tasks, not every task returned by another portal role.
  const focusTasks = myTasks

  const taskCounts = useMemo(() => {
    let completed = 0
    let active = 0
    let open = 0
    let cancelled = 0
    focusTasks.forEach((task) => {
      const category = taskCategory(task, statusCategory)
      if (category === 'completed') completed += 1
      else if (category === 'cancelled') cancelled += 1
      else if (category === 'backlog') open += 1
      else active += 1
    })
    const counted = completed + active + open
    const completedPct = counted ? Math.round((completed * 100) / counted) : 0
    const activePct = counted ? Math.round((active * 100) / counted) : 0
    const openPct = counted ? Math.max(0, 100 - completedPct - activePct) : 0
    return { completed, active, open, cancelled, counted, total: focusTasks.length, completedPct, activePct, openPct }
  }, [focusTasks, statusCategory])

  const openTasks = useMemo(
    () =>
      focusTasks
        .filter((task) => !['completed', 'cancelled'].includes(taskCategory(task, statusCategory)))
        .sort(compareTasks),
    [focusTasks, statusCategory],
  )

  const nextTask = openTasks[0] || null

  const taskList = useMemo(() => {
    const done = focusTasks
      .filter((task) => taskCategory(task, statusCategory) === 'completed')
      .sort((a, b) =>
        String(b.completed_at || b.updated_at || '').localeCompare(String(a.completed_at || a.updated_at || '')),
      )
    return [...openTasks, ...done].slice(0, 5)
  }, [focusTasks, openTasks, statusCategory])

  /* Top: attendance, leave, project time, output */
  const attendance = useMemo(() => {
    const now = today
    const monthPrefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
    const countedStatuses = new Set(['present', 'late', 'half_day', 'corrected', 'pending_review'])
    const excusedStatuses = new Set(['on_leave', 'holiday', 'weekly_off'])
    const presentDays = new Set()
    let excusedDays = 0
    data.attendance.forEach((row) => {
      if (!String(row.work_date || '').startsWith(monthPrefix)) return
      if (countedStatuses.has(row.status)) presentDays.add(row.work_date)
      else if (excusedStatuses.has(row.status)) excusedDays += 1
    })
    let weekdaysElapsed = 0
    for (let day = 1; day <= now.getDate(); day += 1) {
      const weekday = new Date(now.getFullYear(), now.getMonth(), day).getDay()
      if (weekday !== 0 && weekday !== 6) weekdaysElapsed += 1
    }
    const expectedDays = Math.max(1, weekdaysElapsed)
    const coveredDays = Math.min(expectedDays, presentDays.size + excusedDays)
    const rate = Math.min(100, Math.round((coveredDays / expectedDays) * 100))
    return { rate, coveredDays, expectedDays }
  }, [data.attendance, today])

  const employeeTotal = data.totals.employees ?? data.employees.length

  const todayAttendance = useMemo(
    () => data.attendance.filter((row) => row.work_date === todayISO()),
    [data.attendance],
  )

  const pendingLeave = useMemo(
    () => data.leave.filter((row) => row.status === 'pending'),
    [data.leave],
  )

  const onLeaveToday = useMemo(
    () =>
      data.leave.filter(
        (row) =>
          row.status === 'approved' &&
          String(row.start_date || '') <= todayISO() &&
          String(row.end_date || '') >= todayISO(),
      ).length,
    [data.leave],
  )

  const onLeaveRate = employeeTotal ? Math.round((onLeaveToday / employeeTotal) * 100) : 0

  const timeStats = useMemo(() => {
    const base = new Date(today)
    base.setHours(0, 0, 0, 0)
    const weekStart = new Date(base)
    weekStart.setDate(base.getDate() - 6)
    const weekStartKey = dayKey(weekStart)
    const todayKey = todayISO()
    const trackedEntries = data.timeEntries.filter((entry) => entry.status !== 'rejected')
    const trackedWeek = trackedEntries
      .filter((entry) => {
        const key = localDateKey(entry.started_at)
        return Boolean(key) && key >= weekStartKey && key <= todayKey
      })
      .reduce((sum, entry) => sum + (Number(entry.duration_minutes) || 0), 0)
    const todayTracked = trackedEntries
      .filter((entry) => localDateKey(entry.started_at) === todayKey)
      .reduce((sum, entry) => sum + (Number(entry.duration_minutes) || 0), 0)
    const workedWeek = data.attendance
      .filter((row) => {
        const key = String(row.work_date || '')
        return key >= weekStartKey && key <= todayKey
      })
      .filter((row) => ['present', 'late', 'half_day', 'corrected', 'pending_review'].includes(row.status))
      .reduce((sum, row) => sum + (Number(row.worked_minutes) || 0), 0)
    const weekday = today.getDay()
    const weekdaysSoFar = weekday === 0 || weekday === 6 ? 5 : weekday
    const baseline = workedWeek > 0 ? workedWeek : weekdaysSoFar * 8 * 60
    return { trackedWeek, todayTracked, workedWeek, baseline }
  }, [data.timeEntries, data.attendance, today])

  const timerElapsed = useMemo(() => {
    const timer = data.activeTimer
    if (!timer) return 0
    const accumulated = Number(timer.accumulated_seconds) || 0
    if (timer.state !== 'running') return accumulated
    const resumedAt = new Date(timer.last_resumed_at || timer.started_at || timerNow).getTime()
    if (!Number.isFinite(resumedAt)) return accumulated
    return accumulated + Math.max(0, Math.floor((timerNow - resumedAt) / 1000))
  }, [data.activeTimer, timerNow])

  const projectTimeRate = timeStats.baseline
    ? Math.min(
        100,
        Math.round(((timeStats.trackedWeek + Math.floor(timerElapsed / 60)) / timeStats.baseline) * 100),
      )
    : 0

  const outputRate = taskCounts.completedPct

  const trackedMinutesToday = timeStats.todayTracked + (hasTimer ? timerElapsed / 60 : 0)
  const ringProgress = Math.max(0, Math.min(1, trackedMinutesToday / 480))
  const displayedSeconds = hasTimer ? timerElapsed : timeStats.todayTracked * 60

  const projectDashboard = data.projectDashboard
  const projectStatusCounts = projectDashboard?.statuses || {}
  const projectTotal = projectDashboard?.total_projects ?? data.totals.projects ?? data.projects.length
  const taskTotal = data.totals.tasks ?? data.tasks.length
  const documentTotal = data.totals.documents ?? data.documents.length
  const workspaceTotal = data.totals.workspaces ?? data.workspaces.length

  const recentDocuments = useMemo(() => {
    const cutoff = today.getTime() - 7 * 24 * 60 * 60 * 1000
    return data.documents.filter((doc) => {
      const timestamp = new Date(doc.updated_at || doc.created_at || 0).getTime()
      return Number.isFinite(timestamp) && timestamp >= cutoff
    }).length
  }, [data.documents, today])

  const communication = useMemo(() => {
    const unreadChannels = data.channels.reduce((sum, item) => sum + (Number(item.unread_count) || 0), 0)
    const unreadConversations = data.conversations.reduce((sum, item) => sum + (Number(item.unread_count) || 0), 0)
    return {
      channels: data.channels.length,
      conversations: data.conversations.length,
      unread: unreadChannels + unreadConversations,
    }
  }, [data.channels, data.conversations])

  /* Weekly task activity chart (last 7 days, today on the right). */
  const activity = useMemo(() => {
    const counts = new Map()
    data.tasks.forEach((task) => {
      const key = localDateKey(task.updated_at || task.created_at)
      if (key) counts.set(key, (counts.get(key) || 0) + 1)
    })
    const base = new Date(today)
    base.setHours(0, 0, 0, 0)
    const bars = Array.from({ length: 7 }, (_, index) => {
      const date = new Date(base)
      date.setDate(base.getDate() - (6 - index))
      const key = dayKey(date)
      return {
        key,
        day: date.toLocaleDateString('en-US', { weekday: 'narrow' }),
        value: counts.get(key) || 0,
        active: index === 6,
      }
    })
    const previousStart = new Date(base)
    previousStart.setDate(base.getDate() - 13)
    let previousTotal = 0
    for (let index = 0; index < 7; index += 1) {
      const date = new Date(previousStart)
      date.setDate(previousStart.getDate() + index)
      previousTotal += counts.get(dayKey(date)) || 0
    }
    const total = bars.reduce((sum, bar) => sum + bar.value, 0)
    const max = Math.max(4, ...bars.map((bar) => bar.value))
    const delta = previousTotal ? Math.round(((total - previousTotal) / previousTotal) * 100) : total ? 100 : 0
    const ticks = [max, Math.round(max * 0.67), Math.round(max * 0.33), 0]
    return { bars, total, max, delta, ticks }
  }, [data.tasks, today])

  /* Real calendar events for the displayed week (tasks, project deadlines, leave). */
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

  const calendarEvents = useMemo(() => {
    const startKey = dayKey(weekDays[0])
    const endKey = dayKey(weekDays[weekDays.length - 1])
    const events = []

    data.leave.forEach((leave) => {
      if (leave.status !== 'approved') return
      const leaveStart = leave.start_date
      const leaveEnd = leave.end_date || leave.start_date
      if (!leaveStart || leaveStart > endKey || leaveEnd < startKey) return
      const sameDate = leaveStart === leaveEnd
      events.push({
        id: `leave-${leave.id}`,
        date: leaveStart,
        title: 'On leave',
        subtitle: sameDate ? formatDateShort(leaveStart) : `${formatDateShort(leaveStart)} – ${formatDateShort(leaveEnd)}`,
        people: [{ name: myName }],
        rank: 2,
      })
    })

    data.projects.forEach((project) => {
      if (!project.deadline || project.deadline < startKey || project.deadline > endKey) return
      if (['completed', 'cancelled'].includes(project.status)) return
      const members = (project.members || [])
        .filter((member) => member.status === 'active')
        .map((member) => ({ name: member.employee_name }))
      events.push({
        id: `project-${project.id}`,
        date: project.deadline,
        title: project.name,
        subtitle: `Project deadline · ${humanize(project.status)}`,
        people: members,
        rank: 1,
      })
    })

    data.tasks.forEach((task) => {
      if (!task.due_date || task.due_date < startKey || task.due_date > endKey) return
      const category = taskCategory(task, statusCategory)
      if (category === 'completed' || category === 'cancelled') return
      const mine =
        String(task.owner || '') === String(me?.id || '') ||
        (task.assignees || []).some((person) => String(person.id) === String(me?.id || ''))
      events.push({
        id: `task-${task.id}`,
        date: task.due_date,
        title: task.title,
        subtitle: `${projectNames.get(String(task.project)) || 'Project'} · Due ${formatDateShort(task.due_date)}`,
        people: (task.assignees || []).map((person) => ({ name: person.name })),
        rank: mine ? 0 : 1,
      })
    })

    return events.sort((a, b) => {
      const byDate = String(a.date).localeCompare(String(b.date))
      if (byDate !== 0) return byDate
      return a.rank - b.rank
    })
  }, [weekDays, data.leave, data.projects, data.tasks, statusCategory, myName, me?.id, projectNames])

  const [firstEvent, secondEvent] = calendarEvents

  const weekMonth = weekDays[0]
  const prevMonth = new Date(weekMonth.getFullYear(), weekMonth.getMonth() - 1, 1)
  const nextMonth = new Date(weekMonth.getFullYear(), weekMonth.getMonth() + 1, 1)

  const refreshTracking = async () => {
    const [timerResult, entriesResult] = await Promise.allSettled([
      api.get('/v1/active-timer/', { dedupe: false }),
      api.get('/v1/time-entries/', { dedupe: false }),
    ])
    setData((current) => ({
      ...current,
      activeTimer:
        timerResult.status === 'fulfilled' ? normalizeTimer(timerResult.value.data) : current.activeTimer,
      timeEntries:
        entriesResult.status === 'fulfilled' ? getList(entriesResult.value.data) : current.timeEntries,
    }))
    setTimerNow(Date.now())
  }

  const runTimerAction = async (action, taskId) => {
    if (timerBusy || !taskId) return
    setTimerBusy(action)
    try {
      await api.post(`/v1/tasks/${taskId}/timer/`, { action })
      await refreshTracking()
      const messages = {
        start: 'Timer started.',
        pause: 'Timer paused.',
        resume: 'Timer resumed.',
        stop: 'Timer stopped and time logged.',
      }
      toast.success(messages[action] || 'Timer updated.')
    } catch (err) {
      toast.error(errorMessage(err, 'Timer action failed.'))
    } finally {
      setTimerBusy('')
    }
  }

  const handlePlay = () => {
    if (timerBusy || timerRunning) return
    if (timerPaused && activeTimer?.task) {
      runTimerAction('resume', activeTimer.task)
      return
    }
    if (nextTask) runTimerAction('start', nextTask.id)
    else toast.info('No open task is available to track time against.')
  }

  const handlePause = () => {
    if (!timerRunning || !activeTimer?.task) return
    runTimerAction('pause', activeTimer.task)
  }

  const handleStop = () => {
    if (!activeTimer?.task) return
    runTimerAction('stop', activeTimer.task)
  }

  const openProject = (projectId) => {
    navigate(projectId ? `/employee/projects?id=${projectId}` : '/employee/projects')
  }

  const summaryTotal = taskCounts.counted
  const segmentCols = summaryTotal
    ? `${taskCounts.completedPct}% ${taskCounts.activePct}% ${taskCounts.openPct}%`
    : '33.33% 33.33% 34%'
  const isTracking = timerRunning

  return (
    <div className="relative w-full overflow-x-clip p-5 sm:p-7 md:p-9">
      {/* ---------------- Welcome & key metrics ---------------- */}
      <section className="mb-7">
        <h2 className="mb-5 text-[28px] font-bold tracking-tight text-[#14151a] dark:text-slate-50 sm:text-[32px] md:text-[38px]">
          Welcome in, <span className="text-[#432c85] dark:text-indigo-300">{firstName}</span>
        </h2>

        <div className="flex flex-col justify-between gap-6 xl:flex-row xl:items-end">
          {/* Left progress pills */}
          <div className="grid max-w-3xl flex-1 grid-cols-2 items-center gap-3 sm:flex sm:flex-wrap">
            <div className="flex min-w-0 flex-col gap-1.5 sm:min-w-[115px]">
              <span className="pl-1 text-[12px] font-medium text-[#545663] dark:text-slate-300">Attendance</span>
              <div
                title={`${attendance.coveredDays} of ${attendance.expectedDays} working days covered this month`}
                className="flex h-10 items-center rounded-full bg-[#1e1948] dark:bg-slate-800 px-4 text-[13px] font-semibold text-white shadow-sm"
              >
                {attendance.rate}%
              </div>
            </div>

            <div className="flex min-w-0 flex-col gap-1.5 sm:min-w-[135px]">
              <span className="pl-1 text-[12px] font-medium text-[#545663] dark:text-slate-300">On leave</span>
              <div
                title={`${onLeaveToday} ${onLeaveToday === 1 ? 'person' : 'people'} on approved leave today`}
                className="flex h-10 items-center rounded-full bg-[#784ef2] px-4 text-[13px] font-semibold text-white shadow-sm"
              >
                {onLeaveRate}%
              </div>
            </div>

            <div className="col-span-2 flex min-w-0 flex-col gap-1.5 sm:col-span-1 sm:min-w-[220px] sm:flex-1">
              <span className="pl-1 text-[12px] font-medium text-[#545663] dark:text-slate-300">Project time</span>
              <div
                title={`${timeStats.trackedWeek} min tracked against tasks over the last 7 days`}
                className="relative flex h-10 items-center overflow-hidden rounded-full border border-[#e3e1ee] dark:border-slate-700 bg-white/60 dark:bg-slate-800/60 px-4"
                style={{ backgroundImage: STRIPES }}
              >
                <span className="relative z-10 text-[13px] font-semibold text-[#1e1f26] dark:text-slate-100">{projectTimeRate}%</span>
              </div>
            </div>

            <div className="flex min-w-0 flex-col gap-1.5 sm:min-w-[95px]">
              <span className="pl-1 text-[12px] font-medium text-[#545663] dark:text-slate-300">Output</span>
              <div
                title={`${taskCounts.completed} of ${taskCounts.counted} tasks completed`}
                className="flex h-10 items-center rounded-full border border-[#dad8e6] dark:border-slate-700 bg-white/40 dark:bg-slate-800/50 px-4 text-[13px] font-semibold text-[#1e1f26] dark:text-slate-100"
              >
                {outputRate}%
              </div>
            </div>
          </div>

          {/* Right KPI counters */}
          <div className="flex flex-wrap items-center gap-6 sm:gap-9">
            <div className="flex flex-col items-start">
              <div className="flex items-center gap-2.5">
                <div className="flex size-9 items-center justify-center rounded-full bg-[#ebe6fc] dark:bg-indigo-500/15 text-[#784ef2] dark:text-indigo-300">
                  <FolderKanban className="size-[18px]" />
                </div>
                <span className="text-[32px] font-semibold leading-none tracking-tight text-[#14151a] dark:text-slate-50">
                  {loading ? '—' : projectTotal}
                </span>
              </div>
              <span className="mt-1.5 pl-1 text-[12px] font-medium text-[#5c5e6b] dark:text-slate-400">Projects</span>
            </div>

            <div className="flex flex-col items-start">
              <div className="flex items-center gap-2.5">
                <div className="flex size-9 items-center justify-center rounded-full bg-[#ebe6fc] dark:bg-indigo-500/15 text-[#784ef2] dark:text-indigo-300">
                  <ListTodo className="size-[18px]" />
                </div>
                <span className="text-[32px] font-semibold leading-none tracking-tight text-[#14151a] dark:text-slate-50">
                  {loading ? '—' : taskTotal}
                </span>
              </div>
              <span className="mt-1.5 pl-1 text-[12px] font-medium text-[#5c5e6b] dark:text-slate-400">Tasks</span>
            </div>

            <div className="flex flex-col items-start">
              <div className="flex items-center gap-2.5">
                <div className="flex size-9 items-center justify-center rounded-full bg-[#ebe6fc] dark:bg-indigo-500/15 text-[#784ef2] dark:text-indigo-300">
                  <FileText className="size-[18px]" />
                </div>
                <span className="text-[32px] font-semibold leading-none tracking-tight text-[#14151a] dark:text-slate-50">
                  {loading ? '—' : documentTotal}
                </span>
              </div>
              <span className="mt-1.5 pl-1 text-[12px] font-medium text-[#5c5e6b] dark:text-slate-400">Documents</span>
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
            {profileImage ? (
              <img
                src={profileImage}
                alt={`${myName}'s profile`}
                onError={() => setProfileImage('')}
                className="absolute inset-0 size-full object-cover object-center"
              />
            ) : (
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="select-none text-[112px] font-bold leading-none tracking-tight text-white/20">
                  {initials(myName)}
                </span>
              </div>
            )}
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
          <div className="flex flex-1 flex-col justify-between rounded-[26px] border border-white dark:border-slate-700/70 bg-white/95 dark:bg-slate-900/80 p-5 shadow-[0_10px_30px_rgba(30,25,72,0.04)] backdrop-blur-sm">
            <div className="divide-y divide-[#f0eff5] dark:divide-slate-700/70">
              <div className="py-3 first:pt-1">
                <button
                  type="button"
                  onClick={() => setOpenAccordion(openAccordion === 'Projects' ? '' : 'Projects')}
                  className="flex w-full cursor-pointer items-center justify-between text-left text-[13.5px] font-semibold text-[#1e1f26] dark:text-slate-100 transition hover:text-[#432c85] dark:hover:text-indigo-300"
                >
                  <span>Projects</span>
                  {openAccordion === 'Projects' ? (
                    <ChevronUp className="size-4 text-[#5c5e6b] dark:text-slate-400" />
                  ) : (
                    <ChevronDown className="size-4 text-[#5c5e6b] dark:text-slate-400" />
                  )}
                </button>
                {openAccordion === 'Projects' ? (
                  <p className="mt-2 text-[12px] text-[#5c5e6b] dark:text-slate-400">
                    {loading
                      ? 'Loading projects…'
                      : `${projectTotal} ${projectTotal === 1 ? 'project' : 'projects'} · ${projectStatusCounts.in_progress ?? 0} in progress · ${projectDashboard?.overdue ?? 0} overdue`}
                  </p>
                ) : null}
              </div>

              <div className="py-3.5">
                <button
                  type="button"
                  onClick={() => setOpenAccordion(openAccordion === 'Tasks' ? '' : 'Tasks')}
                  className="flex w-full cursor-pointer items-center justify-between text-left text-[13.5px] font-semibold text-[#1e1f26] dark:text-slate-100 transition hover:text-[#432c85] dark:hover:text-indigo-300"
                >
                  <span>Tasks</span>
                  {openAccordion === 'Tasks' ? (
                    <ChevronUp className="size-4 text-[#5c5e6b] dark:text-slate-400" />
                  ) : (
                    <ChevronDown className="size-4 text-[#5c5e6b] dark:text-slate-400" />
                  )}
                </button>

                {openAccordion === 'Tasks' ? (
                  <div className="mt-3.5 flex items-center justify-between rounded-2xl bg-[#f7f7fb] dark:bg-slate-800/70 p-2.5">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="relative flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-gradient-to-br from-[#835af5] to-[#432c85] text-white shadow-sm">
                        <ListTodo className="size-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="truncate text-[13px] font-semibold leading-tight text-[#1e1f26] dark:text-slate-100">
                          {nextTask ? nextTask.title : 'No open tasks'}
                        </div>
                        <div className="mt-0.5 truncate text-[11px] text-[#7a7d8c] dark:text-slate-400">
                          {nextTask
                            ? `${projectNameFor(nextTask.project)} · ${nextTask.due_date ? `Due ${formatDateShort(nextTask.due_date)}` : 'No due date'}`
                            : `${taskTotal} ${taskTotal === 1 ? 'task' : 'tasks'} · ${taskCounts.completed} completed`}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => openProject(nextTask?.project)}
                      className="shrink-0 cursor-pointer rounded-lg p-1 text-[#5c5e6b] dark:text-slate-400 transition hover:text-[#14151a] dark:hover:text-slate-50"
                      aria-label="Open tasks in projects"
                    >
                      <MoreVertical className="size-4" />
                    </button>
                  </div>
                ) : null}
              </div>

              <div className="py-3.5">
                <button
                  type="button"
                  onClick={() => setOpenAccordion(openAccordion === 'Documents' ? '' : 'Documents')}
                  className="flex w-full cursor-pointer items-center justify-between text-left text-[13.5px] font-semibold text-[#1e1f26] dark:text-slate-100 transition hover:text-[#432c85] dark:hover:text-indigo-300"
                >
                  <span>Documents</span>
                  {openAccordion === 'Documents' ? (
                    <ChevronUp className="size-4 text-[#5c5e6b] dark:text-slate-400" />
                  ) : (
                    <ChevronDown className="size-4 text-[#5c5e6b] dark:text-slate-400" />
                  )}
                </button>
                {openAccordion === 'Documents' ? (
                  <p className="mt-2 text-[12px] text-[#5c5e6b] dark:text-slate-400">
                    {loading
                      ? 'Loading documents…'
                      : `${documentTotal} ${documentTotal === 1 ? 'document' : 'documents'} · ${recentDocuments} updated in the last 7 days`}
                  </p>
                ) : null}
              </div>

              <div className="py-3 last:pb-1">
                <button
                  type="button"
                  onClick={() => setOpenAccordion(openAccordion === 'Communication' ? '' : 'Communication')}
                  className="flex w-full cursor-pointer items-center justify-between text-left text-[13.5px] font-semibold text-[#1e1f26] dark:text-slate-100 transition hover:text-[#432c85] dark:hover:text-indigo-300"
                >
                  <span>Communication</span>
                  {openAccordion === 'Communication' ? (
                    <ChevronUp className="size-4 text-[#5c5e6b] dark:text-slate-400" />
                  ) : (
                    <ChevronDown className="size-4 text-[#5c5e6b] dark:text-slate-400" />
                  )}
                </button>
                {openAccordion === 'Communication' ? (
                  <p className="mt-2 text-[12px] text-[#5c5e6b] dark:text-slate-400">
                    {loading
                      ? 'Loading communication…'
                      : `${workspaceTotal} ${workspaceTotal === 1 ? 'workspace' : 'workspaces'} · ${communication.channels} channels · ${communication.conversations} direct & group chats${communication.unread ? ` · ${communication.unread} unread` : ''}`}
                  </p>
                ) : null}
              </div>
            </div>
          </div>
        </div>

        {/* Column 2: task activity + time tracker + calendar */}
        <div className="flex flex-col gap-5 lg:col-span-6">
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {/* Weekly task activity */}
            <div className="flex h-[305px] flex-col justify-between rounded-[26px] border border-white dark:border-slate-700/70 bg-white/95 dark:bg-slate-900/80 p-5 shadow-[0_10px_30px_rgba(30,25,72,0.04)] backdrop-blur-sm">
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="text-[16px] font-semibold text-[#1e1f26] dark:text-slate-100">Task Activity</h3>
                  <span className="flex size-8 items-center justify-center rounded-full bg-[#f5f5fa] dark:bg-slate-800 text-[#1e1f26] dark:text-slate-100">
                    <ArrowUpRight className="size-4" />
                  </span>
                </div>

                <div className="flex items-baseline gap-2.5">
                  <span className="text-[32px] font-semibold leading-none text-[#14151a] dark:text-slate-50">
                    {loading ? '—' : activity.total}
                  </span>
                  <span className="text-[12px] font-medium text-[#5c5e6b] dark:text-slate-400">Task updates this week</span>
                </div>

                <div className="mt-1.5 flex items-center gap-1 text-[11.5px] font-medium text-[#784ef2] dark:text-indigo-300">
                  <TrendingUp className="size-3.5" />
                  <span>{activity.delta}% vs last week</span>
                </div>
              </div>

              <div className="mt-4 flex h-[145px] items-end justify-between gap-2 pt-4">
                <div className="flex h-[115px] flex-col justify-between pb-4 pr-1 text-[10.5px] font-medium text-[#8b8d9b] dark:text-slate-500">
                  {activity.ticks.map((tick, index) => (
                    <span key={`${tick}-${index}`}>{tick}</span>
                  ))}
                </div>

                <div className="relative flex h-[125px] flex-1 items-end justify-between">
                  {activity.bars.map((bar, index) => (
                    <div
                      key={`${bar.key}-${index}`}
                      className="group relative flex h-full flex-1 flex-col items-center justify-end"
                    >
                      {bar.active ? (
                        <div className="absolute -top-6 whitespace-nowrap rounded-full bg-[#784ef2] px-2.5 py-1 text-[10px] font-semibold text-white shadow-sm">
                          {bar.value} {bar.value === 1 ? 'update' : 'updates'}
                        </div>
                      ) : null}

                      <div className="flex h-[100px] w-2.5 items-end justify-center">
                        <div
                          style={{
                            height: `${Math.max(bar.value ? 10 : 4, Math.round((bar.value / activity.max) * 100))}%`,
                          }}
                          className={cls(
                            'w-2 rounded-full transition-all duration-300',
                            bar.active
                              ? 'bg-gradient-to-t from-[#5e35dc] to-[#8c65f7]'
                              : 'bg-gradient-to-t from-[#5e35dc] to-[#835af5] opacity-90 group-hover:opacity-100',
                          )}
                        />
                      </div>
                      <span className="mt-2 text-[11px] font-medium text-[#5c5e6b] dark:text-slate-400">{bar.day}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Time tracker */}
            <div className="flex h-[305px] flex-col justify-between rounded-[26px] border border-white dark:border-slate-700/70 bg-white/95 dark:bg-slate-900/80 p-5 shadow-[0_10px_30px_rgba(30,25,72,0.04)] backdrop-blur-sm">
              <div className="flex items-center justify-between">
                <h3 className="text-[16px] font-semibold text-[#1e1f26] dark:text-slate-100">Time tracker</h3>
                <span className="flex size-8 items-center justify-center rounded-full bg-[#f5f5fa] dark:bg-slate-800 text-[#1e1f26] dark:text-slate-100">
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
                    className="dark:stroke-slate-700"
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
                    strokeDashoffset={351.8 * (1 - ringProgress)}
                    strokeLinecap="round"
                    className="transition-all duration-500"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="text-[26px] font-semibold leading-none tracking-tight text-[#14151a] dark:text-slate-50">
                    {formatClock(displayedSeconds)}
                  </span>
                  <span className="mt-1.5 text-[11px] font-medium text-[#7a7d8c] dark:text-slate-400">
                    {timerRunning ? 'Tracking' : timerPaused ? 'Paused' : 'Work Time'}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between pt-1">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handlePlay}
                    disabled={Boolean(timerBusy) || isTracking || (!hasTimer && !nextTask)}
                    title={timerPaused ? 'Resume timer' : nextTask ? `Start timer on ${nextTask.title}` : 'Start timer'}
                    aria-label={timerPaused ? 'Resume timer' : 'Start timer'}
                    className={cls(
                      'flex size-9 cursor-pointer items-center justify-center rounded-full transition disabled:cursor-not-allowed disabled:opacity-60',
                      isTracking ? 'bg-[#f4f3fa] dark:bg-slate-800 text-[#14151a] dark:text-slate-50' : 'bg-[#ebe6fc] dark:bg-indigo-500/15 text-[#784ef2] dark:text-indigo-300',
                    )}
                  >
                    <Play className="ml-0.5 size-3.5 fill-current" />
                  </button>
                  <button
                    type="button"
                    onClick={handlePause}
                    disabled={Boolean(timerBusy) || !timerRunning}
                    title="Pause timer"
                    aria-label="Pause timer"
                    className={cls(
                      'flex size-9 cursor-pointer items-center justify-center rounded-full transition disabled:cursor-not-allowed disabled:opacity-60',
                      !isTracking ? 'bg-[#ebe6fc] dark:bg-indigo-500/15 text-[#784ef2] dark:text-indigo-300' : 'bg-[#f4f3fa] dark:bg-slate-800 text-[#14151a] dark:text-slate-50',
                    )}
                  >
                    <Pause className="size-3.5 fill-current" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleStop}
                  disabled={Boolean(timerBusy) || !hasTimer}
                  title="Stop timer and log time"
                  aria-label="Stop timer and log time"
                  className="flex size-10 cursor-pointer items-center justify-center rounded-full bg-[#1e1948] dark:bg-slate-800 text-white shadow-md transition hover:bg-[#2b2463] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <Timer className="size-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Calendar */}
          <div className="flex flex-1 flex-col justify-between rounded-[26px] border border-white dark:border-slate-700/70 bg-white/95 dark:bg-slate-900/80 p-5 shadow-[0_10px_30px_rgba(30,25,72,0.04)] backdrop-blur-sm">
            <div className="mb-4 flex items-center justify-between">
              <button
                type="button"
                onClick={() => setWeekOffset((value) => value - 4)}
                className="flex cursor-pointer items-center gap-1 text-[11.5px] font-medium text-[#7a7d8c] dark:text-slate-400 transition hover:text-[#14151a] dark:hover:text-slate-50"
              >
                <ChevronLeft className="size-3.5" />
                <span>{monthLabel(prevMonth)}</span>
              </button>
              <h4 className="text-[14px] font-semibold text-[#1e1f26] dark:text-slate-100">
                {weekMonth.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
              </h4>
              <button
                type="button"
                onClick={() => setWeekOffset((value) => value + 4)}
                className="flex cursor-pointer items-center gap-1 text-[11.5px] font-medium text-[#7a7d8c] dark:text-slate-400 transition hover:text-[#14151a] dark:hover:text-slate-50"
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
                        active ? 'bg-[#784ef2] text-white shadow-sm' : 'text-[#5c5e6b] dark:text-slate-400',
                      )}
                    >
                      <span className={cls('text-[11px] font-medium', active ? 'text-white/90' : 'text-[#7a7d8c] dark:text-slate-400')}>
                        {WEEKDAYS[index].day}
                      </span>
                      <span className={cls('mt-0.5 text-[12px] font-semibold', active ? 'text-white' : 'text-[#1e1f26] dark:text-slate-100')}>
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
                  <div key={index} className="mx-auto h-full border-l border-dashed border-[#eceaf4] dark:border-slate-700/70" />
                ))}
              </div>

              {TIME_SLOTS.map((time) => (
                <div key={time} className="relative z-10 flex h-8 items-center">
                  <span className="w-[44px] shrink-0 text-[10.5px] font-medium text-[#8b8d9b] dark:text-slate-500 sm:w-[58px]">{time}</span>
                  <div className="flex-1 border-b border-[#f5f4fa] dark:border-slate-800" />
                </div>
              ))}

              {!loading && !firstEvent ? (
                <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center pl-[44px] text-[11.5px] font-medium text-[#8b8d9b] dark:text-slate-500 sm:pl-[58px]">
                  No tasks or deadlines this week
                </div>
              ) : null}

              <CalendarChip event={firstEvent} variant="purple" />
              <CalendarChip event={secondEvent} variant="amber" />
            </div>
          </div>
        </div>

        {/* Column 3: task status summary + task list */}
        <div className="flex flex-col gap-5 lg:col-span-3">
          <div className="rounded-[26px] border border-white dark:border-slate-700/70 bg-white/95 dark:bg-slate-900/80 p-5 shadow-[0_10px_30px_rgba(30,25,72,0.04)] backdrop-blur-sm">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-[16px] font-semibold text-[#1e1f26] dark:text-slate-100">Task Status</h3>
              <span className="text-[28px] font-semibold leading-none text-[#14151a] dark:text-slate-50">
                {loading ? '—' : `${taskCounts.completedPct}%`}
              </span>
            </div>

            <div
              className="mb-1.5 grid text-[11px] font-semibold text-[#1e1f26] dark:text-slate-100"
              style={{ gridTemplateColumns: segmentCols }}
            >
              <div className="border-l border-[#d8d6e4] dark:border-slate-600 pb-1 pl-1.5" title={`Completed: ${taskCounts.completed}`}>
                {taskCounts.completedPct ? `${taskCounts.completedPct}%` : ''}
              </div>
              <div className="border-l border-[#d8d6e4] dark:border-slate-600 pb-1 pl-1.5" title={`In progress: ${taskCounts.active}`}>
                {taskCounts.activePct ? `${taskCounts.activePct}%` : ''}
              </div>
              <div className="border-l border-[#d8d6e4] dark:border-slate-600 pb-1 pl-1.5" title={`To do: ${taskCounts.open}`}>
                {taskCounts.openPct ? `${taskCounts.openPct}%` : ''}
              </div>
            </div>

            <div className="grid gap-1" style={{ gridTemplateColumns: segmentCols }}>
              <div
                title={`Completed: ${taskCounts.completed}`}
                className="flex h-10 min-w-0 items-center overflow-hidden rounded-xl bg-[#835af5] px-3 text-[12px] font-medium text-white shadow-xs"
              >
                <span className="truncate">{taskCounts.completedPct >= 24 ? 'Completed' : 'Done'}</span>
              </div>
              <div title={`In progress: ${taskCounts.active}`} className="h-10 rounded-xl bg-[#1e1948] dark:bg-slate-800" />
              <div title={`To do: ${taskCounts.open}`} className="h-10 rounded-xl bg-[#c2c3cc] dark:bg-slate-600" />
            </div>
          </div>

          <div className="flex flex-1 flex-col justify-between rounded-[26px] bg-[#1e1948] dark:bg-slate-800 p-5 text-white shadow-[0_14px_34px_rgba(30,25,72,0.18)]">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-[16px] font-semibold text-white">My Tasks</h3>
              <span className="text-[20px] font-medium text-white/95">
                {loading ? '—' : `${taskCounts.completed}/${taskCounts.total}`}
              </span>
            </div>

            <div className="my-auto flex flex-col gap-3.5">
              {loading ? (
                <p className="py-6 text-center text-[12px] text-white/60">Loading tasks…</p>
              ) : taskList.length ? (
                taskList.map((task, index) => {
                  const Icon = taskIcon(task, index)
                  const done = taskCategory(task, statusCategory) === 'completed'
                  return (
                    <button
                      type="button"
                      key={task.id}
                      onClick={() => openProject(task.project)}
                      className="group flex w-full cursor-pointer items-center justify-between py-0.5 text-left"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-white/10 transition group-hover:bg-white/15">
                          <Icon className="size-4 text-white/80" />
                        </div>
                        <div className="min-w-0">
                          <div className="truncate text-[13.5px] font-medium text-white">{task.title}</div>
                          <div className="mt-0.5 truncate text-[10.5px] text-white/55">
                            {projectNameFor(task.project)} · {task.due_date ? `Due ${formatDateShort(task.due_date)}` : 'No due date'}
                          </div>
                        </div>
                      </div>

                      <span
                        className={cls(
                          'flex size-6 shrink-0 items-center justify-center rounded-full transition',
                          done
                            ? 'bg-[#835af5] text-white'
                            : 'border border-white/35 text-transparent group-hover:border-white/60',
                        )}
                      >
                        <Check className="size-3.5 stroke-[2.5]" />
                      </span>
                    </button>
                  )
                })
              ) : (
                <p className="py-6 text-center text-[12px] text-white/60">No tasks yet.</p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ---------------- Attendance calendar (view only) ---------------- */}
      <section className="mt-5 rounded-[26px] border border-white bg-white/95 p-5 shadow-[0_10px_30px_rgba(30,25,72,0.04)] backdrop-blur-sm sm:p-6 dark:border-slate-700/70 dark:bg-slate-900/80">
        <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-[#ebe6fc] text-[#784ef2] dark:bg-indigo-500/15 dark:text-indigo-300">
              <CalendarDays className="size-[18px]" aria-hidden="true" />
            </span>
            <div>
              <h3 className="text-[16px] font-semibold tracking-tight text-[#14151a] dark:text-slate-50">My attendance calendar</h3>
              <p className="mt-1 text-[12px] leading-5 text-[#5c5e6b] dark:text-slate-400">
                View your own attendance, shift timings, holidays, and approved leave by date.
              </p>
            </div>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#e3e1ee] bg-[#f7f7fb] px-3 py-1 text-[11px] font-semibold text-[#5c5e6b] dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300">
            <Eye className="size-3.5" aria-hidden="true" />
            View only
          </span>
        </div>
        <AttendanceCalendar className="mx-auto w-full max-w-3xl" />
      </section>

      {/* Live summary footer */}
      <p className="mt-6 text-[11.5px] text-[#7a7d8c] dark:text-slate-400">
        {loading
          ? 'Loading your workspace…'
          : `${projectTotal} ${projectTotal === 1 ? 'project' : 'projects'} · ${taskTotal} ${taskTotal === 1 ? 'task' : 'tasks'} · ${documentTotal} ${documentTotal === 1 ? 'document' : 'documents'} · ${pendingLeave.length} pending leave ${pendingLeave.length === 1 ? 'request' : 'requests'} · ${todayAttendance.length} attendance ${todayAttendance.length === 1 ? 'record' : 'records'} today · ${data.availability.length} availability ${data.availability.length === 1 ? 'update' : 'updates'}`}
      </p>
    </div>
  )
}
