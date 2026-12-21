import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  AlertTriangle,
  Archive,
  ArrowDownToLine,
  ArrowLeft,
  Bold,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronRight,
  CircleUser,
  Clock3,
  Code2,
  Eye,
  FileText,
  Folder,
  FolderPlus,
  Grid2X2,
  Heading1,
  Heading2,
  Heading3,
  Highlighter,
  History,
  Image as ImageIcon,
  Italic,
  Link2,
  List as ListIcon,
  ListOrdered,
  ListTodo,
  Loader2,
  MessageSquare,
  Minus,
  MoreHorizontal,
  Plus,
  Quote,
  Redo2,
  RefreshCw,
  RotateCcw,
  Send,
  Share2,
  Star,
  Strikethrough,
  Table as TableIcon,
  Trash2,
  Underline as UnderlineIcon,
  Undo2,
  Unlink,
  Upload,
  UserPlus,
} from 'lucide-react'
import { EditorContent, useEditor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import UnderlineExtension from '@tiptap/extension-underline'
import Highlight from '@tiptap/extension-highlight'
import TextAlign from '@tiptap/extension-text-align'
import LinkExtension from '@tiptap/extension-link'
import ImageExtension from '@tiptap/extension-image'
import { Table as TableExtension } from '@tiptap/extension-table'
import TableRow from '@tiptap/extension-table-row'
import TableCell from '@tiptap/extension-table-cell'
import TableHeader from '@tiptap/extension-table-header'
import TaskList from '@tiptap/extension-task-list'
import TaskItem from '@tiptap/extension-task-item'
import api from './lib/api'
import { useOrganization } from './context/OrganizationContext'
import {
  cls,
  errorMessage,
  formatBytes,
  formatDate,
  formatNumber,
  formatRelative,
  getList,
  humanize,
  unwrap,
} from './lib/format'
import {
  Alert,
  Avatar,
  Badge,
  Button,
  ConfirmDialog,
  EmptyState,
  ErrorAlert,
  Field,
  FormActions,
  IconButton,
  Modal,
  PageHeader,
  ProgressBar,
  SearchInput,
  Skeleton,
  StatCard,
  StatusBadge,
  Tabs,
  toast,
} from './components/ui'

const EMPTY_DOC = { type: 'doc', content: [{ type: 'paragraph' }] }

const LIBRARY_TABS = [
  { key: 'all', label: 'All documents', icon: FileText },
  { key: 'mine', label: 'My documents', icon: CircleUser },
  { key: 'starred', label: 'Starred', icon: Star },
  { key: 'shared', label: 'Shared with me', icon: Share2 },
  { key: 'archived', label: 'Archived', icon: Archive },
  { key: 'trash', label: 'Trash', icon: Trash2 },
]

const ORDERINGS = [
  { value: '-updated_at', label: 'Recently updated' },
  { value: 'title', label: 'Name A–Z' },
  { value: '-title', label: 'Name Z–A' },
  { value: '-created_at', label: 'Newest created' },
]

const SHARE_LEVELS = [
  { value: 'viewer', label: 'Viewer' },
  { value: 'commenter', label: 'Commenter' },
  { value: 'editor', label: 'Editor' },
  { value: 'manager', label: 'Manager' },
]

const LEVEL_HINTS = {
  viewer: 'Can view and securely download the document.',
  commenter: 'Can view and join the discussion.',
  editor: 'Can edit content, comments, and files.',
  manager: 'Can also share, archive, and restore versions.',
}

const TYPE_TONES = {
  rich_text: 'indigo',
  note: 'blue',
  project: 'violet',
  technical: 'teal',
  article: 'violet',
  upload: 'slate',
  link: 'sky',
}

const EMPTY_COPY = {
  all: {
    icon: FileText,
    title: 'Your library is empty',
    description: 'Create a document or upload files to start building your team’s knowledge.',
  },
  mine: {
    icon: CircleUser,
    title: 'You haven’t created any documents',
    description: 'Documents you create or upload will show up here.',
  },
  starred: {
    icon: Star,
    title: 'No starred documents',
    description: 'Star the documents you use most to keep them within easy reach.',
  },
  shared: {
    icon: Share2,
    title: 'Nothing shared with you yet',
    description: 'Documents teammates share directly with you will appear here.',
  },
  archived: {
    icon: Archive,
    title: 'No archived documents',
    description: 'Archived documents stay here, out of the way but easy to restore.',
  },
  trash: {
    icon: Trash2,
    title: 'Trash is empty',
    description: 'Deleted documents appear here and can be restored later.',
  },
}

function docTypeLabel(type) {
  return humanize(type || 'document')
}

function docTypeTone(type) {
  return TYPE_TONES[type] || 'indigo'
}

function normalizeContent(content) {
  return content && typeof content === 'object' && content.type === 'doc' ? content : EMPTY_DOC
}

/* ------------------------------------------------------------------ */
/* Document tile (grid + list layouts)                                 */
/* ------------------------------------------------------------------ */

function MenuItem({ icon: Icon, children, onClick, danger = false }) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onClick}
      className={cls(
        'flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] font-medium transition',
        danger
          ? 'text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/15'
          : 'text-body hover:bg-surface-2 hover:text-heading',
      )}
    >
      <Icon size={15} aria-hidden="true" />
      {children}
    </button>
  )
}

function DocumentTile({
  doc,
  layout = 'grid',
  inTrash = false,
  inArchived = false,
  starBusy = false,
  onOpen,
  onStar,
  onDownload,
  onTrash,
  onRestore,
  onArchive,
}) {
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef(null)

  useEffect(() => {
    if (!menuOpen) return undefined
    const onPointerDown = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) setMenuOpen(false)
    }
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.stopPropagation()
        setMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [menuOpen])

  const run = (action) => {
    setMenuOpen(false)
    action?.()
  }

  const handleKeyDown = (event) => {
    if (event.target !== event.currentTarget) return
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      onOpen?.()
    }
  }

  const canRestore = inTrash || inArchived || doc.is_archived
  const canArchive = !inTrash && !inArchived && !doc.is_archived
  const canTrash = !inTrash
  const hasMenuActions = doc.has_file || canRestore || canArchive || canTrash

  const actionCluster = (
    <div className="flex shrink-0 items-center gap-0.5" onClick={(event) => event.stopPropagation()}>
      <button
        type="button"
        aria-label={doc.is_starred ? 'Remove star' : 'Star document'}
        title={doc.is_starred ? 'Remove star' : 'Star document'}
        aria-pressed={Boolean(doc.is_starred)}
        disabled={starBusy}
        onClick={() => onStar?.()}
        className={cls(
          'btn-icon disabled:cursor-wait disabled:opacity-60',
          doc.is_starred && 'text-amber-500 hover:text-amber-600',
        )}
      >
        <Star size={16} className={cls(doc.is_starred && 'fill-amber-400 text-amber-400')} aria-hidden="true" />
      </button>
      <div className="relative" ref={menuRef}>
        <IconButton
          icon={MoreHorizontal}
          label="Document actions"
          size={17}
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((value) => !value)}
        />
        {menuOpen ? (
          <div
            role="menu"
            className="animate-scale-in absolute right-0 top-9 z-30 w-48 rounded-xl border border-border bg-surface p-1.5 shadow-lift"
          >
            {doc.has_file ? (
              <MenuItem icon={ArrowDownToLine} onClick={() => run(onDownload)}>
                Download
              </MenuItem>
            ) : null}
            {canRestore ? (
              <MenuItem icon={RotateCcw} onClick={() => run(onRestore)}>
                Restore
              </MenuItem>
            ) : null}
            {canArchive ? (
              <MenuItem icon={Archive} onClick={() => run(onArchive)}>
                Archive
              </MenuItem>
            ) : null}
            {canTrash ? (
              <MenuItem icon={Trash2} danger onClick={() => run(onTrash)}>
                Move to trash
              </MenuItem>
            ) : null}
            {!hasMenuActions ? <div className="px-2.5 py-2 text-xs text-muted">No actions available</div> : null}
          </div>
        ) : null}
      </div>
    </div>
  )

  if (layout === 'list') {
    const Icon = doc.document_type === 'article' ? BookOpen : FileText
    return (
      <article
        role="button"
        tabIndex={0}
        aria-label={`Open ${doc.title || 'document'}`}
        onClick={onOpen}
        onKeyDown={handleKeyDown}
        className="group flex cursor-pointer items-center gap-3 px-4 py-3.5 transition hover:bg-surface-2/60 focus-visible:bg-surface-2/60 focus-visible:outline-none sm:gap-4 sm:px-5"
      >
        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-indigo-50 text-primary transition group-hover:bg-primary group-hover:text-white dark:bg-indigo-500/15 dark:text-indigo-300 dark:group-hover:bg-primary dark:group-hover:text-white">
          <Icon size={17} aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h3 className="truncate text-sm font-semibold text-heading transition group-hover:text-primary">
              {doc.title || 'Untitled document'}
            </h3>
            {doc.is_starred ? <Star size={13} className="shrink-0 fill-amber-400 text-amber-400" aria-hidden="true" /> : null}
          </div>
          <p className="mt-0.5 truncate text-xs text-muted">
            {doc.description || doc.original_filename || docTypeLabel(doc.document_type)}
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-muted lg:hidden">
            <span className="truncate">{doc.owner_name || 'Unknown owner'}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{formatRelative(doc.updated_at)}</span>
          </div>
        </div>
        <div className="hidden shrink-0 items-center gap-3 lg:flex">
          <Badge tone={docTypeTone(doc.document_type)}>{docTypeLabel(doc.document_type)}</Badge>
          <span className="w-32 truncate text-xs text-muted">{doc.owner_name || 'Unknown owner'}</span>
          <span className="w-24 text-right text-xs tabular-nums text-muted">{formatRelative(doc.updated_at)}</span>
        </div>
        {actionCluster}
      </article>
    )
  }

  const Icon = doc.document_type === 'article' ? BookOpen : doc.has_file ? FileText : FileText
  return (
    <article
      role="button"
      tabIndex={0}
      aria-label={`Open ${doc.title || 'document'}`}
      onClick={onOpen}
      onKeyDown={handleKeyDown}
      className="surface group flex cursor-pointer flex-col p-4 text-left transition duration-200 hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-lift focus-visible:border-indigo-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/30 dark:hover:border-indigo-500/50 sm:p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-indigo-50 text-primary transition duration-200 group-hover:bg-primary group-hover:text-white dark:bg-indigo-500/15 dark:text-indigo-300 dark:group-hover:bg-primary dark:group-hover:text-white">
          <Icon size={19} aria-hidden="true" />
        </span>
        {actionCluster}
      </div>

      <h3 className="mt-3.5 line-clamp-1 text-[15px] font-semibold text-heading transition group-hover:text-primary">
        {doc.title || 'Untitled document'}
      </h3>
      <p className="mt-1 line-clamp-2 min-h-10 text-[13px] leading-5 text-muted">
        {doc.description || doc.original_filename || `${docTypeLabel(doc.document_type)}${doc.has_file ? ` · ${formatBytes(doc.file_size)}` : ''}`}
      </p>

      <div className="mt-3.5 flex flex-wrap items-center gap-1.5">
        <Badge tone={docTypeTone(doc.document_type)}>{docTypeLabel(doc.document_type)}</Badge>
        {doc.has_file ? <Badge tone="slate">{formatBytes(doc.file_size)}</Badge> : <Badge tone="slate">v{doc.version_number}</Badge>}
        {doc.shared ? <Badge tone="sky">Shared</Badge> : null}
        {doc.is_archived ? <Badge tone="slate">Archived</Badge> : null}
      </div>

      <div className="mt-4 flex items-center justify-between gap-3 border-t border-border pt-3.5 text-xs text-muted">
        <span className="inline-flex min-w-0 items-center gap-2">
          <Avatar name={doc.owner_name || 'Unknown'} size="xs" />
          <span className="truncate">{doc.owner_name || 'Unknown owner'}</span>
        </span>
        <span className="shrink-0 whitespace-nowrap tabular-nums">{formatRelative(doc.updated_at)}</span>
      </div>
    </article>
  )
}

