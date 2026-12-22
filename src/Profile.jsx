import { useEffect, useMemo, useState } from 'react'
import { Camera, CheckCircle2, UserRound } from 'lucide-react'
import { useAuth } from './context/AuthContext'
import api from './lib/api'
import { errorMessage } from './lib/format'
import { Avatar, Button, ErrorAlert, Field, PageHeader, ProgressBar, toast } from './components/ui'

const EMPTY_PROFILE = {
  username: '', first_name: '', last_name: '', phone_number: '', bio: '', timezone: 'UTC', language: 'en',
}

function avatarUrl(value) {
  if (!value) return ''
  if (/^https?:\/\//i.test(value)) return value
  const apiRoot = (import.meta.env.VITE_API_URL || 'http://localhost:8000/api').replace(/\/api\/?$/, '')
  return new URL(value, `${apiRoot}/`).toString()
}

export default function ProfilePage() {
  const { user, setUser } = useAuth()
  const [form, setForm] = useState(EMPTY_PROFILE)
  const [avatarFile, setAvatarFile] = useState(null)
  const [preview, setPreview] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    // Clear any stale scroll lock left by a dismissed navigation drawer or modal.
    document.body.style.removeProperty('overflow')
  }, [])

  useEffect(() => {
    setForm({
      username: user?.username || '', first_name: user?.first_name || '', last_name: user?.last_name || '',
      phone_number: user?.phone_number || '', bio: user?.bio || '', timezone: user?.timezone || 'UTC', language: user?.language || 'en',
    })
  }, [user])

  useEffect(() => {
    if (!avatarFile) {
      setPreview('')
      return undefined
    }
    const url = URL.createObjectURL(avatarFile)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [avatarFile])

  const completion = useMemo(() => {
    const fields = [form.username, form.first_name, form.last_name, form.phone_number, form.bio, user?.avatar || avatarFile]
    const completed = fields.filter((value) => Boolean(String(value || '').trim())).length
    return { completed, total: fields.length, percent: Math.round((completed / fields.length) * 100) }
  }, [avatarFile, form, user?.avatar])

  const set = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }))

  const selectAvatar = (event) => {
    const file = event.target.files?.[0]
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setError('Choose an image file for your profile photo.')
      event.target.value = ''
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('Profile photos must be 5 MB or smaller.')
      event.target.value = ''
      return
    }
    setError('')
    setAvatarFile(file)
  }

  const saveProfile = async (event) => {
    event.preventDefault()
    setError('')
    if (!form.username.trim() || !form.first_name.trim() || !form.last_name.trim()) {
      setError('Add a username, first name, and last name to complete your profile.')
      return
    }
    setBusy(true)
    try {
      const body = new FormData()
      Object.entries(form).forEach(([key, value]) => body.append(key, value.trim()))
      if (avatarFile) body.append('avatar', avatarFile)
      const { data } = await api.patch('/auth/me/', body, { headers: { 'Content-Type': 'multipart/form-data' } })
      setUser(data)
      setAvatarFile(null)
      toast.success('Profile saved.')
    } catch (err) {
      setError(errorMessage(err, 'Unable to save your profile.'))
    } finally {
      setBusy(false)
    }
  }

  const picture = preview || avatarUrl(user?.avatar)
  const fullName = [form.first_name, form.last_name].filter(Boolean).join(' ') || user?.email || 'Your profile'

  return (
    <div className="page-shell">
      <PageHeader eyebrow="Account" title="My profile" description="Add your personal details so your teammates can recognize and contact you." />
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
        <form onSubmit={saveProfile} noValidate className="surface p-5 sm:p-7">
          <ErrorAlert message={error} onDismiss={() => setError('')} />
          <div className="mb-6 flex flex-wrap items-center gap-4 border-b border-border pb-6">
            <div className="relative">
              {picture ? <img src={picture} alt={`${fullName} profile`} className="size-14 rounded-full object-cover ring-4 ring-surface-2" /> : <Avatar name={fullName} size="xl" />}
              <span className="absolute -bottom-1 -right-1 grid size-8 place-items-center rounded-full border-2 border-surface bg-primary text-white"><Camera size={15} /></span>
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="truncate text-lg font-semibold text-heading">{fullName}</h2>
              <p className="truncate text-sm text-muted">{user?.email}</p>
              <label className="mt-2 inline-flex cursor-pointer items-center gap-2 text-sm font-semibold text-primary hover:underline">
                Change profile photo
                <input type="file" accept="image/*" className="sr-only" onChange={selectAvatar} />
              </label>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Username" htmlFor="profile-username" required hint="This is how you’ll appear to teammates.">
              <input id="profile-username" className="input" value={form.username} onChange={set('username')} maxLength={254} autoComplete="username" />
            </Field>
            <Field label="Email address" htmlFor="profile-email" hint="Email is used to sign in and can’t be changed here.">
              <input id="profile-email" className="input" value={user?.email || ''} readOnly />
            </Field>
            <Field label="First name" htmlFor="profile-first-name" required>
              <input id="profile-first-name" className="input" value={form.first_name} onChange={set('first_name')} maxLength={150} autoComplete="given-name" />
            </Field>
            <Field label="Last name" htmlFor="profile-last-name" required>
              <input id="profile-last-name" className="input" value={form.last_name} onChange={set('last_name')} maxLength={150} autoComplete="family-name" />
            </Field>
            <Field label="Phone number" htmlFor="profile-phone">
              <input id="profile-phone" type="tel" className="input" value={form.phone_number} onChange={set('phone_number')} maxLength={32} autoComplete="tel" />
            </Field>
            <Field label="Time zone" htmlFor="profile-timezone">
              <input id="profile-timezone" className="input" value={form.timezone} onChange={set('timezone')} placeholder="Asia/Kathmandu" />
            </Field>
            <Field label="Language" htmlFor="profile-language">
              <input id="profile-language" className="input" value={form.language} onChange={set('language')} maxLength={16} placeholder="en" />
            </Field>
            <div className="sm:col-span-2">
              <Field label="About you" htmlFor="profile-bio" hint="A short introduction helps your team know you better.">
                <textarea id="profile-bio" className="textarea" rows={4} value={form.bio} onChange={set('bio')} maxLength={1000} />
              </Field>
            </div>
          </div>
          <div className="mt-6 flex justify-end">
            <Button type="submit" loading={busy} icon={CheckCircle2}>Save profile</Button>
          </div>
        </form>

        <aside className="surface h-fit p-5 sm:p-6">
          <span className="grid size-10 place-items-center rounded-xl bg-indigo-50 text-primary dark:bg-indigo-500/15 dark:text-indigo-300"><UserRound size={20} /></span>
          <h2 className="mt-4 text-base font-semibold text-heading">Account completion</h2>
          <p className="mt-1 text-sm text-muted">Complete your personal details so your account is ready for the team.</p>
          <div className="mt-5 flex items-center justify-between text-sm">
            <span className="text-body">Profile details</span>
            <span className="font-semibold tabular-nums text-heading">{completion.percent}%</span>
          </div>
          <ProgressBar value={completion.percent} className="mt-2" />
          <p className="mt-2 text-xs text-muted">{completion.completed} of {completion.total} details added</p>
        </aside>
      </div>
    </div>
  )
}
