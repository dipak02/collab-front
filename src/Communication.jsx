import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowDown,
  Bookmark,
  BookmarkCheck,
  Check,
  ChevronUp,
  Copy,
  CornerUpLeft,
  Hash,
  Loader2,
  LockKeyhole,
  LogIn,
  Menu,
  MessageCircle,
  MessagesSquare,
  MoreHorizontal,
  Pencil,
  Plus,
  RefreshCw,
  Reply,
  Search,
  Send,
  SmilePlus,
  Trash2,
  Users,
  UserPlus,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react'
import api, { getAccessToken } from './lib/api'
import { useAuth } from './context/AuthContext'
import { useOrganization } from './context/OrganizationContext'
import {
  cls,
  displayName,
  errorMessage,
  formatDateShort,
  formatRelative,
  formatTime,
  getList,
  humanize,
  unwrap,
} from './lib/format'
import {
  Avatar,
  Badge,
  Button,
  ConfirmDialog,
  Drawer,
  EmptyState,
  ErrorAlert,
  Field,
  FormActions,
  Modal,
  PageHeader,
  SearchInput,
  Skeleton,
  Tabs,
  toast,
} from './components/ui'

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000/api'
const WS_BASE = API_BASE.replace(/^http/, 'ws').replace(/\/api\/?$/, '')
const QUICK_EMOJIS = ['👍', '❤️', '🎉', '😂', '👀', '🙌', '🔥', '✅']
const PAGE_SIZE = 50
const GROUP_WINDOW_MS = 5 * 60 * 1000

const sameId = (a, b) => a != null && b != null && String(a) === String(b)

const uuid = () =>
  typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `msg-${Date.now()}-${Math.random().toString(16).slice(2)}`

const slugify = (value) =>
  String(value || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

const memberUserId = (member) => member?.user_id ?? member?.user ?? ''

const compareMessages = (a, b) =>
  (new Date(a.created_at).getTime() || 0) - (new Date(b.created_at).getTime() || 0) ||
  String(a.id).localeCompare(String(b.id))

const messageTime = (value) => new Date(value).getTime() || 0

const reactionKey = (reaction) => `${reaction.user}|${reaction.emoji}`

function dayKey(value) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function dayLabel(value) {
  const date = new Date(value)
  const today = new Date()
  const yesterday = new Date()
  yesterday.setDate(today.getDate() - 1)
  const key = dayKey(date)
  if (key === dayKey(today)) return 'Today'
  if (key === dayKey(yesterday)) return 'Yesterday'
  return date.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: date.getFullYear() === today.getFullYear() ? undefined : 'numeric',
  })
}

function summarizeReactions(list) {
  const groups = []
  const index = {}
  for (const reaction of list || []) {
    if (!(reaction.emoji in index)) {
      index[reaction.emoji] = groups.length
      groups.push({ emoji: reaction.emoji, count: 0, users: [], names: [] })
    }
    const group = groups[index[reaction.emoji]]
    if (group.users.some((id) => sameId(id, reaction.user))) continue
    group.count += 1
    group.users.push(reaction.user)
    if (reaction.name) group.names.push(reaction.name)
  }
  return groups
}

function presenceTone(status) {
  if (status === 'online') return 'bg-emerald-500'
  if (status === 'away') return 'bg-amber-500'
  if (status === 'busy' || status === 'dnd') return 'bg-rose-500'
  return 'bg-slate-300 dark:bg-slate-600'
}

/* ------------------------------------------------------------------ */
/* Small building blocks                                               */
/* ------------------------------------------------------------------ */

function DestinationGlyph({ destination, size = 16, className = '' }) {
  if (!destination) return <MessageCircle size={size} className={className} aria-hidden="true" />
  if (destination.kind === 'channel' || destination.channel_type) {
    const Icon = destination.channel_type === 'private' ? LockKeyhole : Hash
    return <Icon size={size} className={className} aria-hidden="true" />
  }
  const Icon = destination.conversation_type === 'group' ? Users : MessageCircle
  return <Icon size={size} className={className} aria-hidden="true" />
}

function ToolButton({ icon: Icon, label, onClick, active = false, disabled = false, ...props }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className={cls(
        'inline-flex size-7 shrink-0 items-center justify-center rounded-md transition disabled:cursor-not-allowed disabled:opacity-40',
        active
          ? 'bg-indigo-50 text-primary dark:bg-indigo-500/20 dark:text-indigo-300'
          : 'text-muted hover:bg-surface-2 hover:text-heading',
      )}
      {...props}
    >
      <Icon size={15} aria-hidden="true" />
    </button>
  )
}