/* ------------------------------------------------------------------ */
/* Knowledge base                                                      */
/* ------------------------------------------------------------------ */

function KnowledgeBase({ onOpen, onCreate, creating }) {
  const [articles, setArticles] = useState([])
  const [collections, setCollections] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [search, setSearch] = useState('')
  const [debounced, setDebounced] = useState('')
  const [collectionId, setCollectionId] = useState('all')
  const [openingId, setOpeningId] = useState('')

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(search.trim()), 300)
    return () => window.clearTimeout(timer)
  }, [search])

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    Promise.all([
      api.get('/v1/knowledge-articles/', { params: debounced ? { q: debounced } : {} }),
      api.get('/v1/knowledge-collections/'),
    ])
      .then(([articleResponse, collectionResponse]) => {
        if (!active) return
        setArticles(getList(articleResponse.data))
        setCollections(getList(collectionResponse.data))
      })
      .catch((err) => {
        if (active) setError(errorMessage(err, 'Could not load the knowledge base.'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [debounced, reloadKey])

  const collectionById = useMemo(
    () => Object.fromEntries(collections.map((item) => [String(item.id), item])),
    [collections],
  )

  const collectionCounts = useMemo(() => {
    const counts = {}
    for (const article of articles) {
      const key = String(article.collection || '')
      counts[key] = (counts[key] || 0) + 1
    }
    return counts
  }, [articles])

  const visible = collectionId === 'all'
    ? articles
    : articles.filter((article) => String(article.collection || '') === String(collectionId))

  const handleOpen = async (article) => {
    setOpeningId(article.id)
    try {
      await onOpen(article)
    } finally {
      setOpeningId('')
    }
  }

  const hasFilters = Boolean(debounced || collectionId !== 'all')

  return (
    <section>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="section-title">Knowledge base</h2>
          <p className="mt-0.5 text-sm text-muted">Published guidance, policies, and internal documentation.</p>
        </div>
        <Button icon={Plus} loading={creating} onClick={onCreate} className="self-start sm:self-auto">
          New article
        </Button>
      </div>

      <div className="mb-4 flex flex-col gap-2.5 sm:flex-row sm:items-center">
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search articles by title or summary…"
          className="sm:min-w-56 sm:flex-1"
          ariaLabel="Search knowledge base articles"
        />
        <Button variant="secondary" icon={RefreshCw} loading={loading && articles.length > 0} onClick={() => setReloadKey((key) => key + 1)} className="self-start sm:self-auto">
          Refresh
        </Button>
      </div>

      {collections.length > 0 ? (
        <div className="mb-5 flex flex-wrap gap-2" role="group" aria-label="Filter by collection">
          <button
            type="button"
            aria-pressed={collectionId === 'all'}
            onClick={() => setCollectionId('all')}
            className={cls(
              'inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition',
              collectionId === 'all'
                ? 'bg-primary text-white shadow-sm'
                : 'bg-surface-2 text-muted hover:text-heading',
            )}
          >
            All articles
            <span className="tabular-nums opacity-80">{articles.length}</span>
          </button>
          {collections.map((collection) => {
            const active = String(collection.id) === String(collectionId)
            return (
              <button
                key={collection.id}
                type="button"
                aria-pressed={active}
                onClick={() => setCollectionId(String(collection.id))}
                className={cls(
                  'inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition',
                  active ? 'bg-primary text-white shadow-sm' : 'bg-surface-2 text-muted hover:text-heading',
                )}
              >
                {collection.name}
                <span className="tabular-nums opacity-80">{collectionCounts[String(collection.id)] || 0}</span>
              </button>
            )
          })}
        </div>
      ) : null}

      <ErrorAlert message={error} onDismiss={() => setError('')} />

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((item) => (
            <div key={item} className="surface space-y-3 p-5">
              <Skeleton className="size-10 rounded-lg" />
              <Skeleton className="h-5 w-3/4" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="h-3 w-1/3" />
            </div>
          ))}
        </div>
      ) : !visible.length ? (
        <div className="surface">
          <EmptyState
            icon={BookOpen}
            title={hasFilters ? 'No articles match your filters' : 'No articles yet'}
            description={
              hasFilters
                ? 'Try a different search term or choose another collection.'
                : 'Create an article draft to start your team’s knowledge base.'
            }
            action={
              hasFilters ? (
                <Button
                  variant="secondary"
                  onClick={() => {
                    setSearch('')
                    setDebounced('')
                    setCollectionId('all')
                  }}
                >
                  Clear filters
                </Button>
              ) : (
                <Button icon={Plus} loading={creating} onClick={onCreate}>
                  Create first article
                </Button>
              )
            }
          />
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {visible.map((article) => (
            <button
              key={article.id}
              type="button"
              onClick={() => handleOpen(article)}
              disabled={openingId === article.id}
              className="surface group flex h-full flex-col p-5 text-left transition duration-200 hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-lift focus-visible:border-indigo-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/30 disabled:cursor-wait disabled:opacity-70 dark:hover:border-indigo-500/50"
            >
              <div className="flex items-start justify-between gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-violet-50 text-violet-600 transition group-hover:bg-primary group-hover:text-white dark:bg-violet-500/15 dark:text-violet-300 dark:group-hover:bg-primary dark:group-hover:text-white">
                  <BookOpen size={19} aria-hidden="true" />
                </span>
                <StatusBadge status={article.state} />
              </div>
              <h3 className="mt-3.5 line-clamp-2 text-base font-semibold text-heading transition group-hover:text-primary">
                {article.document_title || 'Untitled article'}
              </h3>
              <p className="mt-1.5 line-clamp-3 flex-1 text-sm leading-6 text-muted">
                {article.summary || 'Knowledge base article'}
              </p>
              <div className="mt-4 flex items-center justify-between gap-3 border-t border-border pt-3.5 text-xs text-muted">
                <span className="truncate">
                  {article.collection ? collectionById[String(article.collection)]?.name || 'Collection' : 'Uncategorized'}
                </span>
                <span className="inline-flex shrink-0 items-center gap-1.5 tabular-nums">
                  <Eye size={13} aria-hidden="true" />
                  {formatNumber(article.view_count ?? 0)}
                </span>
              </div>
            </button>
          ))}
        </div>
      )}
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* Rich text editor                                                    */
/* ------------------------------------------------------------------ */

function ToolButton({ icon: Icon, label, active = false, disabled = false, onClick }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      className={cls(
        'inline-flex size-8 shrink-0 items-center justify-center rounded-lg transition disabled:cursor-not-allowed disabled:opacity-40',
        active
          ? 'bg-indigo-50 text-primary dark:bg-indigo-500/20 dark:text-indigo-300'
          : 'text-muted hover:bg-surface-2 hover:text-heading',
      )}
    >
      <Icon size={16} aria-hidden="true" />
    </button>
  )
}

function ToolDivider() {
  return <span className="mx-1 hidden h-5 w-px shrink-0 bg-border sm:block" aria-hidden="true" />
}

