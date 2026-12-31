import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import {
  AlertCircle,
  ArrowRight,
  Briefcase,
  Building2,
  CalendarCheck,
  CalendarDays,
  CalendarOff,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Clock3,
  Copy,
  Download,
  Eye,
  Layers,
  LogIn,
  LogOut,
  Network,
  Pencil,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  UsersRound,
} from 'lucide-react'
import api, { clearApiCache } from './lib/api'
import { useOrganization } from './context/OrganizationContext'
import { useAuth } from './context/AuthContext'
import {
  cls,
  compact,
  displayName,
  errorMessage,
  formatDate,
  formatDateTime,
  formatMinutes,
  formatTime,
  getList,
  greeting,
  humanize,
  todayISO,
  toDateTimeInput,
  unwrap,
} from './lib/format'
import {
  Avatar,
  Alert,
  Badge,
  Button,
  ConfirmDialog,
  EmptyState,
  ErrorAlert,
  Field,
  FormActions,
  LoadingCircle,
  Modal,
  PageHeader,
  ProgressBar,
  SearchInput,
  Spinner,
  StatCard,
  StatusBadge,
  toast,
} from './components/ui'

/* ------------------------------------------------------------------ */
/* Constants & small helpers                                           */
/* ------------------------------------------------------------------ */

const EMPLOYMENT_TYPES = [
  ['full_time', 'Full-time'],
  ['part_time', 'Part-time'],
  ['contract', 'Contract'],
  ['intern', 'Intern'],
  ['freelancer', 'Freelancer'],
  ['temporary', 'Temporary'],
]

const TIMEZONES = [
  'UTC',
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'America/Sao_Paulo',
  'Europe/London',
  'Europe/Paris',
  'Europe/Berlin',
  'Europe/Madrid',
  'Africa/Lagos',
  'Africa/Johannesburg',
  'Asia/Dubai',
  'Asia/Kathmandu',
  'Asia/Kolkata',
  'Asia/Singapore',
  'Asia/Shanghai',
  'Asia/Tokyo',
  'Australia/Sydney',
  'Pacific/Auckland',
]

const WEEKDAYS = [
  { value: 0, short: 'Mon', long: 'Monday' },
  { value: 1, short: 'Tue', long: 'Tuesday' },
  { value: 2, short: 'Wed', long: 'Wednesday' },
  { value: 3, short: 'Thu', long: 'Thursday' },
  { value: 4, short: 'Fri', long: 'Friday' },
  { value: 5, short: 'Sat', long: 'Saturday' },
  { value: 6, short: 'Sun', long: 'Sunday' },
]

const AVAILABILITY_STATUSES = [
  ['available', 'Available'],
  ['busy', 'Busy'],
  ['away', 'Away'],
  ['on_leave', 'On leave'],
  ['offline', 'Offline'],
]

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function guessTimezone() {
  try {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone
    return TIMEZONES.includes(zone) ? zone : 'UTC'
  } catch {
    return 'UTC'
  }
}