function MenuAction({ icon: Icon, children, onClick, danger = false }) {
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

function ComposerSkeleton() {
  return (
    <div className="space-y-5" aria-hidden="true">
      {[0, 1, 2, 3, 4].map((item) => (
        <div key={item} className="flex gap-3">
          <Skeleton className="size-9 shrink-0 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3.5 w-32" />
            <Skeleton className={cls('h-4', item % 2 ? 'w-2/3' : 'w-5/6')} />
            {item % 2 === 0 ? <Skeleton className="h-4 w-1/2" /> : null}
          </div>
        </div>
      ))}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Message row (reactions, edit, thread, actions)                      */
/* ------------------------------------------------------------------ */

function MessageItem({
  message,
  mine,
  grouped,
  reactions,
  saved,
  thread,
  currentUserId,
  onToggleReaction,
  onEdit,
  onDelete,
  onSave,
  onToggleThread,
  onLoadReplies,
  onSendReply,
}) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [emojiOpen, setEmojiOpen] = useState(false)
  const [editing, setEditing] = useState(false)
  const [editText, setEditText] = useState('')
  const [editBusy, setEditBusy] = useState(false)
  const [replyDraft, setReplyDraft] = useState('')
  const [replyBusy, setReplyBusy] = useState(false)
  const menuRef = useRef(null)
  const emojiRef = useRef(null)
  const editRef = useRef(null)
  const replyInputRef = useRef(null)

  const deleted = Boolean(message.deleted_at)
  const summary = useMemo(() => summarizeReactions(reactions), [reactions])
  const replyCount = Number(message.reply_count) || 0
  const threadOpen = Boolean(thread?.open)
  const replyItems = thread?.items || []

  useEffect(() => {
    if (!menuOpen && !emojiOpen) return undefined
    const onPointerDown = (event) => {
      if (menuOpen && menuRef.current && !menuRef.current.contains(event.target)) setMenuOpen(false)
      if (emojiOpen && emojiRef.current && !emojiRef.current.contains(event.target)) setEmojiOpen(false)
    }
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        setMenuOpen(false)
        setEmojiOpen(false)
      }
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [menuOpen, emojiOpen])

  useEffect(() => {
    if (!editing) return
    const el = editRef.current
    if (el) {
      el.focus()
      el.setSelectionRange(el.value.length, el.value.length)
    }
  }, [editing])

  useEffect(() => {
    if (threadOpen && !thread?.loading && !(thread?.items || []).length && replyInputRef.current) {
      replyInputRef.current.focus({ preventScroll: true })
    }
  }, [threadOpen, thread?.loading, thread?.items])

  const startEdit = () => {
    setMenuOpen(false)
    setEditText(message.content || '')
    setEditing(true)
  }

  const cancelEdit = () => {
    setEditing(false)
    setEditText('')
  }

  const saveEdit = async () => {
    const text = editText.trim()
    if (!text || editBusy) return
    if (text === (message.content || '').trim()) {
      cancelEdit()
      return
    }
    setEditBusy(true)
    const ok = await onEdit(message, text)
    setEditBusy(false)
    if (ok) {
      setEditing(false)
      setEditText('')
    }
  }

  const copyText = async () => {
    setMenuOpen(false)
    try {
      await navigator.clipboard.writeText(message.content || '')
      toast.success('Message copied.')
    } catch {
      toast.error('Copy isn’t available in this browser.')
    }
  }

  const submitReply = async (event) => {
    event.preventDefault()
    const text = replyDraft.trim()
    if (!text || replyBusy) return
    setReplyBusy(true)
    const ok = await onSendReply(message, text)
    setReplyBusy(false)
    if (ok) {
      setReplyDraft('')
      replyInputRef.current?.focus()
    }
  }

  return (
    <article
      className={cls(
        'group relative flex gap-3 rounded-lg px-1 py-1 transition sm:px-2',
        grouped ? 'mt-0.5' : 'mt-3',
        !deleted && 'hover:bg-surface/70',
      )}
    >
      {grouped ? (
        <span
          className="w-9 shrink-0 pt-1 text-right text-[10px] leading-4 tabular-nums text-muted opacity-0 transition group-hover:opacity-100"
          aria-hidden="true"
        >
          {formatTime(message.created_at)}
        </span>
      ) : (
        <Avatar name={message.sender_name || 'Unknown'} size="md" className="mt-0.5" />
      )}

      <div className="min-w-0 flex-1 pb-0.5">
        {!grouped ? (
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <span className="text-sm font-semibold text-heading">
              {message.sender_name || 'Unknown member'}
              {mine ? (
                <span className="ml-1.5 rounded bg-surface-2 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted">
                  You
                </span>
              ) : null}
            </span>
            <time className="text-[11px] tabular-nums text-muted" dateTime={message.created_at}>
              {formatTime(message.created_at)}
            </time>
          </div>
        ) : null}

        {editing ? (
          <div className="mt-1">
            <textarea
              ref={editRef}
              rows={Math.min(6, Math.max(2, editText.split('\n').length))}
              value={editText}
              onChange={(event) => setEditText(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey) {
                  event.preventDefault()
                  saveEdit()
                } else if (event.key === 'Escape') {
                  cancelEdit()
                }
              }}
              className="textarea text-sm"
              aria-label="Edit message"
              maxLength={12000}
            />
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <Button size="sm" icon={Check} loading={editBusy} disabled={!editText.trim()} onClick={saveEdit}>
                Save
              </Button>
              <Button size="sm" variant="ghost" icon={X} disabled={editBusy} onClick={cancelEdit}>
                Cancel
              </Button>
              <span className="text-[11px] text-muted">Enter to save · Esc to cancel</span>
            </div>
          </div>
        ) : deleted ? (
          <p className="mt-0.5 flex items-center gap-1.5 text-sm italic leading-6 text-muted">
            <Trash2 size={13} aria-hidden="true" /> This message was deleted
          </p>
        ) : (
          <p className="mt-0.5 whitespace-pre-wrap break-words text-[14px] leading-6 text-body">
            {message.content}
            {message.edited_at ? <span className="ml-1.5 text-[11px] text-muted">(edited)</span> : null}
          </p>
        )}

        {!deleted && summary.length ? (
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            {summary.map((group) => {
              const reacted = group.users.some((id) => sameId(id, currentUserId))
              return (
                <button
                  key={group.emoji}
                  type="button"
                  onClick={() => onToggleReaction(message, group.emoji)}
                  aria-pressed={reacted}
                  aria-label={`${group.emoji} ${group.count} ${group.count === 1 ? 'reaction' : 'reactions'}${
                    group.names.length ? ` from ${group.names.join(', ')}` : ''
                  }`}
                  title={group.names.length ? group.names.join(', ') : undefined}
                  className={cls(
                    'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs transition',
                    reacted
                      ? 'border-indigo-300 bg-indigo-50 text-primary dark:border-indigo-500/50 dark:bg-indigo-500/15 dark:text-indigo-300'
                      : 'border-border bg-surface text-body hover:border-indigo-200 hover:bg-indigo-50/60 dark:hover:border-indigo-500/40 dark:hover:bg-indigo-500/10',
                  )}
                >
                  <span className="text-[13px] leading-none">{group.emoji}</span>
                  <span className="font-semibold tabular-nums">{group.count}</span>
                </button>
              )
            })}
          </div>
        ) : null}

        {!deleted && (replyCount > 0 || threadOpen) ? (
          <button
            type="button"
            onClick={() => onToggleThread(message)}
            className="mt-1.5 inline-flex items-center gap-1.5 rounded-md text-xs font-semibold text-primary transition hover:text-primary-hover"
          >
            <MessagesSquare size={14} aria-hidden="true" />
            {threadOpen ? 'Hide thread' : `${replyCount} ${replyCount === 1 ? 'reply' : 'replies'}`}
            <ChevronUp size={13} className={cls('transition', threadOpen && 'rotate-180')} aria-hidden="true" />
          </button>
        ) : null}

        {!deleted && !editing ? (
          <div className="mt-1.5 flex items-center gap-0.5 sm:absolute sm:right-2 sm:top-0 sm:z-10 sm:mt-0 sm:rounded-lg sm:border sm:border-border sm:bg-surface sm:p-0.5 sm:opacity-0 sm:shadow-soft sm:transition sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
            <div className="relative" ref={emojiRef}>
              <ToolButton
                icon={SmilePlus}
                label="Add reaction"
                active={emojiOpen}
                aria-expanded={emojiOpen}
                aria-haspopup="dialog"
                onClick={() => {
                  setEmojiOpen((value) => !value)
                  setMenuOpen(false)
                }}
              />
              {emojiOpen ? (
                <div
                  role="dialog"
                  aria-label="Pick a reaction"
                  className="absolute left-0 top-8 z-30 w-60 rounded-xl border border-border bg-surface p-2 shadow-lift sm:left-auto sm:right-0"
                >
                  <div className="grid grid-cols-4 gap-1">
                    {QUICK_EMOJIS.map((emoji) => {
                      const reacted = (reactions || []).some(
                        (item) => sameId(item.user, currentUserId) && item.emoji === emoji,
                      )
                      return (
                        <button
                          key={emoji}
                          type="button"
                          onClick={() => {
                            onToggleReaction(message, emoji)
                            setEmojiOpen(false)
                          }}
                          aria-label={`React with ${emoji}`}
                          aria-pressed={reacted}
                          className={cls(
                            'grid h-9 place-items-center rounded-lg text-lg transition hover:bg-surface-2',
                            reacted && 'bg-indigo-50 dark:bg-indigo-500/15',
                          )}
                        >
                          {emoji}
                        </button>
                      )
                    })}
                  </div>
                </div>
              ) : null}
            </div>

            <ToolButton
              icon={Reply}
              label="Reply in thread"
              onClick={() => {
                if (threadOpen) replyInputRef.current?.focus()
                else onToggleThread(message)
              }}
            />

            <ToolButton
              icon={saved ? BookmarkCheck : Bookmark}
              label={saved ? 'Remove from saved messages' : 'Save message'}
              active={saved}
              aria-pressed={saved}
              onClick={() => onSave(message)}
            />

            <div className="relative" ref={menuRef}>
              <ToolButton
                icon={MoreHorizontal}
                label="More actions"
                active={menuOpen}
                aria-expanded={menuOpen}
                aria-haspopup="menu"
                onClick={() => {
                  setMenuOpen((value) => !value)
                  setEmojiOpen(false)
                }}
              />
              {menuOpen ? (
                <div
                  role="menu"
                  className="absolute right-0 top-8 z-30 w-44 rounded-xl border border-border bg-surface p-1.5 shadow-lift"
                >
                  {mine ? (
                    <MenuAction icon={Pencil} onClick={startEdit}>
                      Edit message
                    </MenuAction>
                  ) : null}
                  <MenuAction icon={Copy} onClick={copyText}>
                    Copy text
                  </MenuAction>
                  {mine ? (
                    <MenuAction
                      icon={Trash2}
                      danger
                      onClick={() => {
                        setMenuOpen(false)
                        onDelete(message)
                      }}
                    >
                      Delete message
                    </MenuAction>
                  ) : null}
                </div>
              ) : null}
            </div>
          </div>
        ) : null}

        {threadOpen ? (
          <div className="mt-2 rounded-xl border border-border bg-surface p-3 shadow-soft sm:p-3.5">
            {thread?.loading ? (
              <div className="space-y-3">
                {[0, 1].map((item) => (
                  <div key={item} className="flex gap-2.5">
                    <Skeleton className="size-6 rounded-full" />
                    <div className="flex-1 space-y-1.5">
                      <Skeleton className="h-3 w-24" />
                      <Skeleton className="h-4 w-3/4" />
                    </div>
                  </div>
                ))}
              </div>
            ) : thread?.error ? (
              <p className="text-xs text-rose-600 dark:text-rose-400">
                {thread.error}{' '}
                <button type="button" onClick={() => onLoadReplies(message)} className="font-semibold underline">
                  Retry
                </button>
              </p>
            ) : replyItems.length ? (
              <div className="space-y-3">
                {replyItems.map((reply) => (
                  <div key={reply.id} className="flex gap-2.5">
                    <Avatar name={reply.sender_name || 'Unknown'} size="xs" className="mt-0.5" />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline gap-x-2">
                        <span className="text-[13px] font-semibold text-heading">
                          {reply.sender_name || 'Unknown member'}
                          {sameId(reply.sender, currentUserId) ? (
                            <span className="ml-1 text-[11px] font-medium text-muted">You</span>
                          ) : null}
                        </span>
                        <time className="text-[11px] tabular-nums text-muted" dateTime={reply.created_at}>
                          {formatTime(reply.created_at)}
                        </time>
                        {reply.edited_at && !reply.deleted_at ? (
                          <span className="text-[11px] text-muted">(edited)</span>
                        ) : null}
                      </div>
                      <p
                        className={cls(
                          'mt-0.5 whitespace-pre-wrap break-words text-[13px] leading-5',
                          reply.deleted_at ? 'italic text-muted' : 'text-body',
                        )}
                      >
                        {reply.deleted_at ? 'This message was deleted' : reply.content}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs leading-5 text-muted">No replies yet. Start the thread below.</p>
            )}

            <form onSubmit={submitReply} className="mt-3 flex items-center gap-2 border-t border-border pt-3">
              <input
                ref={replyInputRef}
                type="text"
                value={replyDraft}
                onChange={(event) => setReplyDraft(event.target.value)}
                placeholder={`Reply to ${message.sender_name || 'message'}…`}
                aria-label="Reply in thread"
                maxLength={12000}
                className="input input-sm min-w-0 flex-1"
              />
              <Button type="submit" size="sm" icon={Send} loading={replyBusy} disabled={!replyDraft.trim()}>
                Reply
              </Button>
            </form>
          </div>
        ) : null}
      </div>
    </article>
  )
}

/* ------------------------------------------------------------------ */
/* Main component                                                      */
/* ------------------------------------------------------------------ */

export default function Communication() {
  const { user } = useAuth()
  const { current } = useOrganization()
  const canManageWorkspace = ['owner', 'admin'].includes(current?.role_slug)

  /* Workspace state */
  const [workspaces, setWorkspaces] = useState([])
  const [workspacesLoading, setWorkspacesLoading] = useState(true)
  const [workspaceId, setWorkspaceId] = useState('')
  const [pageError, setPageError] = useState('')

  /* Destinations */
  const [channels, setChannels] = useState([])
  const [conversations, setConversations] = useState([])
  const [destinationsLoading, setDestinationsLoading] = useState(false)
  const [destinationsError, setDestinationsError] = useState('')
  const [active, setActive] = useState(null)

  /* Members & presence */
  const [convMembers, setConvMembers] = useState({})
  const [activeMembers, setActiveMembers] = useState([])
  const [membersLoading, setMembersLoading] = useState(false)
  const [presenceMap, setPresenceMap] = useState({})
  const [membersOpen, setMembersOpen] = useState(false)

  /* Messages */
  const [messages, setMessages] = useState([])
  const [messagesLoading, setMessagesLoading] = useState(false)
  const [messagesError, setMessagesError] = useState('')
  const [hasMore, setHasMore] = useState(false)
  const [nextBefore, setNextBefore] = useState(null)
  const [loadingOlder, setLoadingOlder] = useState(false)
  const [sending, setSending] = useState(false)
  const [draft, setDraft] = useState('')
  const [unseen, setUnseen] = useState(0)

  /* Reactions, threads & saved messages */
  const [reactionsByMessage, setReactionsByMessage] = useState({})
  const [threads, setThreads] = useState({})
  const [savedMap, setSavedMap] = useState({})
  const [savedItems, setSavedItems] = useState([])
  const [savedOpen, setSavedOpen] = useState(false)
  const [savedLoading, setSavedLoading] = useState(false)
  const [savedError, setSavedError] = useState('')
  const [savedFilter, setSavedFilter] = useState('')

  /* Real-time & typing */
  const [connection, setConnection] = useState('offline')
  const [typingUsers, setTypingUsers] = useState({})

  /* Navigation & search */
  const [navOpen, setNavOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [searchResults, setSearchResults] = useState([])
  const [searching, setSearching] = useState(false)
  const [searchTouched, setSearchTouched] = useState(false)
  const [searchError, setSearchError] = useState('')

  /* Create workspace modal */
  const [workspaceModal, setWorkspaceModal] = useState(false)
  const [workspaceForm, setWorkspaceForm] = useState({ name: '', slug: '', description: '' })
  const [workspaceSlugEdited, setWorkspaceSlugEdited] = useState(false)
  const [workspaceSaving, setWorkspaceSaving] = useState(false)
  const [workspaceFormError, setWorkspaceFormError] = useState('')

  /* Create channel modal */
  const [channelModal, setChannelModal] = useState(false)
  const [channelForm, setChannelForm] = useState({ name: '', channel_type: 'public', description: '' })
  const [channelSaving, setChannelSaving] = useState(false)
  const [channelFormError, setChannelFormError] = useState('')

  /* New message modal */
  const [dmModal, setDmModal] = useState(false)
  const [dmTab, setDmTab] = useState('direct')
  const [dmMembers, setDmMembers] = useState([])
  const [dmMembersLoading, setDmMembersLoading] = useState(false)
  const [dmMembersError, setDmMembersError] = useState('')
  const [dmQuery, setDmQuery] = useState('')
  const [dmSelected, setDmSelected] = useState([])
  const [dmGroupName, setDmGroupName] = useState('')
  const [dmGroupDescription, setDmGroupDescription] = useState('')
  const [dmSaving, setDmSaving] = useState(false)
  const [dmError, setDmError] = useState('')
  const [addEmployeesOpen, setAddEmployeesOpen] = useState(false)
  const [organizationEmployees, setOrganizationEmployees] = useState([])
  const [workspaceMemberIds, setWorkspaceMemberIds] = useState(new Set())
  const [workspaceEmployeeSelection, setWorkspaceEmployeeSelection] = useState([])
  const [addEmployeesLoading, setAddEmployeesLoading] = useState(false)
  const [addEmployeesSaving, setAddEmployeesSaving] = useState(false)
  const [addEmployeesError, setAddEmployeesError] = useState('')
  const [memberToAdd, setMemberToAdd] = useState('')
  const [memberAddBusy, setMemberAddBusy] = useState(false)

  /* Misc actions */
  const [confirmDelete, setConfirmDelete] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const [joining, setJoining] = useState(false)

  /* ----------------------------- Refs ----------------------------- */

  const socketRef = useRef(null)
  const authedRef = useRef(false)
  const scrollRef = useRef(null)
  const textareaRef = useRef(null)
  const handlersRef = useRef({})
  const destRef = useRef(null)
  const messagesRef = useRef([])
  const reactionsRef = useRef({})
  const reactionsLoadedRef = useRef(new Set())
  const reactionsPendingRef = useRef(new Set())
  const threadsRef = useRef({})
  const savedRef = useRef({})
  const presenceRef = useRef({})
  const convMembersRef = useRef({})
  const convMembersPendingRef = useRef(new Set())
  const workspaceIdRef = useRef('')
  const orgIdRef = useRef(null)
  const wsResetRef = useRef(null)
  const atBottomRef = useRef(true)
  const pendingScrollRef = useRef(null)
  const scrollHeightRef = useRef(0)
  const typingActiveRef = useRef(false)
  const typingLastSentRef = useRef(0)
  const typingIdleTimerRef = useRef(null)
  const searchSeqRef = useRef(0)

  /* Keep refs in sync with the latest render so async/socket handlers never read stale data. */
  messagesRef.current = messages
  reactionsRef.current = reactionsByMessage
  threadsRef.current = threads
  savedRef.current = savedMap
  presenceRef.current = presenceMap
  convMembersRef.current = convMembers
  workspaceIdRef.current = workspaceId

  /* ----------------------------- Derived destination ----------------------------- */

  const activeChannel = useMemo(
    () => (active?.kind === 'channel' ? channels.find((item) => sameId(item.id, active.id)) || null : null),
    [active, channels],
  )
  const activeConversation = useMemo(
    () =>
      active?.kind === 'conversation'
        ? conversations.find((item) => sameId(item.id, active.id)) || null
        : null,
    [active, conversations],
  )
  const activeDest = activeChannel
    ? { ...activeChannel, kind: 'channel' }
    : activeConversation
      ? { ...activeConversation, kind: 'conversation' }
      : null
  const destKey = activeDest ? `${activeDest.kind}:${activeDest.id}` : ''
  const destUrl = activeDest
    ? `/v1/${activeDest.kind === 'channel' ? 'channels' : 'conversations'}/${activeDest.id}`
    : ''

  destRef.current = activeDest
    ? { key: destKey, kind: activeDest.kind, id: activeDest.id, url: destUrl }
    : null

  const conversationTitle = (conversation) => {
    if (!conversation) return 'Conversation'
    if (conversation.conversation_type === 'group' || conversation.name) return conversation.name || 'Group conversation'
    const members = convMembers[conversation.id] || []
    const others = members.filter((member) => !sameId(memberUserId(member), user?.id))
    const names = others.map((member) => member.name || member.email).filter(Boolean)
    return names.length ? names.join(', ') : 'Direct message'
  }

  const activeTitle = activeChannel
    ? activeChannel.name || 'channel'
    : activeConversation
      ? conversationTitle(activeConversation)
      : 'Conversation'

  const memberCount = activeDest
    ? activeMembers.length ||
      (activeDest.kind === 'channel' ? activeDest.member_count : activeDest.members) ||
      0
    : 0
  const memberCountLabel = `${memberCount} ${memberCount === 1 ? 'member' : 'members'}`

  const isChannelMember =
    activeDest?.kind !== 'channel' ||
    membersLoading ||
    activeMembers.some((member) => sameId(memberUserId(member), user?.id))
  const canSend = Boolean(activeDest) && isChannelMember

  const typingNames = Object.values(typingUsers).map((entry) => entry.name)

  const filteredSaved = useMemo(() => {
    const q = savedFilter.trim().toLowerCase()
    if (!q) return savedItems
    return savedItems.filter((item) =>
      `${item.content || ''} ${item.sender_name || ''} ${item.channel_name || ''} ${item.conversation_name || ''} ${item.note || ''}`
        .toLowerCase()
        .includes(q),
    )
  }, [savedItems, savedFilter])

  const dmVisibleMembers = useMemo(() => {
    const q = dmQuery.trim().toLowerCase()
    if (!q) return dmMembers
    return dmMembers.filter((member) => `${member.name || ''} ${member.email || ''}`.toLowerCase().includes(q))
  }, [dmMembers, dmQuery])

  /* ----------------------------- Data loaders ----------------------------- */

  const loadWorkspaces = useCallback(
    async (preferredId) => {
      setWorkspacesLoading(true)
      setPageError('')
      try {
        const { data } = await api.get('/v1/workspaces/')
        const rows = getList(data)
        setWorkspaces(rows)
        setWorkspaceId((currentId) => {
          if (preferredId && rows.some((row) => sameId(row.id, preferredId))) return preferredId
          if (currentId && rows.some((row) => sameId(row.id, currentId))) return currentId
          const preferred = rows.find((row) => sameId(row.id, current?.id)) || rows[0]
          return preferred?.id || ''
        })
      } catch (err) {
        setPageError(errorMessage(err, 'Could not load workspaces. Check your connection and try again.'))
      } finally {
        setWorkspacesLoading(false)
      }
    },
    [current?.id],
  )

  const loadDestinations = useCallback(
    async ({ silent = false } = {}) => {
      if (!workspaceId) {
        setChannels([])
        setConversations([])
        return
      }
      if (!silent) setDestinationsLoading(true)
      setDestinationsError('')
      try {
        const [channelResponse, conversationResponse] = await Promise.all([
          api.get(`/v1/workspaces/${workspaceId}/channels/`),
          api.get(`/v1/workspaces/${workspaceId}/conversations/`),
        ])
        if (workspaceIdRef.current !== workspaceId) return
        const nextChannels = getList(channelResponse.data)
        const nextConversations = getList(conversationResponse.data)
        setChannels(nextChannels)
        setConversations(nextConversations)
        setActive((currentActive) => {
          const pool = [
            ...nextChannels.map((item) => ({ id: item.id, kind: 'channel' })),
            ...nextConversations.map((item) => ({ id: item.id, kind: 'conversation' })),
          ]
          if (currentActive && pool.some((item) => sameId(item.id, currentActive.id) && item.kind === currentActive.kind)) {
            return currentActive
          }
          const first = nextChannels.find((item) => item.channel_type === 'public') || nextChannels[0]
          if (first) return { kind: 'channel', id: first.id }
          if (nextConversations[0]) return { kind: 'conversation', id: nextConversations[0].id }
          return null
        })
      } catch (err) {
        if (workspaceIdRef.current === workspaceId) {
          setDestinationsError(errorMessage(err, 'Could not load channels and conversations.'))
        }
      } finally {
        if (workspaceIdRef.current === workspaceId) setDestinationsLoading(false)
      }
    },
    [workspaceId],
  )

  const loadSaved = useCallback(async ({ silent = false } = {}) => {
    if (!silent) {
      setSavedLoading(true)
      setSavedError('')
    }
    try {
      const { data } = await api.get('/v1/saved-messages/')
      const rows = getList(data)
      const map = {}
      for (const row of rows) map[row.message] = row.id
      savedRef.current = map
      setSavedMap(map)
      setSavedItems(rows)
    } catch (err) {
      if (!silent) setSavedError(errorMessage(err, 'Could not load saved messages.'))
    } finally {
      if (!silent) setSavedLoading(false)
    }
  }, [])

  const loadPresence = useCallback(async () => {
    if (!workspaceId) return
    try {
      const { data } = await api.get(`/v1/workspaces/${workspaceId}/presence/`)
      if (workspaceIdRef.current !== workspaceId) return
      const map = {}
      for (const row of getList(data)) map[row.user] = row
      presenceRef.current = map
      setPresenceMap(map)
    } catch {
      /* Presence is optional — the member list still works without it. */
    }
  }, [workspaceId])

  const loadActiveMembers = useCallback(async (kind, id) => {
    if (!kind || !id) return
    const key = `${kind}:${id}`
    setMembersLoading(true)
    try {
      const { data } = await api.get(
        kind === 'channel' ? `/v1/channels/${id}/members/` : `/v1/conversations/${id}/members/`,
      )
      if (destRef.current?.key === key) setActiveMembers(getList(data))
    } catch {
      if (destRef.current?.key === key) setActiveMembers([])
    } finally {
      if (destRef.current?.key === key) setMembersLoading(false)
    }
  }, [])

  const fetchLatest = useCallback(async () => {
    const dest = destRef.current
    if (!dest) return null
    const { data } = await api.get(`${dest.url}/messages/`, { params: { limit: PAGE_SIZE } })
    const page = unwrap(data)
    return {
      key: dest.key,
      results: Array.isArray(page?.results) ? page.results : [],
      hasMore: Boolean(page?.has_more),
      nextBefore: page?.next_before || null,
    }
  }, [])

  const markRead = useCallback((rows) => {
    const dest = destRef.current
    const last = [...(rows || [])].reverse().find((item) => item?.id)
    if (!dest || !last) return
    api.post(`${dest.url}/read/`, { through_message_id: last.id }).catch(() => {})
    if (dest.kind === 'conversation') {
      setConversations((list) =>
        list.map((item) => (sameId(item.id, dest.id) ? { ...item, unread_count: 0 } : item)),
      )
    }
  }, [])

  const loadReactions = useCallback(async (ids) => {
    const dest = destRef.current
    if (!dest) return
    const key = dest.key
    const targets = [...new Set(ids)].filter(
      (id) => id && !reactionsLoadedRef.current.has(id) && !reactionsPendingRef.current.has(id),
    )
    if (!targets.length) return
    targets.forEach((id) => reactionsPendingRef.current.add(id))
    let cursor = 0
    const worker = async () => {
      while (cursor < targets.length) {
        const id = targets[cursor]
        cursor += 1
        try {
          const { data } = await api.get(`/v1/messages/${id}/reactions/`)
          if (destRef.current?.key !== key) return
          const rows = getList(data).map((row) => ({ user: row.user, emoji: row.emoji, name: row.name }))
          reactionsLoadedRef.current.add(id)
          setReactionsByMessage((map) => {
            const existing = map[id] || []
            const seen = new Set(existing.map(reactionKey))
            const merged = [...existing, ...rows.filter((row) => !seen.has(reactionKey(row)))]
            const next = { ...map, [id]: merged }
            reactionsRef.current = next
            return next
          })
        } catch {
          reactionsLoadedRef.current.add(id)
        } finally {
          reactionsPendingRef.current.delete(id)
        }
      }
    }
    await Promise.all(Array.from({ length: Math.min(4, targets.length) }, () => worker()))
  }, [])

  /* ----------------------------- Reactions ----------------------------- */

  const ensureReactionKeys = useCallback((ids) => {
    setReactionsByMessage((map) => {
      let changed = false
      const next = { ...map }
      for (const id of ids) {
        if (id && !(id in next)) {
          next[id] = []
          changed = true
        }
      }
      if (changed) reactionsRef.current = next
      return changed ? next : map
    })
  }, [])

  const applyReactions = useCallback((messageId, updater) => {
    setReactionsByMessage((map) => {
      const next = { ...map, [messageId]: updater(map[messageId] || []) }
      reactionsRef.current = next
      return next
    })
  }, [])

  const toggleReaction = async (message, emoji) => {
    if (!message || message.deleted_at || !emoji) return
    const list = reactionsRef.current[message.id] || []
    const mine = list.some((row) => sameId(row.user, user?.id) && row.emoji === emoji)
    const optimistic = { user: user?.id, emoji, name: displayName(user, 'You') }
    if (mine) {
      applyReactions(message.id, (rows) =>
        rows.filter((row) => !(sameId(row.user, user?.id) && row.emoji === emoji)),
      )
      try {
        await api.delete(`/v1/messages/${message.id}/reactions/`, { params: { emoji } })
      } catch (err) {
        applyReactions(message.id, (rows) =>
          rows.some((row) => sameId(row.user, user?.id) && row.emoji === emoji) ? rows : [...rows, optimistic],
        )
        toast.error(errorMessage(err, 'Could not remove the reaction.'))
      }
      return
    }
    applyReactions(message.id, (rows) =>
      rows.some((row) => sameId(row.user, user?.id) && row.emoji === emoji) ? rows : [...rows, optimistic],
    )
    try {
      await api.post(`/v1/messages/${message.id}/reactions/`, { emoji })
    } catch (err) {
      applyReactions(message.id, (rows) =>
        rows.filter((row) => !(sameId(row.user, user?.id) && row.emoji === emoji)),
      )
      toast.error(errorMessage(err, 'Could not add the reaction.'))
    }
  }

  /* ----------------------------- Message mutations ----------------------------- */

  const updateMessageLocal = useCallback((id, patch) => {
    setMessages((list) => list.map((item) => (item.id === id ? { ...item, ...patch } : item)))
    setThreads((map) => {
      let changed = false
      const next = {}
      for (const [parentId, thread] of Object.entries(map)) {
        let threadChanged = false
        const items = (thread.items || []).map((item) => {
          if (item.id !== id) return item
          threadChanged = true
          return { ...item, ...patch }
        })
        if (threadChanged) {
          changed = true
          next[parentId] = { ...thread, items }
        } else {
          next[parentId] = thread
        }
      }
      return changed ? next : map
    })
  }, [])

  const editMessage = async (message, content) => {
    try {
      const { data } = await api.patch(`/v1/messages/${message.id}/`, { content })
      const updated = unwrap(data)
      updateMessageLocal(message.id, {
        content: updated?.content ?? content,
        edited_at: updated?.edited_at || new Date().toISOString(),
        updated_at: updated?.updated_at,
      })
      return true
    } catch (err) {
      toast.error(errorMessage(err, 'Could not edit the message. You can only edit your own messages.'))
      return false
    }
  }

  const runDelete = async () => {
    const target = confirmDelete
    if (!target) return
    setDeleting(true)
    try {
      const { data } = await api.delete(`/v1/messages/${target.id}/`)
      const updated = unwrap(data)
      updateMessageLocal(target.id, {
        content: '',
        deleted_at: updated?.deleted_at || new Date().toISOString(),
      })
      setConfirmDelete(null)
      toast.success('Message deleted.')
    } catch (err) {
      toast.error(errorMessage(err, 'Could not delete the message. You can only delete your own messages.'))
    } finally {
      setDeleting(false)
    }
  }

  const toggleSave = async (message) => {
    if (!message) return
    const existing = savedRef.current[message.id]
    try {
      if (existing) {
        await api.delete(`/v1/saved-messages/${existing}/`)
        setSavedMap((map) => {
          const next = { ...map }
          delete next[message.id]
          savedRef.current = next
          return next
        })
        setSavedItems((items) => items.filter((item) => item.id !== existing))
        toast.success('Removed from saved messages.')
      } else {
        const { data } = await api.post('/v1/saved-messages/', { message_id: message.id })
        const saved = unwrap(data)
        if (saved?.id) {
          setSavedMap((map) => {
            const next = { ...map, [message.id]: saved.id }
            savedRef.current = next
            return next
          })
          setSavedItems((items) => [saved, ...items.filter((item) => item.id !== saved.id)])
        }
        toast.success('Message saved. Find it under Saved.')
      }
    } catch (err) {
      toast.error(errorMessage(err, 'Could not update saved messages. Saving may require extra permission.'))
    }
  }

  const removeSaved = async (item) => {
    try {
      await api.delete(`/v1/saved-messages/${item.id}/`)
      setSavedItems((items) => items.filter((entry) => entry.id !== item.id))
      setSavedMap((map) => {
        if (map[item.message] !== item.id) return map
        const next = { ...map }
        delete next[item.message]
        savedRef.current = next
        return next
      })
      toast.success('Removed from saved messages.')
    } catch (err) {
      toast.error(errorMessage(err, 'Could not remove the saved message.'))
    }
  }

  /* ----------------------------- Threads ----------------------------- */

  const loadThread = useCallback(async (parent, { silent = false } = {}) => {
    const key = destRef.current?.key
    if (!key || !parent?.id) return
    setThreads((map) => {
      const previous = map[parent.id]
      return {
        ...map,
        [parent.id]: {
          open: true,
          loading: !silent && !(previous?.items?.length),
          items: previous?.items || [],
          error: '',
        },
      }
    })
    try {
      const { data } = await api.get(`/v1/messages/${parent.id}/replies/`)
      if (destRef.current?.key !== key) return
      const items = getList(data)
      setThreads((map) => {
        const thread = map[parent.id]
        if (!thread?.open) return map
        return { ...map, [parent.id]: { ...thread, loading: false, items, error: '' } }
      })
    } catch (err) {
      if (destRef.current?.key !== key) return
      setThreads((map) =>
        map[parent.id]
          ? {
              ...map,
              [parent.id]: {
                ...map[parent.id],
                loading: false,
                error: errorMessage(err, 'Could not load replies.'),
              },
            }
          : map,
      )
    }
  }, [])

  const toggleThread = (parent) => {
    const existing = threadsRef.current[parent.id]
    if (existing?.open) {
      setThreads((map) => ({
        ...map,
        [parent.id]: { ...(map[parent.id] || existing), open: false },
      }))
      return
    }
    loadThread(parent, { silent: Boolean(existing?.items?.length) })
  }

  const sendReply = async (parent, content) => {
    const dest = destRef.current
    if (!dest || !content?.trim()) return false
    try {
      const { data } = await api.post(
        `/v1/messages/${parent.id}/replies/`,
        { content: content.trim() },
        { headers: { 'Idempotency-Key': uuid() } },
      )
      const created = unwrap(data)
      if (created?.id) {
        setThreads((map) => {
          const thread = map[parent.id] || { open: true, loading: false, items: [], error: '' }
          const items = thread.items.some((item) => item.id === created.id) ? thread.items : [...thread.items, created]
          return { ...map, [parent.id]: { ...thread, open: true, loading: false, items, error: '' } }
        })
        setMessages((list) =>
          list.map((item) =>
            item.id === parent.id ? { ...item, reply_count: (Number(item.reply_count) || 0) + 1 } : item,
          ),
        )
      } else {
        loadThread(parent, { silent: true })
      }
      return true
    } catch (err) {
      toast.error(errorMessage(err, 'Reply could not be sent. Join the channel if you haven’t already.'))
      return false
    }
  }

  /* ----------------------------- Fetching messages ----------------------------- */

  const refreshLatest = useCallback(
    async ({ forceBottom = false } = {}) => {
      const dest = destRef.current
      if (!dest) return
      try {
        const page = await fetchLatest()
        if (!page || destRef.current?.key !== dest.key) return
        const current = messagesRef.current
        const currentIds = new Set(current.map((item) => item.id))
        const latestIds = new Set(page.results.map((item) => item.id))
        const newOnes = page.results.filter((item) => !currentIds.has(item.id))
        const older = current.filter((item) => !latestIds.has(item.id))
        const merged = [...older, ...page.results].sort(compareMessages)
        if (newOnes.length) {
          if (forceBottom || atBottomRef.current) pendingScrollRef.current = 'bottom'
          else setUnseen((count) => count + newOnes.length)
        }
        ensureReactionKeys(page.results.map((item) => item.id))
        setMessages(merged)
        loadReactions(page.results.map((item) => item.id))
        markRead(page.results)
      } catch {
        /* Silent: the next event or manual refresh will retry. */
      }
    },
    [ensureReactionKeys, fetchLatest, loadReactions, markRead],
  )

  const reloadMessages = useCallback(async () => {
    if (!destRef.current) return
    setMessagesError('')
    setMessagesLoading(true)
    try {
      const page = await fetchLatest()
      if (!page) return
      pendingScrollRef.current = 'bottom'
      atBottomRef.current = true
      setMessages(page.results)
      setHasMore(page.hasMore)
      setNextBefore(page.nextBefore)
      const ids = page.results.map((item) => item.id)
      reactionsLoadedRef.current = new Set()
      reactionsPendingRef.current.clear()
      const fresh = Object.fromEntries(ids.map((id) => [id, []]))
      reactionsRef.current = fresh
      setReactionsByMessage(fresh)
      loadReactions(ids)
      markRead(page.results)
    } catch (err) {
      setMessagesError(errorMessage(err, 'Could not load messages for this conversation.'))
    } finally {
      setMessagesLoading(false)
    }
  }, [fetchLatest, loadReactions, markRead])

  const loadOlder = async () => {
    const dest = destRef.current
    if (!dest || !nextBefore || loadingOlder) return
    setLoadingOlder(true)
    try {
      const { data } = await api.get(`${dest.url}/messages/`, {
        params: { limit: PAGE_SIZE, before: nextBefore },
      })
      if (destRef.current?.key !== dest.key) return
      const page = unwrap(data)
      const rows = Array.isArray(page?.results) ? page.results : []
      pendingScrollRef.current = 'preserve'
      scrollHeightRef.current = scrollRef.current?.scrollHeight || 0
      setMessages((current) => {
        const known = new Set(current.map((item) => item.id))
        return [...rows.filter((item) => !known.has(item.id)), ...current]
      })
      setHasMore(Boolean(page?.has_more))
      setNextBefore(page?.next_before || null)
      ensureReactionKeys(rows.map((item) => item.id))
      loadReactions(rows.map((item) => item.id))
    } catch (err) {
      toast.error(errorMessage(err, 'Could not load older messages.'))
    } finally {
      setLoadingOlder(false)
    }
  }

  /* ----------------------------- Sending & typing ----------------------------- */

  const stopTyping = useCallback(() => {
    window.clearTimeout(typingIdleTimerRef.current)
    if (!typingActiveRef.current) return
    typingActiveRef.current = false
    const socket = socketRef.current
    if (socket && socket.readyState === WebSocket.OPEN && authedRef.current) {
      try {
        socket.send(JSON.stringify({ type: 'typing.stop' }))
      } catch {
        /* ignore */
      }
    }
  }, [])

  const handleDraftChange = (value) => {
    setDraft(value)
    if (!value.trim()) {
      stopTyping()
      return
    }
    const socket = socketRef.current
    if (!socket || socket.readyState !== WebSocket.OPEN || !authedRef.current) return
    const now = Date.now()
    if (!typingActiveRef.current || now - typingLastSentRef.current > 2000) {
      typingActiveRef.current = true
      typingLastSentRef.current = now
      try {
        socket.send(JSON.stringify({ type: 'typing.start' }))
      } catch {
        /* ignore */
      }
    }
    window.clearTimeout(typingIdleTimerRef.current)
    typingIdleTimerRef.current = window.setTimeout(() => stopTyping(), 3000)
  }

  const sendMessage = async () => {
    const dest = destRef.current
    const content = draft.trim()
    if (!dest || !content || sending) return
    setSending(true)
    stopTyping()
    try {
      const { data } = await api.post(
        `${dest.url}/messages/`,
        { content },
        { headers: { 'Idempotency-Key': uuid() } },
      )
      const created = unwrap(data)
      if (destRef.current?.key !== dest.key) {
        setDraft('')
        return
      }
      setDraft('')
      atBottomRef.current = true
      if (created?.id) {
        pendingScrollRef.current = 'bottom'
        ensureReactionKeys([created.id])
        setMessages((current) =>
          current.some((item) => item.id === created.id) ? current : [...current, created].sort(compareMessages),
        )
        markRead([created])
      } else {
        refreshLatest({ forceBottom: true })
      }
    } catch (err) {
      toast.error(
        errorMessage(
          err,
          dest.kind === 'channel'
            ? 'Message could not be sent. Join the channel before posting.'
            : 'Message could not be sent. Please try again.',
        ),
      )
      if (dest.kind === 'channel') loadActiveMembers('channel', dest.id)
    } finally {
      setSending(false)
    }
  }

  const jumpToLatest = () => {
    const el = scrollRef.current
    if (!el) return
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
    atBottomRef.current = true
    setUnseen(0)
  }

  const handleScroll = () => {
    const el = scrollRef.current
    if (!el) return
    const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 120
    atBottomRef.current = atBottom
    if (atBottom) setUnseen(0)
  }

  /* ----------------------------- Real-time events ----------------------------- */

  const handleRevoked = useCallback(() => {
    setPageError('Your access to this conversation changed. The conversation list has been refreshed.')
    loadDestinations({ silent: true })
  }, [loadDestinations])

  const handleSocketEvent = (payload) => {
    if (!payload) return
    const event = payload.event || payload.type
    const dest = destRef.current
    if (!dest) return

    if (event === 'typing.start') {
      if (sameId(payload.user_id, user?.id)) return
      setTypingUsers((map) => ({
        ...map,
        [payload.user_id]: {
          name: payload.name || 'Someone',
          expiresAt: Date.now() + Math.max(1, Number(payload.expires_in) || 5) * 1000,
        },
      }))
      return
    }
    if (event === 'typing.stop') {
      setTypingUsers((map) => {
        if (!(payload.user_id in map)) return map
        const next = { ...map }
        delete next[payload.user_id]
        return next
      })
      return
    }
    if (event === 'presence.online') {
      setPresenceMap((map) => {
        const existing = map[payload.user_id]
        if (!existing) return map
        const next = { ...map, [payload.user_id]: { ...existing, status: payload.status || 'online' } }
        presenceRef.current = next
        return next
      })
      return
    }
    if (event === 'message.created') {
      if (payload.parent_id) {
        const parentId = payload.parent_id
        const thread = threadsRef.current[parentId]
        if (sameId(payload.sender_id, user?.id)) {
          if (thread?.open) {
            const parent = messagesRef.current.find((item) => item.id === parentId)
            if (parent) loadThread(parent, { silent: true })
          }
          return
        }
        setMessages((list) =>
          list.map((item) =>
            item.id === parentId ? { ...item, reply_count: (Number(item.reply_count) || 0) + 1 } : item,
          ),
        )
        if (thread?.open) {
          const parent = messagesRef.current.find((item) => item.id === parentId) || { id: parentId }
          loadThread(parent, { silent: true })
        }
        return
      }
      const known = messagesRef.current.some((item) => item.id === payload.message_id)
      if (!known) refreshLatest({ forceBottom: sameId(payload.sender_id, user?.id) })
      return
    }
    if (event === 'message.updated' || event === 'message.deleted') {
      if (!payload.message_id) return
      const patch = {}
      if (payload.content !== undefined) patch.content = payload.content
      if (payload.edited_at !== undefined) patch.edited_at = payload.edited_at
      if (payload.updated_at !== undefined) patch.updated_at = payload.updated_at
      if (payload.deleted_at !== undefined) patch.deleted_at = payload.deleted_at
      if (event === 'message.deleted') {
        patch.content = ''
        if (!patch.deleted_at) patch.deleted_at = new Date().toISOString()
      }
      updateMessageLocal(payload.message_id, patch)
      return
    }
    if (event === 'reaction.added' || event === 'reaction.removed') {
      const { message_id: messageId, emoji, user_id: reactor } = payload
      if (!messageId || !emoji) return
      if (event === 'reaction.added') {
        applyReactions(messageId, (rows) =>
          rows.some((row) => sameId(row.user, reactor) && row.emoji === emoji) ? rows : [...rows, { user: reactor, emoji }],
        )
      } else {
        applyReactions(messageId, (rows) =>
          rows.filter((row) => !(sameId(row.user, reactor) && row.emoji === emoji)),
        )
      }
    }
  }

  handlersRef.current = { onEvent: handleSocketEvent, onRevoked: handleRevoked }

  /* ----------------------------- Effects ----------------------------- */

  useEffect(() => {
    loadWorkspaces()
  }, [loadWorkspaces])

  /* Reset everything when the active organization changes. */
  useEffect(() => {
    if (orgIdRef.current === current?.id) return
    orgIdRef.current = current?.id
    setWorkspaces([])
    setWorkspaceId('')
    setPageError('')
    setSavedItems([])
    setSavedMap({})
    savedRef.current = {}
    setNavOpen(false)
    setSavedOpen(false)
    if (current?.id) loadSaved({ silent: true })
  }, [current?.id, loadSaved])

  /* Reset workspace-scoped state and load destinations when the workspace changes. */
  useEffect(() => {
    if (wsResetRef.current === workspaceId) return
    wsResetRef.current = workspaceId
    setActive(null)
    setChannels([])
    setConversations([])
    setDestinationsError('')
    setMessages([])
    setHasMore(false)
    setNextBefore(null)
    setMessagesError('')
    setThreads({})
    threadsRef.current = {}
    reactionsLoadedRef.current = new Set()
    reactionsPendingRef.current.clear()
    reactionsRef.current = {}
    setReactionsByMessage({})
    setDraft('')
    setUnseen(0)
    setTypingUsers({})
    setActiveMembers([])
    setConvMembers({})
    convMembersRef.current = {}
    convMembersPendingRef.current.clear()
    setPresenceMap({})
    presenceRef.current = {}
    setSearch('')
    setSearchResults([])
    setSearchTouched(false)
    setSearchError('')
    setSavedFilter('')
    typingActiveRef.current = false
    window.clearTimeout(typingIdleTimerRef.current)
    if (workspaceId) {
      loadDestinations()
      loadPresence()
    } else {
      setDestinationsLoading(false)
    }
  }, [workspaceId, loadDestinations, loadPresence])

  /* Resolve display names for direct conversations. */
  useEffect(() => {
    const wsId = workspaceId
    const pending = conversations.filter(
      (conversation) =>
        (conversation.conversation_type === 'direct' || !conversation.name) &&
        !(conversation.id in convMembersRef.current) &&
        !convMembersPendingRef.current.has(conversation.id),
    )
    if (!pending.length) return
    pending.forEach((conversation) => {
      convMembersPendingRef.current.add(conversation.id)
      api
        .get(`/v1/conversations/${conversation.id}/members/`)
        .then(({ data }) => {
          if (workspaceIdRef.current !== wsId) return
          const rows = getList(data)
          setConvMembers((map) => {
            const next = { ...map, [conversation.id]: rows }
            convMembersRef.current = next
            return next
          })
        })
        .catch(() => {})
        .finally(() => {
          convMembersPendingRef.current.delete(conversation.id)
        })
    })
  }, [conversations, workspaceId])

  /* Load members (and whether we belong) for the active destination. */
  useEffect(() => {
    if (!destKey || !active?.kind || !active?.id) {
      setActiveMembers([])
      setMembersLoading(false)
      return
    }
    setActiveMembers([])
    loadActiveMembers(active.kind, active.id)
  }, [destKey, active?.kind, active?.id, loadActiveMembers])

  /* Load the first page of messages whenever the destination changes. */
  useEffect(() => {
    if (!destKey) {
      setMessages([])
      setMessagesLoading(false)
      setMessagesError('')
      return undefined
    }
    let cancelled = false
    window.clearTimeout(typingIdleTimerRef.current)
    typingActiveRef.current = false
    setMessages([])
    setMessagesLoading(true)
    setMessagesError('')
    setHasMore(false)
    setNextBefore(null)
    setThreads({})
    threadsRef.current = {}
    reactionsLoadedRef.current = new Set()
    reactionsPendingRef.current.clear()
    reactionsRef.current = {}
    setReactionsByMessage({})
    setUnseen(0)
    setTypingUsers({})
    setDraft('')

    fetchLatest()
      .then((page) => {
        if (cancelled || !page || page.key !== destKey) return
        pendingScrollRef.current = 'bottom'
        atBottomRef.current = true
        setMessages(page.results)
        setHasMore(page.hasMore)
        setNextBefore(page.nextBefore)
        const ids = page.results.map((item) => item.id)
        const fresh = Object.fromEntries(ids.map((id) => [id, []]))
        reactionsRef.current = fresh
        setReactionsByMessage(fresh)
        loadReactions(ids)
        markRead(page.results)
      })
      .catch((err) => {
        if (!cancelled) setMessagesError(errorMessage(err, 'Could not load messages for this conversation.'))
      })
      .finally(() => {
        if (!cancelled) setMessagesLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [destKey, fetchLatest, loadReactions, markRead])

  /* Keep the scroll position pinned to the newest message, or preserve it when prepending older ones. */
  useLayoutEffect(() => {
    const el = scrollRef.current
    const target = pendingScrollRef.current
    if (!el || !target) return
    pendingScrollRef.current = null
    if (target === 'bottom') {
      el.scrollTop = el.scrollHeight
    } else if (target === 'preserve') {
      const previous = scrollHeightRef.current || el.scrollHeight
      el.scrollTop += el.scrollHeight - previous
    }
  }, [messages, messagesLoading])

  /* Auto-grow the composer textarea. */
  useEffect(() => {
    const el = textareaRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`
  }, [draft, destKey])

  /* Expire stale typing indicators. */
  useEffect(() => {
    if (!Object.keys(typingUsers).length) return undefined
    const timer = window.setInterval(() => {
      const now = Date.now()
      setTypingUsers((map) => {
        let changed = false
        const next = {}
        for (const [id, entry] of Object.entries(map)) {
          if (entry.expiresAt > now) next[id] = entry
          else changed = true
        }
        return changed ? next : map
      })
    }, 1000)
    return () => window.clearInterval(timer)
  }, [typingUsers])

  useEffect(
    () => () => {
      window.clearTimeout(typingIdleTimerRef.current)
    },
    [],
  )

  /* Debounced workspace-wide message search. */
  useEffect(() => {
    const q = search.trim()
    if (!workspaceId || q.length < 2) {
      searchSeqRef.current += 1
      setSearchResults([])
      setSearching(false)
      setSearchTouched(false)
      setSearchError('')
      return undefined
    }
    const seq = (searchSeqRef.current += 1)
    setSearching(true)
    setSearchError('')
    const timer = window.setTimeout(() => {
      api
        .get('/v1/communication/search/', {
          params: { q, type: 'messages', workspace: workspaceId, limit: 30 },
        })
        .then(({ data }) => {
          if (searchSeqRef.current !== seq) return
          setSearchResults(getList(data))
          setSearchTouched(true)
        })
        .catch((err) => {
          if (searchSeqRef.current !== seq) return
          setSearchResults([])
          setSearchTouched(true)
          setSearchError(errorMessage(err, 'Search is unavailable right now.'))
        })
        .finally(() => {
          if (searchSeqRef.current === seq) setSearching(false)
        })
    }, 350)
    return () => window.clearTimeout(timer)
  }, [search, workspaceId])

  /* Close the mobile navigation drawer with Escape. */
  useEffect(() => {
    if (!navOpen) return undefined
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setNavOpen(false)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [navOpen])

  /* Real-time connection for the active destination (auth, heartbeat, reconnect). */
  useEffect(() => {
    const dest = destRef.current
    if (!workspaceId || !dest) {
      authedRef.current = false
      setConnection('offline')
      return undefined
    }
    let disposed = false
    let socket = null
    let reconnectTimer = null
    let heartbeatTimer = null
    let attempt = 0
    let revoked = false

    const stopHeartbeat = () => {
      if (heartbeatTimer) {
        window.clearInterval(heartbeatTimer)
        heartbeatTimer = null
      }
    }
    const startHeartbeat = () => {
      stopHeartbeat()
      heartbeatTimer = window.setInterval(() => {
        if (socket?.readyState === WebSocket.OPEN && authedRef.current) {
          try {
            socket.send(JSON.stringify({ type: 'heartbeat' }))
          } catch {
            /* ignore */
          }
        }
      }, 25000)
    }
    const scheduleReconnect = () => {
      if (disposed || revoked) return
      const delay = Math.min(15000, 1500 * 2 ** Math.min(attempt, 4))
      attempt += 1
      reconnectTimer = window.setTimeout(connect, delay)
    }
    const connect = () => {
      if (disposed) return
      const token = getAccessToken()
      if (!token) {
        setConnection('offline')
        return
      }
      setConnection('connecting')
      const route = dest.kind === 'channel' ? 'channels' : 'conversations'
      try {
        socket = new WebSocket(`${WS_BASE}/ws/v1/workspaces/${workspaceId}/${route}/${dest.id}/`)
      } catch {
        setConnection('offline')
        scheduleReconnect()
        return
      }
      socketRef.current = socket
      socket.onopen = () => {
        if (disposed) return
        try {
          socket.send(JSON.stringify({ type: 'auth', access: token }))
        } catch {
          /* ignore */
        }
      }
      socket.onmessage = (event) => {
        let payload
        try {
          payload = JSON.parse(event.data)
        } catch {
          return
        }
        const type = payload?.type || payload?.event
        if (type === 'auth.accepted') {
          authedRef.current = true
          attempt = 0
          if (!disposed) setConnection('live')
          startHeartbeat()
          return
        }
        if (type === 'auth.required' || type === 'heartbeat.ack' || type === 'read.ack' || type === 'message.ack') {
          return
        }
        if (type === 'access.revoked') {
          revoked = true
          authedRef.current = false
          if (!disposed) setConnection('offline')
          handlersRef.current?.onRevoked?.()
          return
        }
        if (type === 'error') return
        handlersRef.current?.onEvent?.(payload)
      }
      socket.onclose = (event) => {
        if (socketRef.current === socket) socketRef.current = null
        authedRef.current = false
        stopHeartbeat()
        if (disposed) return
        setConnection('offline')
        if (revoked || event.code === 4401 || event.code === 4403) return
        scheduleReconnect()
      }
      socket.onerror = () => {
        /* The close handler runs next and schedules a reconnect. */
      }
    }

    connect()

    return () => {
      disposed = true
      authedRef.current = false
      window.clearTimeout(reconnectTimer)
      stopHeartbeat()
      const current = socket
      socketRef.current = null
      if (current) {
        current.onopen = null
        current.onmessage = null
        current.onclose = null
        current.onerror = null
        try {
          current.close()
        } catch {
          /* ignore */
        }
      }
    }
  }, [workspaceId, destKey])

  /* ----------------------------- Navigation & modal handlers ----------------------------- */

  const selectDestination = (kind, id) => {
    setActive({ kind, id })
    setNavOpen(false)
  }

  const handleWorkspaceChange = (nextId) => {
    if (sameId(nextId, workspaceId)) return
    setWorkspaceId(nextId)
    setActive(null)
    setNavOpen(false)
  }

  const openSearchResult = (item) => {
    if (item.channel_id) {
      const channel = channels.find((entry) => sameId(entry.id, item.channel_id))
      if (!channel) {
        toast.error('That channel isn’t available in your channel list.')
        return
      }
      selectDestination('channel', channel.id)
    } else if (item.conversation_id) {
      const conversation = conversations.find((entry) => sameId(entry.id, item.conversation_id))
      if (!conversation) {
        toast.error('That conversation isn’t available in your list.')
        return
      }
      selectDestination('conversation', conversation.id)
    } else {
      return
    }
    setSearch('')
    setSearchResults([])
    setSearchTouched(false)
    setSearchError('')
  }

  const canOpenSaved = (item) => {
    if (item.channel_name) {
      return channels.some((channel) => (channel.name || '').toLowerCase() === item.channel_name.toLowerCase())
    }
    if (item.conversation_name) {
      return conversations.some(
        (conversation) => (conversation.name || '').toLowerCase() === item.conversation_name.toLowerCase(),
      )
    }
    return false
  }

  const openSavedItem = (item) => {
    if (item.channel_name) {
      const channel = channels.find(
        (entry) => (entry.name || '').toLowerCase() === item.channel_name.toLowerCase(),
      )
      if (channel) {
        selectDestination('channel', channel.id)
        setSavedOpen(false)
        return
      }
    }
    if (item.conversation_name) {
      const conversation = conversations.find(
        (entry) => (entry.name || '').toLowerCase() === item.conversation_name.toLowerCase(),
      )
      if (conversation) {
        selectDestination('conversation', conversation.id)
        setSavedOpen(false)
        return
      }
    }
    toast.info('Open the workspace this message belongs to and pick the conversation from the list.')
  }

  const openSaved = () => {
    setSavedOpen(true)
    setSavedFilter('')
    loadSaved()
  }

  const openWorkspaceModal = () => {
    setWorkspaceForm({ name: '', slug: '', description: '' })
    setWorkspaceSlugEdited(false)
    setWorkspaceFormError('')
    setWorkspaceModal(true)
  }

  const submitWorkspace = async (event) => {
    event.preventDefault()
    const name = workspaceForm.name.trim()
    const slug = slugify(workspaceForm.slug || name)
    if (!name) {
      setWorkspaceFormError('Enter a workspace name.')
      return
    }
    if (!slug) {
      setWorkspaceFormError('Enter a slug using letters, numbers, and hyphens.')
      return
    }
    setWorkspaceSaving(true)
    setWorkspaceFormError('')
    try {
      const { data } = await api.post('/v1/workspaces/', {
        name,
        slug,
        description: workspaceForm.description.trim(),
      })
      const created = unwrap(data)
      setWorkspaceModal(false)
      toast.success('Workspace created.')
      await loadWorkspaces(created?.id)
    } catch (err) {
      setWorkspaceFormError(
        errorMessage(err, 'Workspace could not be created. Organization permission may be required.'),
      )
    } finally {
      setWorkspaceSaving(false)
    }
  }

  const openChannelModal = () => {
    if (!workspaceId) {
      toast.error('Create a workspace first.')
      return
    }
    setChannelForm({ name: '', channel_type: 'public', description: '' })
    setChannelFormError('')
    setChannelModal(true)
  }

  const submitChannel = async (event) => {
    event.preventDefault()
    if (!workspaceId) return
    const name = channelForm.name.trim()
    if (!name) {
      setChannelFormError('Enter a channel name.')
      return
    }
    setChannelSaving(true)
    setChannelFormError('')
    try {
      const { data } = await api.post(`/v1/workspaces/${workspaceId}/channels/`, {
        name,
        channel_type: channelForm.channel_type,
        description: channelForm.description.trim(),
      })
      const created = unwrap(data)
      setChannelModal(false)
      toast.success('Channel created.')
      await loadDestinations({ silent: true })
      if (created?.id) selectDestination('channel', created.id)
    } catch (err) {
      setChannelFormError(
        errorMessage(err, 'Channel could not be created. Workspace manager permission is required.'),
      )
    } finally {
      setChannelSaving(false)
    }
  }

  const openDmModal = (tab = 'direct') => {
    if (!workspaceId) {
      toast.error('Create a workspace first.')
      return
    }
    const wsId = workspaceId
    setDmModal(true)
    setDmTab(tab)
    setDmQuery('')
    setDmSelected([])
    setDmGroupName('')
    setDmGroupDescription('')
    setDmError('')
    setDmMembersError('')
    setDmMembers([])
    setDmMembersLoading(true)
    api
      .get(`/v1/workspaces/${wsId}/members/`)
      .then(({ data }) => {
        if (workspaceIdRef.current !== wsId) return
        setDmMembers(
          getList(data).filter(
            (member) => !sameId(member.user, user?.id) && (member.status ? member.status === 'active' : true),
          ),
        )
      })
      .catch((err) => {
        if (workspaceIdRef.current === wsId) {
          setDmMembersError(errorMessage(err, 'Could not load workspace members.'))
        }
      })
      .finally(() => {
        if (workspaceIdRef.current === wsId) setDmMembersLoading(false)
      })
  }

  const openAddEmployees = async () => {
    if (!workspaceId || !canManageWorkspace) return
    setAddEmployeesOpen(true)
    setAddEmployeesLoading(true)
    setAddEmployeesError('')
    setWorkspaceEmployeeSelection([])
    try {
      const [employeeResponse, memberResponse] = await Promise.all([
        api.get('/v1/employees/', { params: { page_size: 500 } }),
        api.get(`/v1/workspaces/${workspaceId}/members/`),
      ])
      setOrganizationEmployees(getList(employeeResponse.data))
      setWorkspaceMemberIds(new Set(getList(memberResponse.data).map(memberUserId).map(String)))
    } catch (err) {
      setAddEmployeesError(errorMessage(err, 'Organization employees could not be loaded.'))
    } finally { setAddEmployeesLoading(false) }
  }

  const addEmployeesToWorkspace = async (event) => {
    event.preventDefault()
    if (!workspaceEmployeeSelection.length) return
    setAddEmployeesSaving(true)
    setAddEmployeesError('')
    try {
      await api.post(`/v1/workspaces/${workspaceId}/members/`, { user_ids: workspaceEmployeeSelection })
      toast.success('Employees added to the workspace.')
      setAddEmployeesOpen(false)
      await loadDestinations({ silent: true })
    } catch (err) {
      setAddEmployeesError(errorMessage(err, 'Employees could not be added to this workspace.'))
    } finally { setAddEmployeesSaving(false) }
  }

  const toggleDmMember = (userId) => {
    setDmError('')
    if (dmTab === 'direct') {
      setDmSelected([userId])
      return
    }
    setDmSelected((list) => (list.includes(userId) ? list.filter((id) => id !== userId) : [...list, userId]))
  }

  const submitDm = async (event) => {
    event.preventDefault()
    if (!workspaceId) return
    if (dmTab === 'direct') {
      if (dmSelected.length !== 1) {
        setDmError('Choose a workspace member to message.')
        return
      }
    } else {
      if (!dmGroupName.trim()) {
        setDmError('Enter a name for the group conversation.')
        return
      }
      if (dmSelected.length < 2) {
        setDmError('Choose at least two other members for a group conversation.')
        return
      }
    }
    setDmSaving(true)
    setDmError('')
    try {
      const { data } =
        dmTab === 'direct'
          ? await api.post(`/v1/workspaces/${workspaceId}/conversations/direct/`, { user_id: dmSelected[0] })
          : await api.post(`/v1/workspaces/${workspaceId}/conversations/`, {
              name: dmGroupName.trim(),
              description: dmGroupDescription.trim(),
              participant_ids: dmSelected,
            })
      const conversation = unwrap(data)
      setDmModal(false)
      toast.success(dmTab === 'direct' ? 'Direct conversation ready.' : 'Group conversation created.')
      await loadDestinations({ silent: true })
      if (conversation?.id) selectDestination('conversation', conversation.id)
    } catch (err) {
      setDmError(errorMessage(err, 'Could not start the conversation. Please try again.'))
    } finally {
      setDmSaving(false)
    }
  }

  const joinChannel = async () => {
    if (!activeChannel || joining) return
    setJoining(true)
    try {
      await api.post(`/v1/channels/${activeChannel.id}/join/`)
      toast.success(`You joined #${activeChannel.name}.`)
      await loadDestinations({ silent: true })
      loadActiveMembers('channel', activeChannel.id)
    } catch (err) {
      toast.error(errorMessage(err, 'Could not join the channel.'))
    } finally {
      setJoining(false)
    }
  }

  const openMembers = () => {
    setMembersOpen(true)
    loadPresence()
    api.get(`/v1/workspaces/${workspaceId}/members/`).then(({ data }) => setDmMembers(getList(data))).catch(() => setDmMembers([]))
  }

  const addDestinationMember = async () => {
    if (!activeDest || !memberToAdd) return
    setMemberAddBusy(true)
    try {
      const route = activeDest.kind === 'channel' ? `/v1/channels/${activeDest.id}/members/` : `/v1/conversations/${activeDest.id}/members/`
      await api.post(route, { user_ids: [String(memberToAdd)] })
      toast.success('Employee added to the conversation.')
      setMemberToAdd('')
      await loadActiveMembers(activeDest.kind, activeDest.id)
    } catch (err) {
      toast.error(errorMessage(err, 'Employee could not be added to this conversation.'))
    } finally { setMemberAddBusy(false) }
  }

  /* ----------------------------- Sidebar ----------------------------- */

  const renderSidebar = () => (
    <>
      <div className="border-b border-border p-3">
        <div className="mb-1.5 flex items-center justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">Workspace</span>
          <button
            type="button"
            onClick={openAddEmployees}
            className="btn-icon size-7"
            aria-label="Add employees to workspace"
            title="Add employees to workspace"
            disabled={!canManageWorkspace || !workspaceId}
          >
            <UserPlus size={15} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={openWorkspaceModal}
            className="btn-icon size-7"
            aria-label="Create workspace"
            title="Create workspace"
          >
            <Plus size={15} aria-hidden="true" />
          </button>
        </div>
        <select
          aria-label="Select workspace"
          value={workspaceId}
          onChange={(event) => handleWorkspaceChange(event.target.value)}
          className="select h-10 font-semibold"
        >
          {!workspaces.length ? <option value="">No workspaces</option> : null}
          {workspaces.map((workspace) => (
            <option key={workspace.id} value={workspace.id}>
              {workspace.name}
            </option>
          ))}
        </select>
      </div>

      <div className="px-3 pt-3">
        <div className="relative">
          <Search
            size={15}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search messages…"
            aria-label="Search messages in this workspace"
            className="input input-sm h-9 pl-8 pr-8 [&::-webkit-search-cancel-button]:hidden"
          />
          {searching ? (
            <Loader2
              size={14}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 animate-spin text-primary"
              aria-hidden="true"
            />
          ) : search ? (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded-md text-muted transition hover:text-heading"
            >
              <X size={14} aria-hidden="true" />
            </button>
          ) : null}
        </div>
      </div>

      <div className="mt-1 min-h-0 flex-1 overflow-y-auto px-2 py-3">
        {destinationsError ? (
          <div className="mx-1 mb-2 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-2 text-xs leading-5 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
            {destinationsError}{' '}
            <button type="button" onClick={() => loadDestinations()} className="font-semibold underline">
              Retry
            </button>
          </div>
        ) : null}

        {search.trim().length >= 2 ? (
          <div aria-live="polite">
            <div className="flex items-center justify-between px-2 pb-1.5">
              <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">Search results</span>
              {!searching && searchTouched ? (
                <span className="text-[11px] tabular-nums text-muted">{searchResults.length}</span>
              ) : null}
            </div>
            {searching && !searchResults.length ? (
              <div className="space-y-2 px-1 pt-1" aria-hidden="true">
                {[0, 1, 2, 3].map((item) => (
                  <div key={item} className="space-y-1.5 rounded-lg px-1.5 py-2">
                    <Skeleton className="h-3 w-24" />
                    <Skeleton className="h-3.5 w-full" />
                    <Skeleton className="h-3 w-16" />
                  </div>
                ))}
              </div>
            ) : searchError ? (
              <p className="px-2 py-3 text-xs leading-5 text-rose-600 dark:text-rose-400">{searchError}</p>
            ) : searchResults.length ? (
              searchResults.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => openSearchResult(item)}
                  className="block w-full rounded-lg px-2.5 py-2 text-left transition hover:bg-surface-2 focus-visible:bg-surface-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-semibold text-heading">{item.sender || 'Unknown'}</span>
                    <span className="shrink-0 text-[11px] tabular-nums text-muted">
                      {formatDateShort(item.created_at)}
                    </span>
                  </div>
                  <p className="mt-0.5 line-clamp-2 text-xs leading-5 text-body">{item.content}</p>
                  <p className="mt-0.5 truncate text-[11px] text-muted">
                    {item.channel_name
                      ? `# ${item.channel_name}`
                      : item.conversation_id
                        ? 'Direct message'
                        : 'Conversation'}
                  </p>
                </button>
              ))
            ) : searchTouched ? (
              <p className="px-2 py-3 text-xs leading-5 text-muted">
                No messages match “{search.trim()}”. Try a different keyword.
              </p>
            ) : null}
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between px-2 pb-1">
              <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">Channels</span>
              <button
                type="button"
                onClick={openChannelModal}
                className="btn-icon size-7"
                aria-label="New channel"
                title="New channel"
              >
                <Plus size={15} aria-hidden="true" />
              </button>
            </div>

            {destinationsLoading && !channels.length && !conversations.length ? (
              <div className="space-y-2 px-2 py-1.5" aria-hidden="true">
                {[0, 1, 2, 3, 4].map((item) => (
                  <div key={item} className="flex items-center gap-2.5 py-1">
                    <Skeleton className="size-4 rounded" />
                    <Skeleton className="h-4 flex-1" />
                    <Skeleton className="h-3 w-5" />
                  </div>
                ))}
              </div>
            ) : (
              <>
                {channels.map((channel) => {
                  const isActive = active?.kind === 'channel' && sameId(active.id, channel.id)
                  return (
                    <button
                      key={channel.id}
                      type="button"
                      onClick={() => selectDestination('channel', channel.id)}
                      aria-current={isActive ? 'true' : undefined}
                      className={cls(
                        'flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition',
                        isActive
                          ? 'bg-indigo-50 font-semibold text-primary dark:bg-indigo-500/15 dark:text-indigo-300'
                          : 'font-medium text-body hover:bg-surface-2 hover:text-heading',
                      )}
                    >
                      <DestinationGlyph
                        destination={{ kind: 'channel', channel_type: channel.channel_type }}
                        size={15}
                        className="shrink-0 opacity-80"
                      />
                      <span className="min-w-0 flex-1 truncate">{channel.name}</span>
                      <span className="shrink-0 text-[11px] tabular-nums text-muted">
                        {channel.member_count ?? 0}
                      </span>
                    </button>
                  )
                })}
                {!destinationsLoading && !channels.length ? (
                  <p className="px-2.5 py-1.5 text-xs leading-5 text-muted">
                    No channels yet. Create one to get your team talking.
                  </p>
                ) : null}

                <div className="mt-4 flex items-center justify-between px-2 pb-1">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">
                    Direct messages
                  </span>
                  <button
                    type="button"
                    onClick={() => openDmModal('direct')}
                    className="btn-icon size-7"
                    aria-label="New message"
                    title="New message"
                  >
                    <Plus size={15} aria-hidden="true" />
                  </button>
                </div>

                {conversations.map((conversation) => {
                  const isActive = active?.kind === 'conversation' && sameId(active.id, conversation.id)
                  const unread = Number(conversation.unread_count) || 0
                  return (
                    <button
                      key={conversation.id}
                      type="button"
                      onClick={() => selectDestination('conversation', conversation.id)}
                      aria-current={isActive ? 'true' : undefined}
                      className={cls(
                        'flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition',
                        isActive
                          ? 'bg-indigo-50 font-semibold text-primary dark:bg-indigo-500/15 dark:text-indigo-300'
                          : 'font-medium text-body hover:bg-surface-2 hover:text-heading',
                      )}
                    >
                      <DestinationGlyph
                        destination={{
                          kind: 'conversation',
                          conversation_type: conversation.conversation_type,
                        }}
                        size={15}
                        className="shrink-0 opacity-80"
                      />
                      <span className="min-w-0 flex-1 truncate">{conversationTitle(conversation)}</span>
                      {unread > 0 ? (
                        <span className="shrink-0 rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-bold leading-none tabular-nums text-white">
                          {unread > 99 ? '99+' : unread}
                        </span>
                      ) : null}
                    </button>
                  )
                })}
                {!destinationsLoading && !conversations.length ? (
                  <p className="px-2.5 py-1.5 text-xs leading-5 text-muted">
                    No conversations yet. Start a direct message with a teammate.
                  </p>
                ) : null}
              </>
            )}
          </>
        )}
      </div>

      <div className="flex items-center gap-2 border-t border-border p-3">
        <Button variant="secondary" icon={Bookmark} onClick={openSaved} className="min-w-0 flex-1">
          Saved
          {savedItems.length ? (
            <span className="ml-1 rounded-full bg-indigo-50 px-1.5 text-[11px] font-bold tabular-nums text-primary dark:bg-indigo-500/20 dark:text-indigo-300">
              {savedItems.length}
            </span>
          ) : null}
        </Button>
        <Button icon={Plus} onClick={() => openDmModal('direct')} className="min-w-0 flex-1">
          New message
        </Button>
      </div>
    </>
  )

  /* ----------------------------- Render ----------------------------- */

  return (
    <div className="page-shell">
      <PageHeader
        eyebrow="Team communication"
        title="Messages"
        description="Channels and direct messages that stay in sync in real time."
        actions={
          <>
            <Button variant="secondary" icon={Bookmark} onClick={openSaved}>
              Saved messages
              {savedItems.length ? (
                <span className="ml-1 rounded-full bg-indigo-50 px-1.5 text-[11px] font-bold tabular-nums text-primary dark:bg-indigo-500/20 dark:text-indigo-300">
                  {savedItems.length}
                </span>
              ) : null}
            </Button>
            <Button icon={Plus} onClick={() => openDmModal('direct')}>
              New message
            </Button>
          </>
        }
      />

      {pageError ? <ErrorAlert message={pageError} onDismiss={() => setPageError('')} className="mb-4" /> : null}

      {workspacesLoading && !workspaces.length ? (
        <div
          className="surface flex h-[calc(100dvh-15rem)] min-h-[540px] max-h-[900px] overflow-hidden"
          aria-busy="true"
        >
          <div className="hidden w-[300px] shrink-0 space-y-3 border-r border-border p-4 lg:block">
            <Skeleton className="h-10 w-full rounded-lg" />
            <Skeleton className="h-9 w-full rounded-lg" />
            {[0, 1, 2, 3, 4, 5].map((item) => (
              <Skeleton key={item} className="h-8 w-full rounded-lg" />
            ))}
          </div>
          <div className="flex-1 p-5 sm:p-6">
            <ComposerSkeleton />
          </div>
        </div>
      ) : !workspaces.length ? (
        <div className="surface">
          <EmptyState
            icon={MessagesSquare}
            title="No workspaces yet"
            description="Create a workspace to start channels and direct conversations with your team."
            action={
              <Button icon={Plus} onClick={openWorkspaceModal}>
                Create workspace
              </Button>
            }
          />
        </div>
      ) : (
        <div className="surface flex h-[calc(100dvh-15rem)] min-h-[540px] max-h-[900px] overflow-hidden sm:h-[calc(100dvh-13rem)] lg:h-[calc(100dvh-12.5rem)]">
          <aside className="hidden w-[300px] shrink-0 flex-col border-r border-border bg-surface lg:flex xl:w-[320px]">
            {renderSidebar()}
          </aside>

          <section className="flex min-w-0 flex-1 flex-col bg-app-bg" aria-label="Conversation">
            <header className="flex items-center gap-2 border-b border-border bg-surface px-3 py-2.5 sm:gap-3 sm:px-5">
              <button
                type="button"
                onClick={() => setNavOpen(true)}
                className="btn-icon -ml-1 shrink-0 lg:hidden"
                aria-label="Open channels and direct messages"
              >
                <Menu size={19} aria-hidden="true" />
              </button>

              {activeDest ? (
                <>
                  <span className="hidden size-9 shrink-0 place-items-center rounded-lg bg-indigo-50 text-primary dark:bg-indigo-500/15 dark:text-indigo-300 sm:grid">
                    <DestinationGlyph destination={activeDest} size={17} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <h2 className="truncate text-[15px] font-semibold text-heading">{activeTitle}</h2>
                      {activeDest.kind === 'channel' ? (
                        <Badge
                          tone={activeDest.channel_type === 'private' ? 'violet' : 'slate'}
                          className="hidden sm:inline-flex"
                        >
                          {activeDest.channel_type === 'private' ? 'Private' : 'Public'}
                        </Badge>
                      ) : (
                        <Badge
                          tone={activeDest.conversation_type === 'group' ? 'violet' : 'blue'}
                          className="hidden sm:inline-flex"
                        >
                          {activeDest.conversation_type === 'group' ? 'Group' : 'Direct'}
                        </Badge>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={openMembers}
                      className="mt-0.5 inline-flex items-center gap-1 rounded text-xs text-muted transition hover:text-primary"
                      title="View members"
                    >
                      <Users size={12} aria-hidden="true" />
                      <span className="tabular-nums">{memberCountLabel}</span>
                    </button>
                  </div>
                  <span
                    className={cls(
                      'inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-1 text-[11px] font-semibold',
                      connection === 'live'
                        ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                        : connection === 'connecting'
                          ? 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300'
                          : 'bg-surface-2 text-muted',
                    )}
                    title={
                      connection === 'live'
                        ? 'Real-time updates connected'
                        : connection === 'connecting'
                          ? 'Connecting to real-time updates…'
                          : 'Real-time updates offline — messages still send normally'
                    }
                  >
                    {connection === 'live' ? (
                      <Wifi size={12} aria-hidden="true" />
                    ) : (
                      <WifiOff size={12} aria-hidden="true" />
                    )}
                    <span className="hidden sm:inline">
                      {connection === 'live' ? 'Live' : connection === 'connecting' ? 'Connecting' : 'Offline'}
                    </span>
                  </span>
                </>
              ) : (
                <div className="flex min-w-0 flex-1 items-center gap-2">
                  <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-indigo-50 text-primary dark:bg-indigo-500/15 dark:text-indigo-300">
                    <MessageCircle size={17} aria-hidden="true" />
                  </span>
                  <h2 className="truncate text-[15px] font-semibold text-heading">Messages</h2>
                </div>
              )}
            </header>

            {!activeDest ? (
              <div className="grid flex-1 place-items-center p-6">
                <EmptyState
                  icon={MessagesSquare}
                  title="Choose a conversation"
                  description="Pick a channel or direct message from the list, or start a new conversation with a teammate."
                  action={
                    <>
                      <Button icon={Plus} onClick={() => openDmModal('direct')}>
                        New message
                      </Button>
                      <Button variant="secondary" icon={Hash} onClick={openChannelModal}>
                        New channel
                      </Button>
                    </>
                  }
                />
              </div>
            ) : (
              <>
                <div
                  ref={scrollRef}
                  onScroll={handleScroll}
                  className="flex-1 overflow-y-auto px-3 py-4 sm:px-6"
                  aria-busy={messagesLoading}
                >
                  {messagesError ? (
                    <ErrorAlert
                      message={messagesError}
                      className="mx-auto max-w-lg"
                      action={
                        <Button size="sm" variant="secondary" icon={RefreshCw} onClick={reloadMessages}>
                          Retry
                        </Button>
                      }
                    />
                  ) : null}

                  {messagesLoading && !messages.length ? (
                    <ComposerSkeleton />
                  ) : !messages.length && !messagesError ? (
                    <div className="grid h-full min-h-[260px] place-items-center">
                      <EmptyState
                        icon={activeDest.kind === 'channel' ? Hash : MessageCircle}
                        title={`Welcome to ${activeTitle}`}
                        description="No messages here yet. Start the conversation with your team."
                        className="py-6"
                      />
                    </div>
                  ) : (
                    <>
                      {hasMore ? (
                        <div className="mb-2 flex justify-center">
                          <Button size="sm" variant="ghost" loading={loadingOlder} onClick={loadOlder} icon={ChevronUp}>
                            Load older messages
                          </Button>
                        </div>
                      ) : messages.length ? (
                        <div className="mb-2 text-center text-[11px] text-muted">
                          Beginning of the conversation
                        </div>
                      ) : null}

                      {messages.map((message, index) => {
                        const previous = index > 0 ? messages[index - 1] : null
                        const dayStart = !previous || dayKey(previous.created_at) !== dayKey(message.created_at)
                        const grouped = Boolean(
                          previous &&
                            !dayStart &&
                            sameId(previous.sender, message.sender) &&
                            messageTime(message.created_at) - messageTime(previous.created_at) < GROUP_WINDOW_MS &&
                            !message.deleted_at &&
                            !previous.deleted_at,
                        )
                        return (
                          <Fragment key={message.id}>
                            {dayStart ? (
                              <div className="my-4 flex items-center gap-3 first:mt-0">
                                <span className="h-px flex-1 bg-border" aria-hidden="true" />
                                <span className="rounded-full border border-border bg-surface px-2.5 py-0.5 text-[11px] font-semibold text-muted">
                                  {dayLabel(message.created_at)}
                                </span>
                                <span className="h-px flex-1 bg-border" aria-hidden="true" />
                              </div>
                            ) : null}
                            <MessageItem
                              message={message}
                              mine={sameId(message.sender, user?.id)}
                              grouped={grouped}
                              reactions={reactionsByMessage[message.id] || []}
                              saved={Boolean(savedMap[message.id])}
                              thread={threads[message.id]}
                              currentUserId={user?.id}
                              onToggleReaction={toggleReaction}
                              onEdit={editMessage}
                              onDelete={(target) => setConfirmDelete(target)}
                              onSave={toggleSave}
                              onToggleThread={toggleThread}
                              onLoadReplies={(target) => loadThread(target, { silent: true })}
                              onSendReply={sendReply}
                            />
                          </Fragment>
                        )
                      })}
                    </>
                  )}
                </div>

                <div className="relative z-10 h-0">
                  {unseen > 0 ? (
                    <button
                      type="button"
                      onClick={jumpToLatest}
                      className="absolute -top-12 left-1/2 inline-flex -translate-x-1/2 items-center gap-1.5 whitespace-nowrap rounded-full bg-primary px-3 py-1.5 text-xs font-semibold text-white shadow-lift transition hover:bg-primary-hover"
                    >
                      <ArrowDown size={14} aria-hidden="true" />
                      {unseen} new {unseen === 1 ? 'message' : 'messages'}
                    </button>
                  ) : null}
                </div>

                <div className="flex min-h-[26px] items-center gap-2 px-4 pt-1 text-xs text-muted sm:px-6" aria-live="polite">
                  {typingNames.length ? (
                    <>
                      <span className="inline-flex items-center gap-0.5" aria-hidden="true">
                        {[0, 1, 2].map((dot) => (
                          <span
                            key={dot}
                            className="size-1.5 animate-bounce rounded-full bg-primary"
                            style={{ animationDelay: `${dot * 140}ms` }}
                          />
                        ))}
                      </span>
                      <span className="truncate">
                        {typingNames.length === 1
                          ? `${typingNames[0]} is typing…`
                          : `${typingNames.slice(0, 2).join(' and ')}${
                              typingNames.length > 2 ? ` and ${typingNames.length - 2} more` : ''
                            } are typing…`}
                      </span>
                    </>
                  ) : null}
                </div>

                <footer className="border-t border-border bg-surface p-3 pt-1.5 sm:px-5 sm:pb-4">
                  {!canSend ? (
                    <div className="flex flex-col items-start gap-3 rounded-xl border border-dashed border-border bg-surface-2/60 p-4 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex items-start gap-3">
                        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-indigo-50 text-primary dark:bg-indigo-500/15 dark:text-indigo-300">
                          <LogIn size={17} aria-hidden="true" />
                        </span>
                        <div>
                          <div className="text-sm font-semibold text-heading">
                            Join #{activeChannel?.name} to send messages
                          </div>
                          <p className="mt-0.5 text-xs leading-5 text-muted">
                            You can read along as a non-member. Join the channel to take part in the conversation.
                          </p>
                        </div>
                      </div>
                      <Button icon={LogIn} loading={joining} onClick={joinChannel} className="shrink-0">
                        Join channel
                      </Button>
                    </div>
                  ) : (
                    <form
                      onSubmit={(event) => {
                        event.preventDefault()
                        sendMessage()
                      }}
                      className="rounded-xl border border-border bg-surface shadow-soft transition focus-within:border-indigo-400 focus-within:ring-2 focus-within:ring-indigo-500/15 dark:focus-within:border-indigo-500/60"
                    >
                      <div className="flex items-end gap-2 p-2">
                        <textarea
                          ref={textareaRef}
                          rows={1}
                          value={draft}
                          onChange={(event) => handleDraftChange(event.target.value)}
                          onKeyDown={(event) => {
                            if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                              event.preventDefault()
                              sendMessage()
                            }
                          }}
                          placeholder={`Message ${activeDest.kind === 'channel' ? '#' : ''}${activeTitle}`}
                          aria-label="Write a message"
                          maxLength={12000}
                          className="max-h-40 min-h-[40px] flex-1 resize-none bg-transparent px-2.5 py-2 text-sm leading-6 text-heading outline-none placeholder:text-muted"
                        />
                        <Button
                          type="submit"
                          icon={Send}
                          loading={sending}
                          disabled={!draft.trim()}
                          className="mb-0.5 shrink-0"
                          aria-label="Send message"
                        >
                          <span className="hidden sm:inline">Send</span>
                        </Button>
                      </div>
                      <div className="flex items-center justify-between gap-2 border-t border-border px-3.5 py-1.5 text-[11px] text-muted">
                        <span className="hidden sm:inline">Enter to send · Shift + Enter for a new line</span>
                        <span className="sm:hidden">Enter sends · Shift + Enter adds a line</span>
                        {draft.length > 10000 ? (
                          <span className="shrink-0 tabular-nums">{draft.length}/12000</span>
                        ) : (
                          <span className="hidden shrink-0 items-center gap-1 sm:inline-flex">
                            <span
                              className={cls(
                                'size-1.5 rounded-full',
                                connection === 'live' ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-600',
                              )}
                              aria-hidden="true"
                            />
                            {connection === 'live' ? 'Real-time updates on' : 'Sending over HTTPS'}
                          </span>
                        )}
                      </div>
                    </form>
                  )}
                </footer>
              </>
            )}
          </section>
        </div>
      )}

      {/* Mobile navigation drawer */}
      {navOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Channels and direct messages">
          <div
            className="absolute inset-0 bg-slate-950/50 backdrop-blur-[2px]"
            onClick={() => setNavOpen(false)}
            aria-hidden="true"
          />
          <aside className="absolute inset-y-0 left-0 flex w-[86%] max-w-[330px] flex-col bg-surface shadow-lift">
            <div className="flex h-14 shrink-0 items-center justify-between border-b border-border px-4">
              <span className="text-sm font-semibold text-heading">Conversations</span>
              <button
                type="button"
                onClick={() => setNavOpen(false)}
                className="btn-icon -mr-1.5"
                aria-label="Close conversations"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>
            {renderSidebar()}
          </aside>
        </div>
      ) : null}

      {/* Members drawer */}
      <Drawer
        open={membersOpen}
        onClose={() => setMembersOpen(false)}
        title="Members"
        description={activeDest ? `${activeTitle} · ${memberCountLabel}` : undefined}
        width="max-w-md"
      >
        {membersLoading && !activeMembers.length ? (
          <div className="space-y-3" aria-hidden="true">
            {[0, 1, 2, 3, 4].map((item) => (
              <div key={item} className="flex items-center gap-3">
                <Skeleton className="size-8 rounded-full" />
                <div className="flex-1 space-y-1.5">
                  <Skeleton className="h-3.5 w-32" />
                  <Skeleton className="h-3 w-44" />
                </div>
              </div>
            ))}
          </div>
        ) : activeMembers.length ? (
          <ul className="space-y-1">
            {activeMembers.map((member) => {
              const id = memberUserId(member)
              const presence = presenceMap[id]
              const status = presence?.status
              return (
                <li
                  key={member.id || id}
                  className="flex items-center gap-3 rounded-lg px-2 py-2 transition hover:bg-surface-2/70"
                >
                  <span className="relative inline-flex shrink-0">
                    <Avatar name={member.name || member.email || 'Member'} size="sm" />
                    <span
                      className={cls(
                        'absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full ring-2 ring-surface',
                        presenceTone(status),
                      )}
                      title={status ? humanize(status) : 'Offline'}
                      aria-hidden="true"
                    />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-sm font-semibold text-heading">
                        {member.name || member.email || 'Member'}
                      </span>
                      {sameId(id, user?.id) ? (
                        <span className="shrink-0 text-[11px] font-medium text-muted">You</span>
                      ) : null}
                    </div>
                    <div className="truncate text-xs text-muted">{member.email || '—'}</div>
                  </div>
                  {member.role ? (
                    <Badge
                      tone={
                        ['moderator', 'admin', 'owner'].includes(member.role) ? 'indigo' : 'slate'
                      }
                    >
                      {humanize(member.role)}
                    </Badge>
                  ) : null}
                </li>
              )
            })}
          </ul>
        ) : (
          <EmptyState
            icon={Users}
            title="No members to show"
            description="Member details aren’t available for this conversation."
            className="py-8"
          />
        )}
        {canManageWorkspace && activeDest && (activeDest.kind === 'conversation' || activeDest.channel_type === 'private') && dmMembers.length ? <div className="mt-5 border-t border-border pt-4">
          <p className="mb-2 text-xs font-semibold text-heading">Add an employee</p>
          <div className="flex gap-2">
            <select className="select min-w-0 flex-1" value={memberToAdd} onChange={event => setMemberToAdd(event.target.value)} aria-label="Employee to add">
              <option value="">Choose a workspace member</option>
              {dmMembers.filter(member => !activeMembers.some(activeMember => sameId(memberUserId(activeMember), memberUserId(member)))).map(member => <option key={member.id} value={memberUserId(member)}>{member.name || member.email}</option>)}
            </select>
            <Button size="sm" loading={memberAddBusy} disabled={!memberToAdd} onClick={addDestinationMember}>Add</Button>
          </div>
        </div> : null}
      </Drawer>

      {/* Saved messages drawer */}
      <Drawer
        open={savedOpen}
        onClose={() => setSavedOpen(false)}
        title="Saved messages"
        description="Bookmarked messages from across your workspaces."
        width="max-w-lg"
      >
        <div className="mb-4">
          <SearchInput
            value={savedFilter}
            onChange={setSavedFilter}
            placeholder="Filter saved messages…"
            ariaLabel="Filter saved messages"
          />
        </div>
        <ErrorAlert message={savedError} onDismiss={() => setSavedError('')} />

        {savedLoading && !savedItems.length ? (
          <div className="space-y-3" aria-hidden="true">
            {[0, 1, 2].map((item) => (
              <div key={item} className="space-y-2 rounded-xl border border-border p-3.5">
                <Skeleton className="h-3.5 w-28" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-2/3" />
              </div>
            ))}
          </div>
        ) : filteredSaved.length ? (
          <ul className="space-y-2.5">
            {filteredSaved.map((item) => (
              <li key={item.id} className="rounded-xl border border-border bg-surface-2/40 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-xs font-semibold text-heading">
                    {item.sender_name || 'Unknown'}
                  </span>
                  <span className="shrink-0 text-[11px] tabular-nums text-muted">
                    {formatRelative(item.saved_at)}
                  </span>
                </div>
                <p className="mt-1.5 whitespace-pre-wrap break-words text-sm leading-6 text-body">
                  {item.content}
                </p>
                {item.note ? (
                  <p className="mt-1.5 rounded-lg bg-surface px-2.5 py-1.5 text-xs text-muted">
                    Note: {item.note}
                  </p>
                ) : null}
                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex min-w-0 items-center gap-1.5 text-[11px] text-muted">
                    <Hash size={12} className="shrink-0" aria-hidden="true" />
                    <span className="truncate">
                      {item.channel_name
                        ? `# ${item.channel_name}`
                        : item.conversation_name || 'Conversation'}
                    </span>
                  </span>
                  <div className="flex items-center gap-1">
                    {canOpenSaved(item) ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        icon={CornerUpLeft}
                        onClick={() => openSavedItem(item)}
                      >
                        Open
                      </Button>
                    ) : null}
                    <Button
                      size="sm"
                      variant="ghost"
                      icon={Trash2}
                      onClick={() => removeSaved(item)}
                      className="!text-rose-600 hover:!bg-rose-50 dark:!text-rose-400 dark:hover:!bg-rose-500/15"
                    >
                      Remove
                    </Button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState
            icon={Bookmark}
            title={savedFilter.trim() ? 'No saved messages match' : 'No saved messages yet'}
            description={
              savedFilter.trim()
                ? 'Try a different keyword or clear the filter.'
                : 'Hover a message and choose the bookmark icon to keep it here for quick reference.'
            }
            className="py-8"
          />
        )}
      </Drawer>

      {/* Create workspace modal */}
      <Modal
        open={workspaceModal}
        onClose={workspaceSaving ? undefined : () => setWorkspaceModal(false)}
        title="Create workspace"
        description="Workspaces group channels and conversations for a team or initiative."
        size="md"
      >
        <ErrorAlert message={workspaceFormError} onDismiss={() => setWorkspaceFormError('')} />
        <form onSubmit={submitWorkspace} noValidate>
          <div className="space-y-4">
            <Field label="Workspace name" htmlFor="ws-name" required>
              <input
                id="ws-name"
                className="input"
                value={workspaceForm.name}
                onChange={(event) => {
                  const name = event.target.value
                  setWorkspaceForm((form) => ({
                    ...form,
                    name,
                    slug: workspaceSlugEdited ? form.slug : slugify(name),
                  }))
                }}
                placeholder="e.g. Product team"
                maxLength={120}
                data-autofocus
              />
            </Field>
            <Field
              label="Slug"
              htmlFor="ws-slug"
              hint="Used in links. Lowercase letters, numbers, and hyphens."
              required
            >
              <input
                id="ws-slug"
                className="input"
                value={workspaceForm.slug}
                onChange={(event) => {
                  setWorkspaceSlugEdited(true)
                  setWorkspaceForm((form) => ({ ...form, slug: event.target.value }))
                }}
                placeholder="product-team"
                maxLength={60}
              />
            </Field>
            <Field label="Description" htmlFor="ws-desc">
              <textarea
                id="ws-desc"
                rows={2}
                className="textarea"
                value={workspaceForm.description}
                onChange={(event) =>
                  setWorkspaceForm((form) => ({ ...form, description: event.target.value }))
                }
                placeholder="What will this workspace be used for?"
                maxLength={500}
              />
            </Field>
          </div>
          <FormActions
            onCancel={() => setWorkspaceModal(false)}
            busy={workspaceSaving}
            submitLabel="Create workspace"
          />
        </form>
      </Modal>

      {/* Create channel modal */}
      <Modal
        open={channelModal}
        onClose={channelSaving ? undefined : () => setChannelModal(false)}
        title="Create channel"
        description="Channels keep project and team conversations organized and searchable."
        size="md"
      >
        <ErrorAlert message={channelFormError} onDismiss={() => setChannelFormError('')} />
        <form onSubmit={submitChannel} noValidate>
          <div className="space-y-4">
            <Field label="Channel name" htmlFor="channel-name" required>
              <input
                id="channel-name"
                className="input"
                value={channelForm.name}
                onChange={(event) => setChannelForm((form) => ({ ...form, name: event.target.value }))}
                placeholder="e.g. design-review"
                maxLength={80}
                data-autofocus
              />
            </Field>
            <Field
              label="Visibility"
              htmlFor="channel-type"
              hint={
                channelForm.channel_type === 'private'
                  ? 'Private channels are visible only to invited members.'
                  : 'Public channels are visible to everyone in this workspace. Members join before posting.'
              }
            >
              <select
                id="channel-type"
                className="select"
                value={channelForm.channel_type}
                onChange={(event) =>
                  setChannelForm((form) => ({ ...form, channel_type: event.target.value }))
                }
              >
                <option value="public">Public — anyone in the workspace can find and join</option>
                <option value="private">Private — invite-only channel</option>
              </select>
            </Field>
            <Field label="Description" htmlFor="channel-desc">
              <textarea
                id="channel-desc"
                rows={2}
                className="textarea"
                value={channelForm.description}
                onChange={(event) =>
                  setChannelForm((form) => ({ ...form, description: event.target.value }))
                }
                placeholder="What is this channel about?"
                maxLength={500}
              />
            </Field>
          </div>
          <FormActions
            onCancel={() => setChannelModal(false)}
            busy={channelSaving}
            submitLabel="Create channel"
          />
        </form>
      </Modal>

      {/* New message modal */}
      <Modal
        open={addEmployeesOpen}
        onClose={addEmployeesSaving ? undefined : () => setAddEmployeesOpen(false)}
        title="Add employees to workspace"
        description="Select active employees in this organization. They can then join public channels, be added to private channels, and message workspace members."
        size="md"
      >
        <form onSubmit={addEmployeesToWorkspace}>
          <ErrorAlert message={addEmployeesError} onDismiss={() => setAddEmployeesError('')} />
          {addEmployeesLoading ? <div className="py-6 text-sm text-muted">Loading employees…</div> : <div className="max-h-72 space-y-1 overflow-y-auto rounded-xl border border-border p-2">
            {organizationEmployees.filter(employee => employee.user_id && !workspaceMemberIds.has(String(employee.user_id))).map(employee => {
              const selected = workspaceEmployeeSelection.includes(employee.user_id)
              return <label key={employee.id} className="flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 hover:bg-surface-2">
                <input type="checkbox" checked={selected} onChange={() => setWorkspaceEmployeeSelection(currentSelection => selected ? currentSelection.filter(id => id !== employee.user_id) : [...currentSelection, employee.user_id])} />
                <span className="min-w-0"><span className="block truncate text-sm font-medium text-heading">{employee.display_name || [employee.first_name, employee.last_name].filter(Boolean).join(' ') || employee.work_email}</span><span className="block truncate text-xs text-muted">{employee.work_email}</span></span>
              </label>
            })}
            {!organizationEmployees.filter(employee => employee.user_id && !workspaceMemberIds.has(String(employee.user_id))).length ? <p className="p-3 text-sm text-muted">All active employees are already in this workspace.</p> : null}
          </div>}
          <div className="mt-6 flex flex-col-reverse gap-2 border-t border-border pt-5 sm:flex-row sm:justify-end">
            <Button variant="secondary" type="button" onClick={() => setAddEmployeesOpen(false)} disabled={addEmployeesSaving}>Cancel</Button>
            <Button type="submit" loading={addEmployeesSaving} disabled={!workspaceEmployeeSelection.length || addEmployeesLoading}>Add selected employees</Button>
          </div>
        </form>
      </Modal>

      {/* New message modal */}
      <Modal
        open={dmModal}
        onClose={dmSaving ? undefined : () => setDmModal(false)}
        title="New message"
        description="Start a direct conversation or bring a few teammates into a group."
        size="md"
      >
        <ErrorAlert message={dmError} onDismiss={() => setDmError('')} />
        <div className="mb-4">
          <Tabs
            items={[
              { key: 'direct', label: 'Direct message', icon: MessageCircle },
              { key: 'group', label: 'Group conversation', icon: Users },
            ]}
            value={dmTab}
            onChange={(key) => {
              setDmTab(key)
              setDmSelected([])
              setDmError('')
            }}
            variant="pills"
            ariaLabel="Conversation type"
          />
        </div>
        <form onSubmit={submitDm} noValidate>
          {dmTab === 'group' ? (
            <div className="mb-4 grid gap-3 sm:grid-cols-2">
              <Field label="Group name" htmlFor="dm-group-name" required>
                <input
                  id="dm-group-name"
                  className="input"
                  value={dmGroupName}
                  onChange={(event) => setDmGroupName(event.target.value)}
                  placeholder="e.g. Launch squad"
                  maxLength={120}
                />
              </Field>
              <Field label="Description" htmlFor="dm-group-desc">
                <input
                  id="dm-group-desc"
                  className="input"
                  value={dmGroupDescription}
                  onChange={(event) => setDmGroupDescription(event.target.value)}
                  placeholder="Optional"
                  maxLength={1000}
                />
              </Field>
            </div>
          ) : null}

          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-heading">
              {dmTab === 'direct' ? 'Choose a teammate' : 'Choose at least two teammates'}
            </span>
            <span className="text-[11px] tabular-nums text-muted">{dmSelected.length} selected</span>
          </div>
          <SearchInput
            value={dmQuery}
            onChange={setDmQuery}
            placeholder="Search workspace members…"
            ariaLabel="Search workspace members"
          />

          <div className="mt-2 max-h-64 overflow-y-auto rounded-xl border border-border">
            {dmMembersLoading ? (
              <div className="space-y-3 p-3" aria-hidden="true">
                {[0, 1, 2, 3].map((item) => (
                  <div key={item} className="flex items-center gap-3">
                    <Skeleton className="size-8 rounded-full" />
                    <div className="flex-1 space-y-1.5">
                      <Skeleton className="h-3.5 w-32" />
                      <Skeleton className="h-3 w-44" />
                    </div>
                  </div>
                ))}
              </div>
            ) : dmMembersError ? (
              <p className="p-4 text-sm text-rose-600 dark:text-rose-400">{dmMembersError}</p>
            ) : dmVisibleMembers.length ? (
              dmVisibleMembers.map((member) => {
                const selected = dmSelected.includes(member.user)
                return (
                  <button
                    key={member.id || member.user}
                    type="button"
                    onClick={() => toggleDmMember(member.user)}
                    aria-pressed={selected}
                    className={cls(
                      'flex w-full items-center gap-3 border-b border-border px-3 py-2.5 text-left transition last:border-b-0',
                      selected ? 'bg-indigo-50/70 dark:bg-indigo-500/10' : 'hover:bg-surface-2/60',
                    )}
                  >
                    <Avatar name={member.name || member.email || 'Member'} size="sm" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-heading">
                        {member.name || member.email || 'Member'}
                      </span>
                      <span className="block truncate text-xs text-muted">{member.email || '—'}</span>
                    </span>
                    <span
                      className={cls(
                        'grid size-5 shrink-0 place-items-center border transition',
                        dmTab === 'direct' ? 'rounded-full' : 'rounded-md',
                        selected
                          ? 'border-primary bg-primary text-white'
                          : 'border-border-strong bg-surface text-transparent',
                      )}
                      aria-hidden="true"
                    >
                      <Check size={13} />
                    </span>
                  </button>
                )
              })
            ) : (
              <p className="p-4 text-center text-sm leading-6 text-muted">
                {dmQuery.trim()
                  ? 'No members match your search.'
                  : 'No other active members in this workspace yet. Invite teammates to start messaging.'}
              </p>
            )}
          </div>

          <FormActions
            onCancel={() => setDmModal(false)}
            busy={dmSaving}
            submitLabel={dmTab === 'direct' ? 'Start conversation' : 'Create group'}
          />
        </form>
      </Modal>

      {/* Delete confirmation */}
      <ConfirmDialog
        open={Boolean(confirmDelete)}
        onClose={() => {
          if (!deleting) setConfirmDelete(null)
        }}
        onConfirm={runDelete}
        title="Delete this message?"
        description={
          confirmDelete
            ? `“${(confirmDelete.content || '').slice(0, 140)}${
                (confirmDelete.content || '').length > 140 ? '…' : ''
              }” will be removed for everyone in ${activeTitle || 'this conversation'}. This can’t be undone.`
            : ''
        }
        confirmLabel="Delete message"
        tone="danger"
        busy={deleting}
      />
    </div>
  )
}