function RichTextEditor({ initialContent, onChange }) {
  const [panel, setPanel] = useState(null)
  const [linkValue, setLinkValue] = useState('')
  const [imageValue, setImageValue] = useState('')
  const [panelError, setPanelError] = useState('')

  const editor = useEditor({
    extensions: [
      StarterKit,
      UnderlineExtension,
      Highlight,
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
      LinkExtension.configure({ openOnClick: false, autolink: true, protocols: ['http', 'https', 'mailto'] }),
      ImageExtension.configure({ allowBase64: false }),
      TableExtension.configure({ resizable: true }),
      TableRow,
      TableHeader,
      TableCell,
      TaskList,
      TaskItem.configure({ nested: true }),
    ],
    content: normalizeContent(initialContent),
    onUpdate: ({ editor: activeEditor }) => onChange(activeEditor.getJSON()),
    editorProps: {
      attributes: {
        class: 'prose-editor min-h-[420px] px-4 py-4 sm:px-6 sm:py-5',
        spellcheck: 'true',
      },
    },
  })

  if (!editor) {
    return (
      <div className="rounded-xl border border-border bg-surface-2/40 p-5">
        <div className="flex flex-wrap gap-2">
          {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((item) => (
            <Skeleton key={item} className="size-8" />
          ))}
        </div>
        <div className="mt-6 space-y-3">
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-5/6" />
          <Skeleton className="h-4 w-2/3" />
        </div>
      </div>
    )
  }

  const openLinkPanel = () => {
    setPanel((current) => (current === 'link' ? null : 'link'))
    setLinkValue(editor.getAttributes('link')?.href || '')
    setImageValue('')
    setPanelError('')
  }

  const openImagePanel = () => {
    setPanel((current) => (current === 'image' ? null : 'image'))
    setImageValue('')
    setLinkValue('')
    setPanelError('')
  }

  const removeLink = () => {
    editor.chain().focus().extendMarkRange('link').unsetLink().run()
    setPanel(null)
    setPanelError('')
    setLinkValue('')
  }

  const applyLink = (event) => {
    event.preventDefault()
    let raw = linkValue.trim()
    if (!raw) {
      removeLink()
      return
    }
    if (!/^[a-z][a-z0-9+.-]*:/i.test(raw)) raw = `https://${raw}`
    let url
    try {
      url = new URL(raw)
    } catch {
      setPanelError('Enter a valid link, for example https://example.com or name@company.com.')
      return
    }
    if (url.protocol === 'mailto:') {
      // mailto URLs are valid as long as there is a recipient after the scheme.
      if (!raw.slice(7).trim()) {
        setPanelError('Enter an email address after mailto:.')
        return
      }
    } else if (!['http:', 'https:'].includes(url.protocol)) {
      setPanelError('Only https://, http://, and mailto: links are allowed.')
      return
    }
    editor.chain().focus().extendMarkRange('link').setLink({ href: raw }).run()
    setPanel(null)
    setPanelError('')
    setLinkValue('')
  }

  const applyImage = (event) => {
    event.preventDefault()
    const raw = imageValue.trim()
    if (!raw) {
      setPanelError('Enter an image URL starting with https://.')
      return
    }
    let url
    try {
      url = new URL(raw)
    } catch {
      setPanelError('Enter a valid image URL starting with https://.')
      return
    }
    if (url.protocol !== 'https:') {
      setPanelError('Images must be loaded over HTTPS.')
      return
    }
    editor.chain().focus().setImage({ src: url.toString() }).run()
    setPanel(null)
    setPanelError('')
    setImageValue('')
  }

  const text = editor.getText()
  const words = text.trim() ? text.trim().split(/\s+/).length : 0
  const characters = text.length

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-surface">
      <div className="hide-scrollbar flex flex-wrap items-center gap-0.5 border-b border-border bg-surface-2/60 px-2 py-1.5 sm:px-3">
        <ToolButton icon={Undo2} label="Undo" disabled={!editor.can().undo()} onClick={() => editor.chain().focus().undo().run()} />
        <ToolButton icon={Redo2} label="Redo" disabled={!editor.can().redo()} onClick={() => editor.chain().focus().redo().run()} />
        <ToolDivider />
        <ToolButton icon={Heading1} label="Heading 1" active={editor.isActive('heading', { level: 1 })} onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()} />
        <ToolButton icon={Heading2} label="Heading 2" active={editor.isActive('heading', { level: 2 })} onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()} />
        <ToolButton icon={Heading3} label="Heading 3" active={editor.isActive('heading', { level: 3 })} onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()} />
        <ToolDivider />
        <ToolButton icon={Bold} label="Bold" active={editor.isActive('bold')} onClick={() => editor.chain().focus().toggleBold().run()} />
        <ToolButton icon={Italic} label="Italic" active={editor.isActive('italic')} onClick={() => editor.chain().focus().toggleItalic().run()} />
        <ToolButton icon={UnderlineIcon} label="Underline" active={editor.isActive('underline')} onClick={() => editor.chain().focus().toggleUnderline().run()} />
        <ToolButton icon={Strikethrough} label="Strikethrough" active={editor.isActive('strike')} onClick={() => editor.chain().focus().toggleStrike().run()} />
        <ToolButton icon={Highlighter} label="Highlight" active={editor.isActive('highlight')} onClick={() => editor.chain().focus().toggleHighlight().run()} />
        <ToolDivider />
        <ToolButton icon={AlignLeft} label="Align left" active={editor.isActive({ textAlign: 'left' })} onClick={() => editor.chain().focus().setTextAlign('left').run()} />
        <ToolButton icon={AlignCenter} label="Align center" active={editor.isActive({ textAlign: 'center' })} onClick={() => editor.chain().focus().setTextAlign('center').run()} />
        <ToolButton icon={AlignRight} label="Align right" active={editor.isActive({ textAlign: 'right' })} onClick={() => editor.chain().focus().setTextAlign('right').run()} />
        <ToolDivider />
        <ToolButton icon={ListIcon} label="Bullet list" active={editor.isActive('bulletList')} onClick={() => editor.chain().focus().toggleBulletList().run()} />
        <ToolButton icon={ListOrdered} label="Numbered list" active={editor.isActive('orderedList')} onClick={() => editor.chain().focus().toggleOrderedList().run()} />
        <ToolButton icon={ListTodo} label="Task list" active={editor.isActive('taskList')} onClick={() => editor.chain().focus().toggleTaskList().run()} />
        <ToolButton icon={Quote} label="Quote" active={editor.isActive('blockquote')} onClick={() => editor.chain().focus().toggleBlockquote().run()} />
        <ToolButton icon={Code2} label="Code block" active={editor.isActive('codeBlock')} onClick={() => editor.chain().focus().toggleCodeBlock().run()} />
        <ToolButton icon={Minus} label="Horizontal rule" onClick={() => editor.chain().focus().setHorizontalRule().run()} />
        <ToolDivider />
        <ToolButton icon={TableIcon} label="Insert table" active={editor.isActive('table')} onClick={() => editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()} />
        <ToolButton icon={Link2} label="Add or edit link" active={editor.isActive('link') || panel === 'link'} onClick={openLinkPanel} />
        <ToolButton icon={ImageIcon} label="Insert image" active={panel === 'image'} onClick={openImagePanel} />
      </div>

      {editor.isActive('table') ? (
        <div className="flex flex-wrap items-center gap-1.5 border-b border-border bg-indigo-50/60 px-3 py-2 text-xs dark:bg-indigo-500/10">
          <span className="mr-1 font-semibold text-primary">Table</span>
          <button type="button" className="rounded-md bg-surface px-2 py-1 font-medium text-body shadow-sm transition hover:text-primary" onClick={() => editor.chain().focus().addRowAfter().run()}>
            Add row
          </button>
          <button type="button" className="rounded-md bg-surface px-2 py-1 font-medium text-body shadow-sm transition hover:text-primary" onClick={() => editor.chain().focus().addColumnAfter().run()}>
            Add column
          </button>
          <button type="button" className="rounded-md bg-surface px-2 py-1 font-medium text-body shadow-sm transition hover:text-primary" onClick={() => editor.chain().focus().deleteRow().run()}>
            Delete row
          </button>
          <button type="button" className="rounded-md bg-surface px-2 py-1 font-medium text-body shadow-sm transition hover:text-primary" onClick={() => editor.chain().focus().deleteColumn().run()}>
            Delete column
          </button>
          <button type="button" className="rounded-md bg-surface px-2 py-1 font-medium text-rose-600 shadow-sm transition hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/15" onClick={() => editor.chain().focus().deleteTable().run()}>
            Delete table
          </button>
        </div>
      ) : null}

      {panel === 'link' ? (
        <form onSubmit={applyLink} className="border-b border-border bg-surface-2/60 px-3 py-3" noValidate>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <input
              type="text"
              value={linkValue}
              onChange={(event) => {
                setLinkValue(event.target.value)
                setPanelError('')
              }}
              placeholder="https://example.com or name@company.com"
              className="input input-sm min-w-0 flex-1"
              aria-label="Link URL"
              autoFocus
            />
            <div className="flex flex-wrap items-center gap-1.5">
              <Button type="submit" size="sm" icon={Link2}>
                {linkValue.trim() ? 'Apply link' : 'Remove link'}
              </Button>
              {editor.isActive('link') && linkValue.trim() ? (
                <Button type="button" size="sm" variant="ghost" icon={Unlink} onClick={removeLink}>
                  Remove
                </Button>
              ) : null}
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => {
                  setPanel(null)
                  setPanelError('')
                }}
              >
                Cancel
              </Button>
            </div>
          </div>
          {panelError ? (
            <p className="field-error" role="alert">
              {panelError}
            </p>
          ) : (
            <p className="mt-1.5 text-xs text-muted">Select text first to turn it into a link. Allowed: https://, http://, and mailto:.</p>
          )}
        </form>
      ) : null}

      {panel === 'image' ? (
        <form onSubmit={applyImage} className="border-b border-border bg-surface-2/60 px-3 py-3" noValidate>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <input
              type="url"
              value={imageValue}
              onChange={(event) => {
                setImageValue(event.target.value)
                setPanelError('')
              }}
              placeholder="https://images.example.com/photo.png"
              className="input input-sm min-w-0 flex-1"
              aria-label="Image URL"
              autoFocus
            />
            <div className="flex flex-wrap items-center gap-1.5">
              <Button type="submit" size="sm" icon={ImageIcon}>
                Insert image
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => {
                  setPanel(null)
                  setPanelError('')
                }}
              >
                Cancel
              </Button>
            </div>
          </div>
          {panelError ? (
            <p className="field-error" role="alert">
              {panelError}
            </p>
          ) : (
            <p className="mt-1.5 text-xs text-muted">Images must be served over HTTPS. The image is embedded at the cursor position.</p>
          )}
        </form>
      ) : null}

      <EditorContent editor={editor} />

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-4 py-2.5 text-[11px] text-muted sm:px-6">
        <span className="tabular-nums">
          {words} {words === 1 ? 'word' : 'words'} · {characters} {characters === 1 ? 'character' : 'characters'}
        </span>
        <span>Changes save automatically</span>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Save status                                                         */
/* ------------------------------------------------------------------ */

function SaveStatus({ state, savedAt }) {
  if (state === 'saving') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted" role="status">
        <Loader2 size={14} className="animate-spin" aria-hidden="true" /> Saving…
      </span>
    )
  }
  if (state === 'saved') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400" role="status">
        <CheckCircle2 size={14} aria-hidden="true" /> Saved{savedAt ? ` ${formatRelative(savedAt)}` : ''}
      </span>
    )
  }
  if (state === 'error') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-600 dark:text-rose-400" role="status">
        <AlertTriangle size={14} aria-hidden="true" /> Save failed
      </span>
    )
  }
  if (state === 'unsaved') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-600 dark:text-amber-400" role="status">
        <Clock3 size={14} aria-hidden="true" /> Unsaved changes
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted" role="status">
      <CheckCircle2 size={14} aria-hidden="true" /> All changes saved
    </span>
  )
}

/* ------------------------------------------------------------------ */
/* Share dialog                                                        */
/* ------------------------------------------------------------------ */