function calendarDateKey(value) {
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`
}

const ATTENDANCE_CALENDAR_TONES = {
  present: 'bg-emerald-500',
  corrected: 'bg-emerald-500',
  half_day: 'bg-emerald-500',
  absent: 'bg-rose-500',
  holiday: 'bg-slate-400',
  weekly_off: 'bg-slate-400',
  on_leave: 'bg-sky-500',
  late: 'bg-amber-400',
  pending_review: 'bg-amber-400',
}

const ATTENDANCE_CALENDAR_CELL_TONES = {
  present: 'bg-emerald-500 text-white',
  corrected: 'bg-emerald-500 text-white',
  half_day: 'bg-emerald-500 text-white',
  absent: 'bg-rose-500 text-white',
  holiday: 'bg-slate-400 text-white',
  weekly_off: 'bg-slate-400 text-white',
  on_leave: 'bg-sky-500 text-white',
  late: 'bg-amber-400 text-slate-950',
  pending_review: 'bg-amber-400 text-slate-950',
}

const ATTENDANCE_CALENDAR_LABELS = {
  present: 'Present', corrected: 'Present', half_day: 'Half day', absent: 'Absent',
  holiday: 'Holiday', weekly_off: 'Week off', on_leave: 'Leave', late: 'Late', pending_review: 'Late',
}

const ATTENDANCE_CALENDAR_BADGE_TONES = {
  present: 'green', corrected: 'green', half_day: 'amber', absent: 'rose',
  holiday: 'slate', weekly_off: 'slate', on_leave: 'sky', late: 'amber', pending_review: 'amber',
}

const ATTENDANCE_CALENDAR_HALF_DAY_STYLE = {
  backgroundImage: 'linear-gradient(90deg, #10b981 0%, #10b981 50%, #f43f5e 50%, #f43f5e 100%)',
}

function attendanceCalendarToneStyle(status) {
  return status === 'half_day' ? ATTENDANCE_CALENDAR_HALF_DAY_STYLE : undefined
}

const ATTENDANCE_CALENDAR_SHIFT_SOURCES = {
  daily_assignment: 'Daily assignment',
  recurring: 'Recurring shift',
  default: 'Default shift',
}

const ATTENDANCE_CALENDAR_WEEKDAYS = [
  { short: 'M', long: 'Monday' }, { short: 'T', long: 'Tuesday' }, { short: 'W', long: 'Wednesday' },
  { short: 'T', long: 'Thursday' }, { short: 'F', long: 'Friday' }, { short: 'S', long: 'Saturday' },
  { short: 'S', long: 'Sunday' },
]

const ATTENDANCE_LEAVE_PERIODS = { full: 'Full day', morning: 'Morning', afternoon: 'Afternoon' }

function attendanceShiftHours(shift) {
  if (!shift) return '—'
  return `${formatTime(shift.start_time)} – ${formatTime(shift.end_time)}${shift.ends_next_day ? ' (next day)' : ''}`
}

function matchesQuery(row, query) {
  const needle = query.trim().toLowerCase()
  if (!needle) return true
  return JSON.stringify(row).toLowerCase().includes(needle)
}

async function fetchAllEmployees() {
  const employees = []
  let page = 1
  while (true) {
    const { data } = await api.get('/v1/employees/', { params: { page } })
    const payload = data?.data ?? data
    employees.push(...getList(data))
    if (!payload?.next) return employees
    page += 1
  }
}

function personLabel(value, fallback = 'Employee') {
  if (!value) return fallback
  if (typeof value === 'object') return displayName(value, fallback)
  return fallback
}

function uniqueValues(values) {
  return [...new Set(values.filter((value) => value != null && value !== ''))]
}

function scheduleHours(days) {
  const first = Array.isArray(days) ? days.find((day) => day.is_working_day && day.start_time) : null
  return first ? `${formatTime(first.start_time)} – ${formatTime(first.end_time)}` : null
}

function collectExpandableIds(nodes, result = []) {
  for (const node of nodes || []) {
    if (node.children?.length) {
      result.push(node.id)
      collectExpandableIds(node.children, result)
    }
  }
  return result
}

function countPeople(nodes) {
  return (nodes || []).reduce((total, node) => total + 1 + countPeople(node.children), 0)
}

/* ------------------------------------------------------------------ */
/* Data loading & shared collection UI                                 */
/* ------------------------------------------------------------------ */

function useCollection(endpoint) {
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const load = useCallback(
    async ({ silent = false } = {}) => {
      if (!endpoint) return
      if (!silent) setLoading(true)
      setError('')
      try {
        const { data } = await api.get(endpoint)
        setRows(getList(data))
      } catch (err) {
        setError(errorMessage(err, 'Could not load this data.'))
      } finally {
        setLoading(false)
      }
    },
    [endpoint],
  )
  useEffect(() => {
    load()
  }, [load])
  return { rows, loading, error, load, setError }
}

function RefreshButton({ onClick, busy }) {
  return (
    <button
      type="button"
      onClick={() => {
        clearApiCache()
        onClick?.()
      }}
      disabled={busy}
      className="btn btn-secondary btn-sm"
    >
      <RefreshCw size={15} className={busy ? 'animate-spin' : ''} aria-hidden="true" /> Refresh
    </button>
  )
}

function CollectionToolbar({
  query,
  onQueryChange,
  placeholder,
  status,
  onStatusChange,
  statusOptions,
  count,
  total,
  onRefresh,
  refreshing,
}) {
  const hasFilters = Boolean(query || status)
  return (
    <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
      <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center">
        <SearchInput value={query} onChange={onQueryChange} placeholder={placeholder} className="sm:max-w-xs sm:flex-1" />
        {statusOptions?.length ? (
          <select aria-label="Filter by status" value={status} onChange={(event) => onStatusChange(event.target.value)} className="select sm:w-48">
            <option value="">All statuses</option>
            {statusOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        ) : null}
        {hasFilters ? (
          <button
            type="button"
            onClick={() => {
              onQueryChange('')
              onStatusChange?.('')
            }}
            className="btn btn-ghost btn-sm self-start sm:self-auto"
          >
            Clear filters
          </button>
        ) : null}
      </div>
      <div className="flex items-center justify-between gap-3 sm:justify-end">
        <span className="text-xs tabular-nums text-muted">
          {count === total ? `${total} ${total === 1 ? 'record' : 'records'}` : `${count} of ${total} records`}
        </span>
        <RefreshButton onClick={onRefresh} busy={refreshing} />
      </div>
    </div>
  )
}

function CollectionView({ loading, error, onRetry, rows, columns, renderCard, onRowClick, empty }) {
  if (error) {
    return (
      <div className="surface">
        <EmptyState
          icon={AlertCircle}
          title="Unable to load records"
          description={error}
          action={
            onRetry ? (
              <Button variant="secondary" icon={RefreshCw} onClick={onRetry}>
                Try again
              </Button>
            ) : null
          }
        />
      </div>
    )
  }
  if (loading) {
    return <LoadingCircle label="Loading records…" minHeight="240px" />
  }
  if (!rows.length) {
    return (
      <div className="surface">
        <EmptyState icon={empty?.icon || Layers} title={empty?.title || 'Nothing here yet'} description={empty?.description} action={empty?.action} />
      </div>
    )
  }
  return (
    <>
      <div className="table-shell hidden md:block">
        <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                {columns.map((column) => (
                  <th key={column.key} className={column.className}>
                    {column.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, index) => (
                <tr
                  key={row.id || index}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  className={cls(onRowClick && 'cursor-pointer transition-colors hover:bg-surface-2/60')}
                >
                  {columns.map((column) => (
                    <td key={column.key} className={column.cellClassName}>
                      {column.render ? column.render(row) : row[column.key] || '—'}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <div className="space-y-3 md:hidden">
        {rows.map((row, index) => (
          <div key={row.id || index}>{renderCard(row)}</div>
        ))}
      </div>
    </>
  )
}

function DetailList({ items }) {
  const visible = items.filter(([, value]) => value !== undefined && value !== null && value !== '' && value !== '—')
  if (!visible.length) return <p className="text-sm text-muted">No additional details are available.</p>
  return (
    <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
      {visible.map(([label, value]) => (
        <div key={label} className="min-w-0">
          <dt className="text-xs font-medium text-muted">{label}</dt>
          <dd className="mt-1 break-words text-sm font-medium text-heading">{value}</dd>
        </div>
      ))}
    </dl>
  )
}

function DetailSection({ title, children, action }) {
  return (
    <section className="mt-6 border-t border-border pt-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-heading">{title}</h3>
        {action}
      </div>
      {children}
    </section>
  )
}

function DetailLoader() {
  return <LoadingCircle label="Loading details…" size="sm" className="py-6" />
}

/* ------------------------------------------------------------------ */
/* Employees                                                           */
/* ------------------------------------------------------------------ */

function EmployeeFormModal({ onClose, onCreated, initialAccountType = 'employee' }) {
  const [departments, setDepartments] = useState([])
  const [employees, setEmployees] = useState([])
  const [form, setForm] = useState({
    account_type: initialAccountType,
    email: '',
    first_name: '',
    last_name: '',
    job_title: '',
    department: '',
    reporting_manager: '',
    employment_type: 'full_time',
    joining_date: '',
    work_location: '',
    work_arrangement: '',
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let live = true
    Promise.allSettled([api.get('/v1/departments/'), fetchAllEmployees()]).then(([deptResult, empResult]) => {
      if (!live) return
      if (deptResult.status === 'fulfilled') setDepartments(getList(deptResult.value.data))
      if (empResult.status === 'fulfilled') setEmployees(empResult.value)
    })
    return () => {
      live = false
    }
  }, [])

  const set = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }))

  const submit = async (event) => {
    event.preventDefault()
    setError('')
    if (!form.email.trim()) {
      setError('Enter the registered email address of the employee.')
      return
    }
    if (form.account_type === 'employee' && !form.job_title.trim()) {
      setError('Enter a job title.')
      return
    }
    setBusy(true)
    try {
      await api.post(
        '/v1/employees/',
        compact({ ...form, email: form.email.trim().toLowerCase(), job_title: form.job_title.trim() }),
      )
      toast.success(form.account_type === 'client' ? 'Client account added to the organization.' : 'Employee added to the organization.')
      onCreated()
    } catch (err) {
      setError(errorMessage(err, 'Could not add this employee.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open
      onClose={busy ? undefined : onClose}
      title={form.account_type === 'client' ? 'Create client account' : 'Add employee'}
      description="Create an employee or client account in this organization. New accounts receive a temporary password by email and must change it at first sign in."
      size="lg"
    >
      <ErrorAlert message={error} onDismiss={() => setError('')} />
      <form onSubmit={submit} noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Account type" htmlFor="emp-account-type" required className="sm:col-span-2">
            <select id="emp-account-type" className="select" value={form.account_type} onChange={set('account_type')}>
              <option value="employee">Employee</option>
              <option value="client">Client</option>
            </select>
          </Field>
          <Field label="Email address" htmlFor="emp-email" required className="sm:col-span-2">
            <input id="emp-email" type="email" className="input" placeholder="teammate@company.com" value={form.email} onChange={set('email')} autoComplete="off" />
          </Field>
          <Field label="First name" htmlFor="emp-first">
            <input id="emp-first" className="input" placeholder="Ada" value={form.first_name} onChange={set('first_name')} />
          </Field>
          <Field label="Last name" htmlFor="emp-last">
            <input id="emp-last" className="input" placeholder="Lovelace" value={form.last_name} onChange={set('last_name')} />
          </Field>
          {form.account_type === 'employee' ? <>
          <Field label="Job title" htmlFor="emp-title" required>
            <input id="emp-title" className="input" placeholder="Product Designer" value={form.job_title} onChange={set('job_title')} />
          </Field>
          <Field label="Department" htmlFor="emp-dept">
            <select id="emp-dept" className="select" value={form.department} onChange={set('department')}>
              <option value="">No department</option>
              {departments.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Employment type" htmlFor="emp-type">
            <select id="emp-type" className="select" value={form.employment_type} onChange={set('employment_type')}>
              {EMPLOYMENT_TYPES.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Joining date" htmlFor="emp-join">
            <input id="emp-join" type="date" className="input" value={form.joining_date} onChange={set('joining_date')} />
          </Field>
          <Field label="Reporting manager" htmlFor="emp-mgr">
            <select id="emp-mgr" className="select" value={form.reporting_manager} onChange={set('reporting_manager')}>
              <option value="">No manager</option>
              {employees.map((item) => (
                <option key={item.id} value={item.id}>
                  {displayName(item)}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Work arrangement" htmlFor="emp-arr">
            <select id="emp-arr" className="select" value={form.work_arrangement} onChange={set('work_arrangement')}>
              <option value="">Not specified</option>
              <option value="onsite">On-site</option>
              <option value="hybrid">Hybrid</option>
              <option value="remote">Remote</option>
            </select>
          </Field>
          <Field label="Work location" htmlFor="emp-loc" className="sm:col-span-2">
            <input id="emp-loc" className="input" placeholder="City or office" value={form.work_location} onChange={set('work_location')} />
          </Field>
          </> : <p className="sm:col-span-2 text-sm text-muted">Client accounts receive organization access without an employee profile.</p>}
        </div>
        <FormActions onCancel={onClose} busy={busy} submitLabel={form.account_type === 'client' ? 'Create client account' : 'Add employee'} />
      </form>
    </Modal>
  )
}

function EmployeeViewModal({ employee, onClose, onEdit }) {
  const [detail, setDetail] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let live = true
    api
      .get(`/v1/employees/${employee.id}/`)
      .then(({ data }) => {
        if (live) setDetail(unwrap(data))
      })
      .catch((err) => {
        if (live) setError(errorMessage(err, 'Could not load the full profile.'))
      })
      .finally(() => {
        if (live) setLoading(false)
      })
    return () => {
      live = false
    }
  }, [employee.id])

  const person = detail || employee
  const email = person.user_email || person.email || employee.user_email

  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText(email)
      toast.success('Email copied to clipboard.')
    } catch {
      toast.error('Could not copy the email address.')
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="Employee profile"
      description={person.employee_id ? `Employee ID · ${person.employee_id}` : undefined}
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
          <Button icon={Pencil} onClick={() => onEdit(person)}>
            Edit profile
          </Button>
          {email ? (
            <Button icon={Copy} onClick={copyEmail}>
              Copy email
            </Button>
          ) : null}
        </>
      }
    >
      <div className="flex items-start gap-4">
        <Avatar name={displayName(person)} size="xl" />
        <div className="min-w-0 flex-1">
          <h2 className="text-xl font-semibold tracking-tight text-heading">{displayName(person)}</h2>
          <p className="mt-0.5 text-sm text-muted">
            {person.job_title || 'Employee'}
            {person.department_name ? ` · ${person.department_name}` : ''}
          </p>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            <StatusBadge status={person.employment_status} />
            {person.employment_type ? <Badge tone="slate">{humanize(person.employment_type)}</Badge> : null}
          </div>
        </div>
      </div>

      {error ? (
        <div className="mt-5">
          <ErrorAlert message={error} className="!mb-0" />
        </div>
      ) : null}

      {loading ? (
        <DetailLoader />
      ) : (
        <>
          <DetailSection title="Job details">
            <DetailList
              items={[
                ['Email', email],
                ['Employee ID', person.employee_id],
                ['Job title', person.job_title],
                ['Department', person.department_name],
                ['Employment type', humanize(person.employment_type)],
                ['Employment status', humanize(person.employment_status)],
                ['Joining date', formatDate(person.joining_date)],
                ['Work location', person.work_location],
                ['Work arrangement', humanize(person.work_arrangement)],
                ['Reporting manager', person.reporting_manager_name],
                ['Teams', Array.isArray(person.team_names) && person.team_names.length ? person.team_names.join(', ') : null],
                ['Phone', person.phone || person.phone_number],
                ['Personal email', person.personal_email],
                ['Probation ends', formatDate(person.probation_end_date)],
              ]}
            />
          </DetailSection>
          <p className="mt-6 flex items-start gap-2 text-xs leading-5 text-muted">
            <ShieldCheck size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
            Profile data is scoped to the active organization and your role permissions.
          </p>
        </>
      )}
    </Modal>
  )
}

function EmployeeEditModal({ employee, onClose, onSaved }) {
  const [form, setForm] = useState({
    first_name: employee.first_name || '',
    last_name: employee.last_name || '',
    display_name: employee.display_name || '',
    job_title: employee.job_title || '',
    employment_type: employee.employment_type || 'full_time',
    joining_date: employee.joining_date || '',
    phone_number: employee.phone_number || '',
    personal_email: employee.personal_email || '',
    work_location: employee.work_location || '',
    work_arrangement: employee.work_arrangement || '',
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const set = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }))

  const submit = async (event) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const { data } = await api.patch(`/v1/employees/${employee.id}/`, compact(form))
      toast.success('Employee profile updated.')
      onSaved(unwrap(data))
    } catch (err) {
      setError(errorMessage(err, 'Could not update this employee profile.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal open onClose={busy ? undefined : onClose} title="Edit employee profile" description={employee.employee_id ? `Employee ID · ${employee.employee_id}` : undefined} size="lg">
      <ErrorAlert message={error} onDismiss={() => setError('')} />
      <form onSubmit={submit}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="First name"><input className="input" value={form.first_name} onChange={set('first_name')} /></Field>
          <Field label="Last name"><input className="input" value={form.last_name} onChange={set('last_name')} /></Field>
          <Field label="Display name"><input className="input" value={form.display_name} onChange={set('display_name')} /></Field>
          <Field label="Job title" required><input className="input" required value={form.job_title} onChange={set('job_title')} /></Field>
          <Field label="Employment type">
            <select className="select" value={form.employment_type} onChange={set('employment_type')}>
              {EMPLOYMENT_TYPES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </Field>
          <Field label="Joining date"><input className="input" type="date" value={form.joining_date || ''} onChange={set('joining_date')} /></Field>
          <Field label="Phone"><input className="input" value={form.phone_number} onChange={set('phone_number')} /></Field>
          <Field label="Personal email"><input className="input" type="email" value={form.personal_email} onChange={set('personal_email')} /></Field>
          <Field label="Work location"><input className="input" value={form.work_location} onChange={set('work_location')} /></Field>
          <Field label="Work arrangement">
            <select className="select" value={form.work_arrangement} onChange={set('work_arrangement')}>
              <option value="">Not specified</option><option value="onsite">On-site</option><option value="hybrid">Hybrid</option><option value="remote">Remote</option>
            </select>
          </Field>
        </div>
        <FormActions onCancel={onClose} busy={busy} submitLabel="Save changes" />
      </form>
    </Modal>
  )
}

function ResendTemporaryPasswordButton({ userId, onSent }) {
  const [busy, setBusy] = useState(false)
  const resend = async (event) => {
    event?.stopPropagation?.()
    setBusy(true)
    try {
      const { data } = await api.post(`/v1/users/${userId}/resend-temporary-password/`)
      toast.success(data?.message || 'A new temporary password was emailed.')
      onSent?.()
    } catch (err) {
      toast.error(errorMessage(err, 'Could not resend the temporary password.'))
    } finally {
      setBusy(false)
    }
  }
  return <Button size="sm" variant="secondary" icon={RefreshCw} disabled={busy} onClick={resend}>{busy ? 'Sending…' : 'Resend password'}</Button>
}

function OrganizationAccountAccessButton({ userId, membershipStatus, onSaved }) {
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const suspended = membershipStatus === 'suspended'
  const nextStatus = suspended ? 'active' : 'suspended'
  const updateStatus = async () => {
    setBusy(true)
    try {
      await api.post(`/v1/users/${userId}/account-status/`, { status: nextStatus })
      toast.success(suspended ? 'Account access reactivated.' : 'Account access suspended.')
      setOpen(false)
      onSaved?.()
    } catch (err) {
      toast.error(errorMessage(err, 'Could not update account access.'))
    } finally {
      setBusy(false)
    }
  }
  return <>
    <Button size="sm" variant={suspended ? 'secondary' : 'danger'} onClick={(event) => { event.stopPropagation(); setOpen(true) }}>
      {suspended ? 'Reactivate' : 'Suspend'}
    </Button>
    <ConfirmDialog
      open={open}
      onClose={() => setOpen(false)}
      onConfirm={updateStatus}
      title={suspended ? 'Reactivate account access?' : 'Suspend account access?'}
      description={suspended
        ? 'This user will regain access to this organization and its workspaces.'
        : 'This user will lose access to this organization and its workspaces. Their access to other organizations will not change.'}
      confirmLabel={suspended ? 'Reactivate access' : 'Suspend access'}
      tone={suspended ? 'primary' : 'danger'}
      busy={busy}
    />
  </>
}

function EmployeesPage() {
  const { current } = useOrganization()
  const isOwner = current?.role_slug === 'owner'
  const { rows, loading, error, load } = useCollection('/v1/employees/')
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('')
  const [createOpen, setCreateOpen] = useState(false)
  const [selected, setSelected] = useState(null)
  const [editing, setEditing] = useState(null)
  const [refreshing, setRefreshing] = useState(false)

  const statusOptions = useMemo(
    () => uniqueValues(rows.map((row) => row.employment_status)).map((value) => ({ value, label: humanize(value) })),
    [rows],
  )
  const filtered = useMemo(
    () => rows.filter((row) => (!status || row.employment_status === status) && matchesQuery(row, query)),
    [rows, status, query],
  )

  const refresh = async () => {
    setRefreshing(true)
    await load({ silent: true })
    setRefreshing(false)
  }

  const columns = [
    {
      key: 'employee',
      label: 'Employee',
      render: (row) => (
        <div className="flex items-center gap-3">
          <Avatar name={displayName(row)} />
          <div className="min-w-0">
            <div className="font-medium text-heading">{displayName(row)}</div>
            <div className="max-w-[220px] truncate text-xs text-muted">{row.work_email || row.user_email || row.email || '—'}</div>
          </div>
        </div>
      ),
    },
    { key: 'employee_id', label: 'ID', render: (row) => <span className="font-mono text-xs text-muted">{row.employee_id || '—'}</span> },
    { key: 'job_title', label: 'Job title', render: (row) => <span className="text-heading">{row.job_title || '—'}</span> },
    { key: 'department_name', label: 'Department', render: (row) => row.department_name || <span className="text-muted">Unassigned</span> },
    { key: 'employment_status', label: 'Status', render: (row) => <StatusBadge status={row.membership_status === 'suspended' ? 'suspended' : row.employment_status} /> },
    {
      key: 'actions',
      label: 'Actions',
      className: 'text-right',
      cellClassName: 'text-right',
      render: (row) => (
        <div className="flex justify-end gap-2">
          {isOwner && ['active', 'suspended'].includes(row.membership_status) ? <OrganizationAccountAccessButton userId={row.user_id} membershipStatus={row.membership_status} onSaved={() => load({ silent: true })} /> : null}
          {isOwner && row.temporary_password_pending ? <ResendTemporaryPasswordButton userId={row.user_id} onSent={() => load({ silent: true })} /> : null}
          <Button size="sm" variant="secondary" icon={Pencil} onClick={(event) => { event.stopPropagation(); setEditing(row) }}>Edit</Button>
          <Button size="sm" variant="soft" icon={Eye} onClick={(event) => { event.stopPropagation(); setSelected(row) }}>View</Button>
        </div>
      ),
    },
  ]

  const renderCard = (row) => (
    <article className="surface p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Avatar name={displayName(row)} />
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold text-heading">{displayName(row)}</div>
            <div className="truncate text-xs text-muted">{row.work_email || row.user_email || row.email || '—'}</div>
            <div className="truncate text-xs text-muted">{row.job_title || 'Employee'}</div>
          </div>
        </div>
        <StatusBadge status={row.membership_status === 'suspended' ? 'suspended' : row.employment_status} />
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-3 text-xs">
        <div>
          <dt className="text-muted">Department</dt>
          <dd className="mt-0.5 font-medium text-heading">{row.department_name || 'Unassigned'}</dd>
        </div>
        <div>
          <dt className="text-muted">Employee ID</dt>
          <dd className="mt-0.5 font-mono font-medium text-heading">{row.employee_id || '—'}</dd>
        </div>
      </dl>
      <div className="mt-4 flex justify-end border-t border-border pt-3">
        {isOwner && row.temporary_password_pending ? <ResendTemporaryPasswordButton userId={row.user_id} onSent={() => load({ silent: true })} /> : null}
        {isOwner && ['active', 'suspended'].includes(row.membership_status) ? <OrganizationAccountAccessButton userId={row.user_id} membershipStatus={row.membership_status} onSaved={() => load({ silent: true })} /> : null}
        <Button size="sm" variant="soft" icon={Eye} onClick={() => setSelected(row)}>
          View details
        </Button>
      </div>
    </article>
  )

  return (
    <div className="page-shell">
      <PageHeader
        eyebrow="People"
        title="Employees"
        description="Manage employee profiles, roles, and employment status across the organization."
        actions={
          <Button icon={UserPlus} onClick={() => setCreateOpen(true)}>
            Add employee
          </Button>
        }
      />
      <CollectionToolbar
        query={query}
        onQueryChange={setQuery}
        placeholder="Search employees…"
        status={status}
        onStatusChange={setStatus}
        statusOptions={statusOptions}
        count={filtered.length}
        total={rows.length}
        onRefresh={refresh}
        refreshing={refreshing}
      />
      <CollectionView
        loading={loading}
        error={error}
        onRetry={() => load()}
        rows={filtered}
        columns={columns}
        renderCard={renderCard}
        onRowClick={setSelected}
        empty={{
          icon: Users,
          title: rows.length ? 'No matching employees' : 'No employees yet',
          description: rows.length
            ? 'Try a different search term or clear the status filter.'
            : 'Add your first employee profile to start tracking people and reporting lines.',
          action: rows.length ? (
            <Button
              variant="secondary"
              onClick={() => {
                setQuery('')
                setStatus('')
              }}
            >
              Clear filters
            </Button>
          ) : (
            <Button icon={UserPlus} onClick={() => setCreateOpen(true)}>
              Add employee
            </Button>
          ),
        }}
      />
      {createOpen ? (
        <EmployeeFormModal
          onClose={() => setCreateOpen(false)}
          onCreated={() => {
            setCreateOpen(false)
            load({ silent: true })
          }}
        />
      ) : null}
      {selected ? <EmployeeViewModal key={selected.id} employee={selected} onClose={() => setSelected(null)} onEdit={(employee) => { setSelected(null); setEditing(employee) }} /> : null}
      {editing ? <EmployeeEditModal key={editing.id} employee={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load({ silent: true }) }} /> : null}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Clients                                                              */
/* ------------------------------------------------------------------ */

function ClientViewModal({ client, onClose, onEdit }) {
  const projects = Array.isArray(client.projects) ? client.projects : []
  const email = client.email || ''

  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText(email)
      toast.success('Email copied to clipboard.')
    } catch {
      toast.error('Could not copy the email address.')
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="Client details"
      description={client.name ? `Client account · ${client.name}` : 'Client account'}
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
          <Button icon={Pencil} onClick={() => onEdit(client)}>
            Edit client
          </Button>
          {email ? (
            <Button icon={Copy} onClick={copyEmail}>
              Copy email
            </Button>
          ) : null}
        </>
      }
    >
      <div className="flex items-start gap-4">
        <Avatar name={displayName(client)} src={client.avatar} size="xl" />
        <div className="min-w-0 flex-1">
          <h2 className="text-xl font-semibold tracking-tight text-heading">{displayName(client)}</h2>
          <p className="mt-0.5 truncate text-sm text-muted">{email || 'No email address'}</p>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            <StatusBadge status={client.status} />
            {client.account_status ? <Badge tone="slate">{humanize(client.account_status)}</Badge> : null}
            <Badge tone="indigo">
              {projects.length} shared {projects.length === 1 ? 'project' : 'projects'}
            </Badge>
          </div>
        </div>
      </div>

      <DetailSection title="Client details">
        <DetailList
          items={[
            ['Email', email],
            ['Phone', client.phone_number],
            ['Account status', humanize(client.account_status)],
            ['Membership status', humanize(client.status)],
            ['Joined', formatDate(client.joined_at || client.created_at)],
            ['Last sign-in', formatDateTime(client.last_login)],
            ['Shared projects', String(projects.length)],
          ]}
        />
      </DetailSection>

      <DetailSection title="Project access">
        {projects.length ? (
          <div className="space-y-3">
            {projects.map((project) => (
              <div key={project.id || project.project_id} className="rounded-xl border border-border p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-heading">{project.project_name}</span>
                  <StatusBadge status={project.project_status} />
                </div>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {project.can_view_details ? <Badge tone="indigo">View details</Badge> : null}
                  {project.can_view_progress ? <Badge tone="blue">View progress</Badge> : null}
                  {project.can_comment ? <Badge tone="green">Comment</Badge> : null}
                  {project.can_upload ? <Badge tone="amber">Upload files</Badge> : null}
                  {!project.can_view_details && !project.can_view_progress && !project.can_comment && !project.can_upload ? (
                    <Badge tone="slate">No extra access</Badge>
                  ) : null}
                </div>
                <p className="mt-2.5 text-xs text-muted">
                  Shared tasks: {project.shared_task_count ?? 0} · Milestones: {project.shared_milestone_count ?? 0} ·
                  Documents: {project.shared_document_count ?? 0}
                </p>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted">No projects are shared with this client yet.</p>
        )}
      </DetailSection>

      <p className="mt-6 flex items-start gap-2 text-xs leading-5 text-muted">
        <ShieldCheck size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
        Clients only see projects and resources explicitly shared with their account.
      </p>
    </Modal>
  )
}

function ClientEditModal({ client, onClose, onSaved }) {
  const [form, setForm] = useState({
    first_name: client.first_name || '',
    last_name: client.last_name || '',
    phone_number: client.phone_number || '',
    status: client.status || 'active',
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const set = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }))

  const submit = async (event) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const { data } = await api.patch(`/v1/clients/${client.id}/`, form)
      toast.success('Client account updated.')
      onSaved(unwrap(data))
    } catch (err) {
      setError(errorMessage(err, 'Could not update this client account.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal open onClose={busy ? undefined : onClose} title="Edit client account" description={client.email || 'Update the client details and access status.'} size="md">
      <ErrorAlert message={error} onDismiss={() => setError('')} />
      <form onSubmit={submit}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="First name"><input className="input" value={form.first_name} onChange={set('first_name')} /></Field>
          <Field label="Last name"><input className="input" value={form.last_name} onChange={set('last_name')} /></Field>
          <Field label="Phone"><input className="input" value={form.phone_number} onChange={set('phone_number')} /></Field>
          <Field label="Membership status">
            <select className="select" value={form.status} onChange={set('status')}>
              <option value="active">Active</option><option value="suspended">Suspended</option>
            </select>
          </Field>
        </div>
        <FormActions onCancel={onClose} busy={busy} submitLabel="Save changes" />
      </form>
    </Modal>
  )
}

function ClientsPage() {
  const { current } = useOrganization()
  const isOwner = current?.role_slug === 'owner'
  const { rows, loading, error, load } = useCollection('/v1/clients/')
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('')
  const [createOpen, setCreateOpen] = useState(false)
  const [selected, setSelected] = useState(null)
  const [editing, setEditing] = useState(null)
  const [refreshing, setRefreshing] = useState(false)

  const statusOptions = useMemo(
    () => uniqueValues(rows.map((row) => row.status)).map((value) => ({ value, label: humanize(value) })),
    [rows],
  )
  const filtered = useMemo(
    () => rows.filter((row) => (!status || row.status === status) && matchesQuery(row, query)),
    [rows, status, query],
  )
  const refresh = async () => {
    setRefreshing(true)
    await load({ silent: true })
    setRefreshing(false)
  }

  const columns = [
    {
      key: 'client',
      label: 'Client',
      render: (row) => (
        <div className="flex items-center gap-3">
          <Avatar name={displayName(row)} src={row.avatar} />
          <div className="min-w-0">
            <div className="font-medium text-heading">{displayName(row)}</div>
            <div className="max-w-[240px] truncate text-xs text-muted">{row.email || '—'}</div>
          </div>
        </div>
      ),
    },
    { key: 'phone_number', label: 'Phone', render: (row) => row.phone_number || <span className="text-muted">—</span> },
    { key: 'status', label: 'Status', render: (row) => <StatusBadge status={row.status} /> },
    {
      key: 'project_count',
      label: 'Shared projects',
      render: (row) => (
        <span className="text-heading">
          {row.project_count ?? (Array.isArray(row.projects) ? row.projects.length : 0)}
        </span>
      ),
    },
    {
      key: 'joined_at',
      label: 'Joined',
      render: (row) => <span className="text-muted">{formatDate(row.joined_at || row.created_at)}</span>,
    },
    {
      key: 'actions',
      label: 'Actions',
      className: 'text-right',
      cellClassName: 'text-right',
      render: (row) => (
        <div className="flex justify-end gap-2">
          {isOwner && ['active', 'suspended'].includes(row.status) ? <OrganizationAccountAccessButton userId={row.user_id} membershipStatus={row.status} onSaved={() => load({ silent: true })} /> : null}
          {isOwner && row.temporary_password_pending ? <ResendTemporaryPasswordButton userId={row.user_id} onSent={() => load({ silent: true })} /> : null}
          <Button size="sm" variant="secondary" icon={Pencil} onClick={(event) => { event.stopPropagation(); setEditing(row) }}>Edit</Button>
          <Button size="sm" variant="soft" icon={Eye} onClick={(event) => { event.stopPropagation(); setSelected(row) }}>View</Button>
        </div>
      ),
    },
  ]

  const renderCard = (row) => (
    <article className="surface p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Avatar name={displayName(row)} src={row.avatar} />
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold text-heading">{displayName(row)}</div>
            <div className="truncate text-xs text-muted">{row.email || '—'}</div>
          </div>
        </div>
        <StatusBadge status={row.status} />
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-3 text-xs">
        <div>
          <dt className="text-muted">Phone</dt>
          <dd className="mt-0.5 font-medium text-heading">{row.phone_number || '—'}</dd>
        </div>
        <div>
          <dt className="text-muted">Shared projects</dt>
          <dd className="mt-0.5 font-medium text-heading">
            {row.project_count ?? (Array.isArray(row.projects) ? row.projects.length : 0)}
          </dd>
        </div>
        <div>
          <dt className="text-muted">Joined</dt>
          <dd className="mt-0.5 font-medium text-heading">{formatDate(row.joined_at || row.created_at)}</dd>
        </div>
      </dl>
      <div className="mt-4 flex justify-end border-t border-border pt-3">
        {isOwner && row.temporary_password_pending ? <ResendTemporaryPasswordButton userId={row.user_id} onSent={() => load({ silent: true })} /> : null}
        {isOwner && ['active', 'suspended'].includes(row.status) ? <OrganizationAccountAccessButton userId={row.user_id} membershipStatus={row.status} onSaved={() => load({ silent: true })} /> : null}
        <Button size="sm" variant="soft" icon={Eye} onClick={() => setSelected(row)}>
          View details
        </Button>
      </div>
    </article>
  )

  return (
    <div className="page-shell">
      <PageHeader
        eyebrow="People"
        title="Clients"
        description="View client accounts and the projects your organization has shared with them."
        actions={
          <Button icon={UserPlus} onClick={() => setCreateOpen(true)}>
            Add client
          </Button>
        }
      />
      <CollectionToolbar
        query={query}
        onQueryChange={setQuery}
        placeholder="Search clients…"
        status={status}
        onStatusChange={setStatus}
        statusOptions={statusOptions}
        count={filtered.length}
        total={rows.length}
        onRefresh={refresh}
        refreshing={refreshing}
      />
      <CollectionView
        loading={loading}
        error={error}
        onRetry={() => load()}
        rows={filtered}
        columns={columns}
        renderCard={renderCard}
        onRowClick={setSelected}
        empty={{
          icon: UserCheck,
          title: rows.length ? 'No matching clients' : 'No client accounts yet',
          description: rows.length
            ? 'Try a different search term or clear the status filter.'
            : 'Create a client account to share projects and updates with external collaborators.',
          action: rows.length ? (
            <Button
              variant="secondary"
              onClick={() => {
                setQuery('')
                setStatus('')
              }}
            >
              Clear filters
            </Button>
          ) : (
            <Button icon={UserPlus} onClick={() => setCreateOpen(true)}>
              Add client
            </Button>
          ),
        }}
      />
      {createOpen ? (
        <EmployeeFormModal
          initialAccountType="client"
          onClose={() => setCreateOpen(false)}
          onCreated={() => {
            setCreateOpen(false)
            load({ silent: true })
          }}
        />
      ) : null}
      {selected ? <ClientViewModal key={selected.id} client={selected} onClose={() => setSelected(null)} onEdit={(item) => { setSelected(null); setEditing(item) }} /> : null}
      {editing ? <ClientEditModal key={editing.id} client={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load({ silent: true }) }} /> : null}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Departments                                                         */
/* ------------------------------------------------------------------ */

function DepartmentFormModal({ onClose, onCreated, department = null }) {
  const [departments, setDepartments] = useState([])
  const [employees, setEmployees] = useState([])
  const [form, setForm] = useState({
    name: department?.name || '', code: department?.code || '', description: department?.description || '',
    location: department?.location || '', parent_department: department?.parent_department || '', department_head: department?.department_head || '',
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [codeEdited, setCodeEdited] = useState(false)

  useEffect(() => {
    let live = true
    Promise.allSettled([api.get('/v1/departments/'), fetchAllEmployees()]).then(([deptResult, empResult]) => {
      if (!live) return
      if (deptResult.status === 'fulfilled') setDepartments(getList(deptResult.value.data))
      if (empResult.status === 'fulfilled') setEmployees(empResult.value)
    })
    return () => {
      live = false
    }
  }, [])

  const set = (key) => (event) => {
    const value = event.target.value
    setForm((current) => ({
      ...current,
      [key]: value,
      ...(key === 'name' && !codeEdited ? { code: value.replace(/[^a-z0-9]/gi, '').slice(0, 4).toUpperCase() } : {}),
    }))
  }

  const submit = async (event) => {
    event.preventDefault()
    setError('')
    if (!form.name.trim() || !form.code.trim()) {
      setError('Department name and code are required.')
      return
    }
    setBusy(true)
    try {
      const payload = compact({ ...form, name: form.name.trim(), code: form.code.trim().toUpperCase(), description: form.description.trim(), location: form.location.trim() })
      if (department) await api.patch(`/v1/departments/${department.id}/`, payload)
      else await api.post('/v1/departments/', payload)
      toast.success(department ? 'Department updated.' : 'Department created.')
      onCreated()
    } catch (err) {
      setError(errorMessage(err, 'Could not create this department.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal open onClose={busy ? undefined : onClose} title={department ? 'Edit department' : 'New department'} description="Group your teams and employees into a clear organizational structure." size="lg">
      <ErrorAlert message={error} onDismiss={() => setError('')} />
      <form onSubmit={submit} noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Department name" htmlFor="dept-name" required>
            <input id="dept-name" className="input" placeholder="Engineering" value={form.name} onChange={set('name')} />
          </Field>
          <Field label="Code" htmlFor="dept-code" required hint="Short unique identifier, e.g. ENG.">
            <input id="dept-code" className="input font-mono uppercase" placeholder="ENG" value={form.code} onChange={(event) => { setCodeEdited(true); setForm((current) => ({ ...current, code: event.target.value.toUpperCase() })) }} maxLength={24} />
          </Field>
          <Field label="Department head" htmlFor="dept-head">
            <select id="dept-head" className="select" value={form.department_head} onChange={set('department_head')}>
              <option value="">Not assigned</option>
              {employees.map((item) => (
                <option key={item.id} value={item.id}>
                  {displayName(item)} — {item.job_title || 'Employee'}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Parent department" htmlFor="dept-parent">
            <select id="dept-parent" className="select" value={form.parent_department} onChange={set('parent_department')}>
              <option value="">None (top level)</option>
              {departments.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Location" htmlFor="dept-location" className="sm:col-span-2">
            <input id="dept-location" className="input" placeholder="e.g. London HQ" value={form.location} onChange={set('location')} />
          </Field>
          <Field label="Description" htmlFor="dept-desc" className="sm:col-span-2">
            <textarea id="dept-desc" className="textarea" rows={3} placeholder="What does this department own?" value={form.description} onChange={set('description')} />
          </Field>
        </div>
        <FormActions onCancel={onClose} busy={busy} submitLabel={department ? 'Save changes' : 'Create department'} />
      </form>
    </Modal>
  )
}

function DepartmentViewModal({ department, onClose, onEdit }) {
  const [employees, setEmployees] = useState([])
  const [teams, setTeams] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let live = true
    Promise.all([api.get(`/v1/departments/${department.id}/employees/`), api.get(`/v1/departments/${department.id}/teams/`)])
      .then(([employeeResult, teamResult]) => {
        if (!live) return
        setEmployees(getList(employeeResult.data))
        setTeams(getList(teamResult.data))
      })
      .catch((err) => {
        if (live) setError(errorMessage(err, 'Could not load department details.'))
      })
      .finally(() => {
        if (live) setLoading(false)
      })
    return () => {
      live = false
    }
  }, [department.id])

  return (
    <Modal
      open
      onClose={onClose}
      title="Department details"
      description={department.code ? `Code · ${department.code}` : undefined}
      size="lg"
      footer={
        <><Button variant="secondary" onClick={onClose}>Close</Button><Button icon={Pencil} onClick={() => onEdit(department)}>Edit department</Button></>
      }
    >
      <div className="flex items-start gap-4">
        <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-indigo-50 text-primary dark:bg-indigo-500/15 dark:text-indigo-300">
          <Building2 size={22} aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-xl font-semibold tracking-tight text-heading">{department.name}</h2>
          <p className="mt-1 text-sm leading-6 text-muted">{department.description || 'No description provided for this department.'}</p>
          <div className="mt-2.5">
            <StatusBadge status={department.status || 'active'} />
          </div>
        </div>
      </div>

      <DetailSection title="Overview">
        <DetailList
          items={[
            ['Department head', department.head_name],
            ['Parent department', department.parent_name],
            ['Location', department.location],
            ['Employees', String(department.employee_count ?? employees.length ?? 0)],
          ]}
        />
      </DetailSection>

      {error ? (
        <div className="mt-5">
          <ErrorAlert message={error} className="!mb-0" />
        </div>
      ) : null}

      {loading ? (
        <DetailLoader />
      ) : (
        <>
          <DetailSection title={`Teams (${teams.length})`}>
            {teams.length ? (
              <ul className="space-y-2">
                {teams.map((team) => (
                  <li key={team.id} className="flex items-center gap-3 rounded-lg border border-border bg-surface-2/60 px-3 py-2.5">
                    <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: team.color || '#4f46e5' }} aria-hidden="true" />
                    <span className="min-w-0 flex-1 truncate text-sm font-medium text-heading">{team.name}</span>
                    <span className="text-xs tabular-nums text-muted">{team.member_count ?? 0} members</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted">No teams have been assigned to this department yet.</p>
            )}
          </DetailSection>

          <DetailSection title={`People (${employees.length})`}>
            {employees.length ? (
              <ul className="divide-y divide-border">
                {employees.map((person) => (
                  <li key={person.id} className="flex items-center gap-3 py-2.5">
                    <Avatar name={displayName(person)} size="sm" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-medium text-heading">{displayName(person)}</div>
                      <div className="truncate text-xs text-muted">{person.job_title || 'Employee'}</div>
                    </div>
                    <StatusBadge status={person.employment_status} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted">No employees are assigned to this department yet.</p>
            )}
          </DetailSection>
        </>
      )}
    </Modal>
  )
}

function DepartmentsPage() {
  const { rows, loading, error, load } = useCollection('/v1/departments/')
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('')
  const [createOpen, setCreateOpen] = useState(false)
  const [selected, setSelected] = useState(null)
  const [editing, setEditing] = useState(null)
  const [refreshing, setRefreshing] = useState(false)

  const statusOptions = useMemo(() => uniqueValues(rows.map((row) => row.status)).map((value) => ({ value, label: humanize(value) })), [rows])
  const filtered = useMemo(
    () => rows.filter((row) => (!status || row.status === status) && matchesQuery(row, query)),
    [rows, status, query],
  )
  const refresh = async () => {
    setRefreshing(true)
    await load({ silent: true })
    setRefreshing(false)
  }

  const columns = [
    {
      key: 'name',
      label: 'Department',
      render: (row) => (
        <div className="min-w-0">
          <div className="font-medium text-heading">{row.name}</div>
          {row.description ? <div className="max-w-[280px] truncate text-xs text-muted">{row.description}</div> : null}
        </div>
      ),
    },
    { key: 'code', label: 'Code', render: (row) => (row.code ? <span className="rounded-md bg-surface-2 px-2 py-1 font-mono text-xs text-body">{row.code}</span> : '—') },
    { key: 'head_name', label: 'Head', render: (row) => row.head_name || <span className="text-muted">Unassigned</span> },
    { key: 'location', label: 'Location', render: (row) => row.location || <span className="text-muted">—</span> },
    {
      key: 'employee_count',
      label: 'Employees',
      render: (row) => <span className="font-semibold tabular-nums text-heading">{row.employee_count ?? 0}</span>,
    },
    { key: 'status', label: 'Status', render: (row) => <StatusBadge status={row.status || 'active'} /> },
    {
      key: 'actions',
      label: 'Actions',
      className: 'text-right',
      cellClassName: 'text-right',
      render: (row) => (
        <div className="flex justify-end gap-2">
          <Button size="sm" variant="secondary" icon={Pencil} onClick={(event) => { event.stopPropagation(); setEditing(row) }}>Edit</Button>
          <Button size="sm" variant="soft" icon={Eye} onClick={(event) => { event.stopPropagation(); setSelected(row) }}>View</Button>
        </div>
      ),
    },
  ]

  const renderCard = (row) => (
    <article className="surface p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold text-heading">{row.name}</div>
          <div className="mt-0.5 text-xs text-muted">{row.code || 'No code'}</div>
        </div>
        <StatusBadge status={row.status || 'active'} />
      </div>
      {row.description ? <p className="mt-2 line-clamp-2 text-sm leading-6 text-muted">{row.description}</p> : null}
      <dl className="mt-4 grid grid-cols-3 gap-3 text-xs">
        <div>
          <dt className="text-muted">Head</dt>
          <dd className="mt-0.5 truncate font-medium text-heading">{row.head_name || 'Unassigned'}</dd>
        </div>
        <div>
          <dt className="text-muted">Location</dt>
          <dd className="mt-0.5 truncate font-medium text-heading">{row.location || '—'}</dd>
        </div>
        <div>
          <dt className="text-muted">Employees</dt>
          <dd className="mt-0.5 font-semibold tabular-nums text-heading">{row.employee_count ?? 0}</dd>
        </div>
      </dl>
      <div className="mt-4 flex justify-end border-t border-border pt-3">
        <Button size="sm" variant="soft" icon={Eye} onClick={() => setSelected(row)}>
          View details
        </Button>
      </div>
    </article>
  )

  return (
    <div className="page-shell">
      <PageHeader
        eyebrow="People"
        title="Departments"
        description="Structure teams and reporting lines with departments, heads, and locations."
        actions={
          <Button icon={Plus} onClick={() => setCreateOpen(true)}>
            New department
          </Button>
        }
      />
      <CollectionToolbar
        query={query}
        onQueryChange={setQuery}
        placeholder="Search departments…"
        status={status}
        onStatusChange={setStatus}
        statusOptions={statusOptions}
        count={filtered.length}
        total={rows.length}
        onRefresh={refresh}
        refreshing={refreshing}
      />
      <CollectionView
        loading={loading}
        error={error}
        onRetry={() => load()}
        rows={filtered}
        columns={columns}
        renderCard={renderCard}
        onRowClick={setSelected}
        empty={{
          icon: Building2,
          title: rows.length ? 'No matching departments' : 'No departments yet',
          description: rows.length ? 'Try a different search term or clear the filters.' : 'Create departments to organize teams, employees, and reporting lines.',
          action: rows.length ? (
            <Button
              variant="secondary"
              onClick={() => {
                setQuery('')
                setStatus('')
              }}
            >
              Clear filters
            </Button>
          ) : (
            <Button icon={Plus} onClick={() => setCreateOpen(true)}>
              New department
            </Button>
          ),
        }}
      />
      {createOpen ? (
        <DepartmentFormModal
          onClose={() => setCreateOpen(false)}
          onCreated={() => {
            setCreateOpen(false)
            load({ silent: true })
          }}
        />
      ) : null}
      {selected ? <DepartmentViewModal key={selected.id} department={selected} onClose={() => setSelected(null)} onEdit={(item) => { setSelected(null); setEditing(item) }} /> : null}
      {editing ? <DepartmentFormModal key={editing.id} department={editing} onClose={() => setEditing(null)} onCreated={() => { setEditing(null); load({ silent: true }) }} /> : null}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Teams                                                               */
/* ------------------------------------------------------------------ */

function TeamFormModal({ onClose, onCreated, team = null }) {
  const [departments, setDepartments] = useState([])
  const [employees, setEmployees] = useState([])
  const [form, setForm] = useState({
    name: team?.name || '', code: team?.code || '', description: team?.description || '', department: team?.department || '',
    team_leader: team?.team_leader || '', assistant_leader: team?.assistant_leader || '', color: team?.color || '#4f46e5',
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [codeEdited, setCodeEdited] = useState(false)
  const [selectedEmployeeIds, setSelectedEmployeeIds] = useState([])
  const [memberSearch, setMemberSearch] = useState('')
  const selectableEmployees = employees.filter((employee) => employee.membership_status === 'active'
    && ['active', 'on_probation'].includes(employee.employment_status))

  useEffect(() => {
    let live = true
    Promise.allSettled([api.get('/v1/departments/'), fetchAllEmployees()]).then(([deptResult, empResult]) => {
      if (!live) return
      if (deptResult.status === 'fulfilled') setDepartments(getList(deptResult.value.data))
      if (empResult.status === 'fulfilled') setEmployees(empResult.value)
    })
    return () => {
      live = false
    }
  }, [])

  const set = (key) => (event) => {
    const value = event.target.value
    setForm((current) => ({
      ...current,
      [key]: value,
      ...(key === 'name' && !codeEdited ? { code: value.replace(/[^a-z0-9]/gi, '').slice(0, 4).toUpperCase() } : {}),
    }))
  }

  const submit = async (event) => {
    event.preventDefault()
    setError('')
    if (!form.name.trim() || !form.code.trim()) {
      setError('Team name and code are required.')
      return
    }
    setBusy(true)
    try {
      const payload = compact({ ...form, name: form.name.trim(), code: form.code.trim().toUpperCase(), description: form.description.trim() })
      if (!team) payload.employee_ids = selectedEmployeeIds
      if (team) await api.patch(`/v1/teams/${team.id}/`, payload)
      else await api.post('/v1/teams/', payload)
      toast.success(team ? 'Team updated.' : 'Team created.')
      onCreated()
    } catch (err) {
      setError(errorMessage(err, 'Could not create this team.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal open onClose={busy ? undefined : onClose} title={team ? 'Edit team' : 'New team'} description="Bring people together around a shared mission, leader, and department." size="lg">
      <ErrorAlert message={error} onDismiss={() => setError('')} />
      <form onSubmit={submit} noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Team name" htmlFor="team-name" required>
            <input id="team-name" className="input" placeholder="Platform Engineering" value={form.name} onChange={set('name')} />
          </Field>
          <Field label="Team code" htmlFor="team-code" required hint="Short unique identifier, e.g. PLAT.">
            <input id="team-code" className="input font-mono uppercase" placeholder="PLAT" value={form.code} onChange={(event) => { setCodeEdited(true); setForm((current) => ({ ...current, code: event.target.value.toUpperCase() })) }} maxLength={24} />
          </Field>
          <Field label="Department" htmlFor="team-dept">
            <select id="team-dept" className="select" value={form.department} onChange={set('department')}>
              <option value="">No department</option>
              {departments.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Team colour" htmlFor="team-color" hint="Used to identify the team across the workspace.">
            <div className="flex items-center gap-2">
              <input
                id="team-color"
                type="color"
                aria-label="Pick team colour"
                value={/^#[0-9a-f]{6}$/i.test(form.color) ? form.color : '#4f46e5'}
                onChange={set('color')}
                className="h-10 w-14 shrink-0 cursor-pointer rounded-lg border border-border bg-surface p-1"
              />
              <input className="input font-mono uppercase" value={form.color} onChange={set('color')} maxLength={7} aria-label="Team colour hex value" />
            </div>
          </Field>
          <Field label="Team leader" htmlFor="team-leader">
            <select id="team-leader" className="select" value={form.team_leader} onChange={set('team_leader')}>
              <option value="">Not assigned</option>
              {selectableEmployees.map((item) => (
                <option key={item.id} value={item.id}>
                  {displayName(item)} — {item.job_title || 'Employee'}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Assistant leader" htmlFor="team-assistant">
            <select id="team-assistant" className="select" value={form.assistant_leader} onChange={set('assistant_leader')}>
              <option value="">Not assigned</option>
              {selectableEmployees.map((item) => (
                <option key={item.id} value={item.id}>
                  {displayName(item)} — {item.job_title || 'Employee'}
                </option>
              ))}
            </select>
          </Field>
          {!team ? (
            <Field label="Other team members" hint={`${selectedEmployeeIds.length} selected. Leaders are added automatically.`} className="sm:col-span-2">
              <input className="input mb-2" value={memberSearch} onChange={(event) => setMemberSearch(event.target.value)} placeholder="Search employees to add" aria-label="Search employees to add to team" />
              <div className="max-h-48 overflow-y-auto rounded-lg border border-border bg-surface p-2">
                {selectableEmployees.filter((item) => String(item.id) !== String(form.team_leader) && String(item.id) !== String(form.assistant_leader) && matchesQuery(item, memberSearch)).length ? selectableEmployees
                  .filter((item) => String(item.id) !== String(form.team_leader) && String(item.id) !== String(form.assistant_leader) && matchesQuery(item, memberSearch))
                  .map((item) => (
                    <label key={item.id} className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-surface-2">
                      <input
                        type="checkbox"
                        checked={selectedEmployeeIds.includes(String(item.id))}
                        onChange={(event) => setSelectedEmployeeIds((ids) => event.target.checked
                          ? [...ids, String(item.id)]
                          : ids.filter((id) => id !== String(item.id)))}
                      />
                      <span className="min-w-0 flex-1 truncate text-heading">{displayName(item)}</span>
                      <span className="shrink-0 text-xs text-muted">{item.job_title || 'Employee'}</span>
                    </label>
                  ))
                  : <p className="px-2 py-3 text-sm text-muted">{selectableEmployees.length ? 'No employees match this search.' : 'No active employees available.'}</p>}
              </div>
            </Field>
          ) : null}
          <Field label="Description" htmlFor="team-desc" className="sm:col-span-2">
            <textarea id="team-desc" className="textarea" rows={3} placeholder="What does this team own?" value={form.description} onChange={set('description')} />
          </Field>
        </div>
        <FormActions onCancel={onClose} busy={busy} submitLabel={team ? 'Save changes' : 'Create team'} />
      </form>
    </Modal>
  )
}

function TeamViewModal({ team, onClose, onEdit, onMembersChanged }) {
  const { current } = useOrganization()
  const canManageMembers = current?.role_slug === 'owner'
  const [members, setMembers] = useState([])
  const [employees, setEmployees] = useState([])
  const [teamTasks, setTeamTasks] = useState([])
  const [selectedEmployeeIds, setSelectedEmployeeIds] = useState([])
  const [loading, setLoading] = useState(true)
  const [adding, setAdding] = useState(false)
  const [error, setError] = useState('')
  const [memberSearch, setMemberSearch] = useState('')

  useEffect(() => {
    let live = true
    Promise.allSettled([
      api.get(`/v1/teams/${team.id}/members/`),
      canManageMembers ? fetchAllEmployees() : Promise.resolve(null),
      api.get('/v1/tasks/', { params: { team: team.id, page_size: 100 } }),
    ]).then(([membersResult, employeesResult, tasksResult]) => {
      if (!live) return
      if (membersResult.status === 'fulfilled') setMembers(getList(membersResult.value.data))
      else setError(errorMessage(membersResult.reason, 'Could not load team members.'))
      if (employeesResult.status === 'fulfilled' && employeesResult.value) setEmployees(employeesResult.value)
      if (tasksResult?.status === 'fulfilled') setTeamTasks(getList(tasksResult.value.data))
    }).finally(() => {
      if (live) setLoading(false)
    })
    return () => {
      live = false
    }
  }, [team.id, canManageMembers])

  const currentMemberIds = new Set(members.map((member) => String(member.employee)))
  const availableEmployees = employees.filter((employee) => employee.membership_status === 'active'
    && ['active', 'on_probation'].includes(employee.employment_status)
    && !currentMemberIds.has(String(employee.id)))
  const visibleEmployees = availableEmployees.filter((employee) => matchesQuery(employee, memberSearch))

  const addSelectedMembers = async () => {
    const employeeIds = selectedEmployeeIds.filter((id) => !currentMemberIds.has(String(id)))
    if (!employeeIds.length) return
    setAdding(true)
    setError('')
    try {
      await api.post(`/v1/teams/${team.id}/members/`, { employee_ids: employeeIds })
      const { data } = await api.get(`/v1/teams/${team.id}/members/`)
      setMembers(getList(data))
      setSelectedEmployeeIds([])
      onMembersChanged?.()
      toast.success(`Added ${employeeIds.length} ${employeeIds.length === 1 ? 'employee' : 'employees'} to the team.`)
    } catch (err) {
      setError(errorMessage(err, 'Could not add employees to this team.'))
    } finally {
      setAdding(false)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="Team details"
      description={team.code ? `Code · ${team.code}` : undefined}
      size="lg"
      footer={
        <><Button variant="secondary" onClick={onClose}>Close</Button><Button icon={Pencil} onClick={() => onEdit(team)}>Edit team</Button></>
      }
    >
      <div className="flex items-start gap-4">
        <span className="grid size-12 shrink-0 place-items-center rounded-xl text-white" style={{ backgroundColor: team.color || '#4f46e5' }}>
          <UsersRound size={22} aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-xl font-semibold tracking-tight text-heading">{team.name}</h2>
          <p className="mt-1 text-sm leading-6 text-muted">{team.description || 'No description provided for this team.'}</p>
          <div className="mt-2.5">
            <StatusBadge status={team.status || 'active'} />
          </div>
        </div>
      </div>

      <DetailSection title="Overview">
        <DetailList
          items={[
            ['Department', team.department_name],
            ['Team leader', team.leader_name],
            ['Assistant leader', team.assistant_leader_name],
            ['Members', String(members.length)],
          ]}
        />
      </DetailSection>

      {error ? (
        <div className="mt-5">
          <ErrorAlert message={error} className="!mb-0" />
        </div>
      ) : null}

      <DetailSection title={`Assigned tasks (${teamTasks.length})`}>
        {loading ? <DetailLoader /> : teamTasks.length ? (
          <ul className="divide-y divide-border">
            {teamTasks.map((task) => (
              <li key={task.id} className="flex items-start gap-3 py-3">
                <span className="mt-1 grid size-7 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary"><CheckCircle2 size={14} aria-hidden="true" /></span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium text-heading">{task.title}</div>
                  <div className="mt-0.5 text-xs text-muted">
                    {task.task_code ? `${task.task_code} · ` : ''}{task.status_name || 'Open'}{task.due_date ? ` · Due ${formatDate(task.due_date)}` : ''}
                  </div>
                  {task.assignees?.length ? <div className="mt-1 truncate text-xs text-muted">Assigned to {task.assignees.filter((person) => person.kind === 'assignee').map((person) => person.name).join(', ')}</div> : null}
                </div>
                <Badge tone="blue">{task.priority || 'normal'}</Badge>
              </li>
            ))}
          </ul>
        ) : <p className="text-sm text-muted">No tasks are assigned to this team yet.</p>}
      </DetailSection>

      <DetailSection title={`Members (${members.length})`}>
        {canManageMembers && !loading ? (
          <div className="mb-4 rounded-xl border border-border bg-surface-2/50 p-3">
            <Field label="Add employees" hint={`${selectedEmployeeIds.length} selected. You can add multiple employees at once.`}>
              <input className="input mb-2" value={memberSearch} onChange={(event) => setMemberSearch(event.target.value)} placeholder="Search employees" />
              {availableEmployees.length ? (
                <div className="max-h-48 overflow-y-auto rounded-lg border border-border bg-surface p-2">
                  {visibleEmployees.length ? visibleEmployees.map((employee) => (
                    <label key={employee.id} className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-surface-2">
                      <input
                        type="checkbox"
                        checked={selectedEmployeeIds.includes(String(employee.id))}
                        onChange={(event) => setSelectedEmployeeIds((ids) => event.target.checked
                          ? [...ids, String(employee.id)]
                          : ids.filter((id) => id !== String(employee.id)))}
                      />
                      <span className="min-w-0 flex-1 truncate text-heading">{displayName(employee)}</span>
                      <span className="shrink-0 text-xs text-muted">{employee.job_title || 'Employee'}</span>
                    </label>
                  )) : <p className="px-2 py-3 text-sm text-muted">No employees match this search.</p>}
                </div>
              ) : <p className="text-sm text-muted">All active employees are already members of this team.</p>}
            </Field>
            {selectedEmployeeIds.length ? (
              <div className="mt-3 flex justify-end">
                <Button size="sm" icon={UserPlus} loading={adding} disabled={adding} onClick={addSelectedMembers}>
                  Add {selectedEmployeeIds.length} {selectedEmployeeIds.length === 1 ? 'employee' : 'employees'}
                </Button>
              </div>
            ) : null}
          </div>
        ) : null}
        {loading ? (
          <DetailLoader />
        ) : members.length ? (
          <ul className="divide-y divide-border">
            {members.map((member) => (
              <li key={member.id} className="flex items-center gap-3 py-2.5">
                <Avatar name={member.employee_name || 'Member'} size="sm" />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium text-heading">{member.employee_name || 'Team member'}</div>
                  <div className="truncate text-xs text-muted">
                    {member.job_title || 'Employee'}
                    {member.employee_id ? ` · ${member.employee_id}` : ''}
                  </div>
                </div>
                <Badge tone="slate">{humanize(member.membership_role || 'member')}</Badge>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted">No members have been added to this team yet.</p>
        )}
      </DetailSection>
    </Modal>
  )
}

function TeamsPage() {
  const { rows, loading, error, load } = useCollection('/v1/teams/')
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('')
  const [createOpen, setCreateOpen] = useState(false)
  const [selected, setSelected] = useState(null)
  const [editing, setEditing] = useState(null)
  const [refreshing, setRefreshing] = useState(false)

  const statusOptions = useMemo(() => uniqueValues(rows.map((row) => row.status)).map((value) => ({ value, label: humanize(value) })), [rows])
  const filtered = useMemo(
    () => rows.filter((row) => (!status || row.status === status) && matchesQuery(row, query)),
    [rows, status, query],
  )

  const refresh = async () => {
    setRefreshing(true)
    await load({ silent: true })
    setRefreshing(false)
  }

  const columns = [
    {
      key: 'name',
      label: 'Team',
      render: (row) => (
        <div className="flex items-center gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg text-white" style={{ backgroundColor: row.color || '#4f46e5' }}>
            <UsersRound size={17} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <div className="font-medium text-heading">{row.name}</div>
            {row.description ? <div className="max-w-[260px] truncate text-xs text-muted">{row.description}</div> : null}
          </div>
        </div>
      ),
    },
    { key: 'code', label: 'Code', render: (row) => (row.code ? <span className="rounded-md bg-surface-2 px-2 py-1 font-mono text-xs text-body">{row.code}</span> : '—') },
    { key: 'department_name', label: 'Department', render: (row) => row.department_name || <span className="text-muted">—</span> },
    { key: 'leader_name', label: 'Leader', render: (row) => row.leader_name || <span className="text-muted">Unassigned</span> },
    { key: 'member_count', label: 'Members', render: (row) => <span className="font-semibold tabular-nums text-heading">{row.member_count ?? 0}</span> },
    { key: 'status', label: 'Status', render: (row) => <StatusBadge status={row.status || 'active'} /> },
    {
      key: 'actions',
      label: 'Actions',
      className: 'text-right',
      cellClassName: 'text-right',
      render: (row) => (
        <div className="flex justify-end gap-2">
          <Button size="sm" variant="secondary" icon={Pencil} onClick={(event) => { event.stopPropagation(); setEditing(row) }}>Edit</Button>
          <Button size="sm" variant="soft" icon={Eye} onClick={(event) => { event.stopPropagation(); setSelected(row) }}>View</Button>
        </div>
      ),
    },
  ]

  const renderCard = (row) => (
    <article className="surface p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-lg text-white" style={{ backgroundColor: row.color || '#4f46e5' }}>
            <UsersRound size={18} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold text-heading">{row.name}</div>
            <div className="truncate text-xs text-muted">{row.code || 'No code'}{row.department_name ? ` · ${row.department_name}` : ''}</div>
          </div>
        </div>
        <StatusBadge status={row.status || 'active'} />
      </div>
      {row.description ? <p className="mt-3 line-clamp-2 text-sm leading-6 text-muted">{row.description}</p> : null}
      <dl className="mt-4 grid grid-cols-2 gap-3 text-xs">
        <div>
          <dt className="text-muted">Team leader</dt>
          <dd className="mt-0.5 truncate font-medium text-heading">{row.leader_name || 'Unassigned'}</dd>
        </div>
        <div>
          <dt className="text-muted">Members</dt>
          <dd className="mt-0.5 font-semibold tabular-nums text-heading">{row.member_count ?? 0}</dd>
        </div>
      </dl>
      <div className="mt-4 flex justify-end border-t border-border pt-3">
        <Button size="sm" variant="soft" icon={Eye} onClick={() => setSelected(row)}>
          View details
        </Button>
      </div>
    </article>
  )

  return (
    <div className="page-shell">
      <PageHeader
        eyebrow="People"
        title="Teams"
        description="Organize cross-functional teams with leaders, members, and clear ownership."
        actions={
          <Button icon={Plus} onClick={() => setCreateOpen(true)}>
            New team
          </Button>
        }
      />
      <CollectionToolbar
        query={query}
        onQueryChange={setQuery}
        placeholder="Search teams…"
        status={status}
        onStatusChange={setStatus}
        statusOptions={statusOptions}
        count={filtered.length}
        total={rows.length}
        onRefresh={refresh}
        refreshing={refreshing}
      />
      <CollectionView
        loading={loading}
        error={error}
        onRetry={() => load()}
        rows={filtered}
        columns={columns}
        renderCard={renderCard}
        onRowClick={setSelected}
        empty={{
          icon: UsersRound,
          title: rows.length ? 'No matching teams' : 'No teams yet',
          description: rows.length ? 'Try a different search term or clear the filters.' : 'Create a team to group people around shared goals and projects.',
          action: rows.length ? (
            <Button
              variant="secondary"
              onClick={() => {
                setQuery('')
                setStatus('')
              }}
            >
              Clear filters
            </Button>
          ) : (
            <Button icon={Plus} onClick={() => setCreateOpen(true)}>
              New team
            </Button>
          ),
        }}
      />
      {createOpen ? (
        <TeamFormModal
          onClose={() => setCreateOpen(false)}
          onCreated={() => {
            setCreateOpen(false)
            load({ silent: true })
          }}
        />
      ) : null}
      {selected ? <TeamViewModal key={selected.id} team={selected} onClose={() => setSelected(null)} onMembersChanged={() => load({ silent: true })} onEdit={(item) => { setSelected(null); setEditing(item) }} /> : null}
      {editing ? <TeamFormModal key={editing.id} team={editing} onClose={() => setEditing(null)} onCreated={() => { setEditing(null); load({ silent: true }) }} /> : null}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Shifts                                                              */
/* ------------------------------------------------------------------ */

function ShiftFormModal({ onClose, onCreated, shift = null }) {
  const [form, setForm] = useState({
    name: shift?.name || '',
    start_time: shift?.start_time || '09:00',
    end_time: shift?.end_time || '17:00',
    ends_next_day: Boolean(shift?.ends_next_day),
    break_duration_minutes: String(shift?.break_duration_minutes ?? 30),
    working_days: shift?.working_days || [0, 1, 2, 3, 4],
    timezone: shift?.timezone || guessTimezone(),
    effective_from: shift?.effective_from || todayISO(),
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const set = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }))

  const submit = async (event) => {
    event.preventDefault()
    setError('')
    if (!form.name.trim()) {
      setError('Enter a shift name.')
      return
    }
    if (!form.start_time || !form.end_time) {
      setError('Start and end times are required.')
      return
    }
    if (!form.working_days.length) {
      setError('Choose at least one working day.')
      return
    }
    if (!form.ends_next_day && form.end_time <= form.start_time) {
      setError('End time must be after the start time, or enable “Ends next day”.')
      return
    }
    setBusy(true)
    try {
      const payload = compact({
          name: form.name.trim(),
          start_time: form.start_time,
          end_time: form.end_time,
          ends_next_day: form.ends_next_day,
          break_duration_minutes: Math.max(0, Number(form.break_duration_minutes) || 0),
          working_days: form.working_days,
          timezone: form.timezone,
          effective_from: form.effective_from,
        })
      if (shift) await api.patch(`/v1/shifts/${shift.id}/`, payload)
      else await api.post('/v1/shifts/', payload)
      toast.success(shift ? 'Shift updated.' : 'Shift created.')
      onCreated()
    } catch (err) {
      setError(errorMessage(err, 'Could not create this shift.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal open onClose={busy ? undefined : onClose} title={shift ? 'Edit shift' : 'New shift'} description="Create a shift that can be assigned to employees from the shift workflow." size="lg">
      <ErrorAlert message={error} onDismiss={() => setError('')} />
      <form onSubmit={submit} noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Shift name" htmlFor="shift-name" required className="sm:col-span-2">
            <input id="shift-name" className="input" placeholder="Morning shift" value={form.name} onChange={set('name')} />
          </Field>
          <Field label="Start time" htmlFor="shift-start" required>
            <input id="shift-start" type="time" className="input" value={form.start_time} onChange={set('start_time')} />
          </Field>
          <Field label="End time" htmlFor="shift-end" required>
            <input id="shift-end" type="time" className="input" value={form.end_time} onChange={set('end_time')} />
          </Field>
          <Field label="Working days" hint="Employees can be assigned this shift only on selected days." className="sm:col-span-2">
            <div className="flex flex-wrap gap-2">
              {WEEKDAYS.map((day) => {
                const selected = form.working_days.includes(day.value)
                return <label key={day.value} className={cls('inline-flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm transition', selected ? 'border-primary/30 bg-primary/5 text-heading' : 'border-border bg-surface text-muted')}>
                  <input type="checkbox" className="size-4 rounded border-border accent-indigo-600" checked={selected} onChange={() => setForm((current) => ({ ...current, working_days: selected ? current.working_days.filter((value) => value !== day.value) : [...current.working_days, day.value].sort((a, b) => a - b) }))} />
                  {day.long}
                </label>
              })}
            </div>
          </Field>
          <Field label="Timezone" htmlFor="shift-tz" required>
            <select id="shift-tz" className="select" value={form.timezone} onChange={set('timezone')}>
              {TIMEZONES.map((zone) => (
                <option key={zone} value={zone}>
                  {zone.replaceAll('_', ' ')}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Break (minutes)" htmlFor="shift-break">
            <input id="shift-break" type="number" min="0" max="480" step="5" className="input" value={form.break_duration_minutes} onChange={set('break_duration_minutes')} />
          </Field>
          <Field label="Effective from" htmlFor="shift-from" required>
            <input id="shift-from" type="date" className="input" value={form.effective_from} onChange={set('effective_from')} />
          </Field>
          <div className="flex items-end pb-2">
            <label className="flex items-center gap-2.5 text-sm text-body">
              <input
                type="checkbox"
                className="size-4 rounded border-border accent-indigo-600"
                checked={form.ends_next_day}
                onChange={(event) => setForm((current) => ({ ...current, ends_next_day: event.target.checked }))}
              />
              Ends next day (overnight shift)
            </label>
          </div>
        </div>
        <FormActions onCancel={onClose} busy={busy} submitLabel={shift ? 'Save changes' : 'Create shift'} />
      </form>
    </Modal>
  )
}

function ShiftScheduleAssignModal({ shift, onClose, onAssigned }) {
  const [form, setForm] = useState({ scope: 'organization', target: '', effective_from: todayISO(), effective_until: '' })
  const [targets, setTargets] = useState({ employees: [], departments: [], teams: [] })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    Promise.allSettled([api.get('/v1/employees/'), api.get('/v1/departments/'), api.get('/v1/teams/')]).then((results) => {
      setTargets({
        employees: results[0].status === 'fulfilled' ? getList(results[0].value.data) : [],
        departments: results[1].status === 'fulfilled' ? getList(results[1].value.data) : [],
        teams: results[2].status === 'fulfilled' ? getList(results[2].value.data) : [],
      })
    })
  }, [])

  const targetKey = { employee: 'employees', department: 'departments', team: 'teams' }[form.scope]
  const targetRows = targetKey ? targets[targetKey] : []
  const targetLabel = (item) => item.full_name || item.name || item.email || item.title || 'Unnamed'

  const submit = async (event) => {
    event.preventDefault()
    setError('')
    if (form.scope !== 'organization' && !form.target) {
      setError(`Choose a ${form.scope} for this shift.`)
      return
    }
    setBusy(true)
    try {
      const payload = { scope: form.scope, effective_from: form.effective_from }
      if (form.effective_until) payload.effective_until = form.effective_until
      if (form.scope !== 'organization') payload[form.scope] = form.target
      await api.post(`/v1/shifts/${shift.id}/assign-schedule/`, payload)
      toast.success('Shift assignment created.')
      onAssigned()
    } catch (err) {
      setError(errorMessage(err, 'Could not assign this shift.'))
    } finally {
      setBusy(false)
    }
  }

  return <Modal open onClose={busy ? undefined : onClose} title={`Assign ${shift.name}`} description="Set where this recurring shift applies and its effective dates." size="md">
    <ErrorAlert message={error} onDismiss={() => setError('')} />
    <form onSubmit={submit} noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Assign to" htmlFor="shift-assign-scope" required className="sm:col-span-2">
          <select id="shift-assign-scope" className="select" value={form.scope} onChange={(event) => setForm((current) => ({ ...current, scope: event.target.value, target: '' }))}>
            <option value="organization">Organization</option><option value="department">Department</option><option value="team">Team</option><option value="employee">Employee</option>
          </select>
        </Field>
        {form.scope !== 'organization' ? <Field label={humanize(form.scope)} htmlFor="shift-assign-target" required className="sm:col-span-2">
          <select id="shift-assign-target" className="select" value={form.target} onChange={(event) => setForm((current) => ({ ...current, target: event.target.value }))}>
            <option value="">Choose {form.scope}</option>{targetRows.map((item) => <option key={item.id} value={item.id}>{targetLabel(item)}</option>)}
          </select>
        </Field> : null}
        <Field label="Effective from" htmlFor="shift-assign-from" required><input id="shift-assign-from" type="date" className="input" value={form.effective_from} onChange={(event) => setForm((current) => ({ ...current, effective_from: event.target.value }))} /></Field>
        <Field label="Effective until" htmlFor="shift-assign-until"><input id="shift-assign-until" type="date" className="input" value={form.effective_until} onChange={(event) => setForm((current) => ({ ...current, effective_until: event.target.value }))} /></Field>
      </div>
      <FormActions onCancel={onClose} busy={busy} submitLabel="Assign shift" />
    </form>
  </Modal>
}

function ShiftsPage() {
  const { current } = useOrganization()
  const isOwner = current?.role_slug === 'owner'
  const [activeTab, setActiveTab] = useState('shifts')
  const [holidayCreatePending, setHolidayCreatePending] = useState(false)
  const { rows, loading, error, load } = useCollection('/v1/shifts/')
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('')
  const [createOpen, setCreateOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [assigning, setAssigning] = useState(null)
  const [deleting, setDeleting] = useState(null)
  const [deleteBusy, setDeleteBusy] = useState(false)
  const [deleteError, setDeleteError] = useState('')
  const [refreshing, setRefreshing] = useState(false)

  const statusOptions = useMemo(() => uniqueValues(rows.map((row) => row.status)).map((value) => ({ value, label: humanize(value) })), [rows])
  const filtered = useMemo(
    () => rows.filter((row) => (!status || row.status === status) && matchesQuery(row, query)),
    [rows, status, query],
  )

  const refresh = async () => {
    setRefreshing(true)
    await load({ silent: true })
    setRefreshing(false)
  }

  const removeShift = async () => {
    if (!deleting) return
    setDeleteBusy(true)
    setDeleteError('')
    try {
      await api.delete(`/v1/shifts/${deleting.id}/`)
      toast.success('Shift deleted.')
      setDeleting(null)
      await load({ silent: true })
    } catch (err) {
      setDeleteError(errorMessage(err, 'Could not delete this shift.'))
    } finally {
      setDeleteBusy(false)
    }
  }

  const shiftHours = (row) => (
    <span className="inline-flex flex-wrap items-center gap-1.5 tabular-nums">
      <span className="font-medium text-heading">{formatTime(row.start_time)}</span>
      <span className="text-muted">–</span>
      <span className="font-medium text-heading">{formatTime(row.end_time)}</span>
      {row.ends_next_day ? <Badge tone="indigo">+1 day</Badge> : null}
    </span>
  )

  const columns = [
    { key: 'name', label: 'Shift', render: (row) => <span className="font-medium text-heading">{row.name}</span> },
    { key: 'hours', label: 'Hours', render: shiftHours },
    { key: 'working_days', label: 'Working days', render: (row) => <span className="text-sm">{WEEKDAYS.filter((day) => (row.working_days || []).includes(day.value)).map((day) => day.short).join(', ') || 'None'}</span> },
    { key: 'break_duration_minutes', label: 'Break', render: (row) => <span className="tabular-nums">{formatMinutes(row.break_duration_minutes ?? 0)}</span> },
    { key: 'timezone', label: 'Timezone', render: (row) => <span className="text-xs text-muted">{String(row.timezone || '—').replaceAll('_', ' ')}</span> },
    { key: 'effective_from', label: 'Effective from', render: (row) => <span className="tabular-nums">{formatDate(row.effective_from)}</span> },
    { key: 'status', label: 'Status', render: (row) => <StatusBadge status={row.status || 'active'} /> },
    { key: 'actions', label: 'Actions', className: 'text-right', cellClassName: 'text-right', render: (row) => <div className="flex justify-end gap-2"><Button size="sm" variant="secondary" onClick={(event) => { event.stopPropagation(); setAssigning(row) }}>Assign</Button><Button size="sm" variant="soft" icon={Pencil} onClick={(event) => { event.stopPropagation(); setEditing(row) }}>Edit</Button><Button size="sm" variant="danger" icon={Trash2} aria-label={`Delete ${row.name}`} onClick={(event) => { event.stopPropagation(); setDeleteError(''); setDeleting(row) }}>Delete</Button></div> },
  ]

  const renderCard = (row) => (
    <article className="surface p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold text-heading">{row.name}</div>
          <div className="mt-1 text-sm">{shiftHours(row)}</div>
        </div>
        <StatusBadge status={row.status || 'active'} />
      </div>
      <div className="mt-3 text-xs text-muted">Working days: <span className="font-medium text-heading">{WEEKDAYS.filter((day) => (row.working_days || []).includes(day.value)).map((day) => day.short).join(', ') || 'None'}</span></div>
      <dl className="mt-4 grid grid-cols-3 gap-3 text-xs">
        <div>
          <dt className="text-muted">Break</dt>
          <dd className="mt-0.5 font-medium tabular-nums text-heading">{formatMinutes(row.break_duration_minutes ?? 0)}</dd>
        </div>
        <div>
          <dt className="text-muted">Timezone</dt>
          <dd className="mt-0.5 truncate font-medium text-heading">{String(row.timezone || '—').replaceAll('_', ' ')}</dd>
        </div>
        <div>
          <dt className="text-muted">Effective from</dt>
          <dd className="mt-0.5 font-medium tabular-nums text-heading">{formatDate(row.effective_from)}</dd>
        </div>
      </dl>
      <div className="mt-4 flex justify-end gap-2 border-t border-border pt-3"><Button size="sm" variant="secondary" onClick={() => setAssigning(row)}>Assign</Button><Button size="sm" variant="soft" icon={Pencil} onClick={() => setEditing(row)}>Edit shift</Button><Button size="sm" variant="danger" icon={Trash2} aria-label={`Delete ${row.name}`} onClick={() => { setDeleteError(''); setDeleting(row) }}>Delete</Button></div>
    </article>
  )

  return (
    <div className="page-shell">
      <PageHeader
        eyebrow="Time & attendance"
        title="Shifts"
        description="Define company working days and hours with shifts, then assign them by organization, department, team, or employee. Attendance requires an active shift assignment."
        actions={(
          <div className="flex flex-wrap gap-2">
            <Button icon={Plus} onClick={() => setCreateOpen(true)}>New shift</Button>
            {isOwner ? <Button variant="secondary" icon={Plus} onClick={() => { setActiveTab('events'); setHolidayCreatePending(true) }}>Create holiday event</Button> : null}
          </div>
        )}
      />
      {isOwner ? (
        <div className="mb-5 border-b border-border" role="tablist" aria-label="Shift management">
          <button type="button" role="tab" id="shifts-tab" aria-controls="shifts-tab-panel" aria-selected={activeTab === 'shifts'} onClick={() => setActiveTab('shifts')} className={cls('border-b-2 px-4 py-3 text-sm font-medium transition', activeTab === 'shifts' ? 'border-primary text-primary' : 'border-transparent text-muted hover:text-heading')}>Shifts</button>
          <button type="button" role="tab" id="holiday-events-tab" aria-controls="holiday-events-tab-panel" aria-selected={activeTab === 'events'} onClick={() => setActiveTab('events')} className={cls('border-b-2 px-4 py-3 text-sm font-medium transition', activeTab === 'events' ? 'border-primary text-primary' : 'border-transparent text-muted hover:text-heading')}>Holiday events</button>
        </div>
      ) : null}
      {isOwner && activeTab === 'events' ? (
        <div role="tabpanel" id="holiday-events-tab-panel" aria-labelledby="holiday-events-tab">
          <OrganizationHolidayManager createPending={holidayCreatePending} onCreateHandled={() => setHolidayCreatePending(false)} />
        </div>
      ) : (
        <div role={isOwner ? 'tabpanel' : undefined} id={isOwner ? 'shifts-tab-panel' : undefined} aria-labelledby={isOwner ? 'shifts-tab' : undefined}>
          <CollectionToolbar
            query={query}
            onQueryChange={setQuery}
            placeholder="Search shifts…"
            status={status}
            onStatusChange={setStatus}
            statusOptions={statusOptions}
            count={filtered.length}
            total={rows.length}
            onRefresh={refresh}
            refreshing={refreshing}
          />
          <CollectionView
            loading={loading}
            error={error}
            onRetry={() => load()}
            rows={filtered}
            columns={columns}
            renderCard={renderCard}
            empty={{
              icon: Clock3,
              title: rows.length ? 'No matching shifts' : 'No shifts yet',
              description: rows.length ? 'Try a different search term or clear the filters.' : 'Create shifts to schedule employees across different working hours.',
              action: rows.length ? (
                <Button
                  variant="secondary"
                  onClick={() => {
                    setQuery('')
                    setStatus('')
                  }}
                >
                  Clear filters
                </Button>
              ) : (
                <Button icon={Plus} onClick={() => setCreateOpen(true)}>
                  New shift
                </Button>
              ),
            }}
          />
        </div>
      )}
      {createOpen ? (
        <ShiftFormModal
          onClose={() => setCreateOpen(false)}
          onCreated={() => {
            setCreateOpen(false)
            load({ silent: true })
          }}
        />
      ) : null}
      {editing ? <ShiftFormModal key={editing.id} shift={editing} onClose={() => setEditing(null)} onCreated={() => { setEditing(null); load({ silent: true }) }} /> : null}
      {assigning ? <ShiftScheduleAssignModal key={assigning.id} shift={assigning} onClose={() => setAssigning(null)} onAssigned={() => { setAssigning(null); load({ silent: true }) }} /> : null}
      <ConfirmDialog open={Boolean(deleting)} onClose={() => { setDeleting(null); setDeleteError('') }} onConfirm={removeShift} title="Delete shift" description={deleting ? `Delete ?${deleting.name}?? Its recurring and date-specific assignments will also be removed. Existing attendance records remain.` : ''} confirmLabel="Delete shift" busy={deleteBusy}>
        {deleteError ? <ErrorAlert message={deleteError} onDismiss={() => setDeleteError('')} /> : null}
      </ConfirmDialog>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Attendance                                                          */
/* ------------------------------------------------------------------ */

function WorkforcePanel({ title, description, icon: Icon, action, children }) {
  return (
    <section className="surface flex min-w-0 flex-col p-5 sm:p-6">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          {Icon ? <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-indigo-50 text-primary dark:bg-indigo-500/15 dark:text-indigo-300"><Icon size={17} aria-hidden="true" /></span> : null}
          <div className="min-w-0">
            <h2 className="card-title">{title}</h2>
            {description ? <p className="mt-1 text-xs leading-5 text-muted">{description}</p> : null}
          </div>
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </div>
      <div className="min-w-0 flex-1">{children}</div>
    </section>
  )
}

function OrganizationHolidayManager({ createPending = false, onCreateHandled }) {
  const [holidays, setHolidays] = useState([])
  const [loading, setLoading] = useState(true)
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [form, setForm] = useState({ name: '', holiday_date: todayISO(), is_recurring: false })

  const load = async () => {
    setLoading(true)
    try {
      const { data } = await api.get('/v1/holidays/')
      setHolidays(getList(data))
      setError('')
    } catch (err) {
      setError(errorMessage(err, 'Could not load holiday events.'))
    } finally {
      setLoading(false)
    }
  }
  useEffect(() => { load() }, [])
  useEffect(() => {
    if (createPending) {
      setError('')
      setOpen(true)
      onCreateHandled?.()
    }
  }, [createPending, onCreateHandled])

  const create = async (event) => {
    event.preventDefault()
    if (!form.name.trim() || !form.holiday_date) {
      setError('Enter a holiday name and date.')
      return
    }
    setBusy(true)
    setError('')
    try {
      await api.post('/v1/holidays/', { ...form, name: form.name.trim() })
      setOpen(false)
      setForm({ name: '', holiday_date: todayISO(), is_recurring: false })
      toast.success('Holiday event created. Employees can still check in and out on this date.')
      await load()
    } catch (err) {
      setError(errorMessage(err, 'Could not create this holiday event.'))
    } finally {
      setBusy(false)
    }
  }

  return <>
    <WorkforcePanel title="Holiday events" description="Add organization holidays to the attendance calendar. Employees may still work and record attendance on these dates." icon={CalendarDays}>
      {error && !open ? <Alert tone="error" className="mb-3">{error}</Alert> : null}
      {loading ? <LoadingCircle label="Loading holiday events…" minHeight="100px" /> : holidays.length ? (
        <ul className="divide-y divide-border">
          {holidays.map((holiday) => <li key={holiday.id} className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0">
            <div className="min-w-0"><div className="truncate text-sm font-semibold text-heading">{holiday.name}</div><div className="mt-0.5 text-xs text-muted">{holiday.is_recurring ? 'Repeats yearly' : 'One-time event'}</div></div>
            <span className="shrink-0 text-sm tabular-nums text-body">{formatDate(holiday.holiday_date)}</span>
          </li>)}
        </ul>
      ) : <EmptyState icon={CalendarDays} title="No holiday events" description="Create a holiday event to show it on the attendance calendar." className="py-5" />}
    </WorkforcePanel>
    <Modal open={open} onClose={busy ? undefined : () => setOpen(false)} title="Create holiday event" description="Employees can check in and check out on an organization holiday." size="sm" footer={<><Button variant="secondary" onClick={() => setOpen(false)} disabled={busy}>Cancel</Button><Button type="submit" form="create-holiday-event-form" loading={busy}>Create event</Button></>}>
      <ErrorAlert message={open ? error : ''} onDismiss={() => setError('')} />
      <form id="create-holiday-event-form" onSubmit={create} className="space-y-4">
        <Field label="Holiday name" htmlFor="holiday-event-name" required>
          <input id="holiday-event-name" className="input" value={form.name} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} maxLength={160} placeholder="Public holiday" />
        </Field>
        <Field label="Date" htmlFor="holiday-event-date" required>
          <input id="holiday-event-date" type="date" className="input" value={form.holiday_date} onChange={(event) => setForm((current) => ({ ...current, holiday_date: event.target.value }))} />
        </Field>
        <label className="flex items-center gap-2 text-sm text-body">
          <input type="checkbox" className="size-4 rounded border-border accent-indigo-600" checked={form.is_recurring} onChange={(event) => setForm((current) => ({ ...current, is_recurring: event.target.checked }))} />
          Repeat every year
        </label>
      </form>
    </Modal>
  </>
}

export function AttendanceCalendar({ employee = null, defaultToPreviousMonth = false, className = '' }) {
  const [month, setMonth] = useState(() => {
    const now = new Date()
    return new Date(now.getFullYear(), now.getMonth() - (defaultToPreviousMonth ? 1 : 0), 1)
  })
  const [selectedDate, setSelectedDate] = useState(() => {
    if (!defaultToPreviousMonth) return todayISO()
    const now = new Date()
    return calendarDateKey(new Date(now.getFullYear(), now.getMonth(), 0))
  })
  const [days, setDays] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')

  const monthStart = calendarDateKey(new Date(month.getFullYear(), month.getMonth(), 1))
  const monthEnd = calendarDateKey(new Date(month.getFullYear(), month.getMonth() + 1, 0))

  useEffect(() => {
    let live = true
    setLoading(true)
    setLoadError('')
    api.get('/v1/attendance/calendar/', {
      params: { from: monthStart, to: monthEnd, ...(employee?.employee ? { employee: employee.employee } : {}) },
    })
      .then(({ data }) => { if (live) setDays(getList(data)) })
      .catch((err) => { if (live) setLoadError(errorMessage(err, 'Could not load attendance for this month.')) })
      .finally(() => { if (live) setLoading(false) })
    return () => { live = false }
  }, [monthStart, monthEnd, employee])

  const cells = useMemo(() => {
    const first = new Date(month.getFullYear(), month.getMonth(), 1)
    const start = new Date(first.getFullYear(), first.getMonth(), 1 - first.getDay())
    return Array.from({ length: 42 }, (_, index) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + index))
  }, [month])
  const dayMap = useMemo(() => new Map(days.map((day) => [day.date, day])), [days])

  const moveMonth = (offset) => {
    const next = new Date(month.getFullYear(), month.getMonth() + offset, 1)
    setMonth(next)
    setSelectedDate(calendarDateKey(next))
  }

  const selectedDay = dayMap.get(selectedDate)
  const record = selectedDay?.attendance
  const status = selectedDay?.status
  const shift = selectedDay?.shift
  const leave = selectedDay?.leave
  const events = selectedDay?.events || []
  const workingDays = shift?.working_days || []
  const today = todayISO()

  return (
    <div className={cls('space-y-4', className)}>
      <div className="flex items-center justify-between gap-3">
        <Button size="sm" variant="secondary" icon={ChevronLeft} aria-label="Previous month" onClick={() => moveMonth(-1)}>Previous</Button>
        <h3 className="text-sm font-semibold text-heading">{month.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</h3>
        <Button size="sm" variant="secondary" iconRight={ChevronRight} aria-label="Next month" onClick={() => moveMonth(1)}>Next</Button>
      </div>
      {loadError ? <Alert tone="error">{loadError}</Alert> : null}
      <div className={cls('rounded-2xl border border-border bg-surface p-2 shadow-sm sm:p-3', loading && 'opacity-60')} aria-busy={loading}>
        <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-semibold uppercase tracking-wide text-muted">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((weekday) => <div key={weekday} className="py-2">{weekday}</div>)}
        </div>
        <div className="grid grid-cols-7 content-start gap-1.5">
          {cells.map((day) => {
            const dateKey = calendarDateKey(day)
            const entry = dayMap.get(dateKey)
            const cellTone = ATTENDANCE_CALENDAR_CELL_TONES[entry?.status]
            const label = ATTENDANCE_CALENDAR_LABELS[entry?.status]
            const inMonth = day.getMonth() === month.getMonth()
            const selected = dateKey === selectedDate
            const isToday = dateKey === today
            return (
              <button
                key={dateKey}
                type="button"
                title={label ? `${day.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })} · ${label}` : undefined}
                onClick={() => {
                  setSelectedDate(dateKey)
                  if (!inMonth) setMonth(new Date(day.getFullYear(), day.getMonth(), 1))
                }}
                aria-label={`${day.toLocaleDateString()}${label ? `, ${label}` : ''}`}
                aria-pressed={selected}
                style={attendanceCalendarToneStyle(entry?.status)}
                className={cls(
                  'relative flex min-h-12 flex-col items-center justify-center gap-1 overflow-hidden rounded-lg border px-1 text-xs transition duration-150 focus-visible:z-10 sm:min-h-14',
                  cellTone
                    ? cls(cellTone, 'border-transparent font-semibold shadow-sm', selected ? 'ring-2 ring-primary ring-offset-2 ring-offset-surface' : 'hover:brightness-95')
                    : cls(
                        'border-transparent',
                        selected
                          ? 'border-primary bg-indigo-50 font-semibold text-primary ring-2 ring-primary/25 dark:bg-indigo-500/15 dark:text-indigo-200'
                          : cls('hover:border-border-strong hover:bg-surface-2', inMonth ? 'text-heading' : 'text-muted/50'),
                      ),
                  !inMonth && 'opacity-60',
                )}
              >
                <span className="leading-none">{day.getDate()}</span>
                {label ? <span className="hidden max-w-full truncate text-[9px] font-semibold uppercase leading-none tracking-wider opacity-90 sm:block">{label}</span> : null}
                {isToday && !label ? <span className="absolute bottom-1.5 size-1 rounded-full bg-primary" aria-hidden="true" /> : null}
              </button>
            )
          })}
        </div>
      </div>
      {selectedDay ? (
        <div className="space-y-3">
          <div className="overflow-hidden rounded-xl border border-border bg-surface shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
              <div className="flex items-center gap-2.5">
                <span className={cls('size-2.5 shrink-0 rounded-full', ATTENDANCE_CALENDAR_TONES[status] || 'bg-border-strong')} style={attendanceCalendarToneStyle(status)} aria-hidden="true" />
                <span className="font-semibold text-heading">{formatDate(selectedDate)}</span>
              </div>
              {status ? <StatusBadge status={status} tone={ATTENDANCE_CALENDAR_BADGE_TONES[status]} /> : <span className="text-xs font-medium text-muted">No attendance record</span>}
            </div>
            {record ? (
              <dl className="grid grid-cols-3 gap-3 border-t border-border bg-surface-2/60 px-4 py-3 text-xs dark:bg-surface-2">
                <div><dt className="text-muted">Check in</dt><dd className="mt-1 font-medium tabular-nums text-heading">{record.check_in ? formatTime(record.check_in) : '—'}</dd></div>
                <div><dt className="text-muted">Check out</dt><dd className="mt-1 font-medium tabular-nums text-heading">{record.check_out ? formatTime(record.check_out) : '—'}</dd></div>
                <div><dt className="text-muted">Worked</dt><dd className="mt-1 font-medium tabular-nums text-heading">{formatMinutes(record.worked_minutes)}</dd></div>
              </dl>
            ) : null}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <section className="rounded-xl border border-border bg-surface p-4 shadow-sm" aria-label="Shift and working hours">
              <div className="flex items-center gap-2">
                <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-indigo-50 text-primary dark:bg-indigo-500/15 dark:text-indigo-300">
                  <Clock3 size={15} aria-hidden="true" />
                </span>
                <h4 className="text-xs font-semibold text-heading">Shift &amp; working hours</h4>
              </div>
              {shift ? (
                <>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-heading">{shift.name}</span>
                    <Badge tone="indigo">{ATTENDANCE_CALENDAR_SHIFT_SOURCES[shift.source] || 'Shift'}</Badge>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold tabular-nums text-heading">{attendanceShiftHours(shift)}</span>
                    <Badge tone={selectedDay.is_working_day ? 'green' : 'slate'}>{selectedDay.is_working_day ? 'Working day' : 'Weekly off'}</Badge>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1" aria-label={`Working days: ${workingDays.map((index) => ATTENDANCE_CALENDAR_WEEKDAYS[index]?.long).filter(Boolean).join(', ') || 'none'}`}>
                      {ATTENDANCE_CALENDAR_WEEKDAYS.map((weekday, index) => (
                        <span
                          key={weekday.long}
                          title={weekday.long}
                          className={cls(
                            'grid size-6 place-items-center rounded-md text-[10px] font-semibold',
                            workingDays.includes(index)
                              ? 'bg-indigo-50 text-primary dark:bg-indigo-500/20 dark:text-indigo-300'
                              : 'bg-surface-2 text-muted/60',
                          )}
                        >
                          {weekday.short}
                        </span>
                      ))}
                    </div>
                    <span className="truncate text-[11px] text-muted">{shift.timezone}</span>
                  </div>
                  <p className="mt-2.5 text-[11px] text-muted">
                    {shift.break_duration_minutes ? `Break ${formatMinutes(shift.break_duration_minutes)} · ` : ''}
                    {selectedDay.is_working_day ? 'Scheduled working day' : 'Non-working day for this shift'}
                  </p>
                </>
              ) : <p className="mt-3 text-xs text-muted">No shift data for this date.</p>}
            </section>
            <section className="rounded-xl border border-border bg-surface p-4 shadow-sm" aria-label="Events on this date">
              <div className="flex items-center gap-2">
                <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-600 dark:bg-slate-700/60 dark:text-slate-200">
                  <CalendarDays size={15} aria-hidden="true" />
                </span>
                <h4 className="text-xs font-semibold text-heading">Events</h4>
              </div>
              {events.length ? (
                <ul className="mt-3 space-y-2">
                  {events.map((event, index) => (
                    <li key={`${event.type}-${index}`} className="flex items-start gap-2.5 rounded-lg border border-border bg-surface-2/60 px-3 py-2">
                      <span className={cls('mt-1 size-2.5 shrink-0 rounded-full', event.type === 'leave' ? 'bg-sky-500' : 'bg-slate-400')} aria-hidden="true" />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-xs font-semibold text-heading">{event.title}</span>
                          <Badge tone={event.type === 'leave' ? 'sky' : 'slate'}>{event.type === 'leave' ? 'Leave' : 'Holiday'}</Badge>
                        </div>
                        <p className="mt-0.5 text-[11px] text-muted">{event.subtitle}</p>
                        {event.type === 'leave' && leave ? (
                          <p className="mt-0.5 text-[11px] text-muted">
                            {formatDate(leave.start_date)} – {formatDate(leave.end_date)} · {ATTENDANCE_LEAVE_PERIODS[leave.start_period] || humanize(leave.start_period)}
                            {leave.start_date === leave.end_date && leave.start_period === leave.end_period ? '' : ` to ${ATTENDANCE_LEAVE_PERIODS[leave.end_period] || humanize(leave.end_period)}`}
                          </p>
                        ) : null}
                      </div>
                    </li>
                  ))}
                </ul>
              ) : <p className="mt-3 text-xs text-muted">No holidays or approved leave on this date.</p>}
            </section>
          </div>
        </div>
      ) : null}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-medium text-body">
        {[
          ['present', 'Present'], ['absent', 'Absent'], ['half_day', 'Half day'], ['holiday', 'Holiday / Week off'], ['on_leave', 'Leave'], ['late', 'Late'],
        ].map(([key, label]) => (
          <span key={key} className="inline-flex items-center gap-2">
            <span className={cls('size-3 rounded-[4px] shadow-sm', ATTENDANCE_CALENDAR_TONES[key])} style={attendanceCalendarToneStyle(key)} aria-hidden="true" />
            {label}
          </span>
        ))}
      </div>
    </div>
  )
}

async function exportAttendanceWorkbook(records, { workspaceName, employeeName, employeeCode }) {
  const JSZip = (await import('jszip')).default
  const monthlyRecords = new Map()
  for (const record of records) {
    const month = String(record.work_date || '').slice(0, 7)
    if (!month) continue
    if (!monthlyRecords.has(month)) monthlyRecords.set(month, [])
    monthlyRecords.get(month).push(record)
  }
  if (!monthlyRecords.size) {
    const now = new Date()
    monthlyRecords.set(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`, [])
  }

  const headers = ['Date', 'Day', 'Status', 'Check in', 'Check out', 'Break', 'Worked', 'Overtime', 'Late', 'Early departure', 'Notes']
  const zip = new JSZip()
  const sheetEntries = [...monthlyRecords.entries()].sort(([left], [right]) => left.localeCompare(right))
  const xmlEscape = (value) => String(value)
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .replace(/[&<>\"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '\"': '&quot;', "'": '&apos;' })[char])
  const columnName = (number) => {
    let name = ''
    while (number) {
      const remainder = (number - 1) % 26
      name = String.fromCharCode(65 + remainder) + name
      number = Math.floor((number - 1) / 26)
    }
    return name
  }
  for (const [sheetIndex, [month, monthRecords]] of sheetEntries.entries()) {
    const monthDate = new Date(`${month}-01T12:00:00`)
    const monthLabel = monthDate.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
    const rows = [...monthRecords].sort((left, right) => left.work_date.localeCompare(right.work_date))
    const data = [
      [workspaceName || 'Workspace'],
      ['Employee attendance sheet'],
      [`Employee: ${employeeName || 'Employee'}`],
      [`Employee ID: ${employeeCode || '—'}`],
      [`Month: ${monthLabel}`],
      [],
      headers,
      ...rows.map((record) => {
        const localDate = new Date(`${record.work_date}T12:00:00`)
        return [
          record.work_date,
          localDate.toLocaleDateString(undefined, { weekday: 'long' }),
          humanize(record.status || 'present'),
          record.check_in ? formatTime(record.check_in) : '',
          record.check_out ? formatTime(record.check_out) : '',
          Number(record.break_duration_minutes || 0),
          Number(record.worked_minutes || 0),
          Number(record.overtime_minutes || 0),
          Number(record.late_minutes || 0),
          Number(record.early_departure_minutes || 0),
          record.notes || '',
        ]
      }),
    ]
    const rowXml = data.map((cells, rowIndex) => {
      const cellsXml = cells.map((value, columnIndex) => {
        const ref = `${columnName(columnIndex + 1)}${rowIndex + 1}`
        if (typeof value === 'number' && Number.isFinite(value)) return `<c r="${ref}"><v>${value}</v></c>`
        const text = value == null ? '' : String(value)
        return `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${xmlEscape(text)}</t></is></c>`
      }).join('')
      return `<row r="${rowIndex + 1}">${cellsXml}</row>`
    }).join('')
    const widths = [13, 14, 18, 13, 13, 10, 10, 11, 9, 17, 32]
    const colsXml = widths.map((width, index) => `<col min="${index + 1}" max="${index + 1}" width="${width}" customWidth="1"/>`).join('')
    const mergesXml = Array.from({ length: 5 }, (_, index) => `<mergeCell ref="A${index + 1}:K${index + 1}"/>`).join('')
    const filterXml = rows.length ? `<autoFilter ref="A7:K${rows.length + 7}"/>` : ''
    zip.file(`xl/worksheets/sheet${sheetIndex + 1}.xml`, `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><dimension ref="A1:K${data.length}"/><cols>${colsXml}</cols><sheetData>${rowXml}</sheetData>${filterXml}<mergeCells count="5">${mergesXml}</mergeCells></worksheet>`)
  }
  const contentOverrides = sheetEntries.map((_, index) => `<Override PartName="/xl/worksheets/sheet${index + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')
  const workbookSheets = sheetEntries.map(([month], index) => `<sheet name="${xmlEscape(month)}" sheetId="${index + 1}" r:id="rId${index + 1}"/>`).join('')
  const workbookRels = sheetEntries.map((_, index) => `<Relationship Id="rId${index + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${index + 1}.xml"/>`).join('')
  zip.file('[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${contentOverrides}</Types>`)
  zip.file('_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>')
  zip.file('xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${workbookSheets}</sheets></workbook>`)
  zip.file('xl/_rels/workbook.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${workbookRels}</Relationships>`)
  const safeName = `${workspaceName || 'workspace'}-${employeeName || 'employee'}-attendance`
    .normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase()
  const file = await zip.generateAsync({ type: 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
  const url = URL.createObjectURL(file)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = `${safeName || 'employee-attendance'}.xlsx`
  anchor.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function AttendancePage() {
  const { current } = useOrganization()
  const { user } = useAuth()
  const isOwner = current?.role_slug === 'owner'
  const { rows, loading, error, load } = useCollection('/v1/attendance/')
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('')
  const [checkBusy, setCheckBusy] = useState('')
  const [actionError, setActionError] = useState('')
  const [refreshing, setRefreshing] = useState(false)
  const [calendarOpen, setCalendarOpen] = useState(false)
  const [calendarEmployee, setCalendarEmployee] = useState(null)
  const [ownerTodayOnly, setOwnerTodayOnly] = useState(false)
  const [checkInAvailability, setCheckInAvailability] = useState(null)

  const refreshCheckInAvailability = useCallback(async () => {
    try {
      const currentDate = todayISO()
      const { data } = await api.get('/v1/attendance/calendar/', { params: { from: currentDate, to: currentDate } })
      setCheckInAvailability(getList(data).find((day) => day.date === currentDate) || null)
    } catch {
      setCheckInAvailability(null)
    }
  }, [])
  useEffect(() => {
    refreshCheckInAvailability()
    const timer = window.setInterval(refreshCheckInAvailability, 60_000)
    return () => window.clearInterval(timer)
  }, [refreshCheckInAvailability])

  const today = todayISO()
  const todayRows = useMemo(() => rows.filter((row) => row.work_date === today), [rows, today])
  const checkedInNow = todayRows.filter((row) => row.check_in && !row.check_out).length
  const canCheckOut = rows.some((row) => row.is_current_user && row.check_in && !row.check_out)

  const visibleRows = isOwner && ownerTodayOnly ? todayRows : rows
  const statusOptions = useMemo(() => uniqueValues(visibleRows.map((row) => row.status)).map((value) => ({ value, label: humanize(value) })), [visibleRows])
  const filtered = useMemo(
    () => visibleRows.filter((row) => (!status || row.status === status) && matchesQuery(row, query)),
    [visibleRows, status, query],
  )
  const refresh = async () => {
    setRefreshing(true)
    await load({ silent: true })
    await refreshCheckInAvailability()
    setRefreshing(false)
  }

  const punch = async (kind) => {
    setActionError('')
    setCheckBusy(kind)
    try {
      await api.post(kind === 'in' ? '/v1/attendance/check-in/' : '/v1/attendance/check-out/', {})
      toast.success(kind === 'in' ? 'Checked in. Have a productive day!' : 'Checked out. See you next time!')
      await load({ silent: true })
      await refreshCheckInAvailability()
    } catch (err) {
      const message = errorMessage(err, kind === 'in' ? 'Unable to check in.' : 'Unable to check out.')
      setActionError(message)
      toast.error(message)
    } finally {
      setCheckBusy('')
    }
  }

  const openAttendanceCalendar = (row = null) => {
    setCalendarEmployee(row)
    setCalendarOpen(true)
  }

  const exportEmployee = async (row) => {
    const employeeRows = rows.filter((item) => String(item.employee) === String(row.employee))
    try {
      await exportAttendanceWorkbook(employeeRows, {
        workspaceName: current?.name,
        employeeName: row.employee_name || personLabel(row.employee),
        employeeCode: row.employee_code,
      })
    } catch (err) {
      toast.error(errorMessage(err, 'Could not generate the attendance spreadsheet.'))
    }
  }

  const exportMyAttendance = async () => {
    try {
      await exportAttendanceWorkbook(rows, {
        workspaceName: current?.name,
        employeeName: displayName(user, 'My attendance'),
        employeeCode: rows.find((row) => row.is_current_user)?.employee_code,
      })
    } catch (err) {
      toast.error(errorMessage(err, 'Could not generate the attendance spreadsheet.'))
    }
  }

  const columns = [
    {
      key: 'employee_name',
      label: 'Employee',
      render: (row) => {
        const name = row.employee_name || personLabel(row.employee)
        return (
          <div className="flex items-center gap-3">
            <Avatar name={name} size="sm" />
            <span className="font-medium text-heading">{name}</span>
          </div>
        )
      },
    },
    { key: 'work_date', label: 'Date', render: (row) => <span className="tabular-nums">{formatDate(row.work_date)}</span> },
    { key: 'check_in', label: 'Check in', render: (row) => <span className="tabular-nums">{row.check_in ? formatTime(row.check_in) : <span className="text-muted">—</span>}</span> },
    { key: 'check_out', label: 'Check out', render: (row) => <span className="tabular-nums">{row.check_out ? formatTime(row.check_out) : <span className="text-muted">—</span>}</span> },
    { key: 'worked_minutes', label: 'Worked', render: (row) => <span className="font-medium tabular-nums text-heading">{formatMinutes(row.worked_minutes)}</span> },
    { key: 'status', label: 'Status', render: (row) => <StatusBadge status={row.status || 'present'} /> },
    ...(isOwner ? [{ key: 'actions', label: 'Actions', className: 'text-right', cellClassName: 'text-right', render: (row) => <div className="flex justify-end gap-2"><Button size="sm" variant="secondary" icon={CalendarDays} onClick={(event) => { event.stopPropagation(); openAttendanceCalendar(row) }}>Previous attendance</Button><Button size="sm" variant="soft" icon={Download} onClick={(event) => { event.stopPropagation(); exportEmployee(row) }}>Export Excel</Button></div> }] : []),
  ]

  const renderCard = (row) => {
    const name = row.employee_name || personLabel(row.employee)
    return (
      <article className="surface p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <Avatar name={name} size="sm" />
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold text-heading">{name}</div>
              <div className="text-xs tabular-nums text-muted">{formatDate(row.work_date)}</div>
            </div>
          </div>
          <StatusBadge status={row.status || 'present'} />
        </div>
        <dl className="mt-4 grid grid-cols-3 gap-3 text-xs">
          <div>
            <dt className="text-muted">Check in</dt>
            <dd className="mt-0.5 font-medium tabular-nums text-heading">{row.check_in ? formatTime(row.check_in) : '—'}</dd>
          </div>
          <div>
            <dt className="text-muted">Check out</dt>
            <dd className="mt-0.5 font-medium tabular-nums text-heading">{row.check_out ? formatTime(row.check_out) : '—'}</dd>
          </div>
          <div>
            <dt className="text-muted">Worked</dt>
            <dd className="mt-0.5 font-medium tabular-nums text-heading">{formatMinutes(row.worked_minutes)}</dd>
          </div>
        </dl>
        {isOwner ? <div className="mt-4 flex flex-wrap justify-end gap-2 border-t border-border pt-3"><Button size="sm" variant="secondary" icon={CalendarDays} onClick={() => openAttendanceCalendar(row)}>Previous attendance</Button><Button size="sm" variant="soft" icon={Download} onClick={() => exportEmployee(row)}>Export Excel</Button></div> : null}
      </article>
    )
  }

  return (
    <div className="page-shell">
      <PageHeader
        eyebrow="Time & attendance"
        title="Attendance"
        description="Track daily attendance, check-in and check-out times, and worked hours."
        actions={isOwner ? (
          <Button variant={ownerTodayOnly ? 'secondary' : 'primary'} icon={CalendarCheck} onClick={() => { setOwnerTodayOnly((value) => !value); setQuery(''); setStatus('') }}>
            {ownerTodayOnly ? 'Show all attendance' : "Today's employee attendance"}
          </Button>
        ) : (
          <>
            <Button variant="secondary" icon={Download} onClick={exportMyAttendance} disabled={loading}>Export Excel</Button>
            <Button variant="secondary" icon={CalendarDays} onClick={() => openAttendanceCalendar()}>
              Open calendar
            </Button>
            <Button icon={LogIn} loading={checkBusy === 'in'} disabled={Boolean(checkBusy) || canCheckOut || checkInAvailability?.can_check_in === false} title={checkInAvailability?.check_in_block_reason || undefined} onClick={() => punch('in')}>
              Check in
            </Button>
            <Button variant="secondary" icon={LogOut} loading={checkBusy === 'out'} disabled={Boolean(checkBusy) || !canCheckOut} onClick={() => punch('out')}>
              Check out
            </Button>
          </>
        )}
      />

      {checkInAvailability?.can_check_in === false && !canCheckOut ? (
        <Alert tone="info" className="mb-4">{checkInAvailability.check_in_block_reason}</Alert>
      ) : null}

      <ErrorAlert message={actionError} onDismiss={() => setActionError('')} />

      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        <div className="surface flex items-center gap-3 p-4">
          <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-indigo-50 text-primary dark:bg-indigo-500/15 dark:text-indigo-300">
            <CalendarCheck size={19} aria-hidden="true" />
          </span>
          <div>
            <div className="text-xs text-muted">Records today</div>
            <div className="text-xl font-bold tabular-nums text-heading">{loading ? '—' : todayRows.length}</div>
          </div>
        </div>
        <div className="surface flex items-center gap-3 p-4">
          <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300">
            <UserCheck size={19} aria-hidden="true" />
          </span>
          <div>
            <div className="text-xs text-muted">Currently checked in</div>
            <div className="text-xl font-bold tabular-nums text-heading">{loading ? '—' : checkedInNow}</div>
          </div>
        </div>
        <div className="surface flex items-center gap-3 p-4">
          <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300">
            <Clock3 size={19} aria-hidden="true" />
          </span>
          <div>
            <div className="text-xs text-muted">Total accessible records</div>
            <div className="text-xl font-bold tabular-nums text-heading">{loading ? '—' : rows.length}</div>
          </div>
        </div>
      </div>

      <CollectionToolbar
        query={query}
        onQueryChange={setQuery}
        placeholder="Search attendance…"
        status={status}
        onStatusChange={setStatus}
        statusOptions={statusOptions}
        count={filtered.length}
        total={visibleRows.length}
        onRefresh={refresh}
        refreshing={refreshing}
      />
      <CollectionView
        loading={loading}
        error={error}
        onRetry={() => load()}
        rows={filtered}
        columns={columns}
        renderCard={renderCard}
        empty={{
          icon: CalendarCheck,
          title: visibleRows.length ? 'No matching attendance records' : (isOwner && ownerTodayOnly ? 'No employee attendance recorded today' : 'No attendance records yet'),
          description: visibleRows.length ? 'Try a different search term or clear the filters.' : (isOwner && ownerTodayOnly ? 'No attendance records have been created for employees today.' : 'Use “Check in” to create today’s first attendance record.'),
          action: visibleRows.length ? (
            <Button
              variant="secondary"
              onClick={() => {
                setQuery('')
                setStatus('')
              }}
            >
              Clear filters
            </Button>
          ) : (
            <Button icon={LogIn} loading={checkBusy === 'in'} onClick={() => punch('in')}>
              Check in
            </Button>
          ),
        }}
      />
      <Modal
        open={calendarOpen}
        onClose={() => setCalendarOpen(false)}
        title="Attendance calendar"
        description={calendarEmployee ? `Review attendance, leave, holidays, and scheduled absences for ${calendarEmployee.employee_name || personLabel(calendarEmployee.employee)}.` : 'Review attendance, leave, holidays, and scheduled absences by day.'}
        size="lg"
        footer={<Button variant="secondary" onClick={() => setCalendarOpen(false)}>Close</Button>}
      >
        <AttendanceCalendar
          key={calendarEmployee?.employee || 'self'}
          employee={calendarEmployee}
        />
      </Modal>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Leave                                                               */
/* ------------------------------------------------------------------ */

function LeaveFormModal({ leaveTypes, onClose, onCreated }) {
  const [form, setForm] = useState({ leave_type: '', start_date: todayISO(), end_date: todayISO(), reason: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const set = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }))

  const submit = async (event) => {
    event.preventDefault()
    setError('')
    if (!form.leave_type) {
      setError('Choose a leave type.')
      return
    }
    if (!form.start_date || !form.end_date) {
      setError('Choose the start and end dates for your leave.')
      return
    }
    if (form.end_date < form.start_date) {
      setError('End date must be on or after the start date.')
      return
    }
    setBusy(true)
    try {
      await api.post(
        '/v1/leave/requests/',
        compact({ leave_type: form.leave_type, start_date: form.start_date, end_date: form.end_date, reason: form.reason.trim() }),
      )
      toast.success('Leave request submitted.')
      onCreated()
    } catch (err) {
      setError(errorMessage(err, 'Could not submit this leave request.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal open onClose={busy ? undefined : onClose} title="Request leave" description="Submit a leave request for review by your HR team or manager.">
      <ErrorAlert message={error} onDismiss={() => setError('')} />
      {!leaveTypes.length ? (
        <div className="mb-4">
          <ErrorAlert message="No leave types are configured for this organization yet." className="!mb-0" />
        </div>
      ) : null}
      <form onSubmit={submit} noValidate>
        <div className="space-y-4">
          <Field label="Leave type" htmlFor="leave-type" required>
            <select id="leave-type" className="select" value={form.leave_type} onChange={set('leave_type')}>
              <option value="">Choose a leave type</option>
              {leaveTypes.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Start date" htmlFor="leave-start" required>
              <input id="leave-start" type="date" className="input" value={form.start_date} onChange={set('start_date')} />
            </Field>
            <Field label="End date" htmlFor="leave-end" required>
              <input id="leave-end" type="date" className="input" value={form.end_date} min={form.start_date || undefined} onChange={set('end_date')} />
            </Field>
          </div>
          <Field label="Reason" htmlFor="leave-reason" hint="Optional context to help reviewers decide faster.">
            <textarea id="leave-reason" className="textarea" rows={3} placeholder="Add a short reason for your request" value={form.reason} onChange={set('reason')} />
          </Field>
        </div>
        <FormActions onCancel={onClose} busy={busy} submitLabel="Submit request" />
      </form>
    </Modal>
  )
}

function LeaveActions({ row, onDecide, canReview }) {
  const pending = canReview && row.status === 'pending'
  if (!pending) return null
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {pending ? (
        <>
          <button
            type="button"
            onClick={() => onDecide(row, 'approved')}
            className="btn btn-sm bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-500/15 dark:text-emerald-300 dark:hover:bg-emerald-500/25"
          >
            Approve
          </button>
          <button
            type="button"
            onClick={() => onDecide(row, 'rejected')}
            className="btn btn-sm bg-rose-50 text-rose-700 hover:bg-rose-100 dark:bg-rose-500/15 dark:text-rose-300 dark:hover:bg-rose-500/25"
          >
            Reject
          </button>
        </>
      ) : null}
    </div>
  )
}

function LeavePage() {
  const { current } = useOrganization()
  const isLeaveManager = current?.role_slug === 'owner'
  const { rows, loading, error, load } = useCollection('/v1/leave/requests/')
  const [leaveTypes, setLeaveTypes] = useState([])
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('')
  const [createOpen, setCreateOpen] = useState(false)
  const [leaveTypeOpen, setLeaveTypeOpen] = useState(false)
  const [leaveTypeForm, setLeaveTypeForm] = useState({ name: '', description: '', days_allowed: 0, is_paid: true })
  const [leaveTypeBusy, setLeaveTypeBusy] = useState(false)
  const [leaveTypeError, setLeaveTypeError] = useState('')
  const [refreshing, setRefreshing] = useState(false)
  const [actionError, setActionError] = useState('')

  const [decision, setDecision] = useState(null)
  const [decisionComment, setDecisionComment] = useState('')
  const [decisionBusy, setDecisionBusy] = useState(false)
  const [decisionError, setDecisionError] = useState('')

  useEffect(() => {
    let live = true
    api
      .get('/v1/leave/types/')
      .then(({ data }) => {
        if (live) setLeaveTypes(getList(data))
      })
      .catch(() => {})
    return () => {
      live = false
    }
  }, [])

  const leaveTypeName = useCallback(
    (row) => {
      if (row.leave_type_name) return row.leave_type_name
      const match = leaveTypes.find((type) => String(type.id) === String(row.leave_type))
      if (match) return match.name
      if (typeof row.leave_type === 'string' && row.leave_type && !UUID_PATTERN.test(row.leave_type)) return humanize(row.leave_type)
      return 'Leave'
    },
    [leaveTypes],
  )

  const counts = useMemo(() => {
    const result = { pending: 0, approved: 0, rejected: 0, cancelled: 0 }
    for (const row of rows) {
      if (row.status in result) result[row.status] += 1
    }
    return result
  }, [rows])

  const statusOptions = useMemo(() => uniqueValues(rows.map((row) => row.status)).map((value) => ({ value, label: humanize(value) })), [rows])
  const filtered = useMemo(
    () => rows.filter((row) => (!status || row.status === status) && matchesQuery(row, query)),
    [rows, status, query],
  )

  const refresh = async () => {
    setRefreshing(true)
    const requests = [load({ silent: true })]
    if (isLeaveManager) requests.push(api.get('/v1/leave/types/').then(({ data }) => setLeaveTypes(getList(data))))
    await Promise.allSettled(requests)
    setRefreshing(false)
  }

  const createLeaveType = async (event) => {
    event.preventDefault()
    setLeaveTypeError('')
    if (!leaveTypeForm.name.trim()) {
      setLeaveTypeError('Enter a leave type name.')
      return
    }
    setLeaveTypeBusy(true)
    try {
      const { data } = await api.post('/v1/leave/types/', compact({ ...leaveTypeForm, name: leaveTypeForm.name.trim(), description: leaveTypeForm.description.trim(), days_allowed: Number(leaveTypeForm.days_allowed) }))
      setLeaveTypes((items) => [...items, unwrap(data)])
      setLeaveTypeForm({ name: '', description: '', days_allowed: 0, is_paid: true })
      setLeaveTypeOpen(false)
      toast.success('Leave type configured.')
    } catch (err) {
      setLeaveTypeError(errorMessage(err, 'Unable to configure this leave type.'))
    } finally {
      setLeaveTypeBusy(false)
    }
  }

  const openDecision = (row, type) => {
    setDecisionError('')
    setDecisionComment('')
    setDecision({ row, type })
  }

  const closeDecision = () => {
    if (decisionBusy) return
    setDecision(null)
  }

  const submitDecision = async () => {
    if (!decision) return
    if (decision.type === 'rejected' && !decisionComment.trim()) {
      setDecisionError('Enter a reason before rejecting this request.')
      return
    }
    setDecisionBusy(true)
    setDecisionError('')
    try {
      await api.post(`/v1/leave/requests/${decision.row.id}/decision/`, { decision: decision.type, reason: decisionComment.trim() })
      toast.success(decision.type === 'approved' ? 'Leave request approved.' : 'Leave request rejected.')
      setDecision(null)
      await load({ silent: true })
    } catch (err) {
      setDecisionError(errorMessage(err, 'Unable to update this leave request.'))
    } finally {
      setDecisionBusy(false)
    }
  }

  const columns = [
    {
      key: 'employee_name',
      label: 'Employee',
      render: (row) => {
        const name = row.employee_name || personLabel(row.employee)
        return (
          <div className="flex items-center gap-3">
            <Avatar name={name} size="sm" />
            <span className="font-medium text-heading">{name}</span>
          </div>
        )
      },
    },
    { key: 'leave_type', label: 'Leave type', render: (row) => <span className="text-heading">{leaveTypeName(row)}</span> },
    {
      key: 'dates',
      label: 'Dates',
      render: (row) => (
        <div className="whitespace-nowrap">
          <div className="tabular-nums text-heading">
            {formatDate(row.start_date)} – {formatDate(row.end_date)}
          </div>
          {row.reason ? <div className="max-w-[220px] truncate text-xs text-muted">{row.reason}</div> : null}
          {row.rejection_reason ? <div className="max-w-[220px] text-xs text-danger">Rejection reason: {row.rejection_reason}</div> : null}
        </div>
      ),
    },
    { key: 'status', label: 'Status', render: (row) => <StatusBadge status={row.status} /> },
    {
      key: 'actions',
      label: 'Review',
      className: 'text-right',
      cellClassName: 'text-right',
      render: (row) => (
        <div className="flex justify-end">
        <LeaveActions row={row} onDecide={openDecision} canReview={isLeaveManager} />
        </div>
      ),
    },
  ]

  const renderCard = (row) => {
    const name = row.employee_name || personLabel(row.employee)
    return (
      <article className="surface p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <Avatar name={name} size="sm" />
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold text-heading">{name}</div>
              <div className="truncate text-xs text-muted">{leaveTypeName(row)}</div>
            </div>
          </div>
          <StatusBadge status={row.status} />
        </div>
        <div className="mt-3 flex items-center gap-2 text-sm tabular-nums text-body">
          <CalendarDays size={15} className="text-muted" aria-hidden="true" />
          {formatDate(row.start_date)} – {formatDate(row.end_date)}
        </div>
        {row.reason ? <p className="mt-2 line-clamp-2 text-sm leading-6 text-muted">{row.reason}</p> : null}
        {row.rejection_reason ? <p className="mt-2 text-sm text-danger">Rejection reason: {row.rejection_reason}</p> : null}
        <div className="mt-4 border-t border-border pt-3">
          <LeaveActions row={row} onDecide={openDecision} canReview={isLeaveManager} />
        </div>
      </article>
    )
  }

  return (
    <div className="page-shell">
      <PageHeader
        eyebrow="Time & attendance"
        title="Leave requests"
        description={isLeaveManager ? 'Review employee leave requests and configure the leave types available to your organization.' : 'Submit leave requests and track their approval status.'}
        actions={!isLeaveManager ? (
          <Button icon={Plus} onClick={() => setCreateOpen(true)}>
            Request leave
          </Button>
        ) : null}
      />

      {isLeaveManager ? (
        <section className="surface mb-5 p-4 sm:p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
            <h2 className="text-base font-semibold text-heading">Leave types</h2>
            <p className="mt-1 text-sm text-muted">Configure the leave options employees can choose when submitting a request.</p>
            </div>
            <Button icon={Plus} onClick={() => { setLeaveTypeError(''); setLeaveTypeOpen(true) }}>Add leave type</Button>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {leaveTypes.length ? leaveTypes.map((type) => <Badge key={type.id} tone={type.status === 'active' ? 'green' : 'slate'}>{type.name} · {type.days_allowed ? `${type.days_allowed} days` : 'No day limit'} · {type.is_paid ? 'Paid' : 'Unpaid'}</Badge>) : <p className="text-sm text-muted">No leave types configured yet.</p>}
          </div>
        </section>
      ) : null}

      {isLeaveManager && leaveTypeOpen ? (
        <Modal open onClose={leaveTypeBusy ? undefined : () => setLeaveTypeOpen(false)} title="Add leave type" description="Set the employee day allowance and whether this leave is paid.">
          <ErrorAlert message={leaveTypeError} onDismiss={() => setLeaveTypeError('')} />
          <form onSubmit={createLeaveType} noValidate>
            <div className="space-y-4">
              <Field label="Name" htmlFor="leave-type-name" required>
                <input id="leave-type-name" className="input" value={leaveTypeForm.name} onChange={(event) => setLeaveTypeForm((form) => ({ ...form, name: event.target.value }))} maxLength={100} placeholder="Annual leave" />
              </Field>
              <Field label="Description" htmlFor="leave-type-description">
                <textarea id="leave-type-description" className="textarea" rows={2} value={leaveTypeForm.description} onChange={(event) => setLeaveTypeForm((form) => ({ ...form, description: event.target.value }))} maxLength={500} placeholder="Optional details" />
              </Field>
              <Field label="Days allowed per year" htmlFor="leave-type-days" hint="Enter 0 for no day limit." required>
                <input id="leave-type-days" type="number" min="0" step="1" className="input" value={leaveTypeForm.days_allowed} onChange={(event) => setLeaveTypeForm((form) => ({ ...form, days_allowed: event.target.value }))} />
              </Field>
              <label className="flex items-center gap-2 text-sm text-body">
                <input type="checkbox" checked={leaveTypeForm.is_paid} onChange={(event) => setLeaveTypeForm((form) => ({ ...form, is_paid: event.target.checked }))} />
                Paid leave
              </label>
            </div>
            <FormActions onCancel={() => setLeaveTypeOpen(false)} busy={leaveTypeBusy} submitLabel="Save leave type" />
          </form>
        </Modal>
      ) : null}

      <ErrorAlert message={actionError} onDismiss={() => setActionError('')} />

      <div className="mb-5 flex flex-wrap gap-2">
        {[
          ['pending', 'Pending', 'amber'],
          ['approved', 'Approved', 'green'],
          ['rejected', 'Rejected', 'rose'],
          ['cancelled', 'Cancelled', 'slate'],
        ].map(([key, label, tone]) => (
          <button
            key={key}
            type="button"
            onClick={() => setStatus(status === key ? '' : key)}
            aria-pressed={status === key}
            className={cls(
              'surface inline-flex items-center gap-2 px-3.5 py-2 text-sm transition hover:border-indigo-300',
              status === key && 'border-primary ring-2 ring-primary/15',
            )}
          >
            <span className={cls('size-2 rounded-full', tone === 'amber' && 'bg-warning', tone === 'green' && 'bg-success', tone === 'rose' && 'bg-danger', tone === 'slate' && 'bg-slate-400')} aria-hidden="true" />
            <span className="font-medium text-body">{label}</span>
            <span className="font-bold tabular-nums text-heading">{counts[key]}</span>
          </button>
        ))}
      </div>

      <CollectionToolbar
        query={query}
        onQueryChange={setQuery}
        placeholder="Search leave requests…"
        status={status}
        onStatusChange={setStatus}
        statusOptions={statusOptions}
        count={filtered.length}
        total={rows.length}
        onRefresh={refresh}
        refreshing={refreshing}
      />
      <CollectionView
        loading={loading}
        error={error}
        onRetry={() => load()}
        rows={filtered}
        columns={columns}
        renderCard={renderCard}
        empty={{
          icon: CalendarOff,
          title: rows.length ? 'No matching leave requests' : 'No leave requests yet',
          description: rows.length ? 'Try a different search term or clear the filters.' : 'Submit a leave request to get started.',
          action: !rows.length && !isLeaveManager ? (
            <Button icon={Plus} onClick={() => setCreateOpen(true)}>
              Request leave
            </Button>
          ) : rows.length ? (
            <Button
              variant="secondary"
              onClick={() => {
                setQuery('')
                setStatus('')
              }}
            >
              Clear filters
            </Button>
          ) : null,
        }}
      />

      {!isLeaveManager && createOpen ? (
        <LeaveFormModal
          leaveTypes={leaveTypes}
          onClose={() => setCreateOpen(false)}
          onCreated={() => {
            setCreateOpen(false)
            load({ silent: true })
          }}
        />
      ) : null}

      <ConfirmDialog
        open={Boolean(decision)}
        onClose={closeDecision}
        onConfirm={submitDecision}
        title={decision?.type === 'approved' ? 'Approve leave request' : 'Reject leave request'}
        description={
          decision
            ? `${decision.row.employee_name || personLabel(decision.row.employee)} · ${leaveTypeName(decision.row)} · ${formatDate(decision.row.start_date)} – ${formatDate(decision.row.end_date)}`
            : ''
        }
        confirmLabel={decision?.type === 'approved' ? 'Approve request' : 'Reject request'}
        tone={decision?.type === 'approved' ? 'primary' : 'danger'}
        busy={decisionBusy}
      >
        <div className="mt-4">
          {decisionError ? <ErrorAlert message={decisionError} onDismiss={() => setDecisionError('')} /> : null}
          <Field label={decision?.type === 'rejected' ? 'Reason for rejection' : 'Comment'} htmlFor="leave-decision-comment" required={decision?.type === 'rejected'} hint={decision?.type === 'rejected' ? 'The employee will receive this reason.' : 'Optional note.'}>
            <textarea
              id="leave-decision-comment"
              className="textarea"
              rows={3}
              placeholder={decision?.type === 'approved' ? 'Add an optional note…' : 'Let them know why this was rejected…'}
              value={decisionComment}
              onChange={(event) => setDecisionComment(event.target.value)}
              required={decision?.type === 'rejected'}
            />
          </Field>
        </div>
      </ConfirmDialog>

    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Availability                                                        */
/* ------------------------------------------------------------------ */

function AvailabilityFormModal({ onClose, onCreated }) {
  const [form, setForm] = useState({ status: 'available', custom_message: '', starts_at: toDateTimeInput(new Date()), ends_at: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const set = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }))

  const submit = async (event) => {
    event.preventDefault()
    setError('')
    if (form.starts_at && form.ends_at && new Date(form.ends_at) <= new Date(form.starts_at)) {
      setError('The end time must be after the start time.')
      return
    }
    setBusy(true)
    try {
      await api.post(
        '/v1/availability/',
        compact({
          status: form.status,
          custom_message: form.custom_message.trim(),
          starts_at: form.starts_at ? new Date(form.starts_at).toISOString() : undefined,
          ends_at: form.ends_at ? new Date(form.ends_at).toISOString() : undefined,
        }),
      )
      toast.success('Availability updated.')
      onCreated()
    } catch (err) {
      setError(errorMessage(err, 'Could not update your availability.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal open onClose={busy ? undefined : onClose} title="Update availability" description="Let your team know when you're available, busy, or away.">
      <ErrorAlert message={error} onDismiss={() => setError('')} />
      <form onSubmit={submit} noValidate>
        <div className="space-y-4">
          <Field label="Status" htmlFor="avail-status" required>
            <select id="avail-status" className="select" value={form.status} onChange={set('status')}>
              {AVAILABILITY_STATUSES.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Message" htmlFor="avail-message" hint="Optional note shown next to your status.">
            <input id="avail-message" className="input" placeholder="e.g. In meetings until 3pm" value={form.custom_message} onChange={set('custom_message')} maxLength={200} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Starts at" htmlFor="avail-start">
              <input id="avail-start" type="datetime-local" className="input" value={form.starts_at} onChange={set('starts_at')} />
            </Field>
            <Field label="Ends at" htmlFor="avail-end" hint="Leave empty for no end time.">
              <input id="avail-end" type="datetime-local" className="input" value={form.ends_at} min={form.starts_at || undefined} onChange={set('ends_at')} />
            </Field>
          </div>
        </div>
        <FormActions onCancel={onClose} busy={busy} submitLabel="Update availability" />
      </form>
    </Modal>
  )
}

function AvailabilityPage() {
  const { current } = useOrganization()
  const isOrganizationManager = ['owner', 'admin', 'hr-manager'].includes(current?.role_slug)
  const { rows, loading, error, load } = useCollection('/v1/availability/')
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('')
  const [createOpen, setCreateOpen] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const isOnLeave = rows.some((row) => row.status === 'on_leave')

  const statusOptions = useMemo(() => uniqueValues(rows.map((row) => row.status)).map((value) => ({ value, label: humanize(value) })), [rows])
  const filtered = useMemo(
    () => rows.filter((row) => (!status || row.status === status) && matchesQuery(row, query)),
    [rows, status, query],
  )

  const refresh = async () => {
    setRefreshing(true)
    await load({ silent: true })
    setRefreshing(false)
  }

  const columns = [
    {
      key: 'employee',
      label: 'Employee',
      render: (row) => {
        const name = row.employee_name || personLabel(row.employee, 'You')
        return (
          <div className="flex items-center gap-3">
            <Avatar name={name} size="sm" />
            <span className="font-medium text-heading">{name}</span>
          </div>
        )
      },
    },
    { key: 'status', label: 'Status', render: (row) => <StatusBadge status={row.status} dot /> },
    { key: 'custom_message', label: 'Message', render: (row) => row.custom_message || <span className="text-muted">—</span> },
    { key: 'starts_at', label: 'Starts', render: (row) => <span className="whitespace-nowrap tabular-nums text-xs">{formatDateTime(row.starts_at)}</span> },
    {
      key: 'ends_at',
      label: 'Ends',
      render: (row) => (row.ends_at ? <span className="whitespace-nowrap tabular-nums text-xs">{formatDateTime(row.ends_at)}</span> : <Badge tone="slate">No end time</Badge>),
    },
  ]

  const renderCard = (row) => {
    const name = row.employee_name || personLabel(row.employee, 'You')
    return (
      <article className="surface p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <Avatar name={name} size="sm" />
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold text-heading">{name}</div>
              {row.custom_message ? <div className="truncate text-xs text-muted">{row.custom_message}</div> : null}
            </div>
          </div>
          <StatusBadge status={row.status} dot />
        </div>
        <dl className="mt-4 grid grid-cols-2 gap-3 text-xs">
          <div>
            <dt className="text-muted">Starts</dt>
            <dd className="mt-0.5 font-medium tabular-nums text-heading">{formatDateTime(row.starts_at)}</dd>
          </div>
          <div>
            <dt className="text-muted">Ends</dt>
            <dd className="mt-0.5 font-medium tabular-nums text-heading">{row.ends_at ? formatDateTime(row.ends_at) : 'No end time'}</dd>
          </div>
        </dl>
      </article>
    )
  }

  return (
    <div className="page-shell">
      <PageHeader
        eyebrow="Time & attendance"
        title="Availability"
        description={isOrganizationManager ? 'View employee availability and the time range or message they have shared.' : isOnLeave ? 'Your availability is automatically set to On Leave for the duration of your approved leave.' : 'Set a time-bounded availability status so teammates know when you can collaborate.'}
        actions={!isOrganizationManager && !isOnLeave ? (
          <Button icon={Plus} onClick={() => setCreateOpen(true)}>
            Update availability
          </Button>
        ) : null}
      />
      <CollectionToolbar
        query={query}
        onQueryChange={setQuery}
        placeholder="Search availability…"
        status={status}
        onStatusChange={setStatus}
        statusOptions={statusOptions}
        count={filtered.length}
        total={rows.length}
        onRefresh={refresh}
        refreshing={refreshing}
      />
      <CollectionView
        loading={loading}
        error={error}
        onRetry={() => load()}
        rows={filtered}
        columns={columns}
        renderCard={renderCard}
        empty={{
          icon: ShieldCheck,
          title: rows.length ? 'No matching availability updates' : 'No availability updates',
          description: rows.length ? 'Try a different search term or clear the filters.' : 'Share your current availability so your team knows when you’re free.',
          action: rows.length ? (
            <Button
              variant="secondary"
              onClick={() => {
                setQuery('')
                setStatus('')
              }}
            >
              Clear filters
            </Button>
          ) : !isOrganizationManager && !isOnLeave ? (
            <Button icon={Plus} onClick={() => setCreateOpen(true)}>
              Update availability
            </Button>
          ) : null,
        }}
      />
      {createOpen ? (
        <AvailabilityFormModal
          onClose={() => setCreateOpen(false)}
          onCreated={() => {
            setCreateOpen(false)
            load({ silent: true })
          }}
        />
      ) : null}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Organization chart                                                  */
/* ------------------------------------------------------------------ */

function ChartNode({ node, collapsed, onToggle }) {
  const children = node.children || []
  const hasChildren = children.length > 0
  const isCollapsed = collapsed.has(node.id)
  return (
    <div>
      <div className="flex items-center gap-3 rounded-xl border border-border bg-surface p-3 shadow-soft transition hover:border-indigo-300 sm:max-w-md">
        <Avatar name={node.name} size="md" />
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-semibold text-heading">{node.name || 'Employee'}</div>
          <div className="truncate text-xs text-muted">
            {node.job_title || 'Employee'}
            {node.department ? ` · ${node.department}` : ''}
          </div>
        </div>
        <span className="hidden shrink-0 font-mono text-[11px] text-muted sm:inline">{node.employee_id}</span>
        {hasChildren ? (
          <button
            type="button"
            onClick={() => onToggle(node.id)}
            aria-expanded={!isCollapsed}
            aria-label={`${isCollapsed ? 'Expand' : 'Collapse'} reports for ${node.name || 'employee'}`}
            className="btn btn-secondary btn-sm shrink-0 !px-2"
          >
            <ChevronDown size={15} className={cls('transition-transform', isCollapsed && '-rotate-90')} aria-hidden="true" />
            <span className="tabular-nums">{children.length}</span>
          </button>
        ) : null}
      </div>
      {hasChildren && !isCollapsed ? (
        <div className="ml-4 mt-2 space-y-3 border-l-2 border-border pl-4 sm:ml-6 sm:pl-6">
          {children.map((child) => (
            <ChartNode key={child.id} node={child} collapsed={collapsed} onToggle={onToggle} />
          ))}
        </div>
      ) : null}
    </div>
  )
}

function OrgChartPage() {
  const { rows, loading, error, load } = useCollection('/v1/employees/org-chart/')
  const [collapsed, setCollapsed] = useState(() => new Set())
  const [refreshing, setRefreshing] = useState(false)

  const expandableIds = useMemo(() => collectExpandableIds(rows), [rows])
  const totalPeople = useMemo(() => countPeople(rows), [rows])

  const toggle = (id) =>
    setCollapsed((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  const refresh = async () => {
    setRefreshing(true)
    await load({ silent: true })
    setRefreshing(false)
  }

  return (
    <div className="page-shell">
      <PageHeader
        eyebrow="People"
        title="Organization chart"
        description="Explore reporting lines across the active organization. Select a branch to expand or collapse it."
        actions={
          <>
            <Button variant="secondary" size="md" onClick={() => setCollapsed(new Set())} disabled={!expandableIds.length}>
              Expand all
            </Button>
            <Button variant="secondary" size="md" onClick={() => setCollapsed(new Set(expandableIds))} disabled={!expandableIds.length}>
              Collapse all
            </Button>
            <RefreshButton onClick={refresh} busy={refreshing} />
          </>
        }
      />

      {!loading && !error && rows.length ? (
        <div className="mb-4 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-muted">
          <span>
            <strong className="font-semibold tabular-nums text-heading">{totalPeople}</strong> people
          </span>
          <span>
            <strong className="font-semibold tabular-nums text-heading">{rows.length}</strong> {rows.length === 1 ? 'root' : 'roots'}
          </span>
        </div>
      ) : null}

      {error ? (
        <div className="surface">
          <EmptyState
            icon={AlertCircle}
            title="Unable to load the organization chart"
            description={error}
            action={
              <Button variant="secondary" icon={RefreshCw} onClick={() => load()}>
                Try again
              </Button>
            }
          />
        </div>
      ) : loading ? (
        <LoadingCircle label="Loading organization chart…" minHeight="260px" />
      ) : rows.length ? (
        <div className="surface overflow-x-auto p-4 sm:p-6">
          <div className="min-w-[280px] space-y-4">
            {rows.map((node) => (
              <ChartNode key={node.id} node={node} collapsed={collapsed} onToggle={toggle} />
            ))}
          </div>
        </div>
      ) : (
        <div className="surface">
          <EmptyState
            icon={Network}
            title="No reporting hierarchy yet"
            description="Reporting lines appear here once employees have a reporting manager assigned."
          />
        </div>
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Overview dashboard                                                  */
/* ------------------------------------------------------------------ */

function Overview({ user }) {
  const navigate = useNavigate()
  const [data, setData] = useState({ employees: [], departments: [], teams: [], attendance: [], leave: [], availability: [] })
  const [state, setState] = useState({ loading: true, error: '', partial: false })

  const load = useCallback(async () => {
    setState({ loading: true, error: '', partial: false })
    const endpoints = {
      employees: '/v1/employees/',
      departments: '/v1/departments/',
      teams: '/v1/teams/',
      attendance: '/v1/attendance/',
      leave: '/v1/leave/requests/',
      availability: '/v1/availability/',
    }
    const keys = Object.keys(endpoints)
    const results = await Promise.allSettled(keys.map((key) => api.get(endpoints[key])))
    const next = {}
    let failed = 0
    keys.forEach((key, index) => {
      const result = results[index]
      if (result.status === 'fulfilled') next[key] = getList(result.value.data)
      else {
        next[key] = []
        failed += 1
      }
    })
    setData(next)
    setState({
      loading: false,
      error: failed === keys.length ? 'Could not load workforce data. Check your access and try again.' : '',
      partial: failed > 0 && failed < keys.length,
    })
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const today = todayISO()
  const activeEmployees = data.employees.filter((row) => ['active', 'on_probation'].includes(row.employment_status)).length
  const pendingLeave = useMemo(() => data.leave.filter((row) => row.status === 'pending'), [data.leave])
  const todayAttendance = useMemo(() => data.attendance.filter((row) => row.work_date === today), [data.attendance, today])
  const checkedInNow = todayAttendance.filter((row) => row.check_in && !row.check_out).length
  const topTeams = useMemo(
    () => [...data.teams].sort((a, b) => (b.member_count || 0) - (a.member_count || 0)).slice(0, 5),
    [data.teams],
  )
  const maxTeamSize = Math.max(...topTeams.map((team) => Number(team.member_count) || 0), 1)
  const loading = state.loading

  return (
    <div className="page-shell">
      <PageHeader
        eyebrow="Workforce overview"
        title={`${greeting()}, ${user?.first_name || 'there'}.`}
        description="Here’s a live snapshot of people and operations across your organization."
        actions={
          <>
            <Button variant="secondary" icon={Users} onClick={() => navigate('/app/employees')}>
              View employees
            </Button>
            <Button icon={CalendarOff} onClick={() => navigate('/app/leave')}>
              Review leave{pendingLeave.length ? ` (${pendingLeave.length})` : ''}
            </Button>
          </>
        }
      />

      {state.error ? (
        <div className="surface mb-5">
          <EmptyState
            icon={AlertCircle}
            title="Unable to load the overview"
            description={state.error}
            action={
              <Button variant="secondary" icon={RefreshCw} onClick={load}>
                Try again
              </Button>
            }
          />
        </div>
      ) : null}
      {state.partial ? (
        <div className="alert alert-warning mb-5" role="status">
          <AlertCircle size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
          <span>Some workforce modules could not be loaded for your role. Counts may be incomplete.</span>
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Employees"
          value={data.employees.length}
          hint={`${activeEmployees} active or on probation`}
          icon={Users}
          tone="indigo"
          loading={loading}
          onClick={() => navigate('/app/employees')}
        />
        <StatCard
          label="Departments"
          value={data.departments.length}
          hint="Organizational units"
          icon={Building2}
          tone="blue"
          loading={loading}
          onClick={() => navigate('/app/departments')}
        />
        <StatCard
          label="Teams"
          value={data.teams.length}
          hint="Collaborating groups"
          icon={UsersRound}
          tone="violet"
          loading={loading}
          onClick={() => navigate('/app/teams')}
        />
        <StatCard
          label="Pending leave"
          value={pendingLeave.length}
          hint={pendingLeave.length ? 'Awaiting review' : 'You’re all caught up'}
          icon={CalendarOff}
          tone="amber"
          loading={loading}
          onClick={() => navigate('/app/leave')}
        />
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <section className="surface p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h2 className="card-title">Teams</h2>
              <p className="mt-0.5 text-sm text-muted">Members per team</p>
            </div>
            <Link to="/app/teams" className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline">
              Manage <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>
          {loading ? (
            <LoadingCircle label="Loading teams…" size="sm" className="py-8" />
          ) : topTeams.length ? (
            <ul className="space-y-4">
              {topTeams.map((team) => (
                <li key={team.id}>
                  <div className="mb-1.5 flex items-center gap-2 text-sm">
                    <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: team.color || '#4f46e5' }} aria-hidden="true" />
                    <span className="min-w-0 flex-1 truncate font-medium text-heading">{team.name}</span>
                    <span className="shrink-0 text-xs tabular-nums text-muted">{team.member_count ?? 0} members</span>
                  </div>
                  <ProgressBar value={((Number(team.member_count) || 0) / maxTeamSize) * 100} tone="indigo" label={`${team.name} team size`} />
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              icon={UsersRound}
              title="No teams yet"
              description="Create a team to see its size and membership here."
              className="!py-6"
              action={
                <Button size="sm" variant="soft" onClick={() => navigate('/app/teams')}>
                  Go to teams
                </Button>
              }
            />
          )}
        </section>

        <section className="surface p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h2 className="card-title">Pending leave</h2>
              <p className="mt-0.5 text-sm text-muted">Requests waiting for review</p>
            </div>
            <Link to="/app/leave" className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline">
              Review all <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>
          {loading ? (
            <LoadingCircle label="Loading leave requests…" size="sm" className="py-8" />
          ) : pendingLeave.length ? (
            <ul className="divide-y divide-border">
              {pendingLeave.slice(0, 5).map((row) => {
                const name = row.employee_name || personLabel(row.employee)
                return (
                  <li key={row.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                    <Avatar name={name} size="sm" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-medium text-heading">{name}</div>
                      <div className="truncate text-xs tabular-nums text-muted">
                        {formatDate(row.start_date)} – {formatDate(row.end_date)}
                      </div>
                    </div>
                    <StatusBadge status="pending" />
                  </li>
                )
              })}
            </ul>
          ) : (
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <span className="grid size-11 place-items-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300">
                <CheckCircle2 size={22} aria-hidden="true" />
              </span>
              <p className="mt-3 text-sm font-semibold text-heading">You&apos;re all caught up</p>
              <p className="mt-1 text-sm text-muted">No pending leave requests need your review.</p>
            </div>
          )}
        </section>

        <section className="surface p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h2 className="card-title">Today at a glance</h2>
              <p className="mt-0.5 text-sm tabular-nums text-muted">{formatDate(today)}</p>
            </div>
          </div>
          <ul className="space-y-3">
            {[
              { icon: CalendarCheck, label: 'Attendance records today', value: todayAttendance.length, tone: 'bg-indigo-50 text-primary dark:bg-indigo-500/15 dark:text-indigo-300' },
              { icon: Clock3, label: 'Currently checked in', value: checkedInNow, tone: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300' },
              { icon: UserCheck, label: 'Active employees', value: activeEmployees, tone: 'bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300' },
              { icon: ShieldCheck, label: 'Availability updates', value: data.availability.length, tone: 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300' },
            ].map(({ icon: Icon, label, value, tone }) => (
              <li key={label} className="flex items-center gap-3">
                <span className={cls('grid size-9 shrink-0 place-items-center rounded-lg', tone)}>
                  <Icon size={17} aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1 text-sm text-body">{label}</span>
                {loading ? <Spinner className="size-4" label="Loading value" /> : <span className="text-base font-bold tabular-nums text-heading">{value}</span>}
              </li>
            ))}
          </ul>
          <div className="mt-5 flex flex-wrap gap-2 border-t border-border pt-4">
            <Button size="sm" variant="secondary" icon={CalendarCheck} onClick={() => navigate('/app/attendance')}>
              Attendance
            </Button>
            <Button size="sm" variant="secondary" icon={CalendarDays} onClick={() => navigate('/app/shifts')}>
              Schedules
            </Button>
            <Button size="sm" variant="secondary" icon={Network} onClick={() => navigate('/app/org-chart')}>
              Org chart
            </Button>
          </div>
        </section>
      </div>

      <p className="mt-5 flex items-start gap-2 text-xs leading-5 text-muted">
        <Briefcase size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
        Counts follow the active organization and your role’s access scope.
      </p>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Entry                                                               */
/* ------------------------------------------------------------------ */

function MyTimePage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const tabParam = searchParams.get('tab')
  const [active, setActive] = useState(['attendance', 'leave', 'availability'].includes(tabParam) ? tabParam : 'attendance')
  const sections = [
    { key: 'attendance', label: 'Attendance', content: <AttendancePage /> },
    { key: 'leave', label: 'Leave', content: <LeavePage /> },
    { key: 'availability', label: 'Availability', content: <AvailabilityPage /> },
  ]
  useEffect(() => {
    setActive(['attendance', 'leave', 'availability'].includes(tabParam) ? tabParam : 'attendance')
  }, [tabParam])
  const selectTab = (key) => {
    setActive(key)
    setSearchParams((current) => {
      const next = new URLSearchParams(current)
      next.set('tab', key)
      return next
    }, { replace: true })
  }
  const selected = sections.find((item) => item.key === active) || sections[0]
  return (
    <div>
      <div className="page-shell pb-0">
        <nav className="mb-4 flex flex-wrap gap-2" aria-label="My time sections" role="tablist">
          {sections.map((item) => (
            <button
              key={item.key}
              id={`my-time-tab-${item.key}`}
              type="button"
              role="tab"
              aria-selected={active === item.key}
              aria-controls="my-time-panel"
            onClick={() => selectTab(item.key)}
              className={cls('rounded-full px-4 py-2 text-sm font-semibold transition', active === item.key ? 'bg-[#432c85] text-white dark:bg-indigo-600' : 'bg-white/80 text-[#3c3e49] hover:bg-white dark:bg-slate-800/70 dark:text-slate-200 dark:hover:bg-slate-700')}
            >
              {item.label}
            </button>
          ))}
        </nav>
      </div>
      <div id="my-time-panel" role="tabpanel" aria-labelledby={`my-time-tab-${selected.key}`}>
        {selected.content}
      </div>
    </div>
  )
}

function EmployeeTasksPage() {
  const { rows, loading, error, load } = useCollection('/v1/tasks/?mine=true&page_size=100')
  const tasks = useMemo(() => [...rows].sort((a, b) => {
    if (!a.due_date) return 1
    if (!b.due_date) return -1
    return a.due_date.localeCompare(b.due_date)
  }), [rows])

  return (
    <div className="page-shell">
      <PageHeader eyebrow="My work" title="Tasks" description="Review tasks assigned to you across your projects." />
      {error ? <div className="surface p-5"><EmptyState icon={AlertCircle} title="Unable to load tasks" description={error} action={<Button variant="secondary" icon={RefreshCw} onClick={() => load()}>Try again</Button>} /></div> : loading ? (
        <LoadingCircle label="Loading tasks…" minHeight="220px" />
      ) : tasks.length ? (
        <div className="surface divide-y divide-border overflow-hidden">
          {tasks.map((task) => (
            <article key={task.id} className="flex flex-wrap items-center justify-between gap-3 p-4 sm:px-5">
              <div className="min-w-0 flex-1">
                <h2 className="truncate text-sm font-semibold text-heading">{task.title}</h2>
                <p className="mt-1 truncate text-xs text-muted">{task.project_name || 'Project'}{task.task_code ? ` · ${task.task_code}` : ''}{task.due_date ? ` · Due ${formatDate(task.due_date)}` : ''}</p>
              </div>
              <div className="flex items-center gap-2">
                {task.priority ? <span className="text-xs text-muted">{humanize(task.priority)}</span> : null}
                <StatusBadge status={task.status_name || task.status || 'to do'} />
              </div>
            </article>
          ))}
        </div>
      ) : <div className="surface p-5"><EmptyState icon={Layers} title="No tasks yet" description="Tasks assigned to you will appear here." /></div>}
    </div>
  )
}

export default function Workforce({ section = 'overview', user }) {
  if (section === 'overview') return <Overview user={user} />
  if (section === 'tasks') return <EmployeeTasksPage />
  if (section === 'time') return <MyTimePage />
  if (section === 'employees') return <EmployeesPage />
  if (section === 'clients') return <ClientsPage />
  if (section === 'departments') return <DepartmentsPage />
  if (section === 'teams') return <TeamsPage />
  if (section === 'shifts') return <ShiftsPage />
  if (section === 'attendance') return <AttendancePage />
  if (section === 'leave') return <LeavePage />
  if (section === 'availability') return <AvailabilityPage />
  if (section === 'org-chart') return <OrgChartPage />
  return (
    <div className="page-shell">
      <div className="surface">
        <EmptyState
          icon={Layers}
          title="Page not found"
          description="This workforce section is not available."
          action={
            <Link to="/app" className="btn btn-primary">
              Back to overview
            </Link>
          }
        />
      </div>
    </div>
  )
}
