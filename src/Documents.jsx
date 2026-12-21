import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Archive, ArrowDownToLine, ArrowLeft, BookOpen, Check, Clock3, FileText, Folder, FolderPlus, Grid2X2, History, List, MessageSquare, MoreHorizontal, Plus, RotateCcw, Search, Share2, Star, Trash2, Upload, X } from 'lucide-react'
import api from './lib/api'
import { EditorContent, useEditor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Underline from '@tiptap/extension-underline'
import Highlight from '@tiptap/extension-highlight'
import TextAlign from '@tiptap/extension-text-align'
import Link from '@tiptap/extension-link'
import Image from '@tiptap/extension-image'
import { Table } from '@tiptap/extension-table'
import TableRow from '@tiptap/extension-table-row'
import TableCell from '@tiptap/extension-table-cell'
import TableHeader from '@tiptap/extension-table-header'
import TaskList from '@tiptap/extension-task-list'
import TaskItem from '@tiptap/extension-task-item'

const rows = (data) => data?.results || data?.data || data || []
const message = (error, fallback) => error.response?.data?.detail || Object.values(error.response?.data || {}).flat().join(' ') || fallback
const tabs = [['all', 'All documents'], ['mine', 'My documents'], ['starred', 'Starred'], ['shared', 'Shared with me'], ['archived', 'Archived'], ['trash', 'Trash']]
const shortDate = (value) => value ? new Date(value).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : '—'

function ActionButton({ children, onClick, primary = false, disabled = false, title }) {
  return <button title={title} disabled={disabled} onClick={onClick} className={`inline-flex min-h-9 items-center justify-center gap-2 rounded-lg px-3 text-xs font-semibold transition disabled:cursor-wait disabled:opacity-50 ${primary ? 'bg-indigo-600 text-white hover:bg-indigo-700' : 'border border-slate-200 bg-white text-slate-700 hover:border-indigo-200 hover:bg-indigo-50'}`}>{children}</button>
}

function Modal({ title, close, children }) {
  return <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/40 p-4" onMouseDown={close}><section role="dialog" aria-modal="true" aria-label={title} className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl sm:p-6" onMouseDown={(event) => event.stopPropagation()}><div className="mb-5 flex items-center justify-between"><h2 className="text-lg font-bold text-slate-900">{title}</h2><button aria-label="Close" onClick={close} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"><X size={17} /></button></div>{children}</section></div>
}

export default function Documents() {
  const [documents, setDocuments] = useState([])
  const [folders, setFolders] = useState([])
  const [tab, setTab] = useState('all')
  const [folder, setFolder] = useState(null)
  const [query, setQuery] = useState('')
  const [ordering, setOrdering] = useState('-updated_at')
  const [layout, setLayout] = useState('grid')
  const [selected, setSelected] = useState(null)
  const [versions, setVersions] = useState([])
  const [comments, setComments] = useState([])
  const [comment, setComment] = useState('')
  const [draft, setDraft] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [shareOpen, setShareOpen] = useState(false)
  const [shareEmail, setShareEmail] = useState('')
  const [shareLevel, setShareLevel] = useState('viewer')
  const [shares, setShares] = useState([])
  const [kb, setKb] = useState(false)
  const autosaveTimer = useRef(null)
  useEffect(() => () => window.clearTimeout(autosaveTimer.current), [])

  const load = useCallback(async () => {
    setError('')
    try {
      const params = { ordering, ...(tab !== 'all' ? { scope: tab } : {}), ...(folder ? { folder } : {}), ...(query.trim() ? { q: query.trim() } : {}) }
      const [docs, dirs] = await Promise.all([api.get('/v1/documents/', { params }), api.get('/v1/folders/')])
      setDocuments(rows(docs.data)); setFolders(rows(dirs.data))
    } catch (err) { setError(message(err, 'Could not load documents.')) }
  }, [folder, ordering, query, tab])
  useEffect(() => { load() }, [load])

  const open = async (document) => {
    setSelected(document); setDraft(document.content || { type: 'doc', content: [{ type: 'paragraph' }] })
    setError('')
    try {
      const [v, c, s] = await Promise.all([api.get(`/v1/documents/${document.id}/versions/`), api.get('/v1/document-comments/', { params: { document: document.id } }), api.get('/v1/document-shares/', { params: { document: document.id } })])
      setVersions(rows(v.data)); setComments(rows(c.data).filter((row) => row.document === document.id)); setShares(rows(s.data))
    } catch (err) { setError(message(err, 'Some document details could not be loaded.')); setVersions([]); setComments([]); setShares([]) }
  }

  const createDocument = async (type = 'rich_text') => {
    setBusy(true); setError('')
    try { const { data } = await api.post('/v1/documents/', { title: type === 'article' ? 'Untitled article' : 'Untitled document', content: { type: 'doc', content: [{ type: 'paragraph' }] }, document_type: type, visibility: 'organization' }); if (type === 'article') await api.post('/v1/knowledge-articles/', { document: data.id }); await load(); await open(data) }
    catch (err) { setError(message(err, 'Could not create document.')) } finally { setBusy(false) }
  }
  const createFolder = async () => {
    const name = window.prompt('Folder name')
    if (!name?.trim()) return
    try { await api.post('/v1/folders/', { name: name.trim(), visibility: 'organization', parent: folder || null }); await load(); setNotice('Folder created.') }
    catch (err) { setError(message(err, 'Could not create folder.')) }
  }
  const upload = async (event) => {
    const files = [...(event.target.files || [])]
    if (!files.length) return
    const data = new FormData(); files.forEach((file) => data.append('files', file)); data.append('visibility', 'organization'); if (folder) data.append('folder', folder)
    setBusy(true); setError('')
    try { await api.post('/v1/documents/upload/', data, { headers: { 'Content-Type': 'multipart/form-data' }, onUploadProgress: (progress) => setNotice(`Uploading ${Math.round((progress.loaded * 100) / (progress.total || progress.loaded))}%`) }); setNotice('Upload complete.'); await load() }
    catch (err) { setError(message(err, 'Upload failed.')) } finally { setBusy(false); event.target.value = '' }
  }
  const save = async () => {
    if (!selected) return
    setBusy(true); setError('')
    try { const { data } = await api.patch(`/v1/documents/${selected.id}/`, { title: selected.title, description: selected.description, content: draft, revision: selected.revision }); setSelected(data); setNotice('Saved as version ' + data.version_number); await load() }
    catch (err) { setError(message(err, 'Save failed. Reload the document to resolve a revision conflict.')) } finally { setBusy(false) }
  }
  const editContent = (content) => {
    setDraft(content)
    if (!selected) return
    window.clearTimeout(autosaveTimer.current)
    autosaveTimer.current = window.setTimeout(async () => {
      try {
        const { data } = await api.patch(`/v1/documents/${selected.id}/`, { title: selected.title, description: selected.description, content, revision: selected.revision })
        setSelected((current) => current?.id === data.id ? data : current)
        setNotice('Autosaved')
      } catch (err) { setError(message(err, 'Autosave failed. Use Save to retry.')) }
    }, 1000)
  }
  const download = async (document) => {
    try { const response = await api.get(`/v1/documents/${document.id}/download/`, { responseType: 'blob' }); const url = URL.createObjectURL(response.data); const link = window.document.createElement('a'); link.href = url; link.download = document.original_filename || document.title; link.click(); URL.revokeObjectURL(url) }
    catch (err) { setError(message(err, 'Download failed.')) }
  }
  const toggleStar = async (document) => { try { await api.post(`/v1/documents/${document.id}/star/`); await load() } catch (err) { setError(message(err, 'Could not update star.')) } }
  const trash = async (document) => { if (!window.confirm(`Move “${document.title}” to trash?`)) return; try { await api.delete(`/v1/documents/${document.id}/`); setNotice('Moved to trash.'); if (selected?.id === document.id) setSelected(null); await load() } catch (err) { setError(message(err, 'Could not delete document.')) } }
  const restore = async (document) => { try { await api.post(`/v1/documents/${document.id}/restore/`); setNotice('Document restored.'); await load() } catch (err) { setError(message(err, 'Could not restore document.')) } }
  const archive = async (document) => { if (!window.confirm(`Archive “${document.title}”?`)) return; try { await api.post(`/v1/documents/${document.id}/archive/`); await load() } catch (err) { setError(message(err, 'Could not archive document.')) } }
  const restoreVersion = async (version) => { if (!window.confirm(`Restore version ${version.number}? The current version will remain in history.`)) return; try { const { data } = await api.post(`/v1/document-versions/${version.id}/restore/`); await open(data); await load(); setNotice(`Restored version ${version.number} as a new version.`) } catch (err) { setError(message(err, 'Could not restore version.')) } }
  const addComment = async (event) => { event.preventDefault(); try { await api.post('/v1/document-comments/', { document: selected.id, body: comment }); setComment(''); const { data } = await api.get('/v1/document-comments/', { params: { document: selected.id } }); setComments(rows(data).filter((row) => row.document === selected.id)) } catch (err) { setError(message(err, 'Could not add comment.')) } }
  const share = async (event) => { event.preventDefault(); try { const { data } = await api.get('/v1/employees/', { params: { search: shareEmail } }); const employee = rows(data).find((person) => person.email?.toLowerCase() === shareEmail.trim().toLowerCase()); const userId = employee?.user || employee?.user_id; if (!userId) throw new Error('No active organization member matches that email.'); await api.post('/v1/document-shares/', { document: selected.id, user: userId, level: shareLevel }); const { data: updated } = await api.get('/v1/document-shares/', { params: { document: selected.id } }); setShares(rows(updated)); setShareEmail(''); setNotice('Document shared.') } catch (err) { setError(message(err, 'Could not share document. Check the email and try again.')) } }
  const removeShare = async (id) => { try { await api.delete(`/v1/document-shares/${id}/`); setShares((current) => current.filter((shareRow) => shareRow.id !== id)) } catch (err) { setError(message(err, 'Could not remove access.')) } }
  const foldersHere = useMemo(() => folders.filter((item) => (item.parent || null) === folder), [folders, folder])

  return <main className="mx-auto max-w-7xl px-4 py-6 sm:px-8 sm:py-9">
    {error && <div role="alert" className="mb-4 flex items-start justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700"><span>{error}</span><button aria-label="Dismiss error" onClick={() => setError('')}><X size={16} /></button></div>}
    {notice && <div className="mb-4 flex items-start justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700"><span>{notice}</span><button aria-label="Dismiss notice" onClick={() => setNotice('')}><X size={16} /></button></div>}
    {selected ? <>
      <button onClick={() => setSelected(null)} className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-indigo-700"><ArrowLeft size={16} /> Back to library</button>
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"><header className="flex flex-wrap items-center gap-3 border-b border-slate-100 p-4 sm:px-6"><input aria-label="Document title" value={selected.title} onChange={(e) => setSelected({ ...selected, title: e.target.value })} className="min-w-0 flex-1 rounded-lg border border-transparent px-2 py-2 text-xl font-bold text-slate-900 outline-none focus:border-indigo-200" /><span className="text-xs text-slate-400">v{selected.version_number} · rev {selected.revision}</span><ActionButton onClick={() => setShareOpen(true)}><Share2 size={15} /> Share</ActionButton><ActionButton onClick={save} primary disabled={busy}><Check size={15} /> {busy ? 'Saving…' : 'Save'}</ActionButton></header>
        <div className="grid lg:grid-cols-[minmax(0,1fr)_300px]"><section className="min-w-0 p-4 sm:p-7"><p className="mb-3 text-xs text-slate-400">{selected.document_type.replaceAll('_', ' ')} · Last edited {shortDate(selected.updated_at)}</p>
          {selected.has_file ? <div className="rounded-xl border border-slate-200 bg-slate-50 p-5"><div className="flex items-center gap-3"><FileText className="text-indigo-600" /><div className="min-w-0"><div className="truncate text-sm font-semibold text-slate-800">{selected.original_filename}</div><div className="text-xs text-slate-500">{(selected.file_size / 1024 / 1024).toFixed(2)} MB · Private file</div></div></div><div className="mt-4 flex gap-2"><ActionButton onClick={() => download(selected)}><ArrowDownToLine size={15} /> Secure download</ActionButton><label className="inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700"><Upload size={15} /> Replace<input type="file" className="hidden" onChange={async (event) => { const file = event.target.files?.[0]; if (!file) return; const form = new FormData(); form.append('file', file); form.append('revision', selected.revision); try { const { data } = await api.post(`/v1/documents/${selected.id}/replace_file/`, form); await open(data); await load() } catch (err) { setError(message(err, 'Could not replace file.')) } event.target.value = '' }} /></label></div></div> : <RichTextEditor key={selected.id} initialContent={selected.content} onChange={editContent} />}
          <div className="mt-8 grid gap-8 xl:grid-cols-2"><section><h3 className="mb-3 flex items-center gap-2 font-bold text-slate-800"><MessageSquare size={16} /> Discussion</h3><form onSubmit={addComment} className="flex gap-2"><input value={comment} onChange={(e) => setComment(e.target.value)} required placeholder="Add a comment" className="min-w-0 flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm" /><ActionButton primary>Post</ActionButton></form><div className="mt-3 space-y-2">{comments.map((row) => <article key={row.id} className="rounded-lg bg-slate-50 p-3"><strong className="text-xs text-slate-700">{row.author_name}</strong><p className="mt-1 whitespace-pre-wrap text-sm text-slate-600">{row.body}</p></article>)}{!comments.length && <p className="text-xs text-slate-400">No comments yet.</p>}</div></section><section><h3 className="mb-3 flex items-center gap-2 font-bold text-slate-800"><History size={16} /> Version history</h3><div className="max-h-72 space-y-1 overflow-auto">{versions.map((version) => <div key={version.id} className="flex items-center justify-between gap-3 rounded-lg border-b border-slate-100 py-2 text-xs"><span className="min-w-0 truncate font-semibold text-slate-700">v{version.number} · {version.modified_by_name}</span><span className="shrink-0 text-slate-400">{shortDate(version.created_at)}</span>{version.number !== selected.version_number && <button onClick={() => restoreVersion(version)} className="text-indigo-600 hover:text-indigo-800">Restore</button>}</div>)}{!versions.length && <p className="text-xs text-slate-400">No previous versions.</p>}</div></section></div>
        </section><aside className="border-t border-slate-100 bg-slate-50/70 p-4 sm:p-5 lg:border-l lg:border-t-0"><h3 className="font-bold text-slate-800">Document details</h3><dl className="mt-4 space-y-3 text-xs"><div><dt className="text-slate-400">Owner</dt><dd className="mt-1 font-medium text-slate-700">{selected.owner_name}</dd></div><div><dt className="text-slate-400">Visibility</dt><dd className="mt-1 font-medium capitalize text-slate-700">{selected.visibility}</dd></div><div><dt className="text-slate-400">Updated</dt><dd className="mt-1 font-medium text-slate-700">{shortDate(selected.updated_at)}</dd></div></dl><button onClick={() => toggleStar(selected)} className="mt-5 inline-flex items-center gap-2 text-xs font-semibold text-slate-600"><Star size={15} className={selected.is_starred ? 'fill-amber-400 text-amber-400' : ''} /> {selected.is_starred ? 'Remove star' : 'Star document'}</button></aside></div></section>
    </> : <>
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><div className="text-[10px] font-bold uppercase tracking-[.18em] text-indigo-600">Workspace library</div><h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Documents & knowledge</h1><p className="mt-1 text-sm text-slate-500">Find, organize, share, and maintain your organization’s knowledge.</p></div><div className="flex flex-wrap gap-2"><ActionButton onClick={() => setKb((value) => !value)}><BookOpen size={15} /> {kb ? 'Documents' : 'Knowledge base'}</ActionButton><ActionButton onClick={createFolder}><FolderPlus size={15} /> New folder</ActionButton><label className="inline-flex min-h-9 cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-indigo-50"><Upload size={15} /> Upload files<input type="file" multiple className="hidden" onChange={upload} /></label><ActionButton primary disabled={busy} onClick={() => createDocument()}><Plus size={15} /> New document</ActionButton></div></div>
      {kb ? <KnowledgeBase onOpen={open} onCreate={() => createDocument('article')} onError={setError} /> : <>
        <div className="mb-5 grid gap-3 sm:grid-cols-3"><Metric icon={<FileText size={16} />} label="Documents" value={documents.length} /><Metric icon={<Clock3 size={16} />} label="My recent" value={documents.filter((doc) => doc.owner_name).length} /><Metric icon={<Star size={16} />} label="Starred" value={documents.filter((doc) => doc.is_starred).length} /></div>
        <div className="mb-4 flex flex-wrap gap-1 border-b border-slate-200">{tabs.map(([key, title]) => <button key={key} onClick={() => { setTab(key); setFolder(null) }} className={`border-b-2 px-3 py-2.5 text-xs font-semibold transition ${tab === key ? 'border-indigo-600 text-indigo-700' : 'border-transparent text-slate-500 hover:text-slate-800'}`}>{title}</button>)}</div>
        <div className="mb-4 flex flex-col gap-3 sm:flex-row"><label className="relative min-w-0 flex-1"><Search size={16} className="absolute left-3 top-3 text-slate-400" /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search documents by title or filename" className="h-10 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm outline-none focus:border-indigo-400" /></label><select aria-label="Sort documents" value={ordering} onChange={(e) => setOrdering(e.target.value)} className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-600"><option value="-updated_at">Recently updated</option><option value="title">Name A–Z</option><option value="-title">Name Z–A</option><option value="-created_at">Newest created</option></select><div className="flex rounded-lg border border-slate-200 bg-white p-1"><button aria-label="Grid view" onClick={() => setLayout('grid')} className={`rounded-md p-2 ${layout === 'grid' ? 'bg-indigo-50 text-indigo-700' : 'text-slate-400'}`}><Grid2X2 size={15} /></button><button aria-label="List view" onClick={() => setLayout('list')} className={`rounded-md p-2 ${layout === 'list' ? 'bg-indigo-50 text-indigo-700' : 'text-slate-400'}`}><List size={15} /></button></div></div>
        {folder && <button onClick={() => setFolder(null)} className="mb-3 inline-flex items-center gap-2 text-xs font-semibold text-indigo-700"><ArrowLeft size={14} /> All folders</button>}
        {foldersHere.length > 0 && <section className="mb-5"><h2 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">Folders</h2><div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">{foldersHere.map((item) => <button key={item.id} onClick={() => setFolder(item.id)} className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 text-left hover:border-indigo-300"><Folder size={18} className="text-indigo-500" /><span className="min-w-0 flex-1 truncate text-xs font-semibold text-slate-700">{item.name}</span><span className="text-[10px] text-slate-400">{item.document_count || 0}</span></button>)}</div></section>}
        {documents.length ? <div className={layout === 'grid' ? 'grid gap-3 sm:grid-cols-2 xl:grid-cols-3' : 'overflow-hidden rounded-xl border border-slate-200 bg-white'}>{documents.map((doc) => <DocumentTile key={doc.id} doc={doc} layout={layout} onOpen={() => open(doc)} onStar={() => toggleStar(doc)} onDownload={() => download(doc)} onTrash={() => trash(doc)} onRestore={() => restore(doc)} onArchive={() => archive(doc)} inTrash={tab === 'trash'} />)}</div> : <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center"><FileText className="mx-auto text-slate-400" size={28} /><h2 className="mt-3 font-semibold text-slate-800">Nothing here yet</h2><p className="mt-1 text-sm text-slate-500">{tab === 'trash' ? 'Deleted documents will appear here.' : 'Create a document or upload files to start your library.'}</p></div>}
      </>}
    </>}
    {shareOpen && selected && <Modal title="Share document" close={() => setShareOpen(false)}><p className="mb-4 text-sm text-slate-500">Grant access to an active member of this organization.</p><form onSubmit={share} className="flex flex-col gap-2 sm:flex-row"><input type="email" required value={shareEmail} onChange={(e) => setShareEmail(e.target.value)} placeholder="member@company.com" className="h-10 min-w-0 flex-1 rounded-lg border border-slate-200 px-3 text-sm" /><select value={shareLevel} onChange={(e) => setShareLevel(e.target.value)} className="h-10 rounded-lg border border-slate-200 px-2 text-xs"><option value="viewer">Viewer</option><option value="commenter">Commenter</option><option value="editor">Editor</option><option value="manager">Manager</option></select><ActionButton primary>Share</ActionButton></form><div className="mt-5 border-t border-slate-100 pt-4"><h3 className="mb-2 text-xs font-bold text-slate-700">Current access</h3>{shares.length ? shares.map((shareRow) => <div key={shareRow.id} className="flex items-center justify-between border-b border-slate-100 py-2 text-xs"><span>{shareRow.user_name || shareRow.team_name || 'Team'} <span className="capitalize text-slate-400">· {shareRow.level}</span></span><button onClick={() => removeShare(shareRow.id)} className="text-rose-600">Remove</button></div>) : <p className="text-xs text-slate-400">No direct shares.</p>}</div></Modal>}
  </main>
}

function Metric({ icon, label, value }) { return <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3"><span className="grid size-8 place-items-center rounded-lg bg-indigo-50 text-indigo-600">{icon}</span><div><div className="text-[10px] text-slate-400">{label}</div><div className="text-sm font-bold text-slate-800">{value}</div></div></div> }

function DocumentTile({ doc, layout, onOpen, onStar, onDownload, onTrash, onRestore, onArchive, inTrash }) {
  const [menu, setMenu] = useState(false)
  const common = <><div className="flex items-start justify-between gap-3"><span className="grid size-9 shrink-0 place-items-center rounded-lg bg-indigo-50 text-indigo-600"><FileText size={18} /></span><span className="flex items-center gap-1"><button aria-label={doc.is_starred ? 'Unstar document' : 'Star document'} onClick={(e) => { e.stopPropagation(); onStar() }} className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100"><Star size={15} className={doc.is_starred ? 'fill-amber-400 text-amber-400' : ''} /></button><span className="relative"><button aria-label="Document actions" onClick={(e) => { e.stopPropagation(); setMenu((open) => !open) }} className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100"><MoreHorizontal size={16} /></button>{menu && <div className="absolute right-0 top-8 z-10 w-40 rounded-lg border border-slate-200 bg-white p-1 shadow-lg">{doc.has_file && <MenuAction icon={<ArrowDownToLine size={14} />} onClick={() => { setMenu(false); onDownload() }}>Download</MenuAction>}{inTrash ? <MenuAction icon={<RotateCcw size={14} />} onClick={() => { setMenu(false); onRestore() }}>Restore</MenuAction> : <><MenuAction icon={<Archive size={14} />} onClick={() => { setMenu(false); onArchive() }}>Archive</MenuAction><MenuAction icon={<Trash2 size={14} />} danger onClick={() => { setMenu(false); onTrash() }}>Move to trash</MenuAction></>}</div>}</span></span></div><h2 className="mt-3 truncate text-sm font-bold text-slate-800">{doc.title}</h2><p className="mt-1 min-h-5 truncate text-xs text-slate-500">{doc.description || doc.original_filename || doc.document_type.replaceAll('_', ' ')}</p><div className="mt-3 flex items-center justify-between gap-2 text-[10px] text-slate-400"><span className="truncate">{doc.owner_name || 'Shared'}</span><span className="shrink-0">{shortDate(doc.updated_at)}</span></div></>
  return <article onClick={onOpen} className={`cursor-pointer bg-white transition hover:border-indigo-300 hover:shadow-sm ${layout === 'grid' ? 'rounded-xl border border-slate-200 p-4' : 'border-b border-slate-100 p-3 last:border-0 sm:px-4'} ${layout === 'list' ? 'sm:flex sm:items-center sm:gap-4' : ''}`}>{layout === 'list' ? <><div className="min-w-0 flex-1">{common}</div><span className="hidden text-xs text-slate-400 sm:block">{doc.has_file ? `${(doc.file_size / 1024 / 1024).toFixed(1)} MB` : `v${doc.version_number}`}</span></> : common}</article>
}
function MenuAction({ children, icon, onClick, danger }) { return <button onClick={onClick} className={`flex w-full items-center gap-2 rounded-md px-2 py-2 text-left text-xs ${danger ? 'text-rose-600 hover:bg-rose-50' : 'text-slate-600 hover:bg-slate-50'}`}>{icon}{children}</button> }

function KnowledgeBase({ onOpen, onCreate, onError }) {
  const [articles, setArticles] = useState([])
  const [collections, setCollections] = useState([])
  const [search, setSearch] = useState('')
  useEffect(() => { let active = true; Promise.all([api.get('/v1/knowledge-articles/', { params: search ? { q: search } : {} }), api.get('/v1/knowledge-collections/')]).then(([a, c]) => { if (active) { setArticles(rows(a.data)); setCollections(rows(c.data)) } }).catch((err) => onError(message(err, 'Could not load the knowledge base.'))); return () => { active = false } }, [search, onError])
  return <section><div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center"><div><h2 className="text-lg font-bold text-slate-900">Knowledge base</h2><p className="text-xs text-slate-500">Published guidance, policies, and internal documentation.</p></div><ActionButton primary onClick={onCreate}><Plus size={15} /> New article</ActionButton></div><label className="relative mb-4 block max-w-lg"><Search size={15} className="absolute left-3 top-3 text-slate-400" /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search published articles" className="h-10 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm" /></label>{collections.length > 0 && <div className="mb-5 flex flex-wrap gap-2">{collections.map((item) => <span key={item.id} className="rounded-full bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700">{item.name}</span>)}</div>}{articles.length ? <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{articles.map((article) => <button key={article.id} onClick={async () => { try { const { data } = await api.get(`/v1/documents/${article.document}/`); onOpen(data) } catch (err) { onError(message(err, 'Could not open article.')) } }} className="rounded-xl border border-slate-200 bg-white p-4 text-left hover:border-indigo-300"><BookOpen size={18} className="text-indigo-600" /><h3 className="mt-3 font-bold text-slate-800">{article.document_title}</h3><p className="mt-1 line-clamp-3 text-xs leading-5 text-slate-500">{article.summary || 'Knowledge base article'}</p><span className="mt-3 inline-block text-[10px] capitalize text-slate-400">{article.state.replace('_', ' ')}</span></button>)}</div> : <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center"><BookOpen className="mx-auto text-slate-400" size={25} /><p className="mt-3 text-sm font-semibold text-slate-700">No published articles</p><p className="mt-1 text-xs text-slate-500">Create an article draft to start your knowledge base.</p></div>}</section>
}

function RichTextEditor({ initialContent, onChange }) {
  const editor = useEditor({
    extensions: [StarterKit, Underline, Highlight, TextAlign.configure({ types: ['heading', 'paragraph'] }), Link.configure({ openOnClick: false, protocols: ['http', 'https', 'mailto'] }), Image.configure({ allowBase64: false }), Table.configure({ resizable: true }), TableRow, TableHeader, TableCell, TaskList, TaskItem.configure({ nested: true })],
    content: initialContent?.type === 'doc' ? initialContent : { type: 'doc', content: [{ type: 'paragraph' }] },
    onUpdate: ({ editor: activeEditor }) => onChange(activeEditor.getJSON()),
    editorProps: { attributes: { class: 'min-h-[380px] rounded-b-xl border border-slate-200 p-4 text-sm leading-7 text-slate-700 outline-none focus:outline-none' } },
  })
  if (!editor) return <div className="min-h-96 animate-pulse rounded-xl bg-slate-50" />
  const command = (label, action, active = false) => <button key={label} type="button" title={label} onClick={action} className={`rounded-md px-2.5 py-2 text-xs font-bold ${active ? 'bg-indigo-100 text-indigo-700' : 'text-slate-600 hover:bg-slate-100'}`}>{label}</button>
  const addLink = () => { const href = window.prompt('Link URL'); if (!href) return; try { const url = new URL(href); if (!['https:', 'http:', 'mailto:'].includes(url.protocol)) return; editor.chain().focus().extendMarkRange('link').setLink({ href: url.toString() }).run() } catch { /* Invalid URLs are ignored. */ } }
  const addImage = () => { const src = window.prompt('Image URL (HTTPS only)'); if (!src) return; try { const url = new URL(src); if (url.protocol === 'https:') editor.chain().focus().setImage({ src: url.toString() }).run() } catch { /* Invalid URLs are ignored. */ } }
  return <div><div className="flex flex-wrap items-center gap-1 rounded-t-xl border border-b-0 border-slate-200 bg-slate-50 p-2">
    {command('B', () => editor.chain().focus().toggleBold().run(), editor.isActive('bold'))}{command('I', () => editor.chain().focus().toggleItalic().run(), editor.isActive('italic'))}{command('U', () => editor.chain().focus().toggleUnderline().run(), editor.isActive('underline'))}{command('S', () => editor.chain().focus().toggleStrike().run(), editor.isActive('strike'))}
    <span className="mx-1 h-5 border-l border-slate-200" />{command('H1', () => editor.chain().focus().toggleHeading({ level: 1 }).run(), editor.isActive('heading', { level: 1 }))}{command('H2', () => editor.chain().focus().toggleHeading({ level: 2 }).run(), editor.isActive('heading', { level: 2 }))}{command('Quote', () => editor.chain().focus().toggleBlockquote().run(), editor.isActive('blockquote'))}
    {command('• List', () => editor.chain().focus().toggleBulletList().run(), editor.isActive('bulletList'))}{command('1. List', () => editor.chain().focus().toggleOrderedList().run(), editor.isActive('orderedList'))}{command('☑ Tasks', () => editor.chain().focus().toggleTaskList().run(), editor.isActive('taskList'))}
    <span className="mx-1 h-5 border-l border-slate-200" />{command('Table', () => editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run())}{command('Link', addLink, editor.isActive('link'))}{command('Image', addImage)}{command('Code', () => editor.chain().focus().toggleCodeBlock().run(), editor.isActive('codeBlock'))}{command('Undo', () => editor.chain().focus().undo().run())}{command('Redo', () => editor.chain().focus().redo().run())}
  </div><EditorContent editor={editor} /><div className="flex justify-between px-1 pt-2 text-[10px] text-slate-400"><span>{editor.storage.characterCount?.words?.() ?? editor.getText().trim().split(/\s+/).filter(Boolean).length} words · {editor.getText().length} characters</span><span>Changes autosave after a short pause</span></div></div>
}
