import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Activity,
  Archive,
  CalendarClock,
  CalendarDays,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Eye,
  GitBranch,
  GripVertical,
  ListChecks,
  MessageSquare,
  Pause,
  Play,
  Plus,
  RotateCw,
  Square,
  Square as StopIcon,
  Timer,
  Users,
  X,
} from 'lucide-react'
import api from './lib/api'
import {
  cls,
  compact,
  displayName,
  errorMessage,
  formatDate,
  formatDateShort,
  formatMinutes,
  formatRelative,
  getList,
  humanize,
  todayISO,
  unwrap,
} from './lib/format'
import {
  Avatar,
  Badge,
  Button,
  ConfirmDialog,
  EmptyState,
  ErrorAlert,
  Field,
  FormActions,
  LoadingCircle,
  Modal,
  ProgressBar,
  SearchInput,
  Spinner,
  StatusBadge,
  toast,
} from './components/ui'

const PRIORITY_TONES = { low: 'slate', medium: 'blue', high: 'orange', urgent: 'rose', critical: 'rose' }
const PRIORITIES = ['low', 'medium', 'high', 'urgent']
const blankTask = { title: '', description: '', status: '', priority: 'medium', owner: '', start_date: '', due_date: '', estimated_minutes: '' }

function PriorityBadge({ priority }) {
  if (!priority) return null
  return <Badge tone={PRIORITY_TONES[priority] || 'slate'}>{humanize(priority)}</Badge>
}

function parseLocalDate(value) {
  if (!value) return null
  const date = new Date(`${value}T00:00:00`)
  return Number.isNaN(date.getTime()) ? null : date
}

function matchesTask(task, query, ownerName) {
  const needle = query.trim().toLowerCase()
  if (!needle) return true
  return `${task.task_code || ''} ${task.title || ''} ${task.description || ''} ${task.priority || ''} ${task.status_name || ''} ${ownerName || ''}`
    .toLowerCase()
    .includes(needle)
}

/* ------------------------------------------------------------------ */
/* Kanban                                                              */
/* ------------------------------------------------------------------ */

function KanbanView({ tasks, statuses, onOpen, onMove, busyId }) {
  const [draggingId, setDraggingId] = useState(null)
  const [dragOver, setDragOver] = useState(null)

  return (
    <div className="hide-scrollbar -mx-1 flex snap-x gap-4 overflow-x-auto px-1 pb-4">
      {statuses.map((status) => {
        const columnTasks = tasks.filter((task) => task.status === status.id)
        const activeDrop = dragOver === status.id && draggingId
        return (
          <section
            key={status.id}
            onDragOver={(event) => {
              event.preventDefault()
              event.dataTransfer.dropEffect = 'move'
              if (dragOver !== status.id) setDragOver(status.id)
            }}
            onDragLeave={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget)) setDragOver((current) => (current === status.id ? null : current))
            }}
            onDrop={(event) => {
              event.preventDefault()
              const taskId = event.dataTransfer.getData('text/plain')
              const task = tasks.find((item) => item.id === taskId)
              setDragOver(null)
              setDraggingId(null)
              if (task && task.status !== status.id) onMove(task, status.id)
            }}
            className={cls(
              'flex w-[286px] shrink-0 snap-start flex-col rounded-xl border bg-surface-2/70 p-3 transition sm:w-[300px]',
              activeDrop ? 'border-primary bg-indigo-50/70 ring-2 ring-primary/15 dark:bg-indigo-500/10' : 'border-border',
            )}
          >
            <header className="mb-3 flex items-center gap-2 px-0.5">
              <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: status.color || '#4f46e5' }} aria-hidden="true" />
              <h3 className="min-w-0 flex-1 truncate text-sm font-semibold text-heading">{status.name}</h3>
              <span className="rounded-full bg-surface px-2 py-0.5 text-[11px] font-semibold tabular-nums text-muted shadow-sm">{columnTasks.length}</span>
            </header>

            <div className="flex-1 space-y-2.5">
              {columnTasks.map((task) => (
                <article
                  key={task.id}
                  draggable
                  onDragStart={(event) => {
                    event.dataTransfer.setData('text/plain', task.id)
                    event.dataTransfer.effectAllowed = 'move'
                    setDraggingId(task.id)
                  }}
                  onDragEnd={() => {
                    setDraggingId(null)
                    setDragOver(null)
                  }}
                  onClick={() => onOpen(task)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault()
                      onOpen(task)
                    }
                  }}
                  role="button"
                  tabIndex={0}
                  className={cls(
                    'group cursor-grab rounded-xl border border-border bg-surface p-3.5 text-left shadow-soft transition hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-lift active:cursor-grabbing',
                    draggingId === task.id && 'opacity-50',
                    busyId === task.id && 'pointer-events-none opacity-60',
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-wide text-primary">
                      <GripVertical size={13} className="text-muted/60" aria-hidden="true" />
                      {task.task_code}
                    </span>
                    <PriorityBadge priority={task.priority} />
                  </div>
                  <h4 className="mt-2.5 text-sm font-semibold leading-5 text-heading">{task.title}</h4>
                  {task.subtask_progress?.total ? (
                    <div className="mt-3">
                      <div className="mb-1 flex items-center justify-between text-[11px] text-muted">
                        <span>Subtasks</span>
                        <span className="tabular-nums">
                          {task.subtask_progress.completed}/{task.subtask_progress.total}
                        </span>
                      </div>
                      <ProgressBar value={task.subtask_progress.percent || 0} className="!h-1.5" tone="indigo" />
                    </div>
                  ) : null}
                  <div className="mt-3 flex items-center justify-between gap-2 text-xs text-muted">
                    <span className="inline-flex min-w-0 items-center gap-1.5">
                      <CalendarClock size={13} className="shrink-0" aria-hidden="true" />
                      <span className={cls('truncate tabular-nums', task.due_date && task.due_date < todayISO() && 'font-medium text-rose-600 dark:text-rose-400')}>
                        {task.due_date ? formatDate(task.due_date) : 'No due date'}
                      </span>
                    </span>
                    {task.assignees?.length ? (
                      <span className="inline-flex shrink-0 items-center gap-1">
                        <Users size={13} aria-hidden="true" />
                        <span className="tabular-nums">{task.assignees.filter((person) => person.kind === 'assignee').length}</span>
                      </span>
                    ) : null}
                  </div>
                  <div className="mt-3 border-t border-border pt-2.5" onClick={(event) => event.stopPropagation()}>
                    <label className="sr-only" htmlFor={`kanban-status-${task.id}`}>
                      Move {task.task_code} to another status
                    </label>
                    <select
                      id={`kanban-status-${task.id}`}
                      value={task.status}
                      disabled={busyId === task.id}
                      onChange={(event) => onMove(task, event.target.value)}
                      className="select select-sm !h-8 w-full !text-xs"
                    >
                      {statuses.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </article>
              ))}
              {!columnTasks.length ? (
                <div className="flex min-h-24 items-center justify-center rounded-lg border border-dashed border-border-strong/70 bg-surface/50 px-3 py-5 text-center text-xs text-muted">
                  {activeDrop ? 'Drop here to move the task' : 'No tasks in this column'}
                </div>
              ) : null}
            </div>
          </section>
        )
      })}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* List                                                                */
/* ------------------------------------------------------------------ */