function ShareDialog({ open, onClose, document: doc, shares, setShares, onChanged }) {
  const { current } = useOrganization()
  const [email, setEmail] = useState('')
  const [level, setLevel] = useState('viewer')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [removingId, setRemovingId] = useState('')

  useEffect(() => {
    if (open) {
      setEmail('')
      setLevel('viewer')
      setError('')
      setRemovingId('')
    }
  }, [open, doc?.id])

  if (!open || !doc) return null

  const lookupMember = async (rawEmail) => {
    const needle = rawEmail.trim().toLowerCase()
    if (current?.id) {
      try {
        const { data } = await api.get(`/v1/workspaces/${current.id}/members/`)
        const member = getList(data).find((item) => String(item.email || '').toLowerCase() === needle)
        if (member?.user) return member.user
      } catch {
        /* fall back to the employee directory */
      }
    }
    try {
      const { data } = await api.get('/v1/employees/', { params: { search: rawEmail.trim() } })
      const employee = getList(data).find(
        (item) => String(item.work_email || item.email || item.user_email || '').toLowerCase() === needle,
      )
      const userId = employee?.user || employee?.user_id
      if (userId) return userId
    } catch {
      /* no match */
    }
    return null
  }

  const submit = async (event) => {
    event.preventDefault()
    const value = email.trim()
    if (!value) {
      setError('Enter the email address of a workspace member.')
      return
    }
    setBusy(true)
    setError('')
    try {
      const userId = await lookupMember(value)
      if (!userId) {
        setError('No active member of this workspace matches that email address.')
        return
      }
      await api.post('/v1/document-shares/', { document: doc.id, user: userId, level })
      const { data } = await api.get('/v1/document-shares/', { params: { document: doc.id } })
      setShares(getList(data))
      setEmail('')
      toast.success('Document shared.')
      onChanged?.()
    } catch (err) {
      setError(errorMessage(err, 'Could not share the document. Check the email address and try again.'))
    } finally {
      setBusy(false)
    }
  }

  const removeShare = async (share) => {
    setRemovingId(share.id)
    try {
      await api.delete(`/v1/document-shares/${share.id}/`)
      setShares((list) => list.filter((item) => item.id !== share.id))
      toast.success('Access removed.')
      onChanged?.()
    } catch (err) {
      toast.error(errorMessage(err, 'Could not remove access.'))
    } finally {
      setRemovingId('')
    }
  }

  return (
    <Modal
      open={open}
      onClose={busy || removingId ? undefined : onClose}
      title="Share document"
      description={doc.title || 'Untitled document'}
      size="md"
    >
      <ErrorAlert message={error} onDismiss={() => setError('')} />
      <form onSubmit={submit} noValidate>
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_160px]">
          <Field label="Email address" htmlFor="share-email" required>
            <input
              id="share-email"
              type="email"
              className="input"
              placeholder="teammate@company.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="off"
              data-autofocus
            />
          </Field>
          <Field label="Access level" htmlFor="share-level">
            <select id="share-level" className="select" value={level} onChange={(event) => setLevel(event.target.value)}>
              {SHARE_LEVELS.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <p className="mt-2 text-xs leading-5 text-muted">{LEVEL_HINTS[level]}</p>
        <div className="mt-4">
          <Button type="submit" icon={UserPlus} loading={busy} disabled={!email.trim()}>
            Share document
          </Button>
        </div>
      </form>

      <div className="mt-6 border-t border-border pt-5">
        <h3 className="text-sm font-semibold text-heading">
          People with access <span className="ml-1 font-normal tabular-nums text-muted">{shares.length}</span>
        </h3>
        <p className="mt-1 text-xs leading-5 text-muted">
          Everyone in the workspace can still access documents with organization visibility. Direct shares grant extra access to this document.
        </p>
        <div className="mt-3 space-y-1.5">
          {shares.length ? (
            shares.map((share) => (
              <div key={share.id} className="flex items-center gap-3 rounded-lg border border-border bg-surface-2/40 px-3 py-2.5">
                <Avatar name={share.user_name || share.team_name || 'Team'} size="sm" />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium text-heading">
                    {share.user_name || share.team_name || 'Team'}
                  </div>
                  <div className="text-xs capitalize text-muted">{share.level}</div>
                </div>
                <IconButton
                  icon={Trash2}
                  label={`Remove access for ${share.user_name || share.team_name || 'this recipient'}`}
                  variant="danger"
                  size={15}
                  disabled={Boolean(removingId)}
                  onClick={() => removeShare(share)}
                />
              </div>
            ))
          ) : (
            <p className="rounded-lg border border-dashed border-border px-3 py-4 text-center text-xs text-muted">
              No direct shares yet. Only you and people with visibility access can open this document.
            </p>
          )}
        </div>
      </div>
    </Modal>
  )
}

/* ------------------------------------------------------------------ */
/* Main component                                                      */
/* ------------------------------------------------------------------ */

