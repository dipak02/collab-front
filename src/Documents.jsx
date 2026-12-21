import { useCallback, useEffect, useState } from 'react'
import { ArrowLeft, FileText, FolderPlus, History, MessageSquare, Plus, Search, Star, Upload } from 'lucide-react'
import api from './lib/api'

const items = (data) => data?.results || data?.data || data || []

export default function Documents() {
  const [documents, setDocuments] = useState([])
  const [folders, setFolders] = useState([])
  const [selected, setSelected] = useState(null)
  const [versions, setVersions] = useState([])
  const [comments, setComments] = useState([])
  const [query, setQuery] = useState('')
  const [body, setBody] = useState('')
  const [comment, setComment] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    setError('')
    try {
      const [docs, dirs] = await Promise.all([api.get('/v1/documents/', { params: query ? { q: query } : {} }), api.get('/v1/folders/')])
      setDocuments(items(docs.data)); setFolders(items(dirs.data))
    } catch (err) { setError(err.response?.data?.detail || 'Could not load documents.') }
  }, [query])
  useEffect(() => { load() }, [load])

  const open = async (document) => {
    setSelected(document); setBody(typeof document.content === 'string' ? document.content : document.content?.text || '')
    try {
      const [v, c] = await Promise.all([api.get(`/v1/documents/${document.id}/versions/`), api.get('/v1/document-comments/', { params: { document: document.id } })])
      setVersions(items(v.data)); setComments(items(c.data).filter((row) => row.document === document.id))
    } catch { setVersions([]); setComments([]) }
  }
  const createDocument = async () => {
    setBusy(true); setError('')
    try { const { data } = await api.post('/v1/documents/', { title: 'Untitled document', content: { text: '' }, document_type: 'rich_text', visibility: 'organization' }); await load(); await open(data) }
    catch (err) { setError(err.response?.data?.detail || 'Could not create document.') } finally { setBusy(false) }
  }
  const createFolder = async () => {
    const name = window.prompt('Folder name')
    if (!name?.trim()) return
    try { await api.post('/v1/folders/', { name: name.trim(), visibility: 'organization' }); await load() }
    catch (err) { setError(err.response?.data?.detail || 'Could not create folder.') }
  }
  const upload = async (event) => {
    const files = [...event.target.files || []]
    if (!files.length) return
    const data = new FormData(); files.forEach((file) => data.append('files', file)); data.append('visibility', 'organization')
    setBusy(true); setError('')
    try { await api.post('/v1/documents/upload/', data, { headers: { 'Content-Type': 'multipart/form-data' } }); await load() }
    catch (err) { setError(err.response?.data?.detail || Object.values(err.response?.data || {}).flat().join(' ') || 'Upload failed.') }
    finally { setBusy(false); event.target.value = '' }
  }
  const save = async () => {
    setBusy(true); setError('')
    try { const { data } = await api.patch(`/v1/documents/${selected.id}/`, { title: selected.title, description: selected.description, content: { text: body }, revision: selected.revision }); setSelected(data); await load() }
    catch (err) { setError(err.response?.data?.detail || 'Save failed. Reload the document to resolve a revision conflict.') }
    finally { setBusy(false) }
  }
  const addComment = async (event) => {
    event.preventDefault()
    try { await api.post('/v1/document-comments/', { document: selected.id, body: comment }); setComment(''); const { data } = await api.get('/v1/document-comments/'); setComments(items(data).filter((row) => row.document === selected.id)) }
    catch (err) { setError(err.response?.data?.detail || 'Could not add comment.') }
  }

  return <main className="mx-auto max-w-6xl px-5 py-8 sm:px-10">
    {error && <div className="mb-5 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}
    {selected ? <><button onClick={() => setSelected(null)} className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-indigo-700"><ArrowLeft size={16} /> Documents</button><section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-8"><div className="flex flex-wrap items-center justify-between gap-3"><input aria-label="Document title" value={selected.title} onChange={(e) => setSelected({ ...selected, title: e.target.value })} className="min-w-0 flex-1 border-0 text-2xl font-bold text-slate-900 outline-none" /><button onClick={save} disabled={busy} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">{busy ? 'Saving…' : 'Save version'}</button></div><div className="mt-2 text-xs text-slate-400">Revision {selected.revision} · Version {selected.version_number}</div><textarea aria-label="Document content" value={body} onChange={(e) => setBody(e.target.value)} placeholder="Write your document…" className="mt-6 min-h-[320px] w-full resize-y rounded-xl border border-slate-200 p-4 text-sm leading-7 text-slate-700 outline-none focus:border-indigo-400" />{selected.has_file && <a className="mt-3 inline-flex text-sm font-semibold text-indigo-700" href={`${api.defaults.baseURL}${selected.download_url}`} target="_blank" rel="noreferrer">Download {selected.original_filename}</a>}<div className="mt-8 grid gap-7 lg:grid-cols-2"><section><h2 className="mb-3 flex items-center gap-2 font-bold text-slate-800"><MessageSquare size={17} /> Comments</h2><form onSubmit={addComment} className="flex gap-2"><input value={comment} onChange={(e) => setComment(e.target.value)} required placeholder="Add a comment" className="min-w-0 flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm" /><button className="rounded-lg bg-slate-900 px-3 text-sm font-semibold text-white">Post</button></form><div className="mt-3 space-y-2">{comments.map((row) => <article key={row.id} className="rounded-lg bg-slate-50 p-3"><strong className="text-xs">{row.author_name}</strong><p className="mt-1 text-sm text-slate-600">{row.body}</p></article>)}</div></section><section><h2 className="mb-3 flex items-center gap-2 font-bold text-slate-800"><History size={17} /> Version history</h2>{versions.map((version) => <div key={version.id} className="flex items-center justify-between border-b border-slate-100 py-2 text-sm"><span>Version {version.number} · {version.modified_by_name}</span><span className="text-xs text-slate-400">{new Date(version.created_at).toLocaleDateString()}</span></div>)}</section></div></section></> : <><div className="mb-7 flex flex-wrap items-center justify-between gap-4"><div><div className="text-xs font-bold uppercase tracking-widest text-indigo-600">Workspace library</div><h1 className="mt-2 text-2xl font-bold text-slate-900">Documents & knowledge</h1><p className="mt-1 text-sm text-slate-500">Create, organize, upload, and review shared workspace documents.</p></div><div className="flex flex-wrap gap-2"><button onClick={createFolder} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700"><FolderPlus size={16} /> Folder</button><label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700"><Upload size={16} /> Upload<input type="file" multiple className="hidden" onChange={upload} /></label><button onClick={createDocument} disabled={busy} className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-3 py-2 text-sm font-semibold text-white disabled:opacity-60"><Plus size={16} /> New document</button></div></div><div className="relative mb-5 max-w-md"><Search size={16} className="absolute left-3 top-3 text-slate-400" /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search documents" className="h-10 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm outline-none focus:border-indigo-400" /></div><div className="mb-6 flex flex-wrap gap-2">{folders.map((folder) => <div key={folder.id} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600">📁 {folder.name} <span className="text-slate-400">{folder.document_count || 0}</span></div>)}</div>{documents.length ? <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{documents.map((doc) => <button key={doc.id} onClick={() => open(doc)} className="rounded-xl border border-slate-200 bg-white p-4 text-left transition hover:border-indigo-300 hover:shadow-sm"><div className="flex items-start justify-between"><span className="grid size-9 place-items-center rounded-lg bg-indigo-50 text-indigo-600"><FileText size={18} /></span>{doc.is_starred && <Star size={16} className="fill-amber-400 text-amber-400" />}</div><h2 className="mt-3 truncate font-bold text-slate-800">{doc.title}</h2><p className="mt-1 line-clamp-2 min-h-10 text-xs text-slate-500">{doc.description || doc.original_filename || 'Workspace document'}</p><div className="mt-3 flex justify-between text-[11px] text-slate-400"><span>{doc.owner_name}</span><span>v{doc.version_number} · {new Date(doc.updated_at).toLocaleDateString()}</span></div></button>)}</div> : <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center"><FileText className="mx-auto text-slate-400" size={28} /><h2 className="mt-3 font-semibold text-slate-800">No documents found</h2><p className="mt-1 text-sm text-slate-500">Create a document or upload files to start your library.</p></div>}</>}
  </main>
}