function ListView({ tasks, statuses, onOpen, onMove, busyId, ownerName, statusById }) {
  const isOverdue = (task) => {
    const category = statusById[task.status]?.category
    return Boolean(task.due_date && task.due_date < todayISO() && !['completed', 'cancelled'].includes(category))
  }

  const statusSelect = (task, compactMode = false) => (
    <select
      aria-label={`Status for ${task.task_code}`}
      value={task.status}
      disabled={busyId === task.id}
      onChange={(event) => onMove(task, event.target.value)}
      onClick={(event) => event.stopPropagation()}
      className={cls('select', compactMode ? 'select-sm !h-9' : 'select-sm !h-8 !min-w-[132px] !text-xs')}
    >
      {statuses.map((status) => (
        <option key={status.id} value={status.id}>
          {status.name}
        </option>
      ))}
    </select>
  )

  return (
    <>
      <div className="table-shell hidden md:block">
        <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>Task</th>
                <th>Status</th>
                <th>Priority</th>
                <th>Owner</th>
                <th>Start</th>
                <th>Due</th>
                <th className="text-right">Estimate</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {tasks.map((task) => (
                <tr
                  key={task.id}
                  className="cursor-pointer transition-colors hover:bg-surface-2/60"
                  onClick={() => onOpen(task)}
                >
                  <td>
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono text-xs font-semibold text-primary">{task.task_code}</span>
                      <span className="font-medium text-heading">{task.title}</span>
                    </div>
                  </td>
                  <td>{statusSelect(task)}</td>
                  <td>
                    <PriorityBadge priority={task.priority} />
                  </td>
                  <td>{ownerName(task.owner) || <span className="text-muted">Unassigned</span>}</td>
                  <td className="whitespace-nowrap tabular-nums text-xs">{task.start_date ? formatDate(task.start_date) : '—'}</td>
                  <td className={cls('whitespace-nowrap tabular-nums text-xs', isOverdue(task) && 'font-semibold text-rose-600 dark:text-rose-400')}>
                    {task.due_date ? formatDate(task.due_date) : '—'}
                  </td>
                  <td className="whitespace-nowrap text-right tabular-nums text-xs">{formatMinutes(task.estimated_minutes ?? 0)}</td>
                  <td className="whitespace-nowrap text-right">
                    <Button
                      size="sm"
                      variant="soft"
                      icon={Eye}
                      onClick={(event) => {
                        event.stopPropagation()
                        onOpen(task)
                      }}
                    >
                      View
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="space-y-3 md:hidden">
        {tasks.map((task) => (
          <article key={task.id} className="surface p-4">
            <button type="button" onClick={() => onOpen(task)} className="block w-full text-left">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-mono text-[11px] font-semibold text-primary">{task.task_code}</div>
                  <h3 className="mt-1 text-sm font-semibold leading-5 text-heading">{task.title}</h3>
                </div>
                <PriorityBadge priority={task.priority} />
              </div>
            </button>
            <div className="mt-3 grid grid-cols-2 gap-3 text-xs">
              <div>
                <div className="text-muted">Due date</div>
                <div className={cls('mt-0.5 font-medium tabular-nums text-heading', isOverdue(task) && 'text-rose-600 dark:text-rose-400')}>
                  {task.due_date ? formatDate(task.due_date) : 'No due date'}
                </div>
              </div>
              <div>
                <div className="text-muted">Owner</div>
                <div className="mt-0.5 truncate font-medium text-heading">{ownerName(task.owner) || 'Unassigned'}</div>
              </div>
            </div>
            <div className="mt-3">{statusSelect(task, true)}</div>
          </article>
        ))}
      </div>
    </>
  )
}

/* ------------------------------------------------------------------ */
/* Gantt                                                               */
/* ------------------------------------------------------------------ */

function GanttView({ tasks, statuses, onOpen }) {
  const statusById = useMemo(() => Object.fromEntries(statuses.map((status) => [status.id, status])), [statuses])
  const items = useMemo(
    () =>
      tasks
        .map((task) => {
          const start = parseLocalDate(task.start_date || task.due_date)
          let end = parseLocalDate(task.due_date || task.start_date)
          if (!start || !end) return null
          if (end < start) end = start
          return { task, start, end }
        })
        .filter(Boolean)
        .sort((a, b) => a.start - b.start),
    [tasks],
  )
  const unscheduled = tasks.filter((task) => !task.start_date && !task.due_date)

  if (!items.length) {
    return (
      <div className="surface">
        <EmptyState
          icon={CalendarDays}
          title="No scheduled tasks yet"
          description="Add start or due dates to tasks to see them on the project timeline."
        />
      </div>
    )
  }

  const DAY = 86400000
  const minTime = Math.min(...items.map((item) => item.start.getTime()))
  const maxTime = Math.max(...items.map((item) => item.end.getTime()))
  const rangeStart = new Date(minTime - DAY)
  const rangeEnd = new Date(maxTime + DAY)
  const totalDays = Math.max(1, Math.round((rangeEnd - rangeStart) / DAY) + 1)
  const ticks = Array.from({ length: 6 }, (_, index) => new Date(rangeStart.getTime() + (totalDays - 1) * DAY * (index / 5)))
  const today = new Date()
  const todayOffset = Math.round((new Date(today.getFullYear(), today.getMonth(), today.getDate()) - rangeStart) / DAY)
  const todayPercent = todayOffset >= 0 && todayOffset <= totalDays ? (todayOffset / totalDays) * 100 : null

  return (
    <div>
      <div className="table-shell overflow-x-auto">
        <div className="min-w-[780px]">
          <div className="grid grid-cols-[220px_minmax(0,1fr)] border-b border-border bg-surface-2/70">
            <div className="px-4 py-3 text-xs font-semibold text-muted">Task</div>
            <div className="relative h-10">
              {ticks.map((tick, index) => (
                <span
                  key={index}
                  className="absolute top-1/2 -translate-y-1/2 whitespace-nowrap text-[11px] font-medium tabular-nums text-muted"
                  style={{ left: `${(index / 5) * 100}%`, transform: `translate(${index === 0 ? '0' : index === 5 ? '-100%' : '-50%'}, -50%)` }}
                >
                  {formatDateShort(tick)}
                </span>
              ))}
            </div>
          </div>

          <div className="relative">
            {todayPercent != null ? (
              <div
                className="pointer-events-none absolute bottom-0 top-0 z-10 w-px bg-indigo-500/70"
                style={{ left: `calc(220px + (100% - 220px) * ${todayPercent / 100})` }}
                aria-hidden="true"
              />
            ) : null}
            {items.map(({ task, start, end }) => {
              const status = statusById[task.status]
              const left = (Math.round((start - rangeStart) / DAY) / totalDays) * 100
              const width = Math.max(((Math.round((end - start) / DAY) + 1) / totalDays) * 100, 2.5)
              const color = status?.color || '#4f46e5'
              return (
                <div key={task.id} className="grid grid-cols-[220px_minmax(0,1fr)] border-b border-border last:border-b-0">
                  <button
                    type="button"
                    onClick={() => onOpen(task)}
                    className="min-w-0 border-r border-border px-4 py-3 text-left transition hover:bg-surface-2/70"
                  >
                    <div className="font-mono text-[11px] font-semibold text-primary">{task.task_code}</div>
                    <div className="mt-0.5 truncate text-sm font-medium text-heading">{task.title}</div>
                    <div className="mt-0.5 truncate text-[11px] tabular-nums text-muted">
                      {formatDateShort(start)} – {formatDateShort(end)}
                    </div>
                  </button>
                  <div className="relative h-[74px]">
                    {ticks.slice(1, -1).map((tick, index) => (
                      <span
                        key={index}
                        className="absolute inset-y-0 w-px bg-border/60"
                        style={{ left: `${((index + 1) / 5) * 100}%` }}
                        aria-hidden="true"
                      />
                    ))}
                    <button
                      type="button"
                      onClick={() => onOpen(task)}
                      title={`${task.task_code} · ${task.title} (${formatDate(start)} – ${formatDate(end)})`}
                      className="absolute top-1/2 flex h-7 -translate-y-1/2 items-center overflow-hidden rounded-md px-2 text-[11px] font-semibold text-white shadow-sm transition hover:brightness-110"
                      style={{ left: `${left}%`, width: `${width}%`, backgroundColor: color }}
                    >
                      <span className="truncate">{width > 14 ? task.title : ''}</span>
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>

      {unscheduled.length ? (
        <div className="mt-4 rounded-xl border border-dashed border-border bg-surface p-4">
          <h3 className="text-sm font-semibold text-heading">Unscheduled tasks ({unscheduled.length})</h3>
          <div className="mt-3 flex flex-wrap gap-2">
            {unscheduled.map((task) => (
              <button
                key={task.id}
                type="button"
                onClick={() => onOpen(task)}
                className="inline-flex max-w-full items-center gap-2 rounded-lg border border-border bg-surface-2/60 px-3 py-1.5 text-xs font-medium text-body transition hover:border-indigo-300 hover:text-heading"
              >
                <span className="font-mono text-[11px] text-primary">{task.task_code}</span>
                <span className="truncate">{task.title}</span>
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Calendar                                                            */
/* ------------------------------------------------------------------ */

function CalendarView({ tasks, statuses, onOpen }) {
  const [cursor, setCursor] = useState(() => {
    const now = new Date()
    return new Date(now.getFullYear(), now.getMonth(), 1)
  })
  const [selectedDay, setSelectedDay] = useState(null)
  const statusById = useMemo(() => Object.fromEntries(statuses.map((status) => [status.id, status])), [statuses])
  const year = cursor.getFullYear()
  const month = cursor.getMonth()
  const monthKey = `${year}-${String(month + 1).padStart(2, '0')}`
  const today = todayISO()
  const monthLabel = cursor.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })

  const monthTasks = useMemo(
    () => tasks.filter((task) => task.due_date?.startsWith(monthKey)).sort((a, b) => a.due_date.localeCompare(b.due_date)),
    [tasks, monthKey],
  )
  const tasksByDate = useMemo(() => {
    const map = {}
    for (const task of monthTasks) {
      if (!map[task.due_date]) map[task.due_date] = []
      map[task.due_date].push(task)
    }
    return map
  }, [monthTasks])

  const cells = useMemo(() => {
    const firstDay = new Date(year, month, 1).getDay()
    const daysInMonth = new Date(year, month + 1, 0).getDate()
    const list = Array.from({ length: firstDay }, () => null)
    for (let day = 1; day <= daysInMonth; day += 1) {
      list.push(`${monthKey}-${String(day).padStart(2, '0')}`)
    }
    while (list.length % 7 !== 0) list.push(null)
    return list
  }, [month, monthKey, year])

  const selectedTasks = selectedDay ? tasksByDate[selectedDay] || [] : []

  const shiftMonth = (delta) => setCursor((current) => new Date(current.getFullYear(), current.getMonth() + delta, 1))
  const goToday = () => {
    const now = new Date()
    setCursor(new Date(now.getFullYear(), now.getMonth(), 1))
  }

  return (
    <>
      <div className="surface overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-4 sm:px-5">
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-indigo-50 text-primary dark:bg-indigo-500/15 dark:text-indigo-300">
              <CalendarDays size={19} aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h3 className="truncate text-base font-semibold tracking-tight text-heading sm:text-lg">{monthLabel}</h3>
              <p className="mt-0.5 text-xs text-muted">
                <span className="tabular-nums">{monthTasks.length}</span> {monthTasks.length === 1 ? 'task' : 'tasks'} due this month
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <button type="button" onClick={() => shiftMonth(-1)} aria-label="Previous month" className="btn btn-secondary btn-sm !px-2.5">
              <ChevronLeft size={16} aria-hidden="true" />
            </button>
            <Button variant="secondary" size="sm" onClick={goToday}>
              Today
            </Button>
            <button type="button" onClick={() => shiftMonth(1)} aria-label="Next month" className="btn btn-secondary btn-sm !px-2.5">
              <ChevronRight size={16} aria-hidden="true" />
            </button>
          </div>
        </div>

        {monthTasks.length === 0 ? (
          <div className="hidden items-center justify-center gap-2 border-b border-border bg-surface-2/40 px-4 py-2.5 text-center text-xs text-muted md:flex">
            <CalendarDays size={14} aria-hidden="true" />
            <span>
              No tasks are due in {cursor.toLocaleDateString('en-US', { month: 'long' })}. Use the arrows to browse other months.
            </span>
          </div>
        ) : null}

        <div className="hidden md:block">
          <div className="grid grid-cols-7 border-b border-border bg-surface-2/60">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
              <div
                key={day}
                className={cls(
                  'px-3 py-2.5 text-center text-[11px] font-semibold uppercase tracking-wide',
                  day === 'Sun' || day === 'Sat' ? 'bg-surface-2/70 text-muted/80' : 'text-muted',
                )}
              >
                {day}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {cells.map((iso, index) => {
              const dayTasks = iso ? tasksByDate[iso] || [] : []
              const isToday = iso === today
              const weekend = index % 7 === 0 || index % 7 === 6
              return (
                <div
                  key={iso || `blank-${index}`}
                  className={cls(
                    'relative flex min-h-[136px] flex-col border-b border-r border-border p-2 transition-colors [&:nth-child(7n)]:border-r-0 [&:nth-last-child(-n+7)]:border-b-0',
                    !iso && 'bg-surface-2/40',
                    iso && isToday && 'bg-indigo-50/60 dark:bg-indigo-500/10',
                    iso && !isToday && weekend && 'bg-surface-2/30',
                  )}
                >
                  {iso ? (
                    <>
                      <div className="mb-1.5 flex items-center justify-between gap-1">
                        <span
                          className={cls(
                            'grid size-6 place-items-center rounded-full text-xs font-semibold tabular-nums',
                            isToday ? 'bg-primary text-white shadow-sm' : weekend ? 'text-muted' : 'text-body',
                          )}
                        >
                          {Number(iso.slice(-2))}
                        </span>
                        {isToday ? (
                          <span className="rounded-full bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold text-primary dark:bg-indigo-400/15 dark:text-indigo-300">
                            Today
                          </span>
                        ) : dayTasks.length ? (
                          <span className="pr-0.5 text-[10px] font-medium tabular-nums text-muted">{dayTasks.length}</span>
                        ) : null}
                      </div>
                      {dayTasks.length ? (
                        <div className="space-y-1">
                          {dayTasks.slice(0, 3).map((task) => (
                            <button
                              key={task.id}
                              type="button"
                              onClick={() => onOpen(task)}
                              title={task.title}
                              className="flex w-full items-center gap-1.5 overflow-hidden rounded-md border border-border/70 bg-surface py-1 pl-0 pr-1.5 text-left text-[11px] font-medium text-heading shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition hover:border-indigo-300 hover:bg-indigo-50/60 hover:shadow-sm dark:hover:border-indigo-500/40 dark:hover:bg-indigo-500/10"
                            >
                              <span
                                className="h-5 w-1 shrink-0 rounded-r-full"
                                style={{ backgroundColor: statusById[task.status]?.color || '#4f46e5' }}
                                aria-hidden="true"
                              />
                              <span className="truncate">{task.title}</span>
                            </button>
                          ))}
                          {dayTasks.length > 3 ? (
                            <button
                              type="button"
                              onClick={() => setSelectedDay(iso)}
                              className="w-full rounded-md px-1.5 py-1 text-left text-[10px] font-semibold text-primary transition hover:bg-indigo-50 dark:text-indigo-300 dark:hover:bg-indigo-500/10"
                            >
                              +{dayTasks.length - 3} more
                            </button>
                          ) : null}
                        </div>
                      ) : null}
                    </>
                  ) : null}
                </div>
              )
            })}
          </div>
        </div>

        {monthTasks.length ? (
          <div className="space-y-2.5 p-3.5 sm:p-4 md:hidden">
            {monthTasks.map((task) => {
              const status = statusById[task.status]
              const statusLabel = status?.name || task.status_name || 'Task'
              const color = status?.color || '#4f46e5'
              return (
                <button
                  key={task.id}
                  type="button"
                  onClick={() => onOpen(task)}
                  className="group flex w-full items-center gap-3 rounded-xl border border-border bg-surface p-3 text-left shadow-sm transition hover:border-indigo-300 hover:shadow-md dark:hover:border-indigo-500/40"
                >
                  <span className="grid size-11 shrink-0 place-items-center rounded-xl text-white shadow-sm" style={{ backgroundColor: color }} aria-hidden="true">
                    <CalendarDays size={18} />
                  </span>
                  <div className="grid w-11 shrink-0 place-items-center rounded-lg bg-indigo-50 py-1.5 text-primary dark:bg-indigo-500/15 dark:text-indigo-300">
                    <span className="text-[10px] font-semibold uppercase tracking-wide">
                      {new Date(`${task.due_date}T00:00:00`).toLocaleDateString('en-US', { month: 'short' })}
                    </span>
                    <span className="text-lg font-bold leading-none tabular-nums">{Number(task.due_date.slice(-2))}</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] font-semibold text-primary">{task.task_code}</span>
                      <PriorityBadge priority={task.priority} />
                    </div>
                    <div className="mt-0.5 truncate text-sm font-semibold text-heading">{task.title}</div>
                    <div className="mt-1.5">
                      <StatusBadge status={status?.category || statusLabel} label={statusLabel} dot />
                    </div>
                  </div>
                  <ChevronRight
                    size={16}
                    className="shrink-0 text-muted transition group-hover:translate-x-0.5 group-hover:text-primary"
                    aria-hidden="true"
                  />
                </button>
              )
            })}
          </div>
        ) : (
          <div className="p-3.5 sm:p-4 md:hidden">
            <EmptyState
              icon={CalendarDays}
              title="Nothing due this month"
              description="Use the arrows above to browse other months, or add due dates to tasks."
            />
          </div>
        )}
      </div>

      <Modal
        open={Boolean(selectedDay)}
        onClose={() => setSelectedDay(null)}
        title={selectedDay ? formatDate(selectedDay) : 'Tasks'}
        description={selectedTasks.length ? `${selectedTasks.length} ${selectedTasks.length === 1 ? 'task' : 'tasks'} due on this day` : undefined}
      >
        <div className="space-y-2.5">
          {selectedTasks.map((task) => {
            const status = statusById[task.status]
            const statusLabel = status?.name || task.status_name || 'Task'
            const color = status?.color || '#4f46e5'
            return (
              <button
                key={task.id}
                type="button"
                onClick={() => {
                  setSelectedDay(null)
                  onOpen(task)
                }}
                className="group flex w-full items-start gap-3 rounded-xl border border-border bg-surface p-3 text-left transition hover:border-indigo-300 hover:bg-indigo-50/40 dark:hover:border-indigo-500/40 dark:hover:bg-indigo-500/10 sm:items-center sm:p-3.5"
              >
                <span className="mt-0.5 grid size-11 shrink-0 place-items-center rounded-xl text-white shadow-sm sm:mt-0" style={{ backgroundColor: color }} aria-hidden="true">
                  <CalendarDays size={18} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="font-mono text-[11px] font-semibold text-primary">{task.task_code}</span>
                    <PriorityBadge priority={task.priority} />
                  </div>
                  <div className="mt-1 text-sm font-semibold leading-snug text-heading">{task.title}</div>
                  <div className="mt-2">
                    <StatusBadge status={status?.category || statusLabel} label={statusLabel} dot />
                  </div>
                </div>
                <ChevronRight
                  size={16}
                  className="mt-1 shrink-0 text-muted transition group-hover:translate-x-0.5 group-hover:text-primary sm:mt-0"
                  aria-hidden="true"
                />
              </button>
            )
          })}
        </div>
      </Modal>
    </>
  )
}

/* ------------------------------------------------------------------ */
/* Task modal section helper                                           */
/* ------------------------------------------------------------------ */

function ModalBlock({ icon: Icon, title, hint, action, children }) {
  return (
    <section className="mt-6 rounded-xl border border-border bg-surface p-4 sm:p-5">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-heading">
            <Icon size={16} className="text-primary" aria-hidden="true" />
            {title}
          </h3>
          {hint ? <p className="mt-1 text-xs leading-5 text-muted">{hint}</p> : null}
        </div>
        {action}
      </div>
      {children}
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* Main workspace                                                      */
/* ------------------------------------------------------------------ */

function TaskWorkspace({ projectId, view = 'Kanban', onChanged, canCreateTasks = false }) {
  const [tasks, setTasks] = useState([])
  const [statuses, setStatuses] = useState([])
  const [employees, setEmployees] = useState([])
  const [teams, setTeams] = useState([])
  const [assignTeamId, setAssignTeamId] = useState('')
  const [teamMembers, setTeamMembers] = useState([])
  const [selectedTeamMemberIds, setSelectedTeamMemberIds] = useState([])
  const [teamAssignmentBusy, setTeamAssignmentBusy] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [priority, setPriority] = useState('')
  const [movingId, setMovingId] = useState('')
  const [saving, setSaving] = useState(false)
  const [showCreate, setShowCreate] = useState(false)
  const [form, setForm] = useState(blankTask)
  const [createError, setCreateError] = useState('')
  const [creating, setCreating] = useState(false)

  const [selected, setSelected] = useState(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [comments, setComments] = useState([])
  const [checklists, setChecklists] = useState([])
  const [dependencies, setDependencies] = useState([])
  const [activity, setActivity] = useState([])
  const [timeSummary, setTimeSummary] = useState(null)
  const [comment, setComment] = useState('')
  const [commentBusy, setCommentBusy] = useState(false)
  const [checklistTitle, setChecklistTitle] = useState('')
  const [itemDrafts, setItemDrafts] = useState({})
  const [dependencyTarget, setDependencyTarget] = useState('')
  const [dependencyBusy, setDependencyBusy] = useState(false)
  const [timerBusy, setTimerBusy] = useState('')
  const [archiveOpen, setArchiveOpen] = useState(false)
  const [archiving, setArchiving] = useState(false)
  const activeTaskIdRef = useRef(null)

  const statusById = useMemo(() => Object.fromEntries(statuses.map((status) => [status.id, status])), [statuses])
  const employeeById = useMemo(() => Object.fromEntries(employees.map((employee) => [String(employee.id), employee])), [employees])
  const defaultStatusId = useMemo(() => statuses.find((status) => status.is_default)?.id || statuses[0]?.id || '', [statuses])

  const ownerName = useCallback(
    (ownerId) => {
      if (!ownerId) return ''
      const person = employeeById[String(ownerId)]
      return person ? displayName(person, 'Employee') : ''
    },
    [employeeById],
  )

  const load = useCallback(
    async ({ silent = false } = {}) => {
      if (!silent) setLoading(true)
      setError('')
      try {
        const [taskResponse, statusResponse] = await Promise.all([
          api.get('/v1/tasks/', { params: { project: projectId, page_size: 100 } }),
          api.get('/v1/task-statuses/'),
        ])
        const nextStatuses = getList(statusResponse.data)
        setStatuses([...nextStatuses].sort((a, b) => (a.position ?? 0) - (b.position ?? 0)))
        setTasks(getList(taskResponse.data))
      } catch (err) {
        setError(errorMessage(err, 'Unable to load project tasks.'))
      } finally {
        setLoading(false)
      }
    },
    [projectId],
  )

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    let live = true
    Promise.allSettled([
      api.get('/v1/employees/'),
      api.get('/v1/teams/'),
    ]).then(([employeeResult, teamResult]) => {
      if (!live) return
      if (employeeResult.status === 'fulfilled') setEmployees(getList(employeeResult.value.data))
      if (teamResult.status === 'fulfilled') setTeams(getList(teamResult.value.data))
    })
    return () => {
      live = false
    }
  }, [])

  useEffect(() => {
    let live = true
    setTeamMembers([])
    setSelectedTeamMemberIds([])
    if (!assignTeamId) return () => { live = false }
    api.get(`/v1/teams/${assignTeamId}/members/`).then(({ data }) => {
      if (live) setTeamMembers(getList(data).filter((member) => member.status === 'active' && !member.left_at))
    }).catch((err) => {
      if (live) toast.error(errorMessage(err, 'Could not load team members.'))
    })
    return () => { live = false }
  }, [assignTeamId])

  const filteredTasks = useMemo(
    () => tasks.filter((task) => (!priority || task.priority === priority) && matchesTask(task, query, ownerName(task.owner))),
    [tasks, priority, query, ownerName],
  )

  const refreshComments = useCallback(async (taskId) => {
    const { data } = await api.get(`/v1/tasks/${taskId}/comments/`)
    setComments(getList(data))
  }, [])

  const refreshChecklists = useCallback(async (taskId) => {
    const { data } = await api.get('/v1/checklists/', { params: { task: taskId } })
    setChecklists(getList(data).filter((item) => String(item.task) === String(taskId)))
  }, [])

  const refreshDependencies = useCallback(async () => {
    const { data } = await api.get('/v1/task-dependencies/')
    setDependencies(getList(data))
  }, [])

  const refreshTimeSummary = useCallback(async (taskId) => {
    try {
      const { data } = await api.get(`/v1/tasks/${taskId}/time_summary/`)
      setTimeSummary(unwrap(data))
    } catch {
      setTimeSummary(null)
    }
  }, [])

  const openTask = (task) => {
    activeTaskIdRef.current = task.id
    setSelected(task)
    setComment('')
    setChecklistTitle('')
    setItemDrafts({})
    setDependencyTarget('')
    setComments([])
    setChecklists([])
    setDependencies([])
    setActivity([])
    setTimeSummary(null)
    setDetailLoading(true)
    Promise.allSettled([
      api.get(`/v1/tasks/${task.id}/comments/`),
      api.get('/v1/checklists/', { params: { task: task.id } }),
      api.get('/v1/task-dependencies/'),
      api.get(`/v1/tasks/${task.id}/activity/`),
      api.get(`/v1/tasks/${task.id}/time_summary/`),
    ]).then((results) => {
      if (activeTaskIdRef.current !== task.id) return
      if (results[0].status === 'fulfilled') setComments(getList(results[0].value.data))
      if (results[1].status === 'fulfilled') setChecklists(getList(results[1].value.data).filter((item) => String(item.task) === String(task.id)))
      if (results[2].status === 'fulfilled') setDependencies(getList(results[2].value.data))
      if (results[3].status === 'fulfilled') setActivity(getList(results[3].value.data))
      if (results[4].status === 'fulfilled') setTimeSummary(unwrap(results[4].value.data))
      setDetailLoading(false)
    })
  }

  const closeTask = () => {
    activeTaskIdRef.current = null
    setSelected(null)
    setArchiveOpen(false)
  }

  const openCreate = () => {
    setForm({ ...blankTask, status: defaultStatusId })
    setCreateError('')
    setShowCreate(true)
  }

  const createTask = async (event) => {
    event.preventDefault()
    setCreateError('')
    if (!form.title.trim()) {
      setCreateError('Enter a task title.')
      return
    }
    if (!form.status) {
      setCreateError('Choose a workflow status for this task.')
      return
    }
    if (form.start_date && form.due_date && form.due_date < form.start_date) {
      setCreateError('The due date must be on or after the start date.')
      return
    }
    setCreating(true)
    try {
      const payload = compact({
        project: projectId,
        title: form.title.trim(),
        description: form.description.trim(),
        status: form.status,
        priority: form.priority,
        owner: form.owner,
        start_date: form.start_date,
        due_date: form.due_date,
        estimated_minutes: Math.max(0, Number(form.estimated_minutes) || 0),
      })
      await api.post('/v1/tasks/', payload)
      setShowCreate(false)
      setForm(blankTask)
      toast.success('Task created.')
      await load({ silent: true })
      onChanged?.()
    } catch (err) {
      setCreateError(errorMessage(err, 'Unable to create task.'))
    } finally {
      setCreating(false)
    }
  }

  const move = async (task, statusId) => {
    if (!statusId || task.status === statusId) return
    setMovingId(task.id)
    setError('')
    try {
      const { data } = await api.post(`/v1/tasks/${task.id}/status/`, { status: statusId })
      const updated = unwrap(data)
      setTasks((current) => current.map((item) => (item.id === task.id ? updated : item)))
      if (activeTaskIdRef.current === task.id) {
        setSelected((current) => (current && current.id === task.id ? updated : current))
      }
      const label = statusById[statusId]?.name || updated.status_name || 'new status'
      toast.success(`${task.task_code} moved to ${label}.`)
      onChanged?.()
    } catch (err) {
      const message = errorMessage(err, 'Task status could not be changed.')
      setError(message)
      toast.error(message)
    } finally {
      setMovingId('')
    }
  }

  const updateTask = async (taskId, values, successMessage) => {
    setSaving(true)
    try {
      const { data } = await api.patch(`/v1/tasks/${taskId}/`, values)
      const updated = unwrap(data)
      setTasks((current) => current.map((item) => (item.id === taskId ? updated : item)))
      if (activeTaskIdRef.current === taskId) {
        setSelected((current) => (current && current.id === taskId ? updated : current))
      }
      if (successMessage) toast.success(successMessage)
      onChanged?.()
      return updated
    } catch (err) {
      const message = errorMessage(err, 'Task update failed.')
      setError(message)
      toast.error(message)
      return null
    } finally {
      setSaving(false)
    }
  }

  const setAssignees = async (employeeIds) => {
    if (!selected) return
    try {
      const { data } = await api.post(`/v1/tasks/${selected.id}/assignments/`, { kind: 'assignee', employee_ids: employeeIds })
      const updated = unwrap(data)
      setTasks((current) => current.map((item) => (item.id === selected.id ? updated : item)))
      setSelected(updated)
      onChanged?.()
    } catch (err) {
      const message = errorMessage(err, 'Could not update assignees.')
      setError(message)
      toast.error(message)
    }
  }

  const assignTaskToTeam = async () => {
    if (!selected || !assignTeamId || !selectedTeamMemberIds.length) return
    setTeamAssignmentBusy(true)
    try {
      await api.post('/v1/task-team-assignments/', {
        task: selected.id,
        team: assignTeamId,
        employee_ids: selectedTeamMemberIds,
      })
      const { data } = await api.get(`/v1/tasks/${selected.id}/`)
      const updated = unwrap(data)
      setSelected(updated)
      setTasks((current) => current.map((item) => item.id === updated.id ? updated : item))
      setAssignTeamId('')
      setTeamMembers([])
      setSelectedTeamMemberIds([])
      toast.success('Task assigned to the team and selected employees.')
      onChanged?.()
    } catch (err) {
      toast.error(errorMessage(err, 'Could not assign this task to the team.'))
    } finally {
      setTeamAssignmentBusy(false)
    }
  }

  const addComment = async (event) => {
    event.preventDefault()
    if (!selected || !comment.trim()) return
    setCommentBusy(true)
    try {
      await api.post(`/v1/tasks/${selected.id}/comments/`, { body: comment.trim() })
      setComment('')
      await refreshComments(selected.id)
    } catch (err) {
      const message = errorMessage(err, 'Comment could not be added.')
      setError(message)
      toast.error(message)
    } finally {
      setCommentBusy(false)
    }
  }

  const addChecklist = async (event) => {
    event.preventDefault()
    if (!selected || !checklistTitle.trim()) return
    try {
      await api.post('/v1/checklists/', { task: selected.id, title: checklistTitle.trim() })
      setChecklistTitle('')
      await refreshChecklists(selected.id)
    } catch (err) {
      const message = errorMessage(err, 'Checklist could not be created.')
      setError(message)
      toast.error(message)
    }
  }

  const addChecklistItem = async (event, checklistId) => {
    event.preventDefault()
    const title = (itemDrafts[checklistId] || '').trim()
    if (!selected || !title) return
    try {
      await api.post('/v1/checklist-items/', { checklist: checklistId, title })
      setItemDrafts((current) => ({ ...current, [checklistId]: '' }))
      await refreshChecklists(selected.id)
    } catch (err) {
      const message = errorMessage(err, 'Checklist item could not be added.')
      setError(message)
      toast.error(message)
    }
  }

  const toggleChecklistItem = async (item) => {
    if (!selected) return
    try {
      await api.patch(`/v1/checklist-items/${item.id}/`, { is_completed: !item.is_completed })
      await refreshChecklists(selected.id)
    } catch (err) {
      const message = errorMessage(err, 'Checklist item could not be updated.')
      setError(message)
      toast.error(message)
    }
  }

  const addDependency = async (event) => {
    event.preventDefault()
    if (!selected || !dependencyTarget) return
    setDependencyBusy(true)
    try {
      await api.post('/v1/task-dependencies/', { predecessor: selected.id, successor: dependencyTarget, kind: 'finish_start' })
      setDependencyTarget('')
      await refreshDependencies()
      toast.success('Dependency linked.')
    } catch (err) {
      const message = errorMessage(err, 'Dependency could not be added.')
      setError(message)
      toast.error(message)
    } finally {
      setDependencyBusy(false)
    }
  }

  const removeDependency = async (dependency) => {
    try {
      await api.delete(`/v1/task-dependencies/${dependency.id}/`)
      await refreshDependencies()
      toast.success('Dependency removed.')
    } catch (err) {
      const message = errorMessage(err, 'Dependency could not be removed.')
      setError(message)
      toast.error(message)
    }
  }

  const timerAction = async (action) => {
    if (!selected) return
    setTimerBusy(action)
    try {
      await api.post(`/v1/tasks/${selected.id}/timer/`, { action })
      toast.success(`Timer ${action === 'resume' ? 'resumed' : action === 'stop' ? 'stopped' : action === 'pause' ? 'paused' : 'started'}.`)
      await refreshTimeSummary(selected.id)
    } catch (err) {
      const message = errorMessage(err, 'Timer action failed.')
      setError(message)
      toast.error(message)
    } finally {
      setTimerBusy('')
    }
  }

  const archiveTask = async () => {
    if (!selected) return
    setArchiving(true)
    try {
      await api.post(`/v1/tasks/${selected.id}/archive/`)
      toast.success(`${selected.task_code} archived.`)
      closeTask()
      await load({ silent: true })
      onChanged?.()
    } catch (err) {
      const message = errorMessage(err, 'Task could not be archived.')
      setError(message)
      toast.error(message)
    } finally {
      setArchiving(false)
      setArchiveOpen(false)
    }
  }

  const taskLabel = (taskId) => {
    const task = tasks.find((item) => String(item.id) === String(taskId))
    return task ? `${task.task_code} · ${task.title}` : 'Task'
  }

  const predecessors = selected ? dependencies.filter((item) => String(item.successor) === String(selected.id)) : []
  const successors = selected ? dependencies.filter((item) => String(item.predecessor) === String(selected.id)) : []
  const assignees = selected ? (selected.assignees || []).filter((person) => person.kind === 'assignee') : []
  const teamAssignments = selected?.team_assignments || []
  const dependencyCandidates = selected ? tasks.filter((task) => task.id !== selected.id && !successors.some((item) => String(item.successor) === String(task.id))) : []
  const viewTitle = `${view} view`

  return (
    <section className="mt-6">
      {error ? <ErrorAlert message={error} onDismiss={() => setError('')} /> : null}

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-heading">{viewTitle}</h2>
          <p className="mt-0.5 text-sm text-muted">
            <span className="tabular-nums">{filteredTasks.length}</span>
            {filteredTasks.length !== tasks.length ? ` of ${tasks.length}` : ''} {tasks.length === 1 ? 'task' : 'tasks'}
            {view === 'Kanban' ? ' · drag cards between columns or use the status menu' : ' · one shared project task list'}
          </p>
        </div>
        {canCreateTasks ? (
          <Button icon={Plus} onClick={openCreate} className="self-start sm:self-auto">
            Add task
          </Button>
        ) : null}
      </div>

      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center">
        <SearchInput value={query} onChange={setQuery} placeholder="Search tasks…" className="sm:max-w-xs sm:flex-1" />
        <select aria-label="Filter by priority" value={priority} onChange={(event) => setPriority(event.target.value)} className="select sm:w-44">
          <option value="">All priorities</option>
          {PRIORITIES.map((value) => (
            <option key={value} value={value}>
              {humanize(value)}
            </option>
          ))}
        </select>
        {query || priority ? (
          <button
            type="button"
            onClick={() => {
              setQuery('')
              setPriority('')
            }}
            className="btn btn-ghost btn-sm self-start sm:self-auto"
          >
            Clear filters
          </button>
        ) : null}
      </div>

      {loading ? (
        <LoadingCircle label="Loading tasks…" minHeight="240px" />
      ) : !tasks.length ? (
        <div className="surface">
          <EmptyState
            icon={ListChecks}
            title="No tasks yet"
            description={canCreateTasks ? "Break this project into clear, trackable tasks and start moving them across the board." : "No tasks are assigned here yet. Ask an owner or project manager to create and assign the work."}
            action={canCreateTasks ? (
              <Button icon={Plus} onClick={openCreate}>
                Add first task
              </Button>
            ) : null}
          />
        </div>
      ) : !filteredTasks.length ? (
        <div className="surface">
          <EmptyState
            icon={ListChecks}
            title="No tasks match your filters"
            description="Try a different search term or clear the priority filter."
            action={
              <Button
                variant="secondary"
                onClick={() => {
                  setQuery('')
                  setPriority('')
                }}
              >
                Clear filters
              </Button>
            }
          />
        </div>
      ) : view === 'Kanban' ? (
        <KanbanView tasks={filteredTasks} statuses={statuses} onOpen={openTask} onMove={move} busyId={movingId} />
      ) : view === 'List' ? (
        <ListView tasks={filteredTasks} statuses={statuses} onOpen={openTask} onMove={move} busyId={movingId} ownerName={ownerName} statusById={statusById} />
      ) : view === 'Gantt' ? (
        <GanttView tasks={filteredTasks} statuses={statuses} onOpen={openTask} />
      ) : (
        <CalendarView tasks={filteredTasks} statuses={statuses} onOpen={openTask} />
      )}

      {/* Create task */}
      {canCreateTasks && showCreate ? (
        <Modal
          open
          onClose={creating ? undefined : () => setShowCreate(false)}
          title="Add task"
          description="Create a task in this project. You can refine assignees, checklists, and dependencies from the task panel."
          size="lg"
        >
          <ErrorAlert message={createError} onDismiss={() => setCreateError('')} />
          {!statuses.length ? (
            <div className="mb-4">
              <ErrorAlert message="No workflow statuses are available yet. Refresh the page or ask an administrator to configure task statuses." className="!mb-0" />
            </div>
          ) : null}
          <form onSubmit={createTask} noValidate>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Task title" htmlFor="task-title" required className="sm:col-span-2">
                <input
                  id="task-title"
                  className="input"
                  placeholder="e.g. Draft launch checklist"
                  value={form.title}
                  onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))}
                  maxLength={240}
                  autoFocus
                />
              </Field>
              <Field label="Description" htmlFor="task-description" className="sm:col-span-2">
                <textarea
                  id="task-description"
                  className="textarea"
                  rows={3}
                  placeholder="Add context, acceptance criteria, or helpful links…"
                  value={form.description}
                  onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))}
                />
              </Field>
              <Field label="Status" htmlFor="task-status" required>
                <select
                  id="task-status"
                  className="select"
                  value={form.status}
                  onChange={(event) => setForm((current) => ({ ...current, status: event.target.value }))}
                >
                  <option value="">Choose a status</option>
                  {statuses.map((status) => (
                    <option key={status.id} value={status.id}>
                      {status.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Priority" htmlFor="task-priority">
                <select
                  id="task-priority"
                  className="select"
                  value={form.priority}
                  onChange={(event) => setForm((current) => ({ ...current, priority: event.target.value }))}
                >
                  {PRIORITIES.map((value) => (
                    <option key={value} value={value}>
                      {humanize(value)}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Owner" htmlFor="task-owner">
                <select
                  id="task-owner"
                  className="select"
                  value={form.owner}
                  onChange={(event) => setForm((current) => ({ ...current, owner: event.target.value }))}
                >
                  <option value="">Unassigned</option>
                  {employees.map((employee) => (
                    <option key={employee.id} value={employee.id}>
                      {displayName(employee, 'Employee')} — {employee.job_title || 'Employee'}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Estimate (minutes)" htmlFor="task-estimate">
                <input
                  id="task-estimate"
                  type="number"
                  min="0"
                  step="15"
                  className="input"
                  placeholder="0"
                  value={form.estimated_minutes}
                  onChange={(event) => setForm((current) => ({ ...current, estimated_minutes: event.target.value }))}
                />
              </Field>
              <Field label="Start date" htmlFor="task-start">
                <input
                  id="task-start"
                  type="date"
                  className="input"
                  value={form.start_date}
                  onChange={(event) => setForm((current) => ({ ...current, start_date: event.target.value }))}
                />
              </Field>
              <Field label="Due date" htmlFor="task-due">
                <input
                  id="task-due"
                  type="date"
                  className="input"
                  min={form.start_date || undefined}
                  value={form.due_date}
                  onChange={(event) => setForm((current) => ({ ...current, due_date: event.target.value }))}
                />
              </Field>
            </div>
            <FormActions onCancel={() => setShowCreate(false)} busy={creating} submitLabel="Create task" />
          </form>
        </Modal>
      ) : null}

      {/* Task detail modal */}
      {selected ? (
        <Modal
          open
          onClose={closeTask}
          title={selected.task_code || 'Task details'}
          description={saving ? 'Saving changes…' : 'Changes to fields save automatically when you leave them.'}
          size="lg"
          footer={
            <>
              <Button
                variant="secondary"
                icon={Archive}
                onClick={() => setArchiveOpen(true)}
                className="text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:text-rose-400 dark:hover:bg-rose-500/15 dark:hover:text-rose-300 sm:mr-auto"
              >
                Archive task
              </Button>
              <Button variant="secondary" onClick={closeTask}>
                Close
              </Button>
            </>
          }
        >
          <div>
            <label className="label" htmlFor="drawer-task-title">
              Title
            </label>
            <input
              id="drawer-task-title"
              value={selected.title || ''}
              onChange={(event) => setSelected((current) => ({ ...current, title: event.target.value }))}
              onBlur={() => {
                const title = (selected.title || '').trim()
                if (title) updateTask(selected.id, { title })
                else setSelected((current) => ({ ...current, title: tasks.find((item) => item.id === selected.id)?.title || '' }))
              }}
              className="input text-base font-semibold"
            />
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field label="Status" htmlFor="drawer-task-status">
              <select
                id="drawer-task-status"
                className="select"
                value={selected.status}
                disabled={movingId === selected.id}
                onChange={(event) => move(selected, event.target.value)}
              >
                {statuses.map((status) => (
                  <option key={status.id} value={status.id}>
                    {status.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Priority" htmlFor="drawer-task-priority">
              <select
                id="drawer-task-priority"
                className="select"
                value={selected.priority}
                onChange={(event) => {
                  const nextPriority = event.target.value
                  setSelected((current) => ({ ...current, priority: nextPriority }))
                  updateTask(selected.id, { priority: nextPriority })
                }}
              >
                {PRIORITIES.map((value) => (
                  <option key={value} value={value}>
                    {humanize(value)}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Owner" htmlFor="drawer-task-owner">
              <select
                id="drawer-task-owner"
                className="select"
                value={selected.owner || ''}
                onChange={(event) => {
                  const owner = event.target.value || null
                  setSelected((current) => ({ ...current, owner }))
                  updateTask(selected.id, { owner })
                }}
              >
                <option value="">Unassigned</option>
                {employees.map((employee) => (
                  <option key={employee.id} value={employee.id}>
                    {displayName(employee, 'Employee')} — {employee.job_title || 'Employee'}
                  </option>
                ))}
              </select>
            </Field>
            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <span className="text-[13px] font-medium text-body">Assignees</span>
                {saving ? (
                  <span className="inline-flex items-center gap-1 text-[11px] text-muted">
                    <Spinner className="size-3" /> Saving
                  </span>
                ) : null}
              </div>
              <select
                aria-label="Add assignee"
                className="select"
                value=""
                onChange={(event) => {
                  const value = event.target.value
                  if (!value) return
                  setAssignees([...new Set([...assignees.map((person) => person.id), value])])
                }}
              >
                <option value="">Add employee…</option>
                {employees
                  .filter((employee) => !assignees.some((person) => String(person.id) === String(employee.id)))
                  .map((employee) => (
                    <option key={employee.id} value={employee.id}>
                      {displayName(employee, 'Employee')} — {employee.job_title || 'Employee'}
                    </option>
                  ))}
              </select>
              {assignees.length ? (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {assignees.map((person) => (
                    <span key={person.id} className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 py-1 pl-1 pr-2 text-xs font-medium text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300">
                      <Avatar name={person.name || 'Member'} size="xs" />
                      <span className="max-w-[150px] truncate">{person.name || 'Member'}</span>
                      <button
                        type="button"
                        aria-label={`Remove ${person.name || 'assignee'}`}
                        onClick={() => setAssignees(assignees.filter((item) => String(item.id) !== String(person.id)).map((item) => item.id))}
                        className="rounded-full p-0.5 transition hover:bg-indigo-200/70 dark:hover:bg-indigo-500/30"
                      >
                        <X size={12} />
                      </button>
                    </span>
                  ))}
                </div>
              ) : (
                <p className="mt-1.5 text-xs text-muted">No assignees yet.</p>
              )}
            </div>
            {canCreateTasks ? (
              <ModalBlock icon={Users} title="Team assignment" hint="Choose a team and assign this task to selected members of that team.">
                {teamAssignments.length ? (
                  <div className="mb-3 flex flex-wrap gap-1.5">
                    {teamAssignments.map((assignment) => (
                      <Badge key={assignment.id} tone="indigo">{assignment.team_name}</Badge>
                    ))}
                  </div>
                ) : null}
                <Field label="Team" htmlFor="task-team-assignment">
                  <select id="task-team-assignment" className="select" value={assignTeamId} onChange={(event) => setAssignTeamId(event.target.value)}>
                    <option value="">Select a team…</option>
                    {teams.filter((team) => !teamAssignments.some((assignment) => String(assignment.team_id) === String(team.id))).map((team) => (
                      <option key={team.id} value={team.id}>{team.name}</option>
                    ))}
                  </select>
                </Field>
                {assignTeamId ? (
                  <>
                    <div className="mt-3 max-h-44 overflow-y-auto rounded-lg border border-border bg-surface p-2">
                      {teamMembers.length ? teamMembers.map((member) => (
                        <label key={member.employee} className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-surface-2">
                          <input
                            type="checkbox"
                            checked={selectedTeamMemberIds.includes(String(member.employee))}
                            onChange={(event) => setSelectedTeamMemberIds((ids) => event.target.checked
                              ? [...ids, String(member.employee)]
                              : ids.filter((id) => id !== String(member.employee)))}
                          />
                          <span className="min-w-0 flex-1 truncate text-heading">{member.employee_name}</span>
                          <span className="shrink-0 text-xs text-muted">{member.job_title || 'Employee'}</span>
                        </label>
                      )) : <p className="px-2 py-3 text-sm text-muted">This team has no active members to assign.</p>}
                    </div>
                    <div className="mt-3 flex justify-end">
                      <Button size="sm" icon={Users} loading={teamAssignmentBusy} disabled={teamAssignmentBusy || !selectedTeamMemberIds.length} onClick={assignTaskToTeam}>
                        Assign team and employees
                      </Button>
                    </div>
                  </>
                ) : null}
              </ModalBlock>
            ) : null}
            <Field label="Start date" htmlFor="drawer-task-start">
              <input
                id="drawer-task-start"
                type="date"
                className="input"
                value={selected.start_date || ''}
                onChange={(event) => setSelected((current) => ({ ...current, start_date: event.target.value }))}
                onBlur={() => updateTask(selected.id, { start_date: selected.start_date || null })}
              />
            </Field>
            <Field label="Due date" htmlFor="drawer-task-due">
              <input
                id="drawer-task-due"
                type="date"
                className="input"
                value={selected.due_date || ''}
                onChange={(event) => setSelected((current) => ({ ...current, due_date: event.target.value }))}
                onBlur={() => updateTask(selected.id, { due_date: selected.due_date || null })}
              />
            </Field>
            <Field label="Estimate (minutes)" htmlFor="drawer-task-estimate">
              <input
                id="drawer-task-estimate"
                type="number"
                min="0"
                step="15"
                className="input"
                value={selected.estimated_minutes ?? 0}
                onChange={(event) => setSelected((current) => ({ ...current, estimated_minutes: event.target.value }))}
                onBlur={() => updateTask(selected.id, { estimated_minutes: Math.max(0, Number(selected.estimated_minutes) || 0) })}
              />
            </Field>
            <Field label="Current status" htmlFor="drawer-task-status-readonly">
              <div id="drawer-task-status-readonly" className="flex h-10 items-center">
                <StatusBadge status={selected.status_name || statusById[selected.status]?.name} tone="indigo" dot />
              </div>
            </Field>
          </div>

          <div className="mt-4">
            <label className="label" htmlFor="drawer-task-description">
              Description
            </label>
            <textarea
              id="drawer-task-description"
              rows={4}
              className="textarea"
              placeholder="Add a task description…"
              value={selected.description || ''}
              onChange={(event) => setSelected((current) => ({ ...current, description: event.target.value }))}
              onBlur={() => updateTask(selected.id, { description: selected.description || '' })}
            />
          </div>

          <ModalBlock icon={ListChecks} title="Checklists" hint="Break the task into smaller steps and track completion.">
            <form onSubmit={addChecklist} className="flex gap-2">
              <input
                value={checklistTitle}
                onChange={(event) => setChecklistTitle(event.target.value)}
                placeholder="Checklist name"
                aria-label="New checklist name"
                className="input input-sm min-w-0 flex-1"
              />
              <Button type="submit" size="sm" variant="secondary" disabled={!checklistTitle.trim()}>
                Add
              </Button>
            </form>

            {detailLoading ? (
              <div className="mt-4 flex items-center gap-2 text-sm text-muted" role="status">
                <Spinner label="Loading checklists" /> Loading checklists…
              </div>
            ) : checklists.length ? (
              <div className="mt-4 space-y-3">
                {checklists.map((checklist) => {
                  const items = checklist.items || []
                  const completed = checklist.completed_count?.completed ?? items.filter((item) => item.is_completed).length
                  const total = checklist.completed_count?.total ?? items.length
                  const percent = total ? Math.round((completed / total) * 100) : 0
                  return (
                    <div key={checklist.id} className="rounded-lg border border-border bg-surface-2/50 p-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="min-w-0 truncate text-sm font-semibold text-heading">{checklist.title}</h4>
                        <span className="shrink-0 text-[11px] font-medium tabular-nums text-muted">
                          {completed}/{total}
                        </span>
                      </div>
                      <ProgressBar value={percent} tone={percent === 100 ? 'green' : 'indigo'} className="mt-2 !h-1.5" />
                      <ul className="mt-3 space-y-1.5">
                        {items.map((item) => (
                          <li key={item.id}>
                            <button
                              type="button"
                              onClick={() => toggleChecklistItem(item)}
                              className="flex w-full items-start gap-2.5 rounded-md px-1 py-1 text-left text-sm text-body transition hover:text-heading"
                            >
                              {item.is_completed ? (
                                <CheckSquare size={16} className="mt-0.5 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                              ) : (
                                <Square size={16} className="mt-0.5 shrink-0 text-muted" aria-hidden="true" />
                              )}
                              <span className={cls('min-w-0 break-words', item.is_completed && 'text-muted line-through')}>{item.title}</span>
                            </button>
                          </li>
                        ))}
                      </ul>
                      <form onSubmit={(event) => addChecklistItem(event, checklist.id)} className="mt-3 flex gap-2">
                        <input
                          value={itemDrafts[checklist.id] || ''}
                          onChange={(event) => setItemDrafts((current) => ({ ...current, [checklist.id]: event.target.value }))}
                          placeholder="Add checklist item"
                          aria-label={`Add item to ${checklist.title}`}
                          className="input input-sm min-w-0 flex-1"
                        />
                        <Button type="submit" size="sm" variant="secondary" disabled={!(itemDrafts[checklist.id] || '').trim()}>
                          Add item
                        </Button>
                      </form>
                    </div>
                  )
                })}
              </div>
            ) : (
              <p className="mt-3 text-sm text-muted">No checklists yet. Add one to track the steps needed to finish this task.</p>
            )}
          </ModalBlock>

          <ModalBlock icon={MessageSquare} title="Discussion" hint="Keep decisions and updates next to the work.">
            <form onSubmit={addComment} className="flex flex-col gap-2 sm:flex-row">
              <textarea
                value={comment}
                onChange={(event) => setComment(event.target.value)}
                placeholder="Write a comment…"
                aria-label="New comment"
                rows={2}
                className="textarea min-h-10 min-w-0 flex-1 !py-2"
              />
              <Button type="submit" loading={commentBusy} disabled={!comment.trim()} className="self-end sm:self-auto">
                Send
              </Button>
            </form>
            {detailLoading ? (
              <div className="mt-4 flex items-center gap-2 text-sm text-muted" role="status">
                <Spinner label="Loading comments" /> Loading comments…
              </div>
            ) : comments.length ? (
              <ul className="mt-4 space-y-3">
                {comments.map((entry) => (
                  <li key={entry.id} className="flex items-start gap-3 rounded-lg bg-surface-2/60 p-3">
                    <Avatar name={entry.author_name || 'Teammate'} size="sm" />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline gap-x-2">
                        <span className="text-xs font-semibold text-heading">{entry.author_name || 'Teammate'}</span>
                        <time className="text-[11px] text-muted" dateTime={entry.created_at}>
                          {formatRelative(entry.created_at)}
                        </time>
                      </div>
                      <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-6 text-body">{entry.body}</p>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-sm text-muted">No comments yet. Start the discussion.</p>
            )}
          </ModalBlock>

          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <section className="rounded-xl border border-border bg-surface p-4 sm:p-5">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-heading">
                <GitBranch size={16} className="text-primary" aria-hidden="true" />
                Dependencies
              </h3>
              {detailLoading ? (
                <div className="mt-3 flex items-center gap-2 text-sm text-muted" role="status">
                  <Spinner label="Loading dependencies" /> Loading dependencies…
                </div>
              ) : (
                <>
                  <div className="mt-3 space-y-2">
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-muted">Waiting on</div>
                    {predecessors.length ? (
                      predecessors.map((item) => (
                        <div key={item.id} className="flex items-center justify-between gap-2 rounded-lg bg-surface-2/60 px-2.5 py-2 text-xs">
                          <span className="min-w-0 truncate font-medium text-body">{taskLabel(item.predecessor)}</span>
                          <button
                            type="button"
                            onClick={() => removeDependency(item)}
                            aria-label="Remove predecessor dependency"
                            className="shrink-0 rounded-md p-1 text-muted transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/15"
                          >
                            <X size={13} />
                          </button>
                        </div>
                      ))
                    ) : (
                      <p className="text-xs text-muted">Nothing blocking this task.</p>
                    )}
                  </div>
                  <div className="mt-3 space-y-2">
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-muted">Blocks</div>
                    {successors.length ? (
                      successors.map((item) => (
                        <div key={item.id} className="flex items-center justify-between gap-2 rounded-lg bg-surface-2/60 px-2.5 py-2 text-xs">
                          <span className="min-w-0 truncate font-medium text-body">{taskLabel(item.successor)}</span>
                          <button
                            type="button"
                            onClick={() => removeDependency(item)}
                            aria-label="Remove successor dependency"
                            className="shrink-0 rounded-md p-1 text-muted transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/15"
                          >
                            <X size={13} />
                          </button>
                        </div>
                      ))
                    ) : (
                      <p className="text-xs text-muted">This task does not block anything yet.</p>
                    )}
                  </div>
                  <form onSubmit={addDependency} className="mt-3 flex flex-col gap-2">
                    <select
                      aria-label="Successor task"
                      value={dependencyTarget}
                      onChange={(event) => setDependencyTarget(event.target.value)}
                      className="select select-sm min-w-0 flex-1"
                    >
                      <option value="">Select successor task…</option>
                      {dependencyCandidates.map((task) => (
                        <option key={task.id} value={task.id}>
                          {task.task_code} · {task.title}
                        </option>
                      ))}
                    </select>
                    <Button type="submit" size="sm" variant="secondary" loading={dependencyBusy} disabled={!dependencyTarget}>
                      Link dependency
                    </Button>
                  </form>
                </>
              )}
            </section>

            <section className="rounded-xl border border-border bg-surface p-4 sm:p-5">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-heading">
                <Timer size={16} className="text-primary" aria-hidden="true" />
                Time tracking
              </h3>
              <p className="mt-1 text-xs leading-5 text-muted">Timer state is saved by the server and recorded against your employee profile.</p>
              <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
                <div className="rounded-lg bg-surface-2/70 px-2 py-2.5">
                  <dt className="text-[10px] font-medium uppercase tracking-wide text-muted">Estimate</dt>
                  <dd className="mt-0.5 text-sm font-bold tabular-nums text-heading">{formatMinutes(timeSummary?.estimated_minutes ?? selected.estimated_minutes ?? 0)}</dd>
                </div>
                <div className="rounded-lg bg-surface-2/70 px-2 py-2.5">
                  <dt className="text-[10px] font-medium uppercase tracking-wide text-muted">Approved</dt>
                  <dd className="mt-0.5 text-sm font-bold tabular-nums text-heading">{timeSummary ? formatMinutes(timeSummary.approved_actual_minutes ?? 0) : '—'}</dd>
                </div>
                <div className="rounded-lg bg-surface-2/70 px-2 py-2.5">
                  <dt className="text-[10px] font-medium uppercase tracking-wide text-muted">Variance</dt>
                  <dd
                    className={cls(
                      'mt-0.5 text-sm font-bold tabular-nums',
                      timeSummary && Number(timeSummary.variance_minutes) > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-heading',
                    )}
                  >
                    {timeSummary ? formatMinutes(Math.abs(Number(timeSummary.variance_minutes) || 0)) : '—'}
                  </dd>
                </div>
              </dl>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <Button size="sm" variant="secondary" icon={Play} loading={timerBusy === 'start'} disabled={Boolean(timerBusy)} onClick={() => timerAction('start')}>
                  Start
                </Button>
                <Button size="sm" variant="secondary" icon={Pause} loading={timerBusy === 'pause'} disabled={Boolean(timerBusy)} onClick={() => timerAction('pause')}>
                  Pause
                </Button>
                <Button size="sm" variant="secondary" icon={RotateCw} loading={timerBusy === 'resume'} disabled={Boolean(timerBusy)} onClick={() => timerAction('resume')}>
                  Resume
                </Button>
                <Button size="sm" variant="secondary" icon={StopIcon} loading={timerBusy === 'stop'} disabled={Boolean(timerBusy)} onClick={() => timerAction('stop')}>
                  Stop
                </Button>
              </div>
            </section>
          </div>

          <section className="mt-6 rounded-xl border border-border bg-surface p-4 sm:p-5">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-heading">
              <Activity size={16} className="text-primary" aria-hidden="true" />
              Activity
            </h3>
            {detailLoading ? (
              <div className="mt-3 flex items-center gap-2 text-sm text-muted" role="status">
                <Spinner label="Loading activity" /> Loading activity…
              </div>
            ) : activity.length ? (
              <ol className="mt-3 space-y-3">
                {activity.slice(0, 10).map((entry) => (
                  <li key={entry.id} className="flex items-start gap-3 text-sm">
                    <span className="mt-1.5 size-2 shrink-0 rounded-full bg-indigo-400" aria-hidden="true" />
                    <div className="min-w-0 flex-1">
                      <div className="font-medium text-heading">{humanize(entry.event || 'Task updated')}</div>
                      <div className="mt-0.5 text-xs text-muted">
                        {entry.actor_name || 'System'}
                        {entry.new_value ? ` · ${entry.new_value}` : ''}
                        {' · '}
                        <time dateTime={entry.created_at}>{formatRelative(entry.created_at)}</time>
                      </div>
                    </div>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="mt-2 text-sm text-muted">Activity will appear here as the task changes.</p>
            )}
          </section>
        </Modal>
      ) : null}

      <ConfirmDialog
        open={archiveOpen}
        onClose={() => {
          if (!archiving) setArchiveOpen(false)
        }}
        onConfirm={archiveTask}
        title="Archive this task?"
        description={selected ? `${selected.task_code} · ${selected.title} will be removed from the active board. Its history is preserved.` : ''}
        confirmLabel="Archive task"
        busy={archiving}
      />
    </section>
  )
}

export default TaskWorkspace