export default function Documents() {
  const { current } = useOrganization()

  /* Library state */
  const [mode, setMode] = useState('library')
  const [documents, setDocuments] = useState([])
  const [folders, setFolders] = useState([])
  const [stats, setStats] = useState({ total: 0, starred: 0, shared: 0, files: 0 })
  const [statsLoading, setStatsLoading] = useState(true)
  const [libraryLoading, setLibraryLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [libraryError, setLibraryError] = useState('')
  const [tab, setTab] = useState('all')
  const [folderId, setFolderId] = useState(null)
  const [query, setQuery] = useState('')
  const [debouncedQuery, setDebouncedQuery] = useState('')
  const [ordering, setOrdering] = useState('-updated_at')
  const [layout, setLayout] = useState(() => {
    try {
      return localStorage.getItem('collab-docs-layout') === 'list' ? 'list' : 'grid'
    } catch {
      return 'grid'
    }
  })
  const [starBusyId, setStarBusyId] = useState('')
  const [creating, setCreating] = useState(false)
  const [upload, setUpload] = useState(null)
  const uploadInputRef = useRef(null)

  /* Folder modal state */
  const [folderModal, setFolderModal] = useState(false)
  const [folderForm, setFolderForm] = useState({ name: '', description: '', visibility: 'organization' })
  const [folderError, setFolderError] = useState('')
  const [folderSaving, setFolderSaving] = useState(false)

  /* Editor state */
  const [selected, setSelected] = useState(null)
  const [editorKey, setEditorKey] = useState(0)
  const [editorLoading, setEditorLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveState, setSaveState] = useState('idle')
  const [savedAt, setSavedAt] = useState(null)
  const [editorError, setEditorError] = useState('')
  const [versions, setVersions] = useState([])
  const [comments, setComments] = useState([])
  const [shares, setShares] = useState([])
  const [metaLoading, setMetaLoading] = useState(false)
  const [commentText, setCommentText] = useState('')
  const [commentBusy, setCommentBusy] = useState(false)
  const [replaceBusy, setReplaceBusy] = useState(false)
  const replaceInputRef = useRef(null)
  const [shareOpen, setShareOpen] = useState(false)

  /* Confirm dialog */
  const [confirm, setConfirm] = useState(null)
  const [confirmBusy, setConfirmBusy] = useState(false)

  /* Refs used by autosave + async callbacks */
  const selectedRef = useRef(null)
  const pendingContentRef = useRef(null)
  const saveTimerRef = useRef(null)
  const saveChainRef = useRef(Promise.resolve())
  const loadLibraryRef = useRef(null)
  const saveNowRef = useRef(null)

  /* ----------------------------- Library data ----------------------------- */

  const loadLibrary = useCallback(
    async ({ silent = false, stats: withStats = true } = {}) => {
      if (silent) setRefreshing(true)
      else setLibraryLoading(true)
      if (!silent) setLibraryError('')
      if (withStats) setStatsLoading(true)
      try {
        const params = { ordering }
        if (tab !== 'all') params.scope = tab
        if (folderId) params.folder = folderId
        if (debouncedQuery) params.q = debouncedQuery
        const requests = [api.get('/v1/documents/', { params }), api.get('/v1/folders/')]
        if (withStats) requests.push(api.get('/v1/documents/', { params: { ordering: '-updated_at' } }))
        const [docsResult, foldersResult, allResult] = await Promise.allSettled(requests)
        if (docsResult.status === 'fulfilled') {
          setDocuments(getList(docsResult.value.data))
        } else if (!silent) {
          setLibraryError(errorMessage(docsResult.reason, 'Could not load documents. Check your access and try again.'))
        }
        if (foldersResult.status === 'fulfilled') setFolders(getList(foldersResult.value.data))
        if (allResult?.status === 'fulfilled') {
          const all = getList(allResult.value.data)
          setStats({
            total: all.length,
            starred: all.filter((item) => item.is_starred).length,
            shared: all.filter((item) => item.shared).length,
            files: all.filter((item) => item.has_file).length,
          })
        }
      } finally {
        setLibraryLoading(false)
        setRefreshing(false)
        if (withStats) setStatsLoading(false)
      }
    },
    [ordering, tab, folderId, debouncedQuery],
  )

  useEffect(() => {
    loadLibraryRef.current = loadLibrary
  }, [loadLibrary])

  useEffect(() => {
    loadLibrary()
  }, [loadLibrary])

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(query.trim()), 300)
    return () => window.clearTimeout(timer)
  }, [query])

  useEffect(() => {
    try {
      localStorage.setItem('collab-docs-layout', layout)
    } catch {
      /* storage unavailable */
    }
  }, [layout])

  /* Reset when the active workspace changes */
  const orgIdRef = useRef(current?.id)
  useEffect(() => {
    if (orgIdRef.current === current?.id) return
    orgIdRef.current = current?.id
    window.clearTimeout(saveTimerRef.current)
    selectedRef.current = null
    pendingContentRef.current = null
    setSelected(null)
    setMode('library')
    setTab('all')
    setFolderId(null)
    setQuery('')
    setDebouncedQuery('')
    loadLibraryRef.current?.()
  }, [current?.id])

  /* ----------------------------- Folder helpers ----------------------------- */

  const activeFolders = useMemo(
    () => folders.filter((item) => !item.is_archived && !item.deleted_at),
    [folders],
  )

  const currentFolder = useMemo(
    () => (folderId ? activeFolders.find((item) => String(item.id) === String(folderId)) || null : null),
    [activeFolders, folderId],
  )

  const folderChain = useMemo(() => {
    const chain = []
    let cursor = currentFolder
    let guard = 0
    while (cursor && guard < 10) {
      chain.unshift(cursor)
      cursor = cursor.parent
        ? activeFolders.find((item) => String(item.id) === String(cursor.parent)) || null
        : null
      guard += 1
    }
    return chain
  }, [activeFolders, currentFolder])

  const childFolders = useMemo(
    () => activeFolders.filter((item) => String(item.parent || '') === String(folderId || '')),
    [activeFolders, folderId],
  )

  const showFolders = !debouncedQuery && (tab === 'all' || tab === 'mine')

  const handleTabChange = (key) => {
    setTab(key)
    setFolderId(null)
  }

  const clearFilters = () => {
    setQuery('')
    setDebouncedQuery('')
    setFolderId(null)
  }

  /* ----------------------------- Save pipeline ----------------------------- */

  const scheduleSave = useCallback((delay = 1200) => {
    window.clearTimeout(saveTimerRef.current)
    setSaveState('unsaved')
    saveTimerRef.current = window.setTimeout(() => {
      saveNowRef.current?.()
    }, delay)
  }, [])

  const saveNow = useCallback((manual = false) => {
    const run = async () => {
      const doc = selectedRef.current
      if (!doc) return
      if (manual) setSaving(true)
      setSaveState('saving')
      const sentContent = pendingContentRef.current ?? doc.content ?? EMPTY_DOC
      try {
        const { data } = await api.patch(`/v1/documents/${doc.id}/`, {
          title: doc.title,
          description: doc.description || '',
          content: sentContent,
          revision: doc.revision,
        })
        const updated = unwrap(data)
        const latest = selectedRef.current
        if (latest && latest.id === doc.id) {
          const merged = {
            ...latest,
            ...updated,
            title: latest.title,
            description: latest.description,
          }
          selectedRef.current = merged
          setSelected(merged)
        }
        if (pendingContentRef.current === sentContent) pendingContentRef.current = null
        setSaveState('saved')
        setSavedAt(Date.now())
        setEditorError('')
        if (manual) toast.success('Document saved.')
        api
          .get(`/v1/documents/${doc.id}/versions/`)
          .then(({ data: versionData }) => {
            if (selectedRef.current?.id === doc.id) setVersions(getList(versionData))
          })
          .catch(() => {})
        loadLibraryRef.current?.({ silent: true, stats: false })
      } catch (err) {
        const detail = errorMessage(err, 'Save failed. Reload the document to resolve a revision conflict.')
        setSaveState('error')
        setEditorError(detail)
        if (manual) toast.error(detail)
      } finally {
        if (manual) setSaving(false)
      }
    }
    const next = saveChainRef.current.then(run, run)
    saveChainRef.current = next.catch(() => {})
    return next
  }, [])

  useEffect(() => {
    saveNowRef.current = saveNow
  }, [saveNow])

  useEffect(
    () => () => {
      window.clearTimeout(saveTimerRef.current)
    },
    [],
  )

  const handleContentChange = useCallback(
    (json) => {
      pendingContentRef.current = json
      scheduleSave(1200)
    },
    [scheduleSave],
  )

  const updateMeta = (field, value) => {
    const currentDoc = selectedRef.current
    if (!currentDoc) return
    const nextDoc = { ...currentDoc, [field]: value }
    selectedRef.current = nextDoc
    setSelected(nextDoc)
    scheduleSave(1400)
  }

  /* ----------------------------- Open / close editor ----------------------------- */

  const loadDocMeta = useCallback(async (docId) => {
    setMetaLoading(true)
    const [versionResult, commentResult, shareResult] = await Promise.allSettled([
      api.get(`/v1/documents/${docId}/versions/`),
      api.get('/v1/document-comments/', { params: { document: docId } }),
      api.get('/v1/document-shares/', { params: { document: docId } }),
    ])
    if (selectedRef.current?.id === docId) {
      setVersions(versionResult.status === 'fulfilled' ? getList(versionResult.value.data) : [])
      setComments(
        commentResult.status === 'fulfilled'
          ? getList(commentResult.value.data).filter(
              (row) => !row.is_deleted && (!row.document || String(row.document) === String(docId)),
            )
          : [],
      )
      setShares(shareResult.status === 'fulfilled' ? getList(shareResult.value.data) : [])
    }
    setMetaLoading(false)
  }, [])

  const openDoc = useCallback(
    async (target) => {
      const id = typeof target === 'string' ? target : target?.id
      if (!id) return
      window.clearTimeout(saveTimerRef.current)
      const previous = selectedRef.current
      if (previous && String(previous.id) !== String(id)) {
        await saveNowRef.current?.()
      }
      setEditorLoading(true)
      setEditorError('')
      setVersions([])
      setComments([])
      setShares([])
      setCommentText('')
      try {
        const { data } = await api.get(`/v1/documents/${id}/`)
        const detail = unwrap(data)
        const doc = { ...detail, content: normalizeContent(detail.content) }
        selectedRef.current = doc
        pendingContentRef.current = null
        setSelected(doc)
        setEditorKey((key) => key + 1)
        setSaveState('idle')
        setSavedAt(null)
        loadDocMeta(doc.id)
        loadLibraryRef.current?.({ silent: true, stats: false })
      } catch (err) {
        toast.error(errorMessage(err, 'Could not open this document. It may have been removed or you may not have access.'))
      } finally {
        setEditorLoading(false)
      }
    },
    [loadDocMeta],
  )

  const closeEditor = useCallback(async () => {
    window.clearTimeout(saveTimerRef.current)
    if (selectedRef.current) await saveNowRef.current?.()
    selectedRef.current = null
    pendingContentRef.current = null
    setSelected(null)
    setEditorError('')
    setSaveState('idle')
    setVersions([])
    setComments([])
    setShares([])
    setCommentText('')
    loadLibraryRef.current?.({ silent: true, stats: false })
  }, [])

  /* ----------------------------- Library actions ----------------------------- */

  const createDocument = async (type = 'rich_text') => {
    if (creating) return
    setCreating(true)
    try {
      const payload = {
        title: type === 'article' ? 'Untitled article' : 'Untitled document',
        content: EMPTY_DOC,
        document_type: type,
        visibility: 'organization',
      }
      const { data } = await api.post('/v1/documents/', payload)
      const created = unwrap(data)
      if (type === 'article') {
        try {
          await api.post('/v1/knowledge-articles/', { document: created.id })
        } catch (err) {
          toast.error(errorMessage(err, 'The article record could not be created.'))
        }
        setMode('kb')
      } else {
        setMode('library')
      }
      toast.success(type === 'article' ? 'Article draft created.' : 'Document created.')
      loadLibraryRef.current?.({ silent: true, stats: false })
      if (created?.id) await openDoc(created)
    } catch (err) {
      toast.error(errorMessage(err, 'Could not create the document. Please try again.'))
    } finally {
      setCreating(false)
    }
  }

  const openArticle = useCallback(
    async (article) => {
      try {
        const { data } = await api.get(`/v1/documents/${article.document}/`)
        await openDoc(unwrap(data))
      } catch (err) {
        toast.error(errorMessage(err, 'Could not open this article.'))
      }
    },
    [openDoc],
  )

  const openFolderModal = () => {
    setFolderForm({ name: '', description: '', visibility: 'organization' })
    setFolderError('')
    setFolderModal(true)
  }

  const createFolder = async (event) => {
    event.preventDefault()
    if (!folderForm.name.trim()) {
      setFolderError('Enter a folder name.')
      return
    }
    setFolderSaving(true)
    setFolderError('')
    try {
      await api.post('/v1/folders/', {
        name: folderForm.name.trim(),
        description: folderForm.description.trim(),
        visibility: folderForm.visibility,
        parent: folderId || null,
      })
      setFolderModal(false)
      toast.success('Folder created.')
      await loadLibraryRef.current?.({ silent: true, stats: false })
    } catch (err) {
      setFolderError(errorMessage(err, 'Could not create the folder.'))
    } finally {
      setFolderSaving(false)
    }
  }

  const uploadFiles = async (event) => {
    const files = [...(event.target.files || [])]
    event.target.value = ''
    if (!files.length) return
    const form = new FormData()
    files.forEach((file) => form.append('files', file))
    form.append('visibility', 'organization')
    if (folderId) form.append('folder', folderId)
    setUpload({ percent: 0, count: files.length, name: files.length === 1 ? files[0].name : `${files.length} files` })
    try {
      await api.post('/v1/documents/upload/', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (progress) => {
          const total = progress.total || progress.loaded || 1
          setUpload((current) =>
            current ? { ...current, percent: Math.min(100, Math.round((progress.loaded * 100) / total)) } : current,
          )
        },
      })
      toast.success(files.length === 1 ? 'File uploaded.' : `${files.length} files uploaded.`)
      await loadLibraryRef.current?.({ silent: true })
    } catch (err) {
      toast.error(errorMessage(err, 'Upload failed. Check the file type and size, then try again.'))
    } finally {
      setUpload(null)
    }
  }

  const toggleStar = async (doc) => {
    setStarBusyId(doc.id)
    try {
      const { data } = await api.post(`/v1/documents/${doc.id}/star/`)
      const updated = { ...doc, ...unwrap(data) }
      setDocuments((list) => {
        if (tab === 'starred' && !updated.is_starred) return list.filter((item) => item.id !== doc.id)
        return list.map((item) => (item.id === doc.id ? { ...item, ...updated } : item))
      })
      if (selectedRef.current?.id === doc.id) {
        const merged = { ...selectedRef.current, ...updated }
        selectedRef.current = merged
        setSelected(merged)
      }
      toast.success(updated.is_starred ? 'Added to starred.' : 'Removed from starred.')
      loadLibraryRef.current?.({ silent: true })
    } catch (err) {
      toast.error(errorMessage(err, 'Could not update the star.'))
    } finally {
      setStarBusyId('')
    }
  }

  const downloadDocument = async (doc) => {
    try {
      const response = await api.get(`/v1/documents/${doc.id}/download/`, { responseType: 'blob' })
      const url = URL.createObjectURL(response.data)
      const link = window.document.createElement('a')
      link.href = url
      link.download = doc.original_filename || doc.title || 'document'
      window.document.body.appendChild(link)
      link.click()
      link.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (err) {
      toast.error(errorMessage(err, 'Download failed. You may not have access to this file.'))
    }
  }

  const replaceFile = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    const doc = selectedRef.current
    if (!file || !doc) return
    setReplaceBusy(true)
    try {
      const form = new FormData()
      form.append('file', file)
      form.append('revision', doc.revision)
      const { data } = await api.post(`/v1/documents/${doc.id}/replace_file/`, form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      const updated = unwrap(data)
      const merged = { ...doc, ...updated }
      selectedRef.current = merged
      setSelected(merged)
      setEditorError('')
      toast.success('File replaced. A new version was recorded.')
      loadDocMeta(doc.id)
      loadLibraryRef.current?.({ silent: true })
    } catch (err) {
      toast.error(errorMessage(err, 'Could not replace the file. Reload the document and try again.'))
    } finally {
      setReplaceBusy(false)
    }
  }

  const confirmConfig = useMemo(() => {
    if (!confirm) return null
    const doc = confirm.doc
    if (confirm.type === 'trash') {
      return {
        title: 'Move to trash?',
        description: `“${doc?.title || 'This document'}” will be moved to trash. You can restore it later from the Trash tab.`,
        confirmLabel: 'Move to trash',
        tone: 'danger',
      }
    }
    if (confirm.type === 'archive') {
      return {
        title: 'Archive this document?',
        description: `“${doc?.title || 'This document'}” will be hidden from the active library and moved to Archived. You can restore it at any time.`,
        confirmLabel: 'Archive document',
        tone: 'primary',
      }
    }
    if (confirm.type === 'restore') {
      return {
        title: 'Restore this document?',
        description: `“${doc?.title || 'This document'}” will be returned to the active library.`,
        confirmLabel: 'Restore document',
        tone: 'primary',
      }
    }
    if (confirm.type === 'restoreVersion') {
      return {
        title: `Restore version ${confirm.version?.number ?? ''}?`,
        description:
          'The current content stays in version history, and the restored content is saved as a new version.',
        confirmLabel: 'Restore version',
        tone: 'primary',
      }
    }
    return null
  }, [confirm])

  const runConfirm = async () => {
    if (!confirm) return
    setConfirmBusy(true)
    try {
      if (confirm.type === 'trash') {
        await api.delete(`/v1/documents/${confirm.doc.id}/`)
        toast.success('Document moved to trash.')
      } else if (confirm.type === 'archive') {
        await api.post(`/v1/documents/${confirm.doc.id}/archive/`)
        toast.success('Document archived.')
      } else if (confirm.type === 'restore') {
        await api.post(`/v1/documents/${confirm.doc.id}/restore/`)
        toast.success('Document restored.')
      } else if (confirm.type === 'restoreVersion') {
        const { data } = await api.post(`/v1/document-versions/${confirm.version.id}/restore/`)
        const restored = unwrap(data)
        const versionNumber = confirm.version?.number
        setConfirm(null)
        setConfirmBusy(false)
        toast.success(`Version ${versionNumber} restored as a new version.`)
        await openDoc(restored?.id || selectedRef.current?.id)
        return
      }
      const affectedId = confirm.doc?.id
      if (selectedRef.current && String(selectedRef.current.id) === String(affectedId)) {
        window.clearTimeout(saveTimerRef.current)
        selectedRef.current = null
        pendingContentRef.current = null
        setSelected(null)
      }
      setConfirm(null)
      await loadLibraryRef.current?.({ silent: true })
    } catch (err) {
      toast.error(errorMessage(err, 'The action could not be completed. Please try again.'))
    } finally {
      setConfirmBusy(false)
    }
  }

  /* ----------------------------- Editor actions ----------------------------- */

  const submitComment = async (event) => {
    event.preventDefault()
    const doc = selectedRef.current
    const body = commentText.trim()
    if (!doc || !body || commentBusy) return
    setCommentBusy(true)
    try {
      await api.post('/v1/document-comments/', { document: doc.id, body })
      setCommentText('')
      const { data } = await api.get('/v1/document-comments/', { params: { document: doc.id } })
      setComments(
        getList(data).filter((row) => !row.is_deleted && (!row.document || String(row.document) === String(doc.id))),
      )
      toast.success('Comment posted.')
    } catch (err) {
      toast.error(errorMessage(err, 'Could not post the comment.'))
    } finally {
      setCommentBusy(false)
    }
  }

  /* ----------------------------- Render: editor loading ----------------------------- */

  if (editorLoading && !selected) {
    return (
      <div className="page-shell" aria-busy="true">
        <div className="mb-5 flex items-center justify-between gap-3">
          <Skeleton className="h-5 w-32" />
          <div className="flex gap-2">
            <Skeleton className="h-9 w-24 rounded-lg" />
            <Skeleton className="h-9 w-20 rounded-lg" />
          </div>
        </div>
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="surface space-y-4 p-5 sm:p-6">
            <Skeleton className="h-6 w-40 rounded-full" />
            <Skeleton className="h-9 w-2/3" />
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-72 w-full rounded-xl" />
          </div>
          <div className="surface space-y-3 p-5">
            <Skeleton className="h-5 w-32" />
            {[0, 1, 2, 3, 4].map((item) => (
              <Skeleton key={item} className="h-4 w-full" />
            ))}
          </div>
        </div>
      </div>
    )
  }

  /* ----------------------------- Render: editor ----------------------------- */

  if (selected) {
    return (
      <div className="page-shell">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={closeEditor}
            className="inline-flex items-center gap-2 rounded-lg text-sm font-semibold text-primary transition hover:text-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
          >
            <ArrowLeft size={16} aria-hidden="true" /> Back to library
          </button>
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <SaveStatus state={saveState} savedAt={savedAt} />
            <Button variant="secondary" icon={Share2} onClick={() => setShareOpen(true)}>
              Share
            </Button>
            {!selected.has_file ? (
              <Button icon={Check} loading={saving} onClick={() => saveNow(true)}>
                Save
              </Button>
            ) : null}
          </div>
        </div>

        {editorError ? (
          <Alert
            tone="error"
            title="Changes could not be saved"
            className="mb-4"
            action={
              <Button size="sm" variant="secondary" icon={RefreshCw} onClick={() => openDoc(selected.id)}>
                Reload
              </Button>
            }
          >
            {editorError}
          </Alert>
        ) : null}

        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="min-w-0">
            <section className="surface overflow-hidden">
              <div className="border-b border-border p-5 sm:p-6">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={docTypeTone(selected.document_type)}>{docTypeLabel(selected.document_type)}</Badge>
                  <Badge tone="slate">v{selected.version_number}</Badge>
                  {selected.is_starred ? <Badge tone="amber">Starred</Badge> : null}
                  {selected.is_archived ? <Badge tone="slate">Archived</Badge> : null}
                  {selected.deleted_at ? <Badge tone="rose">In trash</Badge> : null}
                  <span className="text-xs text-muted">Last edited {formatRelative(selected.updated_at)}</span>
                </div>
                <input
                  aria-label="Document title"
                  value={selected.title || ''}
                  onChange={(event) => updateMeta('title', event.target.value)}
                  placeholder="Untitled document"
                  maxLength={255}
                  className="mt-3 w-full rounded-lg border border-transparent bg-transparent px-2 py-1 text-2xl font-bold tracking-tight text-heading outline-none transition placeholder:text-muted/60 hover:bg-surface-2/50 focus:border-indigo-300 focus:bg-surface focus:ring-2 focus:ring-indigo-500/15 dark:focus:border-indigo-500/50 sm:text-[28px]"
                />
                <input
                  aria-label="Document description"
                  value={selected.description || ''}
                  onChange={(event) => updateMeta('description', event.target.value)}
                  placeholder="Add a short description so teammates know what this covers…"
                  maxLength={500}
                  className="mt-1 w-full rounded-lg border border-transparent bg-transparent px-2 py-1.5 text-sm text-muted outline-none transition placeholder:text-muted/60 hover:bg-surface-2/50 focus:border-indigo-300 focus:bg-surface focus:ring-2 focus:ring-indigo-500/15 dark:focus:border-indigo-500/50"
                />
              </div>

              <div className="p-4 sm:p-6">
                {selected.has_file ? (
                  <div className="rounded-xl border border-border bg-surface-2/50 p-5 sm:p-6">
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex min-w-0 items-center gap-3.5">
                        <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-indigo-50 text-primary dark:bg-indigo-500/15 dark:text-indigo-300">
                          <FileText size={22} aria-hidden="true" />
                        </span>
                        <div className="min-w-0">
                          <div className="truncate text-sm font-semibold text-heading">
                            {selected.original_filename || selected.title || 'Uploaded file'}
                          </div>
                          <div className="mt-0.5 text-xs text-muted">
                            <span className="tabular-nums">{formatBytes(selected.file_size)}</span> · Private file · stored securely
                          </div>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Button icon={ArrowDownToLine} onClick={() => downloadDocument(selected)}>
                          Download
                        </Button>
                        <Button
                          variant="secondary"
                          icon={Upload}
                          loading={replaceBusy}
                          onClick={() => replaceInputRef.current?.click()}
                        >
                          Replace file
                        </Button>
                        <input
                          ref={replaceInputRef}
                          type="file"
                          className="hidden"
                          onChange={replaceFile}
                          aria-hidden="true"
                          tabIndex={-1}
                        />
                      </div>
                    </div>
                    <p className="mt-4 text-xs leading-5 text-muted">
                      Replacing the file records a new version and keeps the previous file in version history.
                    </p>
                  </div>
                ) : (
                  <RichTextEditor key={editorKey} initialContent={selected.content} onChange={handleContentChange} />
                )}
              </div>
            </section>

            <section className="surface mt-4 p-5 sm:p-6">
              <div className="flex items-center justify-between gap-3">
                <h2 className="card-title flex items-center gap-2">
                  <MessageSquare size={17} className="text-primary" aria-hidden="true" /> Discussion
                </h2>
                <span className="text-xs tabular-nums text-muted">
                  {comments.length} {comments.length === 1 ? 'comment' : 'comments'}
                </span>
              </div>

              <form onSubmit={submitComment} className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-start">
                <textarea
                  rows={2}
                  value={commentText}
                  onChange={(event) => setCommentText(event.target.value)}
                  placeholder="Add a comment for your team…"
                  className="textarea min-h-[44px] min-w-0 flex-1 resize-y"
                  aria-label="Add a comment"
                  maxLength={2000}
                />
                <Button type="submit" icon={Send} loading={commentBusy} disabled={!commentText.trim()}>
                  Post comment
                </Button>
              </form>

              <div className="mt-4 space-y-3">
                {metaLoading && !comments.length ? (
                  [0, 1].map((item) => (
                    <div key={item} className="flex gap-3 rounded-lg border border-border bg-surface-2/40 p-3.5">
                      <Skeleton className="size-8 rounded-full" />
                      <div className="flex-1 space-y-2">
                        <Skeleton className="h-3.5 w-28" />
                        <Skeleton className="h-4 w-full" />
                      </div>
                    </div>
                  ))
                ) : comments.length ? (
                  comments.map((row) => (
                    <article key={row.id} className="flex gap-3 rounded-lg border border-border bg-surface-2/40 p-3.5">
                      <Avatar name={row.author_name || 'User'} size="sm" />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                          <span className="text-sm font-semibold text-heading">{row.author_name || 'Team member'}</span>
                          <time className="text-xs text-muted" dateTime={row.created_at}>
                            {formatRelative(row.created_at)}
                          </time>
                        </div>
                        <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-6 text-body">{row.body}</p>
                      </div>
                    </article>
                  ))
                ) : (
                  <p className="rounded-lg border border-dashed border-border px-4 py-5 text-center text-sm text-muted">
                    No comments yet. Start the conversation with your team.
                  </p>
                )}
              </div>
            </section>
          </div>

          <aside className="min-w-0 space-y-4">
            <section className="surface p-5">
              <h2 className="card-title">Document details</h2>
              <dl className="mt-4 space-y-3.5 text-sm">
                <div className="flex items-start justify-between gap-3">
                  <dt className="text-muted">Owner</dt>
                  <dd className="text-right font-medium text-heading">{selected.owner_name || '—'}</dd>
                </div>
                <div className="flex items-start justify-between gap-3">
                  <dt className="text-muted">Visibility</dt>
                  <dd>
                    <Badge tone="slate">{humanize(selected.visibility)}</Badge>
                  </dd>
                </div>
                <div className="flex items-start justify-between gap-3">
                  <dt className="text-muted">Version</dt>
                  <dd className="font-medium tabular-nums text-heading">
                    v{selected.version_number} · rev {selected.revision}
                  </dd>
                </div>
                {selected.has_file ? (
                  <div className="flex items-start justify-between gap-3">
                    <dt className="text-muted">File size</dt>
                    <dd className="font-medium tabular-nums text-heading">{formatBytes(selected.file_size)}</dd>
                  </div>
                ) : null}
                <div className="flex items-start justify-between gap-3">
                  <dt className="text-muted">Created</dt>
                  <dd className="font-medium tabular-nums text-heading">{formatDate(selected.created_at)}</dd>
                </div>
                <div className="flex items-start justify-between gap-3">
                  <dt className="text-muted">Updated</dt>
                  <dd className="text-right font-medium text-heading">{formatRelative(selected.updated_at)}</dd>
                </div>
              </dl>
              <div className="mt-4 flex flex-wrap gap-2 border-t border-border pt-4">
                <Button
                  size="sm"
                  variant="secondary"
                  icon={Star}
                  loading={starBusyId === selected.id}
                  onClick={() => toggleStar(selected)}
                  className={cls(selected.is_starred && '!text-amber-600 dark:!text-amber-400')}
                >
                  {selected.is_starred ? 'Remove star' : 'Star document'}
                </Button>
                {!selected.deleted_at ? (
                  selected.is_archived ? (
                    <Button size="sm" variant="ghost" icon={RotateCcw} onClick={() => setConfirm({ type: 'restore', doc: selected })}>
                      Restore
                    </Button>
                  ) : (
                    <Button size="sm" variant="ghost" icon={Archive} onClick={() => setConfirm({ type: 'archive', doc: selected })}>
                      Archive
                    </Button>
                  )
                ) : (
                  <Button size="sm" variant="ghost" icon={RotateCcw} onClick={() => setConfirm({ type: 'restore', doc: selected })}>
                    Restore
                  </Button>
                )}
              </div>
            </section>

            <section className="surface p-5">
              <div className="flex items-center justify-between gap-3">
                <h2 className="card-title">People with access</h2>
                <Button size="sm" variant="secondary" icon={Share2} onClick={() => setShareOpen(true)}>
                  Share
                </Button>
              </div>
              <p className="mt-1 text-xs leading-5 text-muted">
                Direct shares on this document, in addition to {humanize(selected.visibility).toLowerCase()} visibility.
              </p>
              <div className="mt-3 space-y-2.5">
                {metaLoading && !shares.length ? (
                  [0, 1].map((item) => (
                    <div key={item} className="flex items-center gap-2.5">
                      <Skeleton className="size-8 rounded-full" />
                      <div className="flex-1 space-y-1.5">
                        <Skeleton className="h-3.5 w-24" />
                        <Skeleton className="h-3 w-14" />
                      </div>
                    </div>
                  ))
                ) : shares.length ? (
                  shares.map((share) => (
                    <div key={share.id} className="flex items-center gap-2.5">
                      <Avatar name={share.user_name || share.team_name || 'Team'} size="sm" />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-medium text-heading">
                          {share.user_name || share.team_name || 'Team'}
                        </div>
                        <div className="text-xs capitalize text-muted">{share.level}</div>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-xs leading-5 text-muted">No one else has direct access yet.</p>
                )}
              </div>
            </section>

            <section className="surface p-5">
              <h2 className="card-title flex items-center gap-2">
                <History size={16} className="text-primary" aria-hidden="true" /> Version history
              </h2>
              <div className="mt-3 space-y-1">
                {metaLoading && !versions.length ? (
                  [0, 1, 2].map((item) => (
                    <div key={item} className="space-y-1.5 px-2.5 py-2">
                      <Skeleton className="h-4 w-16" />
                      <Skeleton className="h-3 w-32" />
                    </div>
                  ))
                ) : versions.length ? (
                  versions.map((version) => {
                    const isCurrent = Number(version.number) === Number(selected.version_number)
                    return (
                      <div
                        key={version.id}
                        className={cls(
                          'flex items-start justify-between gap-3 rounded-lg px-2.5 py-2',
                          isCurrent ? 'bg-indigo-50/70 dark:bg-indigo-500/10' : 'hover:bg-surface-2/70',
                        )}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 text-sm font-semibold text-heading">
                            <span className="tabular-nums">v{version.number}</span>
                            {isCurrent ? <Badge tone="indigo">Current</Badge> : null}
                          </div>
                          <div className="mt-0.5 truncate text-xs text-muted">
                            {version.modified_by_name || 'System'} · {formatRelative(version.created_at)}
                          </div>
                          {version.has_file && version.file_size ? (
                            <div className="mt-0.5 text-[11px] tabular-nums text-muted">{formatBytes(version.file_size)}</div>
                          ) : null}
                        </div>
                        {!isCurrent ? (
                          <Button
                            size="sm"
                            variant="ghost"
                            icon={RotateCcw}
                            onClick={() => setConfirm({ type: 'restoreVersion', doc: selected, version })}
                          >
                            Restore
                          </Button>
                        ) : null}
                      </div>
                    )
                  })
                ) : (
                  <p className="px-2 py-3 text-xs text-muted">No version history yet.</p>
                )}
              </div>
            </section>
          </aside>
        </div>

        <ShareDialog
          open={shareOpen}
          onClose={() => setShareOpen(false)}
          document={selected}
          shares={shares}
          setShares={setShares}
          onChanged={() => loadLibraryRef.current?.({ silent: true })}
        />

        <ConfirmDialog
          open={Boolean(confirm)}
          onClose={() => {
            if (!confirmBusy) setConfirm(null)
          }}
          onConfirm={runConfirm}
          title={confirmConfig?.title}
          description={confirmConfig?.description}
          confirmLabel={confirmConfig?.confirmLabel}
          tone={confirmConfig?.tone}
          busy={confirmBusy}
        />
      </div>
    )
  }

  /* ----------------------------- Render: library ----------------------------- */

  const emptyCopy = EMPTY_COPY[tab] || EMPTY_COPY.all
  const searching = Boolean(debouncedQuery)
  const emptyTitle = searching ? 'No documents match your search' : emptyCopy.title
  const emptyDescription = searching
    ? `Nothing in this view matches “${debouncedQuery}”. Try a different term or clear the search.`
    : folderId && tab !== 'trash' && tab !== 'archived'
      ? 'This folder is empty. Upload files here, create a document, or move existing work into it.'
      : emptyCopy.description
  const emptyAction = searching ? (
    <Button variant="secondary" icon={RefreshCw} onClick={clearFilters}>
      Clear search and filters
    </Button>
  ) : folderId && tab !== 'trash' && tab !== 'archived' ? (
    <Button variant="secondary" icon={FolderPlus} onClick={() => setFolderId(null)}>
      Back to all folders
    </Button>
  ) : tab === 'all' || tab === 'mine' ? (
    <>
      <Button icon={Plus} loading={creating} onClick={() => createDocument('rich_text')}>
        New document
      </Button>
      <Button variant="secondary" icon={Upload} loading={Boolean(upload)} onClick={() => uploadInputRef.current?.click()}>
        Upload files
      </Button>
    </>
  ) : null

  const tileHandlers = (doc) => ({
    onOpen: () => openDoc(doc),
    onStar: () => toggleStar(doc),
    onDownload: () => downloadDocument(doc),
    onTrash: () => setConfirm({ type: 'trash', doc }),
    onArchive: () => setConfirm({ type: 'archive', doc }),
    onRestore: () => setConfirm({ type: 'restore', doc }),
  })

  return (
    <div className="page-shell">
      <PageHeader
        eyebrow="Workspace library"
        title="Documents & knowledge"
        description="Find, organize, share, and maintain your organization’s knowledge."
        actions={
          <>
            <Button
              variant="secondary"
              icon={BookOpen}
              onClick={() => setMode((value) => (value === 'kb' ? 'library' : 'kb'))}
            >
              {mode === 'kb' ? 'Documents' : 'Knowledge base'}
            </Button>
            {mode === 'library' ? (
              <>
                <Button variant="secondary" icon={FolderPlus} onClick={openFolderModal}>
                  New folder
                </Button>
                <Button
                  variant="secondary"
                  icon={Upload}
                  loading={Boolean(upload)}
                  onClick={() => uploadInputRef.current?.click()}
                >
                  Upload files
                </Button>
                <Button icon={Plus} loading={creating} onClick={() => createDocument('rich_text')}>
                  New document
                </Button>
              </>
            ) : (
              <Button icon={Plus} loading={creating} onClick={() => createDocument('article')}>
                New article
              </Button>
            )}
          </>
        }
      />

      <input
        ref={uploadInputRef}
        type="file"
        multiple
        className="hidden"
        onChange={uploadFiles}
        aria-hidden="true"
        tabIndex={-1}
      />

      {upload ? (
        <div className="surface mb-5 p-4 sm:p-5" role="status">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-indigo-50 text-primary dark:bg-indigo-500/15 dark:text-indigo-300">
                <Upload size={17} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <div className="truncate text-sm font-semibold text-heading">Uploading {upload.name}</div>
                <div className="text-xs text-muted">
                  {upload.percent >= 100 ? 'Processing upload…' : `${upload.percent}% complete`}
                </div>
              </div>
            </div>
            <span className="shrink-0 text-sm font-semibold tabular-nums text-primary">{upload.percent}%</span>
          </div>
          <ProgressBar value={upload.percent} tone="indigo" className="mt-3" label="Upload progress" />
        </div>
      ) : null}

      {mode === 'kb' ? (
        <KnowledgeBase onOpen={openArticle} onCreate={() => createDocument('article')} creating={creating} />
      ) : (
        <>
          <ErrorAlert message={libraryError} onDismiss={() => setLibraryError('')} />

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Documents"
              value={formatNumber(stats.total)}
              icon={FileText}
              tone="indigo"
              loading={statsLoading}
              hint={`${formatNumber(stats.files)} uploaded ${stats.files === 1 ? 'file' : 'files'} in the library`}
            />
            <StatCard
              label="Starred"
              value={formatNumber(stats.starred)}
              icon={Star}
              tone="amber"
              loading={statsLoading}
              hint="Quick access to your favorites"
              onClick={() => handleTabChange('starred')}
            />
            <StatCard
              label="Shared"
              value={formatNumber(stats.shared)}
              icon={Share2}
              tone="sky"
              loading={statsLoading}
              hint="Documents with direct shares"
              onClick={() => handleTabChange('shared')}
            />
            <StatCard
              label="Folders"
              value={formatNumber(activeFolders.length)}
              icon={Folder}
              tone="violet"
              loading={statsLoading}
              hint={folderId ? 'Browse folders or go back to the root' : 'Organize related documents together'}
              onClick={() => {
                handleTabChange('all')
                setFolderId(null)
              }}
            />
          </div>

          <div className="mt-7">
            <Tabs items={LIBRARY_TABS} value={tab} onChange={handleTabChange} ariaLabel="Document scopes" />
          </div>

          <div className="mb-4 mt-4 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
            <SearchInput
              value={query}
              onChange={setQuery}
              placeholder="Search documents by title, description, or filename…"
              className="min-w-0 sm:min-w-56 sm:flex-1"
              ariaLabel="Search documents"
              onClear={() => setDebouncedQuery('')}
            />
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Sort documents"
                value={ordering}
                onChange={(event) => setOrdering(event.target.value)}
                className="select min-w-0 flex-1 sm:w-48 sm:flex-none"
              >
                {ORDERINGS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <div className="flex shrink-0 items-center gap-0.5 rounded-lg border border-border bg-surface p-1" role="group" aria-label="Layout">
                <button
                  type="button"
                  aria-label="Grid view"
                  title="Grid view"
                  aria-pressed={layout === 'grid'}
                  onClick={() => setLayout('grid')}
                  className={cls(
                    'inline-flex size-8 items-center justify-center rounded-md transition',
                    layout === 'grid'
                      ? 'bg-indigo-50 text-primary dark:bg-indigo-500/20 dark:text-indigo-300'
                      : 'text-muted hover:bg-surface-2 hover:text-heading',
                  )}
                >
                  <Grid2X2 size={16} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="List view"
                  title="List view"
                  aria-pressed={layout === 'list'}
                  onClick={() => setLayout('list')}
                  className={cls(
                    'inline-flex size-8 items-center justify-center rounded-md transition',
                    layout === 'list'
                      ? 'bg-indigo-50 text-primary dark:bg-indigo-500/20 dark:text-indigo-300'
                      : 'text-muted hover:bg-surface-2 hover:text-heading',
                  )}
                >
                  <ListIcon size={16} aria-hidden="true" />
                </button>
              </div>
              <Button
                variant="secondary"
                icon={RefreshCw}
                loading={refreshing}
                onClick={() => loadLibrary({ silent: true })}
                aria-label="Refresh library"
                className="shrink-0"
              >
                <span className="hidden sm:inline">Refresh</span>
              </Button>
            </div>
          </div>

          {showFolders ? (
            <div className="mb-5">
              {folderId ? (
                <nav aria-label="Folder path" className="mb-3 flex flex-wrap items-center gap-1 text-sm">
                  <button
                    type="button"
                    onClick={() => setFolderId(null)}
                    className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 font-medium text-primary transition hover:bg-indigo-50 dark:hover:bg-indigo-500/15"
                  >
                    <ArrowLeft size={14} aria-hidden="true" /> All folders
                  </button>
                  {folderChain.map((item, index) => {
                    const isLast = index === folderChain.length - 1
                    return (
                      <span key={item.id} className="inline-flex items-center gap-1">
                        <ChevronRight size={14} className="text-muted" aria-hidden="true" />
                        <button
                          type="button"
                          onClick={() => setFolderId(item.id)}
                          disabled={isLast}
                          aria-current={isLast ? 'location' : undefined}
                          className={cls(
                            'max-w-[200px] truncate rounded-md px-2 py-1 transition',
                            isLast
                              ? 'font-semibold text-heading'
                              : 'font-medium text-muted hover:bg-surface-2 hover:text-heading',
                          )}
                        >
                          {item.name}
                        </button>
                      </span>
                    )
                  })}
                </nav>
              ) : null}

              {childFolders.length ? (
                <section aria-label="Folders">
                  <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">
                    {folderId ? 'Subfolders' : 'Folders'}
                  </h2>
                  <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                    {childFolders.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setFolderId(item.id)}
                        className="surface group flex items-center gap-3 p-3.5 text-left transition hover:border-indigo-300 hover:shadow-soft focus-visible:border-indigo-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/30 dark:hover:border-indigo-500/50"
                      >
                        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-amber-50 text-amber-600 transition group-hover:bg-amber-100 dark:bg-amber-500/15 dark:text-amber-300 dark:group-hover:bg-amber-500/25">
                          <Folder size={17} aria-hidden="true" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold text-heading">{item.name}</span>
                          <span className="mt-0.5 block text-xs text-muted">
                            <span className="tabular-nums">{item.document_count || 0}</span>{' '}
                            {item.document_count === 1 ? 'document' : 'documents'}
                            {item.child_count ? ` · ${item.child_count} ${item.child_count === 1 ? 'subfolder' : 'subfolders'}` : ''}
                          </span>
                        </span>
                        <ChevronRight
                          size={16}
                          className="shrink-0 text-muted transition group-hover:translate-x-0.5 group-hover:text-primary"
                          aria-hidden="true"
                        />
                      </button>
                    ))}
                  </div>
                </section>
              ) : null}
            </div>
          ) : null}

          {libraryLoading ? (
            layout === 'grid' ? (
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-busy="true">
                {[0, 1, 2, 3, 4, 5].map((item) => (
                  <div key={item} className="surface space-y-3 p-5">
                    <Skeleton className="size-10 rounded-lg" />
                    <Skeleton className="h-4 w-3/4" />
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-4 w-2/3" />
                    <Skeleton className="h-3 w-1/2" />
                  </div>
                ))}
              </div>
            ) : (
              <div className="surface divide-y divide-border" aria-busy="true">
                {[0, 1, 2, 3, 4].map((item) => (
                  <div key={item} className="flex items-center gap-4 px-5 py-4">
                    <Skeleton className="size-9 shrink-0 rounded-lg" />
                    <div className="flex-1 space-y-2">
                      <Skeleton className="h-4 w-1/3" />
                      <Skeleton className="h-3 w-1/2" />
                    </div>
                    <Skeleton className="hidden h-4 w-20 sm:block" />
                  </div>
                ))}
              </div>
            )
          ) : !documents.length ? (
            <div className="surface">
              <EmptyState icon={emptyCopy.icon} title={emptyTitle} description={emptyDescription} action={emptyAction} />
            </div>
          ) : layout === 'grid' ? (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {documents.map((doc) => (
                <DocumentTile
                  key={doc.id}
                  doc={doc}
                  layout="grid"
                  inTrash={tab === 'trash'}
                  inArchived={tab === 'archived'}
                  starBusy={starBusyId === doc.id}
                  {...tileHandlers(doc)}
                />
              ))}
            </div>
          ) : (
            <div className="surface divide-y divide-border">
              {documents.map((doc) => (
                <DocumentTile
                  key={doc.id}
                  doc={doc}
                  layout="list"
                  inTrash={tab === 'trash'}
                  inArchived={tab === 'archived'}
                  starBusy={starBusyId === doc.id}
                  {...tileHandlers(doc)}
                />
              ))}
            </div>
          )}
        </>
      )}

      {/* New folder modal */}
      <Modal
        open={folderModal}
        onClose={folderSaving ? undefined : () => setFolderModal(false)}
        title="New folder"
        description={
          currentFolder
            ? `This folder will be created inside “${currentFolder.name}”.`
            : 'Folders keep related documents together for your team.'
        }
        size="md"
      >
        <ErrorAlert message={folderError} onDismiss={() => setFolderError('')} />
        <form onSubmit={createFolder} noValidate>
          <div className="space-y-4">
            <Field label="Folder name" htmlFor="folder-name" required>
              <input
                id="folder-name"
                className="input"
                placeholder="e.g. Policies & handbooks"
                value={folderForm.name}
                onChange={(event) => setFolderForm((form) => ({ ...form, name: event.target.value }))}
                maxLength={180}
                data-autofocus
              />
            </Field>
            <Field label="Description" htmlFor="folder-description">
              <textarea
                id="folder-description"
                rows={2}
                className="textarea"
                placeholder="What belongs in this folder?"
                value={folderForm.description}
                onChange={(event) => setFolderForm((form) => ({ ...form, description: event.target.value }))}
                maxLength={500}
              />
            </Field>
            <Field
              label="Visibility"
              htmlFor="folder-visibility"
              hint="Organization folders are visible to everyone in this workspace. Private folders are visible only to you."
            >
              <select
                id="folder-visibility"
                className="select"
                value={folderForm.visibility}
                onChange={(event) => setFolderForm((form) => ({ ...form, visibility: event.target.value }))}
              >
                <option value="organization">Organization</option>
                <option value="private">Private</option>
              </select>
            </Field>
          </div>
          <FormActions onCancel={() => setFolderModal(false)} busy={folderSaving} submitLabel="Create folder" />
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirm)}
        onClose={() => {
          if (!confirmBusy) setConfirm(null)
        }}
        onConfirm={runConfirm}
        title={confirmConfig?.title}
        description={confirmConfig?.description}
        confirmLabel={confirmConfig?.confirmLabel}
        tone={confirmConfig?.tone}
        busy={confirmBusy}
      />
    </div>
  )
}
