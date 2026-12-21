import { useEffect, useState } from 'react'
import api from './lib/api'
import { errorMessage, getList, humanize } from './lib/format'
import { Alert, Button, EmptyState, Field, toast } from './components/ui'

const EMPTY_FORM = { membership_id: '', can_view_details: false, can_view_progress: false, can_comment: false, can_upload: false, shared_task_ids: [], shared_milestone_ids: [], shared_document_ids: [] }

export default function ProjectClientSharing({ projectId }) {
  const [clients, setClients] = useState([])
  const [shares, setShares] = useState([])
  const [tasks, setTasks] = useState([])
  const [milestones, setMilestones] = useState([])
  const [documents, setDocuments] = useState([])
  const [form, setForm] = useState(EMPTY_FORM)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const load = async () => {
    setLoading(true)
    try {
      const results = await Promise.all([
        api.get('/v1/project-client-shares/'),
        api.get('/v1/tasks/', { params: { project: projectId, page_size: 100 } }),
        api.get('/v1/milestones/'),
        api.get('/v1/documents/', { params: { project: projectId, page_size: 100 } }),
      ])
      const shareData = results[0].data || {}
      setClients(shareData.clients || [])
      setShares((shareData.shares || []).filter(row => String(row.project_id) === String(projectId)))
      setTasks(getList(results[1].data))
      setMilestones(getList(results[2].data).filter(row => String(row.project) === String(projectId)))
      setDocuments(getList(results[3].data).filter(row => String(row.project) === String(projectId) && row.has_file))
      setError('')
    } catch (err) {
      setError(errorMessage(err, 'Client access settings could not be loaded.'))
    } finally { setLoading(false) }
  }
  useEffect(() => { load() }, [projectId])
  const save = async event => {
    event.preventDefault()
    setBusy(true); setError('')
    try {
      await api.post('/v1/project-client-shares/', { ...form, project_id: projectId })
      setForm(EMPTY_FORM)
      toast.success('Project access shared with the client.')
      await load()
    } catch (err) { setError(errorMessage(err, 'Client project access could not be saved.')) }
    finally { setBusy(false) }
  }
  const revoke = async share => {
    setBusy(true); setError('')
    try {
      await api.delete('/v1/project-client-shares/', { data: { share_id: share.id } })
      toast.success('Client project access revoked.')
      await load()
    } catch (err) { setError(errorMessage(err, 'Client access could not be revoked.')) }
    finally { setBusy(false) }
  }
  const toggle = key => event => setForm(current => ({ ...current, [key]: event.target.checked }))
  const multiple = (key, event) => setForm(current => ({ ...current, [key]: Array.from(event.target.selectedOptions, option => option.value) }))
  return <section className="surface p-5 sm:p-6">
    <h2 className="card-title">Client project access</h2>
    <p className="mt-1 text-sm text-muted">Clients see only this project and resources selected below. Access starts private.</p>
    {error ? <Alert tone="error" className="mt-4">{error}</Alert> : null}
    <form onSubmit={save} className="mt-5 space-y-4">
      <Field label="Client account" required><select className="select w-full" required value={form.membership_id} onChange={event => setForm(current => ({ ...current, membership_id: event.target.value }))}><option value="">Select an active client</option>{clients.map(client => <option key={client.id} value={client.id}>{client.name} · {client.email}</option>)}</select></Field>
      <div className="grid gap-2 sm:grid-cols-2">{[['can_view_details','Share project description and dates'],['can_view_progress','Share selected tasks and milestones'],['can_comment','Allow comments on shared tasks'],['can_upload','Allow client uploads']].map(([key,label]) => <label key={key} className="flex items-center gap-2 rounded-lg border border-border p-3 text-sm text-body"><input type="checkbox" checked={form[key]} onChange={toggle(key)} />{label}</label>)}</div>
      {form.can_view_progress ? <div className="grid gap-4 md:grid-cols-2"><Field label="Shared tasks"><select multiple className="select min-h-32 w-full" value={form.shared_task_ids} onChange={event => multiple('shared_task_ids', event)}>{tasks.map(task => <option key={task.id} value={task.id}>{task.task_code} · {task.title}</option>)}</select></Field><Field label="Shared milestones"><select multiple className="select min-h-32 w-full" value={form.shared_milestone_ids} onChange={event => multiple('shared_milestone_ids', event)}>{milestones.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></Field></div> : null}
      <Field label="Shared documents"><select multiple className="select min-h-24 w-full" value={form.shared_document_ids} onChange={event => multiple('shared_document_ids', event)}>{documents.map(doc => <option key={doc.id} value={doc.id}>{doc.title}</option>)}</select></Field>
      <Button type="submit" loading={busy} disabled={!clients.length}>Share selected access</Button>
      {!clients.length ? <p className="text-xs text-muted">Create or invite a client membership before sharing a project.</p> : null}
    </form>
    <div className="mt-6 border-t border-border pt-4"><h3 className="text-sm font-semibold text-heading">Current shares</h3>{loading ? <p className="mt-3 text-sm text-muted">Loading client access…</p> : !shares.length ? <EmptyState title="No clients have access" description="This project is private from clients until you share it." /> : <ul className="mt-3 divide-y divide-border">{shares.map(share => <li key={share.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><div><div className="text-sm font-medium text-heading">{share.client_email}</div><div className="mt-1 text-xs text-muted">{[share.can_view_details && 'details',share.can_view_progress && 'progress',share.can_comment && 'comments',share.can_upload && 'uploads'].filter(Boolean).map(humanize).join(' · ') || 'Project status only'}</div></div><Button size="sm" variant="secondary" disabled={busy || !share.is_active} onClick={() => revoke(share)}>{share.is_active?'Revoke access':'Revoked'}</Button></li>)}</ul>}</div>
  </section>
}
