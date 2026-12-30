import { Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  ArrowDown,
  ArrowLeft,
  Bell,
  BellOff,
  CalendarDays,
  Check,
  ChevronDown,
  Clock,
  Download,
  EllipsisVertical,
  ExternalLink,
  FileText,
  Globe,
  Hash,
  Image as ImageIcon,
  Link2,
  Loader2,
  Lock,
  LogIn,
  Menu,
  MessageCircle,
  MessagesSquare,
  Pencil,
  Pin,
  Plus,
  RefreshCw,
  Search,
  Send,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react'
import axios from 'axios'
import api, { ensureValidAccessToken, getAccessToken } from './lib/api'
import { useAuth } from './context/AuthContext'
import { useOrganization } from './context/OrganizationContext'
import { cls, displayName, errorMessage, formatRelative, getList, initials, unwrap } from './lib/format'
import { toast } from './components/ui'
import { lazyWithPreload } from './lib/lazy'
import { isImageFile, validateChatAttachment } from './components/chat/attachmentUtils'

const ChatAttachmentButton = lazyWithPreload(() => import('./components/chat/ChatAttachmentButton'))
const ChatAttachmentPreview = lazyWithPreload(() => import('./components/chat/ChatAttachmentPreview'))
const ChatImageMessage = lazyWithPreload(() => import('./components/chat/ChatImageMessage'))
const ChatFileMessage = lazyWithPreload(() => import('./components/chat/ChatFileMessage'))
const ImageLightbox = lazyWithPreload(() => import('./components/chat/ImageLightbox'))

function InlineChatLoader({ label = 'Loading…', className = 'py-6' }) {
  return (
    <div className={`flex items-center justify-center gap-2 text-[12px] text-[#7A7A7A] dark:text-muted ${className}`} role="status" aria-live="polite">
      <Loader2 size={16} className="animate-spin text-[#F37A24] dark:text-orange-400" aria-hidden="true" />
      <span>{label}</span>
    </div>
  )
}

const API_BASE = import.meta.env.VITE_API_URL || 'https://sahacollab-backend.up.railway.app/api'
const WS_BASE = API_BASE.replace(/^http/, 'ws').replace(/\/api(?:\/v\d+)?\/?$/, '')

const PAGE_SIZE = 50
const GROUP_WINDOW_MS = 5 * 60 * 1000
const AVATAR_TONES = ['#4340D2', '#F37A24']

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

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
const messageSenderId = (message) => message?.sender ?? message?.sender_id ?? ''

const messageTime = (value) => {
  if (!value) return 0
  const time = new Date(value).getTime()
  return Number.isNaN(time) ? 0 : time
}

const compareMessages = (a, b) =>
  messageTime(a.created_at) - messageTime(b.created_at) || String(a.id).localeCompare(String(b.id))

function hashText(value) {
  const text = String(value || '')
  let hash = 0
  for (let index = 0; index < text.length; index += 1) {
    hash = (hash * 31 + text.charCodeAt(index)) >>> 0
  }
  return hash
}

const toneFor = (value) => AVATAR_TONES[hashText(value) % AVATAR_TONES.length]

function dayKey(value) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function dayLabel(value) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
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

function formatBubbleTime(value) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
}

function formatListTime(value) {
  const time = messageTime(value)
  if (!time) return ''
  const date = new Date(time)
  const now = new Date()
  if (dayKey(date) === dayKey(now)) {
    return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
  }
  const yesterday = new Date()
  yesterday.setDate(now.getDate() - 1)
  if (dayKey(date) === dayKey(yesterday)) return 'Yesterday'
  if (date.getFullYear() === now.getFullYear()) {
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  }
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

/* "Tue, Apr 02 · 02.00 PM" */
function formatNoteSchedule(value) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const day = date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: '2-digit' })
  const suffix = date.getHours() >= 12 ? 'PM' : 'AM'
  const hours = String(date.getHours() % 12 || 12).padStart(2, '0')
  const minutes = String(date.getMinutes()).padStart(2, '0')
  return `${day} · ${hours}.${minutes} ${suffix}`
}

function sortNotes(list) {
  return [...(list || [])].sort((a, b) => {
    if (Boolean(a.completed) !== Boolean(b.completed)) return a.completed ? 1 : -1
    const aSchedule = a.scheduled_for ? messageTime(a.scheduled_for) : Infinity
    const bSchedule = b.scheduled_for ? messageTime(b.scheduled_for) : Infinity
    if (aSchedule !== bSchedule) return aSchedule - bSchedule
    return messageTime(a.created_at) - messageTime(b.created_at)
  })
}

function triggerDownload(url, filename, revoke = false) {
  const link = document.createElement('a')
  link.href = url
  link.download = filename || 'download'
  link.rel = 'noopener'
  document.body.appendChild(link)
  link.click()
  link.remove()
  if (revoke) window.setTimeout(() => URL.revokeObjectURL(url), 2000)
}

function linkHost(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return ''
  }
}

const compareChatItems = (a, b) => {
  if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1
  if (a.activityAt !== b.activityAt) return b.activityAt - a.activityAt
  return String(a.title || '').localeCompare(String(b.title || ''))
}

/* ------------------------------------------------------------------ */
/* Presentational building blocks                                      */
/* ------------------------------------------------------------------ */

function ChatAvatar({ name, src, variant = 'direct', size = 'md', className = '' }) {
  const dims =
    size === 'xs'
      ? 'size-6 text-[10px]'
      : size === 'sm'
        ? 'size-8 text-[11px]'
        : size === 'lg'
          ? 'size-12 text-[15px]'
          : 'size-10 text-[13px]'
  const radius = variant === 'direct' ? 'rounded-full' : 'rounded-[13px]'
  const iconSize = size === 'xs' ? 12 : size === 'sm' ? 15 : size === 'lg' ? 20 : 18
  if (src) {
    return <img src={src} alt="" loading="lazy" decoding="async" className={cls(dims, radius, 'shrink-0 object-cover', className)} />
  }
  const background = toneFor(`${variant}-${name || ''}`)
  return (
    <span
      className={cls('grid shrink-0 place-items-center font-semibold text-white', dims, radius, className)}
      style={{ backgroundColor: background }}
      aria-hidden="true"
    >
      {variant === 'channel' ? (
        <Hash size={iconSize} strokeWidth={2.4} />
      ) : variant === 'group' ? (
        <Users size={iconSize} strokeWidth={2.2} />
      ) : (
        initials(name || '?')
      )}
    </span>
  )
}

function OverlayModal({ open, onClose, children, width = 'max-w-md', busy = false, label }) {
  useEffect(() => {
    if (!open) return undefined
    const onKeyDown = (event) => {
      if (event.key === 'Escape' && !busy) onClose?.()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [open, onClose, busy])

  if (!open) return null
  return createPortal(
    <div
      className="fixed inset-0 z-[95] flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[2px]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) onClose?.()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={label}
        className={cls(
          'max-h-[90dvh] w-full overflow-y-auto rounded-[18px] border border-[#EFEFEF] dark:border-border bg-white dark:bg-surface text-[#1F1F1F] dark:text-heading shadow-2xl',
          width,
        )}
      >
        {children}
      </div>
    </div>,
    document.body,
  )
}

function SidebarLoading() {
  return <InlineChatLoader label="Loading chats…" className="py-10" />
}

function DetailsTitle({ icon: Icon, children, action }) {
  return (
    <div className="mb-2.5 flex items-center justify-between gap-2">
      <span className="flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#A3A3A3] dark:text-muted">
        {Icon ? <Icon size={12} aria-hidden="true" /> : null}
        {children}
      </span>
      {action}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function Communication() {
  const { user } = useAuth()
  const { current: organization, ready: organizationReady } = useOrganization()
  const orgId = organization?.id ?? null
  const userId = user?.id ?? null
  const isOrganizationOwner = organization?.role_slug === 'owner'

  /* ----------------------------- State ----------------------------- */

  const [workspaces, setWorkspaces] = useState([])
  const [workspacesLoading, setWorkspacesLoading] = useState(true)
  const [workspaceId, setWorkspaceId] = useState(null)
  const [workspaceError, setWorkspaceError] = useState('')
  const [workspaceMembers, setWorkspaceMembers] = useState([])

  const [channels, setChannels] = useState([])
  const [conversations, setConversations] = useState([])
  const [convMembers, setConvMembers] = useState({})
  const [destinationsLoading, setDestinationsLoading] = useState(false)
  const [destinationsError, setDestinationsError] = useState('')
  const [active, setActive] = useState(null)

  const [messages, setMessages] = useState([])
  const [messagesLoading, setMessagesLoading] = useState(false)
  const [messagesError, setMessagesError] = useState('')
  const [hasMore, setHasMore] = useState(false)
  const [nextBefore, setNextBefore] = useState(null)
  const [loadingOlder, setLoadingOlder] = useState(false)
  const [messagesReloadKey, setMessagesReloadKey] = useState(0)
  const [draft, setDraft] = useState('')
  const [stagedAttachments, setStagedAttachments] = useState([])
  const stagedAttachmentsRef = useRef([])
  const [sending, setSending] = useState(false)
  const [unseen, setUnseen] = useState(0)
  const [typingUsers, setTypingUsers] = useState([])

  const [members, setMembers] = useState([])
  const [membersLoading, setMembersLoading] = useState(false)
  const [membersError, setMembersError] = useState('')
  const [membersReloadKey, setMembersReloadKey] = useState(0)

  const [notes, setNotes] = useState([])
  const [notesLoading, setNotesLoading] = useState(false)
  const [notesError, setNotesError] = useState('')
  const [notesReloadKey, setNotesReloadKey] = useState(0)
  const [noteTitle, setNoteTitle] = useState('')
  const [noteSchedule, setNoteSchedule] = useState('')
  const [noteSaving, setNoteSaving] = useState(false)
  const [noteBusyId, setNoteBusyId] = useState(null)

  const [shareables, setShareables] = useState({ key: '', media: [], links: [] })
  const [shareablesLoading, setShareablesLoading] = useState(false)
  const [shareablesError, setShareablesError] = useState('')
  const [shareablesReloadKey, setShareablesReloadKey] = useState(0)
  const [mediaBlobs, setMediaBlobs] = useState({})
  const [mediaExpanded, setMediaExpanded] = useState(false)
  const [detailTab, setDetailTab] = useState('media')
  const [lightbox, setLightbox] = useState(null)
  const [downloadingId, setDownloadingId] = useState(null)

  const [editingDescription, setEditingDescription] = useState(false)
  const [descriptionDraft, setDescriptionDraft] = useState('')
  const [descriptionSaving, setDescriptionSaving] = useState(false)
  const [notificationsSaving, setNotificationsSaving] = useState(false)

  const [search, setSearch] = useState('')
  const [searchOpen, setSearchOpen] = useState(false)
  const [searchResults, setSearchResults] = useState([])
  const [searching, setSearching] = useState(false)
  const [searchTouched, setSearchTouched] = useState(false)
  const [searchError, setSearchError] = useState('')

  const [langOpen, setLangOpen] = useState(false)
  const [bellOpen, setBellOpen] = useState(false)
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [detailsOpen, setDetailsOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [joining, setJoining] = useState(false)

  const [newChatOpen, setNewChatOpen] = useState(false)
  const [newChatTab, setNewChatTab] = useState('direct')
  const [newChatQuery, setNewChatQuery] = useState('')
  const [newChatSelected, setNewChatSelected] = useState([])
  const [newChatName, setNewChatName] = useState('')
  const [newChatDescription, setNewChatDescription] = useState('')
  const [newChatType, setNewChatType] = useState('public')
  const [newChatError, setNewChatError] = useState('')
  const [newChatSaving, setNewChatSaving] = useState(false)

  const [workspaceModal, setWorkspaceModal] = useState(false)
  const [workspaceForm, setWorkspaceForm] = useState({ name: '', slug: '', description: '' })
  const [workspaceSlugEdited, setWorkspaceSlugEdited] = useState(false)
  const [workspaceSaving, setWorkspaceSaving] = useState(false)
  const [workspaceFormError, setWorkspaceFormError] = useState('')

  const [boxHeight, setBoxHeight] = useState(null)

  /* ----------------------------- Refs ----------------------------- */

  const rootRef = useRef(null)
  const scrollRef = useRef(null)
  const textareaRef = useRef(null)
  const searchBoxRef = useRef(null)
  const bellRef = useRef(null)
  const langRef = useRef(null)

  const socketRef = useRef(null)
  const authedRef = useRef(false)
  const handlersRef = useRef({})
  const destRef = useRef(null)
  const activeRef = useRef(null)
  const workspaceIdRef = useRef(workspaceId)
  const orgIdRef = useRef(orgId)
  const messagesRef = useRef([])
  const channelsRef = useRef([])
  const conversationsRef = useRef([])
  const convMembersRef = useRef({})
  const convMembersPendingRef = useRef(new Set())
  const membersRef = useRef([])
  const workspaceMembersRef = useRef([])
  const draftRef = useRef('')
  const sendingRef = useRef(false)
  const sendTokenRef = useRef(0)
  const hasMoreRef = useRef(false)
  const nextBeforeRef = useRef(null)
  const loadingOlderRef = useRef(false)
  const unseenRef = useRef(0)
  const atBottomRef = useRef(true)
  const pendingScrollRef = useRef(null)

  const typingSentRef = useRef(false)
  const typingLastSentRef = useRef(0)
  const typingStopTimerRef = useRef(null)

  const destinationsSeqRef = useRef(0)
  const workspacesSeqRef = useRef(0)
  const searchSeqRef = useRef(0)
  const previewRefreshRef = useRef(null)
  const mediaBlobsRef = useRef(new Map())

  /* ----------------------------- Derived ----------------------------- */

  const activeChannel =
    active?.kind === 'channel' ? channels.find((item) => sameId(item.id, active.id)) || null : null
  const activeConversation =
    active?.kind === 'conversation'
      ? conversations.find((item) => sameId(item.id, active.id)) || null
      : null
  const activeDest = activeChannel || activeConversation || null
  const destKind = activeChannel ? 'channel' : activeConversation ? 'conversation' : ''
  const destKey = activeDest ? `${destKind}:${activeDest.id}` : ''
  const destUrl = activeDest ? `/v1/${destKind === 'channel' ? 'channels' : 'conversations'}/${activeDest.id}` : ''
  const destCanPost = activeChannel ? activeChannel.is_member !== false : Boolean(activeConversation)

  const partnerFor = useCallback(
    (conversation) => {
      const list = convMembers[String(conversation?.id)] || []
      return list.find((member) => !sameId(memberUserId(member), userId)) || null
    },
    [convMembers, userId],
  )

  const buildChatItem = useCallback(
    (kind, raw) => {
      const isChannel = kind === 'channel'
      const isGroup = !isChannel && raw.conversation_type === 'group'
      const partner = isChannel || isGroup ? null : partnerFor(raw)
      const title = isChannel
        ? raw.name || 'channel'
        : isGroup
          ? raw.name || 'Group'
          : partner?.name || raw.name || 'Direct message'
      const lastMessage = raw.last_message || null
      const own = lastMessage && sameId(lastMessage.sender_id, userId)
      let preview = ''
      if (lastMessage) {
        const text = lastMessage.content || ''
        if (own) preview = `You: ${text}`
        else if (isChannel || isGroup) {
          const first = String(lastMessage.sender_name || '').trim().split(/\s+/)[0] || 'Member'
          preview = `${first}: ${text}`
        } else preview = text
      } else {
        preview = isGroup || isChannel ? 'No messages yet' : 'Say hello 👋'
      }
      return {
        key: `${kind}:${raw.id}`,
        kind,
        id: raw.id,
        raw,
        title,
        avatarKind: isChannel ? 'channel' : isGroup ? 'group' : 'direct',
        avatarName: isChannel || isGroup ? title : partner?.name || title,
        avatarSrc: isChannel || isGroup ? null : partner?.avatar || null,
        isPinned: Boolean(raw.is_pinned),
        unread: Number(raw.unread_count || 0) || 0,
        lastMessage,
        preview,
        updatedAt: raw.updated_at || raw.created_at || null,
        activityAt: messageTime(lastMessage?.created_at) || messageTime(raw.updated_at) || 0,
        partner,
      }
    },
    [partnerFor, userId],
  )

  const groupChats = useMemo(() => {
    const items = []
    channels.forEach((channel) => items.push(buildChatItem('channel', channel)))
    conversations.forEach((conversation) => {
      if (conversation.conversation_type === 'group') items.push(buildChatItem('conversation', conversation))
    })
    return items.sort(compareChatItems)
  }, [channels, conversations, buildChatItem])

  const directChats = useMemo(() => {
    const items = []
    conversations.forEach((conversation) => {
      if (conversation.conversation_type !== 'group') items.push(buildChatItem('conversation', conversation))
    })
    return items.sort(compareChatItems)
  }, [conversations, buildChatItem])

  const allChats = useMemo(() => [...groupChats, ...directChats], [groupChats, directChats])
  const activeItem = activeDest ? allChats.find((item) => item.key === destKey) || null : null
  const activeTitle = activeItem?.title || activeDest?.name || ''
  const isGroupConversation = Boolean(activeConversation) && activeConversation.conversation_type === 'group'
  const isDirectActive = Boolean(activeConversation) && activeConversation.conversation_type !== 'group'
  const showDescription = Boolean(activeChannel) || isGroupConversation

  const activeWorkspace = workspaces.find((item) => sameId(item.id, workspaceId)) || null
  const selfWorkspaceMember = workspaceMembers.find((member) => sameId(member.user, userId)) || null
  const isWorkspaceAdmin = ['owner', 'admin'].includes(selfWorkspaceMember?.role)
  const selfMember = members.find((member) => sameId(memberUserId(member), userId)) || null
  const canManageChannel =
    Boolean(activeChannel) && (isWorkspaceAdmin || selfMember?.role === 'moderator')
  const canEditDescription = activeChannel
    ? canManageChannel
    : isGroupConversation && selfMember?.role === 'admin'
  const isDefaultChannel =
    Boolean(activeChannel) && Boolean(activeWorkspace?.default_channel) &&
    sameId(activeChannel.id, activeWorkspace.default_channel)
  const canDeleteActive = activeChannel
    ? canManageChannel && !isDefaultChannel
    : isGroupConversation && (selfMember?.role === 'admin' || isWorkspaceAdmin)
  const notificationsOn = activeDest ? activeDest.notifications_enabled !== false : false

  const activeMemberCount = activeChannel
    ? Number(activeChannel.member_count || members.length || 0)
    : isGroupConversation
      ? members.length || Number(activeConversation?.members || 0)
      : members.length || 2
  const destSubtitle = activeChannel
    ? `${activeChannel.channel_type === 'private' ? 'Private channel' : 'Public channel'} · ${activeMemberCount} ${activeMemberCount === 1 ? 'member' : 'members'}`
    : isGroupConversation
      ? `Group · ${activeMemberCount} ${activeMemberCount === 1 ? 'member' : 'members'}`
      : activeItem?.partner?.email || 'Direct message'

  const sortedNotes = useMemo(() => sortNotes(notes), [notes])
  const unreadChats = useMemo(
    () => allChats.filter((item) => item.unread > 0).sort((a, b) => b.activityAt - a.activityAt),
    [allChats],
  )
  const totalUnread = useMemo(() => allChats.reduce((sum, item) => sum + item.unread, 0), [allChats])

  const shareablesReady = shareables.key === destKey
  const mediaItems = shareablesReady ? shareables.media : []
  const linkItems = shareablesReady ? shareables.links : []
  const visibleMedia = mediaItems.slice(0, mediaExpanded ? 24 : 6)
  const hiddenMediaCount = Math.max(0, mediaItems.length - 6)

  const typingActive = typingUsers.length > 0
  const typingLabel = useMemo(() => {
    const names = typingUsers.map((item) => item.name || 'Someone')
    if (!names.length) return ''
    if (names.length === 1) return `${names[0]} is typing`
    if (names.length === 2) return `${names[0]} and ${names[1]} are typing`
    return `${names[0]} and ${names.length - 1} others are typing`
  }, [typingUsers])

  const newChatCandidates = useMemo(() => {
    const query = newChatQuery.trim().toLowerCase()
    return workspaceMembers
      .filter((member) => !sameId(member.user, userId))
      .filter((member) => (member.status ? member.status === 'active' : true))
      .filter((member) => {
        if (!query) return true
        return `${member.name || ''} ${member.email || ''}`.toLowerCase().includes(query)
      })
  }, [workspaceMembers, userId, newChatQuery])

  const selfProfile = useMemo(
    () => ({ name: displayName(user, 'You'), avatar: user?.avatar || null }),
    [user],
  )

  const destRefValue = activeDest
    ? { key: destKey, kind: destKind, id: activeDest.id, url: destUrl, canPost: destCanPost, title: activeTitle }
    : null

  /* Keep the latest values handy for sockets and async callbacks. */
  orgIdRef.current = orgId
  activeRef.current = active
  workspaceIdRef.current = workspaceId
  channelsRef.current = channels
  conversationsRef.current = conversations
  convMembersRef.current = convMembers
  membersRef.current = members
  workspaceMembersRef.current = workspaceMembers
  messagesRef.current = messages
  hasMoreRef.current = hasMore
  nextBeforeRef.current = nextBefore
  unseenRef.current = unseen
  draftRef.current = draft
  destRef.current = destRefValue

  /* ----------------------------- Data loaders ----------------------------- */

  const loadWorkspaces = useCallback(async (preferredId) => {
    const requestOrg = orgIdRef.current
    if (!requestOrg) return
    const seq = (workspacesSeqRef.current += 1)
    setWorkspacesLoading(true)
    setWorkspaceError('')
    try {
      const { data } = await api.get('/v1/workspaces/')
      if (workspacesSeqRef.current !== seq || !sameId(orgIdRef.current, requestOrg)) return
      const list = getList(data)
      setWorkspaces(list)
      const pick =
        list.find((item) => sameId(item.id, preferredId)) ||
        list.find((item) => sameId(item.id, workspaceIdRef.current)) ||
        list[0] ||
        null
      workspaceIdRef.current = pick ? pick.id : null
      setWorkspaceId(pick ? pick.id : null)
      if (!pick) {
        setChannels([])
        setConversations([])
        setActive(null)
        activeRef.current = null
      }
    } catch (error) {
      if (workspacesSeqRef.current !== seq || !sameId(orgIdRef.current, requestOrg)) return
      setWorkspaces([])
      workspaceIdRef.current = null
      setWorkspaceId(null)
      setWorkspaceError(errorMessage(error, 'Could not load workspaces. Check your organization access and try again.'))
    } finally {
      if (workspacesSeqRef.current === seq) setWorkspacesLoading(false)
    }
  }, [])

  const loadDestinations = useCallback(async ({ silent = false } = {}) => {
    const wsId = workspaceIdRef.current
    if (!wsId) return
    const seq = (destinationsSeqRef.current += 1)
    if (!silent) {
      setDestinationsLoading(true)
      setDestinationsError('')
    }
    try {
      const [channelResult, conversationResult] = await Promise.all([
        api.get(`/v1/workspaces/${wsId}/channels/`),
        api.get(`/v1/workspaces/${wsId}/conversations/`),
      ])
      if (destinationsSeqRef.current !== seq || !sameId(workspaceIdRef.current, wsId)) return
      let nextChannels = getList(channelResult.data)
      let nextConversations = getList(conversationResult.data)

      const current = activeRef.current
      let keep = null
      if (current) {
        const stillThere =
          current.kind === 'channel'
            ? nextChannels.some((item) => sameId(item.id, current.id))
            : nextConversations.some((item) => sameId(item.id, current.id))
        if (stillThere) keep = { kind: current.kind, id: current.id }
      }

      if (keep) {
        if (keep.kind === 'channel') {
          nextChannels = nextChannels.map((item) =>
            sameId(item.id, keep.id) ? { ...item, unread_count: 0 } : item,
          )
        } else {
          nextConversations = nextConversations.map((item) =>
            sameId(item.id, keep.id) ? { ...item, unread_count: 0 } : item,
          )
        }
      }

      setChannels(nextChannels)
      setConversations(nextConversations)
      setDestinationsError('')
      if (!keep) {
        activeRef.current = null
        setActive(null)
      } else if (
        !current ||
        current.kind !== keep.kind ||
        !sameId(current.id, keep.id)
      ) {
        activeRef.current = keep
        setActive(keep)
      }
    } catch (error) {
      if (destinationsSeqRef.current !== seq) return
      if (!silent) {
        setDestinationsError(errorMessage(error, 'Could not load conversations. Please try again.'))
      }
    } finally {
      if (destinationsSeqRef.current === seq) setDestinationsLoading(false)
    }
  }, [])

  /* ----------------------------- Effects ----------------------------- */

  /* Fit the page exactly to the remaining viewport (works under app / portal headers). */
  useLayoutEffect(() => {
    const measure = () => {
      const el = rootRef.current
      if (!el) return
      const top = Math.max(0, el.getBoundingClientRect().top + window.scrollY)
      const next = Math.max(360, Math.round(window.innerHeight - top))
      setBoxHeight((previous) => (previous === next ? previous : next))
    }
    measure()
    window.addEventListener('resize', measure)
    let observer = null
    if (typeof ResizeObserver !== 'undefined' && document.body) {
      observer = new ResizeObserver(measure)
      observer.observe(document.body)
    }
    return () => {
      window.removeEventListener('resize', measure)
      if (observer) observer.disconnect()
    }
  }, [])

  /* Reset everything when the active organization changes. */
  useEffect(() => {
    workspacesSeqRef.current += 1
    destinationsSeqRef.current += 1
    workspaceIdRef.current = null
    activeRef.current = null
    convMembersPendingRef.current = new Set()
    setWorkspaces([])
    setWorkspaceId(null)
    setWorkspaceMembers([])
    setChannels([])
    setConversations([])
    setConvMembers({})
    setActive(null)
    setMessages([])
    setMessagesError('')
    setMessagesLoading(false)
    setDestinationsError('')
    setDestinationsLoading(false)
    setSearch('')
    setSearchResults([])
    setSearchTouched(false)
    setSearchError('')
    setSearching(false)
    setWorkspaceError('')
    setNewChatOpen(false)
    setDeleteOpen(false)
    setDetailsOpen(false)
    setMobileNavOpen(false)
    if (!organizationReady) {
      setWorkspacesLoading(true)
      return
    }
    if (orgId) loadWorkspaces(null)
    else setWorkspacesLoading(false)
  }, [orgId, organizationReady, loadWorkspaces])

  /* Load destinations and workspace members whenever the workspace changes. */
  useEffect(() => {
    if (!workspaceId) {
      setDestinationsLoading(false)
      return undefined
    }
    let cancelled = false
    convMembersPendingRef.current = new Set()
    setConvMembers({})
    setDetailsOpen(false)
    setMobileNavOpen(false)
    loadDestinations({ silent: false })
    api
      .get(`/v1/workspaces/${workspaceId}/members/`)
      .then(({ data }) => {
        if (!cancelled) setWorkspaceMembers(getList(data))
      })
      .catch(() => {
        if (!cancelled) setWorkspaceMembers([])
      })
    return () => {
      cancelled = true
    }
  }, [workspaceId, loadDestinations])

  /* Keep sidebar unread counts and recent chat order fresh while visible. */
  useEffect(() => {
    if (!workspaceId) return undefined
    const refresh = () => {
      if (document.visibilityState === 'visible') {
        loadDestinations({ silent: true })
      }
    }
    const timer = window.setInterval(refresh, 15000)
    window.addEventListener('focus', refresh)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('focus', refresh)
    }
  }, [workspaceId, loadDestinations])

  /* Resolve direct-chat sidebar details after the active chat has started loading.
     These are background requests and should not compete with the first transcript. */
  useEffect(() => {
    if (!workspaceId || !conversations.length) return undefined
    let cancelled = false
    const schedule = () => {
      if (cancelled || !sameId(workspaceIdRef.current, workspaceId)) return
      const activeConversationId =
        activeRef.current?.kind === 'conversation' ? String(activeRef.current.id) : ''
      const pending = conversations
        .filter((conversation) => conversation.conversation_type !== 'group')
        .map((conversation) => String(conversation.id))
        .filter(
          (key) =>
            key !== activeConversationId &&
            !convMembersRef.current[key] &&
            !convMembersPendingRef.current.has(key),
        )

      pending.forEach((key) => {
        convMembersPendingRef.current.add(key)
        api
          .get(`/v1/conversations/${key}/members/`)
          .then(({ data }) => {
            if (!cancelled && sameId(workspaceIdRef.current, workspaceId)) {
              const list = getList(data)
              setConvMembers((prev) => (prev[key] ? prev : { ...prev, [key]: list }))
            }
          })
          .catch(() => {})
          .finally(() => convMembersPendingRef.current.delete(key))
      })
    }

    const idleId =
      typeof window.requestIdleCallback === 'function'
        ? window.requestIdleCallback(schedule, { timeout: 1800 })
        : null
    const timerId = idleId === null ? window.setTimeout(schedule, 1200) : null
    return () => {
      cancelled = true
      if (idleId !== null) window.cancelIdleCallback?.(idleId)
      if (timerId !== null) window.clearTimeout(timerId)
    }
  }, [conversations, workspaceId])

  /* Close header popovers on outside click. */
  useEffect(() => {
    if (!bellOpen && !langOpen && !searchOpen) return undefined
    const onPointerDown = (event) => {
      const target = event.target
      if (bellOpen && bellRef.current && !bellRef.current.contains(target)) setBellOpen(false)
      if (langOpen && langRef.current && !langRef.current.contains(target)) setLangOpen(false)
      if (searchOpen && searchBoxRef.current && !searchBoxRef.current.contains(target)) setSearchOpen(false)
    }
    document.addEventListener('mousedown', onPointerDown)
    return () => document.removeEventListener('mousedown', onPointerDown)
  }, [bellOpen, langOpen, searchOpen])

  /* Close slide-overs / lightbox / popovers with Escape. */
  useEffect(() => {
    if (!lightbox && !detailsOpen && !mobileNavOpen && !bellOpen && !langOpen) return undefined
    const onKeyDown = (event) => {
      if (event.key !== 'Escape') return
      if (lightbox) {
        setLightbox(null)
        return
      }
      if (detailsOpen) setDetailsOpen(false)
      if (mobileNavOpen) setMobileNavOpen(false)
      if (bellOpen) setBellOpen(false)
      if (langOpen) setLangOpen(false)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [lightbox, detailsOpen, mobileNavOpen, bellOpen, langOpen])

  /* Clear timers and object URLs on unmount. */
  useEffect(
    () => () => {
      if (previewRefreshRef.current) window.clearTimeout(previewRefreshRef.current)
      if (typingStopTimerRef.current) window.clearTimeout(typingStopTimerRef.current)
      for (const url of mediaBlobsRef.current.values()) {
        if (url) {
          try {
            URL.revokeObjectURL(url)
          } catch {
            /* ignore */
          }
        }
      }
    },
    [],
  )

  /* Reset all per-chat state synchronously when the active chat changes. */
  useLayoutEffect(() => {
    if (typingStopTimerRef.current) {
      window.clearTimeout(typingStopTimerRef.current)
      typingStopTimerRef.current = null
    }
    typingSentRef.current = false
    typingLastSentRef.current = 0
    sendTokenRef.current += 1
    sendingRef.current = false
    loadingOlderRef.current = false
    atBottomRef.current = true
    pendingScrollRef.current = { kind: 'bottom' }
    setMessages([])
    setMessagesError('')
    setMessagesLoading(Boolean(destKey))
    setHasMore(false)
    setNextBefore(null)
    setLoadingOlder(false)
    setDraft('')
    draftRef.current = ''
    setStagedAttachments((prev) => {
      prev.forEach((item) => {
        if (item.previewUrl) {
          try {
            URL.revokeObjectURL(item.previewUrl)
          } catch {
            /* ignore */
          }
        }
      })
      return []
    })
    setSending(false)
    setUnseen(0)
    setTypingUsers([])
    setMembers([])
    setMembersError('')
    setMembersLoading(Boolean(destKey))
    setNotes([])
    setNotesError('')
    setNotesLoading(Boolean(destKey))
    setNoteTitle('')
    setNoteSchedule('')
    setNoteBusyId(null)
    setNoteSaving(false)
    setShareables({ key: '', media: [], links: [] })
    setShareablesError('')
    setShareablesLoading(Boolean(destKey))
    setMediaBlobs({})
    setMediaExpanded(false)
    setDetailTab('media')
    setLightbox(null)
    setDownloadingId(null)
    setEditingDescription(false)
    setDescriptionDraft('')
    setDescriptionSaving(false)
    setNotificationsSaving(false)
    setDeleteOpen(false)
    setDeleting(false)
    setJoining(false)
    setDetailsOpen(false)
  }, [destKey, workspaceId])

  /* Latest page of messages for the active chat. */
  useEffect(() => {
    const dest = destRef.current
    if (!dest || !destKey) {
      setMessagesLoading(false)
      return undefined
    }
    let cancelled = false
    setMessagesLoading(true)
    setMessagesError('')
    api
      .get(`${dest.url}/messages/`, { params: { limit: PAGE_SIZE } })
      .then(({ data }) => {
        if (cancelled || destRef.current?.key !== dest.key) return
        const payload = unwrap(data) || {}
        const rows = (Array.isArray(payload.results) ? payload.results : getList(data))
          .slice()
          .sort(compareMessages)
        pendingScrollRef.current = { kind: 'bottom' }
        atBottomRef.current = true
        setMessages(rows)
        setHasMore(Boolean(payload.has_more && payload.next_before))
        setNextBefore(payload.next_before || null)
        setUnseen(0)
        const last = rows[rows.length - 1]
        if (last) markDestinationRead(dest, last)
      })
      .catch((error) => {
        if (cancelled || destRef.current?.key !== dest.key) return
        setMessagesError(errorMessage(error, 'Could not load messages. Please try again.'))
      })
      .finally(() => {
        if (!cancelled && destRef.current?.key === dest.key) setMessagesLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [destKey, workspaceId, messagesReloadKey])

  /* Members of the active chat. */
  useEffect(() => {
    const dest = destRef.current
    if (!dest || !destKey) return undefined
    let cancelled = false
    setMembersLoading(true)
    setMembersError('')
    const url =
      dest.kind === 'channel' ? `/v1/channels/${dest.id}/members/` : `/v1/conversations/${dest.id}/members/`
    api
      .get(url)
      .then(({ data }) => {
        if (cancelled || destRef.current?.key !== dest.key) return
        const list = getList(data)
        setMembers(list)
        if (dest.kind === 'conversation') {
          setConvMembers((prev) => ({ ...prev, [String(dest.id)]: list }))
        }
      })
      .catch((error) => {
        if (cancelled || destRef.current?.key !== dest.key) return
        setMembersError(errorMessage(error, 'Could not load members.'))
      })
      .finally(() => {
        if (!cancelled && destRef.current?.key === dest.key) setMembersLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [destKey, workspaceId, membersReloadKey])

  /* Notes for the active chat. */
  useEffect(() => {
    const dest = destRef.current
    if (!dest || !destKey) return undefined
    let cancelled = false
    setNotesLoading(true)
    setNotesError('')
    api
      .get(`${dest.url}/notes/`)
      .then(({ data }) => {
        if (cancelled || destRef.current?.key !== dest.key) return
        setNotes(getList(data))
      })
      .catch((error) => {
        if (cancelled || destRef.current?.key !== dest.key) return
        setNotesError(errorMessage(error, 'Could not load notes.'))
      })
      .finally(() => {
        if (!cancelled && destRef.current?.key === dest.key) setNotesLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [destKey, workspaceId, notesReloadKey])

  /* Media & links shared in the active chat. */
  useEffect(() => {
    const dest = destRef.current
    if (!dest || !destKey) return undefined
    let cancelled = false
    setShareablesLoading(true)
    setShareablesError('')
    api
      .get(`${dest.url}/shareables/`)
      .then(({ data }) => {
        if (cancelled || destRef.current?.key !== dest.key) return
        const payload = unwrap(data) || {}
        setShareables({
          key: dest.key,
          media: Array.isArray(payload.media) ? payload.media : [],
          links: Array.isArray(payload.links) ? payload.links : [],
        })
      })
      .catch((error) => {
        if (cancelled || destRef.current?.key !== dest.key) return
        setShareablesError(errorMessage(error, 'Could not load shared media and links.'))
      })
      .finally(() => {
        if (!cancelled && destRef.current?.key === dest.key) setShareablesLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [destKey, workspaceId, shareablesReloadKey])

  /* Revoke object URLs from the previous chat. */
  useEffect(() => {
    return () => {
      for (const url of mediaBlobsRef.current.values()) {
        if (url) {
          try {
            URL.revokeObjectURL(url)
          } catch {
            /* ignore */
          }
        }
      }
      mediaBlobsRef.current = new Map()
    }
  }, [destKey])

  useEffect(() => {
    stagedAttachmentsRef.current = stagedAttachments
  }, [stagedAttachments])

  const cacheMediaBlob = useCallback((key, url) => {
    if (!key || !url) return
    mediaBlobsRef.current.set(key, url)
    setMediaBlobs((prev) => (prev[key] === url ? prev : { ...prev, [key]: url }))
  }, [])

  /* Fetch shared images as authenticated blobs, a few at a time. */
  useEffect(() => {
    if (!destKey || shareables.key !== destKey) return undefined
    const queue = shareables.media
      .filter((item) => item.is_image && item.download_url)
      .map((item) => ({ key: String(item.id), url: item.download_url }))
      .filter(({ key }) => !mediaBlobsRef.current.has(key))
    if (!queue.length) return undefined

    let cancelled = false
    let index = 0
    const worker = () => {
      if (cancelled || index >= queue.length) return
      const { key, url } = queue[index]
      index += 1
      mediaBlobsRef.current.set(key, null)
      api
        .get(url, { responseType: 'blob' })
        .then(({ data }) => {
          if (cancelled || mediaBlobsRef.current.get(key) !== null) return
          const objectUrl = URL.createObjectURL(data)
          mediaBlobsRef.current.set(key, objectUrl)
          setMediaBlobs((prev) => ({ ...prev, [key]: objectUrl }))
        })
        .catch(() => {
          if (mediaBlobsRef.current.get(key) === null) mediaBlobsRef.current.delete(key)
        })
        .finally(() => {
          if (!cancelled) worker()
        })
    }
    const workers = Math.min(4, queue.length)
    for (let workerIndex = 0; workerIndex < workers; workerIndex += 1) worker()

    return () => {
      cancelled = true
      queue.forEach(({ key }) => {
        if (mediaBlobsRef.current.get(key) === null) mediaBlobsRef.current.delete(key)
      })
    }
  }, [shareables, destKey])

  /* Debounced workspace-wide message search. */
  useEffect(() => {
    const query = search.trim()
    if (!workspaceId || query.length < 2) {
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
          params: { q: query, type: 'messages', workspace: workspaceId, limit: 20 },
        })
        .then(({ data }) => {
          if (searchSeqRef.current !== seq) return
          setSearchResults(getList(data))
          setSearchTouched(true)
        })
        .catch((error) => {
          if (searchSeqRef.current !== seq) return
          setSearchResults([])
          setSearchTouched(true)
          setSearchError(errorMessage(error, 'Search is unavailable right now.'))
        })
        .finally(() => {
          if (searchSeqRef.current === seq) setSearching(false)
        })
    }, 320)
    return () => window.clearTimeout(timer)
  }, [search, workspaceId])

  /* Expire stale typing indicators. */
  useEffect(() => {
    if (!typingActive) return undefined
    const timer = window.setInterval(() => {
      setTypingUsers((prev) => {
        const now = Date.now()
        const next = prev.filter((item) => item.expiresAt > now)
        return next.length === prev.length ? prev : next
      })
    }, 1000)
    return () => window.clearInterval(timer)
  }, [typingActive])

  /* Keep the transcript pinned to the bottom, or preserve position when prepending. */
  useLayoutEffect(() => {
    const el = scrollRef.current
    if (!el) return
    const pending = pendingScrollRef.current
    if (pending?.kind === 'preserve') {
      pendingScrollRef.current = null
      el.scrollTop = Math.max(0, el.scrollHeight - pending.height + pending.top)
      return
    }
    if (pending?.kind === 'bottom' || (atBottomRef.current && !pending)) {
      pendingScrollRef.current = null
      el.scrollTop = el.scrollHeight
    }
  }, [messages, destKey])

  /* Auto-grow the composer. */
  useLayoutEffect(() => {
    const el = textareaRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 168)}px`
  }, [draft, destKey])

  /* ----------------------------- Live data helpers ----------------------------- */

  function markDestinationRead(dest, lastMessage) {
    if (!dest || !dest.canPost || !lastMessage) return
    const id = String(lastMessage.id || '')
    if (!id || id.startsWith('temp-')) return
    api.post(`${dest.url}/read/`, { through_message_id: id }).catch(() => {})
    if (dest.kind === 'channel') {
      setChannels((prev) => prev.map((item) => (sameId(item.id, dest.id) ? { ...item, unread_count: 0 } : item)))
    } else {
      setConversations((prev) =>
        prev.map((item) => (sameId(item.id, dest.id) ? { ...item, unread_count: 0 } : item)),
      )
    }
  }

  function updatePreviewFor(dest, preview) {
    if (!dest || !preview) return
    if (dest.kind === 'channel') {
      setChannels((prev) =>
        prev.map((item) =>
          sameId(item.id, dest.id)
            ? { ...item, last_message: { ...preview, sender_id: preview.sender_id }, updated_at: preview.created_at }
            : item,
        ),
      )
    } else {
      setConversations((prev) =>
        prev.map((item) =>
          sameId(item.id, dest.id)
            ? { ...item, last_message: { ...preview, sender_id: preview.sender_id }, updated_at: preview.created_at }
            : item,
        ),
      )
    }
  }

  function resolveProfile(profileId) {
    if (sameId(profileId, userId)) return selfProfile
    const inMembers = membersRef.current.find((member) => sameId(memberUserId(member), profileId))
    if (inMembers) return { name: inMembers.name || 'Member', avatar: inMembers.avatar || null }
    for (const list of Object.values(convMembersRef.current || {})) {
      const match = (list || []).find((member) => sameId(memberUserId(member), profileId))
      if (match) return { name: match.name || 'Member', avatar: match.avatar || null }
    }
    const inWorkspace = workspaceMembersRef.current.find((member) => sameId(member.user, profileId))
    if (inWorkspace) return { name: inWorkspace.name || inWorkspace.email || 'Member', avatar: null }
    return { name: 'Member', avatar: null }
  }

  function schedulePreviewRefresh(delay = 900) {
    if (previewRefreshRef.current) window.clearTimeout(previewRefreshRef.current)
    previewRefreshRef.current = window.setTimeout(() => {
      previewRefreshRef.current = null
      loadDestinations({ silent: true })
    }, delay)
  }

  function applyIncomingMessage(payload) {
    const id = String(payload.message_id || payload.id || '')
    if (!id) return
    const existing = messagesRef.current
    if (existing.some((item) => sameId(item.id, id))) return
    const isOwn = sameId(payload.sender_id, userId)
    const created = payload.created_at || new Date().toISOString()
    const matchedTemp = isOwn
      ? existing.find(
          (item) => item.pending && String(item.id).startsWith('temp-') && item.content === payload.content,
        )
      : null
    const profile = isOwn ? selfProfile : resolveProfile(payload.sender_id)
    const nextMessage = matchedTemp
      ? {
          ...matchedTemp,
          id,
          pending: true,
          created_at: created,
          edited_at: payload.edited_at ?? null,
          deleted_at: payload.deleted_at ?? null,
          attachments: Array.isArray(payload.attachments) ? payload.attachments : matchedTemp.attachments || [],
        }
      : {
          id,
          content: payload.content || '',
          sender: payload.sender_id,
          sender_id: payload.sender_id,
          sender_name: profile.name,
          sender_avatar: profile.avatar,
          created_at: created,
          edited_at: payload.edited_at ?? null,
          deleted_at: payload.deleted_at ?? null,
          attachments: Array.isArray(payload.attachments) ? payload.attachments : [],
        }
    const bottom = atBottomRef.current
    if (bottom || isOwn) {
      atBottomRef.current = true
      pendingScrollRef.current = { kind: 'bottom' }
      if (isOwn) setUnseen(0)
    } else if (!isOwn) {
      setUnseen((count) => count + 1)
    }
    if (matchedTemp) {
      setMessages((current) => {
        if (current.some((item) => sameId(item.id, id))) return current
        return current.map((item) => (item.id === matchedTemp.id ? nextMessage : item)).sort(compareMessages)
      })
    } else {
      setMessages((current) => {
        if (current.some((item) => sameId(item.id, id))) return current
        return [...current, nextMessage].sort(compareMessages)
      })
    }
    updatePreviewFor(destRef.current, {
      id,
      content: payload.content || '',
      sender_id: payload.sender_id,
      sender_name: profile.name,
      created_at: created,
    })
    if (!isOwn) {
      setTypingUsers((prev) => prev.filter((item) => !sameId(item.id, payload.sender_id)))
      if (bottom) markDestinationRead(destRef.current, { id })
    }
  }

  async function refreshLatest({ forceBottom = false } = {}) {
    const dest = destRef.current
    if (!dest) return
    try {
      const { data } = await api.get(`${dest.url}/messages/`, { params: { limit: PAGE_SIZE } })
      if (destRef.current?.key !== dest.key) return
      const payload = unwrap(data) || {}
      const rows = (Array.isArray(payload.results) ? payload.results : getList(data))
        .slice()
        .sort(compareMessages)
      const prev = messagesRef.current
      const prevServerIds = new Set(prev.filter((item) => !item.pending).map((item) => String(item.id)))
      let olderLoaded = []
      if (prev.length && rows.length) {
        const oldestFetched = messageTime(rows[0].created_at)
        olderLoaded = prev.filter(
          (item) =>
            !item.pending &&
            messageTime(item.created_at) < oldestFetched &&
            !rows.some((row) => sameId(row.id, item.id)),
        )
      }
      const pendingTemps = prev.filter((item) => item.pending && String(item.id).startsWith('temp-'))
      const merged = [...olderLoaded, ...rows, ...pendingTemps].sort(compareMessages)
      const fresh = rows.filter((item) => !prevServerIds.has(String(item.id)) && !item.deleted_at)
      const freshOthers = fresh.filter((item) => !sameId(messageSenderId(item), userId))
      const bottom = atBottomRef.current
      if (fresh.length) {
        const senderIds = new Set(fresh.map((item) => String(messageSenderId(item))))
        setTypingUsers((list) => list.filter((item) => !senderIds.has(String(item.id))))
      }
      if (forceBottom) {
        atBottomRef.current = true
        pendingScrollRef.current = { kind: 'bottom' }
        setUnseen(0)
      } else if (bottom) {
        if (freshOthers.length) pendingScrollRef.current = { kind: 'bottom' }
      } else if (freshOthers.length) {
        setUnseen((count) => count + freshOthers.length)
      }
      setMessages(merged)
      if (!olderLoaded.length) {
        setHasMore(Boolean(payload.has_more && payload.next_before))
        setNextBefore(payload.next_before || null)
      }
      if ((forceBottom || bottom) && freshOthers.length) {
        const last = rows[rows.length - 1]
        if (last) markDestinationRead(dest, last)
      }
    } catch {
      /* keep the current transcript; the next event or refresh will catch up */
    }
  }

  function handleSocketEvent(payload) {
    const type = payload?.event || payload?.type
    if (!type) return
    if (type === 'typing.start' || type === 'typing.stop') {
      const typingId = payload.user_id
      if (!typingId || sameId(typingId, userId)) return
      if (type === 'typing.stop') {
        setTypingUsers((prev) => prev.filter((item) => !sameId(item.id, typingId)))
        return
      }
      const profile = resolveProfile(typingId)
      const name = payload.name || profile.name
      const expiresAt = Date.now() + (Number(payload.expires_in) || 5) * 1000
      setTypingUsers((prev) => [
        ...prev.filter((item) => !sameId(item.id, typingId)),
        { id: typingId, name, expiresAt },
      ])
      return
    }
    if (type === 'message.created') {
      if (payload.parent_id) return
      const id = String(payload.message_id || '')
      if (!id) return
      const existing = messagesRef.current
      const known = existing.some((item) => sameId(item.id, id))
      const ownTemp =
        sameId(payload.sender_id, userId) &&
        existing.some(
          (item) => item.pending && String(item.id).startsWith('temp-') && item.content === payload.content,
        )
      if (!known) {
        if (ownTemp || Array.isArray(payload.attachments)) applyIncomingMessage(payload)
        else refreshLatest({ forceBottom: sameId(payload.sender_id, userId) })
      }
      schedulePreviewRefresh()
      return
    }
    if (type === 'message.updated' || type === 'message.deleted') {
      if (payload.parent_id) return
      const id = payload.message_id
      if (!id) return
      setMessages((prev) =>
        prev.map((item) =>
          sameId(item.id, id)
            ? {
                ...item,
                content: typeof payload.content === 'string' ? payload.content : item.content,
                edited_at: payload.edited_at !== undefined ? payload.edited_at : item.edited_at,
                attachments: Array.isArray(payload.attachments) ? payload.attachments : item.attachments,
                deleted_at:
                  payload.deleted_at !== undefined
                    ? payload.deleted_at
                    : type === 'message.deleted'
                      ? new Date().toISOString()
                      : item.deleted_at,
              }
            : item,
        ),
      )
      schedulePreviewRefresh()
      return
    }
    if (type === 'channel.deleted' || type === 'conversation.deleted') {
      schedulePreviewRefresh(0)
      return
    }
    if (type === 'channel.member.revoked' || type === 'conversation.member.revoked') {
      if (!payload.user_id || sameId(payload.user_id, userId)) return
      setMembersReloadKey((key) => key + 1)
      schedulePreviewRefresh()
    }
  }

  function handleAccessRevoked() {
    authedRef.current = false
    toast.info('Your access to this chat changed.')
    activeRef.current = null
    setActive(null)
    loadDestinations({ silent: true })
  }

  handlersRef.current = { onEvent: handleSocketEvent, onRevoked: handleAccessRevoked }

  /* Real-time connection for the active destination (auth, heartbeat, reconnect). */
  useEffect(() => {
    const dest = destRef.current
    if (!workspaceId || !dest) {
      authedRef.current = false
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
    const connect = async () => {
      if (disposed) return
      const token = (await ensureValidAccessToken()) || getAccessToken()
      if (!token || disposed) return
      const route = dest.kind === 'channel' ? 'channels' : 'conversations'
      try {
        socket = new WebSocket(`${WS_BASE}/ws/v1/workspaces/${workspaceId}/${route}/${dest.id}/`)
      } catch {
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
          startHeartbeat()
          return
        }
        if (type === 'auth.required' || type === 'heartbeat.ack' || type === 'read.ack' || type === 'message.ack') {
          return
        }
        if (type === 'access.revoked') {
          revoked = true
          authedRef.current = false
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

  /* ----------------------------- Actions ----------------------------- */

  async function loadOlder() {
    const dest = destRef.current
    if (!dest || loadingOlderRef.current || !hasMoreRef.current || !nextBeforeRef.current) return
    loadingOlderRef.current = true
    setLoadingOlder(true)
    const before = nextBeforeRef.current
    const el = scrollRef.current
    const height = el ? el.scrollHeight : 0
    const top = el ? el.scrollTop : 0
    try {
      const { data } = await api.get(`${dest.url}/messages/`, { params: { limit: PAGE_SIZE, before } })
      if (destRef.current?.key !== dest.key) return
      const payload = unwrap(data) || {}
      const rows = Array.isArray(payload.results) ? payload.results : getList(data)
      const existing = new Set(messagesRef.current.map((item) => String(item.id)))
      const fresh = rows.filter((item) => !existing.has(String(item.id))).sort(compareMessages)
      pendingScrollRef.current = { kind: 'preserve', height, top }
      setMessages((prev) => [...fresh, ...prev].sort(compareMessages))
      setHasMore(Boolean(payload.has_more && payload.next_before))
      setNextBefore(payload.next_before || null)
    } catch (error) {
      if (destRef.current?.key === dest.key) {
        toast.error(errorMessage(error, 'Could not load earlier messages.'))
      }
    } finally {
      loadingOlderRef.current = false
      setLoadingOlder(false)
    }
  }

  function handleScroll() {
    const el = scrollRef.current
    if (!el) return
    const distance = el.scrollHeight - el.scrollTop - el.clientHeight
    const bottom = distance < 56
    atBottomRef.current = bottom
    if (bottom && unseenRef.current > 0) {
      setUnseen(0)
      const current = messagesRef.current
      markDestinationRead(destRef.current, current[current.length - 1])
    }
    if (el.scrollTop < 140) loadOlder()
  }

  const jumpToLatest = () => {
    setUnseen(0)
    atBottomRef.current = true
    const el = scrollRef.current
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
    const current = messagesRef.current
    markDestinationRead(destRef.current, current[current.length - 1])
  }

  function emitTyping(active) {
    const socket = socketRef.current
    if (!socket || socket.readyState !== WebSocket.OPEN || !authedRef.current) return
    try {
      socket.send(JSON.stringify({ type: active ? 'typing.start' : 'typing.stop' }))
    } catch {
      /* ignore */
    }
  }

  function stopTyping() {
    if (typingStopTimerRef.current) {
      window.clearTimeout(typingStopTimerRef.current)
      typingStopTimerRef.current = null
    }
    if (typingSentRef.current) {
      typingSentRef.current = false
      emitTyping(false)
    }
  }

  const handleDraftChange = (event) => {
    const value = event.target.value
    setDraft(value)
    draftRef.current = value
    const dest = destRef.current
    if (!dest || !dest.canPost) return
    if (!value.trim()) {
      stopTyping()
      return
    }
    const now = Date.now()
    if (!typingSentRef.current || now - typingLastSentRef.current > 2000) {
      typingSentRef.current = true
      typingLastSentRef.current = now
      emitTyping(true)
    }
    if (typingStopTimerRef.current) window.clearTimeout(typingStopTimerRef.current)
    typingStopTimerRef.current = window.setTimeout(() => {
      typingStopTimerRef.current = null
      if (typingSentRef.current) {
        typingSentRef.current = false
        emitTyping(false)
      }
    }, 3000)
  }

  const uploadStagedItem = async (localId, file, dest) => {
    if (!dest) return
    try {
      const { data: signRes } = await api.post('/v1/attachments/sign/', {
        destination_type: dest.kind,
        destination_id: dest.id,
        filename: file.name,
        file_size: file.size,
        mime_type: file.type || '',
      })
      const signData = unwrap(signRes)
      const form = new FormData()
      form.append('file', file)
      form.append('api_key', signData.api_key)
      form.append('timestamp', String(signData.timestamp))
      form.append('signature', signData.signature)
      form.append('folder', signData.folder)
      form.append('public_id', signData.public_id)
      form.append('type', signData.type || 'authenticated')

      const { data: cloudData } = await axios.post(signData.upload_url, form, {
        onUploadProgress: (evt) => {
          if (!evt.total) return
          const pct = Math.min(95, Math.round((evt.loaded * 100) / evt.total))
          setStagedAttachments((prev) =>
            prev.map((item) => (item.localId === localId ? { ...item, progress: pct } : item)),
          )
        },
      })

      const { data: confirmRes } = await api.post('/v1/attachments/confirm/', {
        destination_type: dest.kind,
        destination_id: dest.id,
        public_id: cloudData.public_id,
        secure_url: cloudData.secure_url || '',
        resource_type: cloudData.resource_type || signData.resource_type,
        file_format: cloudData.format || '',
        file_size: cloudData.bytes || file.size,
        original_filename: file.name,
        mime_type: file.type || '',
        width: cloudData.width || null,
        height: cloudData.height || null,
        version: String(cloudData.version || ''),
        signature: cloudData.signature || '',
      })
      const confirmed = unwrap(confirmRes)
      setStagedAttachments((prev) =>
        prev.map((item) =>
          item.localId === localId ? { ...item, status: 'ready', progress: 100, error: null, attachment: confirmed } : item,
        ),
      )
    } catch (error) {
      const detail = errorMessage(error, 'Upload failed.')
      setStagedAttachments((prev) =>
        prev.map((item) => (item.localId === localId ? { ...item, status: 'error', error: detail } : item)),
      )
      toast.error(`Could not upload ${file.name}: ${detail}`)
    }
  }

  const handleSelectAttachments = (files) => {
    const dest = destRef.current
    if (!dest || !dest.canPost) return
    const valid = []
    for (const file of files) {
      const err = validateChatAttachment(file)
      if (err) {
        toast.error(`${file.name}: ${err}`)
        continue
      }
      const localId = uuid()
      const isImage = isImageFile(file)
      valid.push({
        localId,
        file,
        name: file.name,
        size: file.size,
        isImage,
        previewUrl: isImage ? URL.createObjectURL(file) : '',
        status: 'uploading',
        progress: 0,
        error: null,
        attachment: null,
      })
    }
    if (!valid.length) return
    setStagedAttachments((prev) => [...prev, ...valid])
    valid.forEach((entry) => {
      uploadStagedItem(entry.localId, entry.file, dest)
    })
  }

  const handleRemoveStagedAttachment = (localId) => {
    const target = stagedAttachmentsRef.current.find((item) => item.localId === localId)
    if (target?.previewUrl) {
      try {
        URL.revokeObjectURL(target.previewUrl)
      } catch {
        /* ignore */
      }
    }
    setStagedAttachments((prev) => prev.filter((item) => item.localId !== localId))
    if (target?.attachment?.id) {
      api.delete(`/v1/attachments/${target.attachment.id}/`).catch(() => {})
    }
  }

  const handleRetryStagedAttachment = (localId) => {
    const target = stagedAttachmentsRef.current.find((item) => item.localId === localId)
    if (!target || !destRef.current) return
    setStagedAttachments((prev) =>
      prev.map((item) => (item.localId === localId ? { ...item, status: 'uploading', progress: 0, error: null } : item)),
    )
    uploadStagedItem(localId, target.file, destRef.current)
  }

  const sendMessage = async (event) => {
    if (event?.preventDefault) event.preventDefault()
    const dest = destRef.current
    const content = draftRef.current.trim()
    const currentStaged = stagedAttachmentsRef.current
    const hasUploading = currentStaged.some((item) => item.status === 'uploading')
    const hasError = currentStaged.some((item) => item.status === 'error')
    if (hasUploading) {
      toast.info('Please wait for attachments to finish uploading.')
      return
    }
    if (hasError) {
      toast.error('Retry or remove failed attachments before sending.')
      return
    }
    const readyAttachments = currentStaged.filter((item) => item.status === 'ready' && item.attachment?.id)
    if (!dest || !dest.canPost || (!content && !readyAttachments.length) || sendingRef.current) return
    const attachmentIds = readyAttachments.map((item) => item.attachment.id)
    const attachedObjects = readyAttachments.map((item) => item.attachment)
    const idempotencyKey = uuid()
    const tempId = `temp-${idempotencyKey}`
    const token = (sendTokenRef.current += 1)
    const now = new Date().toISOString()
    const temp = {
      id: tempId,
      content,
      sender: userId,
      sender_id: userId,
      sender_name: selfProfile.name,
      sender_avatar: selfProfile.avatar,
      created_at: now,
      edited_at: null,
      deleted_at: null,
      attachments: attachedObjects,
      pending: true,
      idempotency_key: idempotencyKey,
    }
    sendingRef.current = true
    setSending(true)
    setDraft('')
    draftRef.current = ''
    stopTyping()
    atBottomRef.current = true
    pendingScrollRef.current = { kind: 'bottom' }
    setUnseen(0)
    setMessages((prev) => [...prev, temp].sort(compareMessages))
    updatePreviewFor(dest, {
      id: tempId,
      content: content || (attachedObjects.length === 1 ? attachedObjects[0].original_filename : `${attachedObjects.length} attachments`),
      sender_id: userId,
      sender_name: selfProfile.name,
      created_at: now,
    })
    try {
      const { data } = await api.post(
        `${dest.url}/messages/`,
        { content, attachment_ids: attachmentIds },
        { headers: { 'Idempotency-Key': idempotencyKey } },
      )
      const saved = unwrap(data)
      if (destRef.current?.key === dest.key && saved?.id) {
        setMessages((prev) => {
          const withoutTemp = prev.filter((item) => item.id !== tempId)
          const exists = withoutTemp.some((item) => sameId(item.id, saved.id))
          const next = exists
            ? withoutTemp.map((item) =>
                sameId(item.id, saved.id)
                  ? { ...item, ...saved, attachments: saved.attachments || attachedObjects, pending: false }
                  : item,
              )
            : [...withoutTemp, { ...saved, attachments: saved.attachments || attachedObjects, pending: false }]
          return next.sort(compareMessages)
        })
        currentStaged.forEach((item) => {
          if (item.previewUrl) {
            try {
              URL.revokeObjectURL(item.previewUrl)
            } catch {
              /* ignore */
            }
          }
        })
        setStagedAttachments([])
        setShareablesReloadKey((key) => key + 1)
        updatePreviewFor(dest, {
          id: saved.id,
          content: saved.content || (attachedObjects.length === 1 ? attachedObjects[0].original_filename : `${attachedObjects.length} attachments`),
          sender_id: messageSenderId(saved) || userId,
          sender_name: saved.sender_name || selfProfile.name,
          created_at: saved.created_at || now,
        })
      }
    } catch (error) {
      if (destRef.current?.key === dest.key) {
        setMessages((prev) => prev.filter((item) => item.id !== tempId))
        if (!draftRef.current && content) {
          setDraft(content)
          draftRef.current = content
        }
        toast.error(errorMessage(error, 'Message could not be sent.'))
        loadDestinations({ silent: true })
      }
    } finally {
      if (sendTokenRef.current === token) {
        sendingRef.current = false
        setSending(false)
      }
    }
  }

  const handleComposerKeyDown = (event) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      if (event.nativeEvent?.isComposing) return
      event.preventDefault()
      sendMessage()
    }
  }

  const selectChat = (kind, id) => {
    const same = Boolean(activeRef.current) && activeRef.current.kind === kind && sameId(activeRef.current.id, id)
    const next = { kind, id }
    setActive(next)
    activeRef.current = next
    setMobileNavOpen(false)
    setDetailsOpen(false)
    setBellOpen(false)
    if (same) {
      atBottomRef.current = true
      pendingScrollRef.current = { kind: 'bottom' }
      const el = scrollRef.current
      if (el) el.scrollTop = el.scrollHeight
      setUnseen(0)
      const current = messagesRef.current
      markDestinationRead(destRef.current, current[current.length - 1])
    }
  }

  const handleWorkspaceChange = (nextId) => {
    if (!nextId || sameId(nextId, workspaceIdRef.current)) return
    workspaceIdRef.current = nextId
    activeRef.current = null
    destinationsSeqRef.current += 1
    setWorkspaceId(nextId)
    setActive(null)
    setChannels([])
    setConversations([])
    setConvMembers({})
    setWorkspaceMembers([])
    setMobileNavOpen(false)
    setDetailsOpen(false)
    setBellOpen(false)
    setLangOpen(false)
    setSearch('')
    setSearchOpen(false)
    if (previewRefreshRef.current) {
      window.clearTimeout(previewRefreshRef.current)
      previewRefreshRef.current = null
    }
  }

  const openSearchResult = (item) => {
    let next = null
    if (item.channel_id) {
      const channel = channels.find((entry) => sameId(entry.id, item.channel_id))
      if (!channel) {
        toast.error('That channel isn’t available in your list.')
        return
      }
      next = { kind: 'channel', id: channel.id }
    } else if (item.conversation_id) {
      const conversation = conversations.find((entry) => sameId(entry.id, item.conversation_id))
      if (!conversation) {
        toast.error('That conversation isn’t available in your list.')
        return
      }
      next = { kind: 'conversation', id: conversation.id }
    } else {
      return
    }
    setActive(next)
    activeRef.current = next
    setSearch('')
    setSearchResults([])
    setSearchTouched(false)
    setSearchError('')
    setSearchOpen(false)
    setMobileNavOpen(false)
    setDetailsOpen(false)
    if (searchBoxRef.current) searchBoxRef.current.blur?.()
  }

  const joinActiveChannel = async () => {
    const dest = destRef.current
    if (!dest || dest.kind !== 'channel' || joining) return
    setJoining(true)
    try {
      await api.post(`${dest.url}/join/`)
      toast.success(`You joined #${dest.title || 'the channel'}.`)
      await loadDestinations({ silent: true })
      if (destRef.current?.key === dest.key) {
        setMembersReloadKey((key) => key + 1)
        setNotesReloadKey((key) => key + 1)
      }
    } catch (error) {
      toast.error(errorMessage(error, 'Could not join the channel.'))
    } finally {
      setJoining(false)
    }
  }

  const saveDescription = async () => {
    const dest = destRef.current
    if (!dest || descriptionSaving) return
    const previous = (activeDest?.description || '').trim()
    const value = descriptionDraft.trim()
    if (value === previous) {
      setEditingDescription(false)
      return
    }
    setDescriptionSaving(true)
    try {
      const { data } = await api.patch(`${dest.url}/`, { description: value })
      const updated = unwrap(data) || {}
      const nextDescription = typeof updated.description === 'string' ? updated.description : value
      if (dest.kind === 'channel') {
        setChannels((prev) =>
          prev.map((item) => (sameId(item.id, dest.id) ? { ...item, description: nextDescription } : item)),
        )
      } else {
        setConversations((prev) =>
          prev.map((item) => (sameId(item.id, dest.id) ? { ...item, description: nextDescription } : item)),
        )
      }
      if (destRef.current?.key === dest.key) {
        setEditingDescription(false)
        setDescriptionDraft(nextDescription)
      }
      toast.success('Description updated.')
    } catch (error) {
      toast.error(errorMessage(error, 'Could not update the description.'))
    } finally {
      setDescriptionSaving(false)
    }
  }

  const toggleNotifications = async () => {
    const dest = destRef.current
    const current = activeDest
    if (!dest || !current || notificationsSaving) return
    if (!dest.canPost) {
      toast.info('Join the channel to change notification settings.')
      return
    }
    const previous = current.notifications_enabled !== false
    const next = !previous
    const apply = (value) => {
      if (dest.kind === 'channel') {
        setChannels((prev) =>
          prev.map((item) => (sameId(item.id, dest.id) ? { ...item, notifications_enabled: value } : item)),
        )
      } else {
        setConversations((prev) =>
          prev.map((item) => (sameId(item.id, dest.id) ? { ...item, notifications_enabled: value } : item)),
        )
      }
    }
    setNotificationsSaving(true)
    apply(next)
    try {
      const { data } = await api.patch(`${dest.url}/preferences/`, { notifications_enabled: next })
      const result = unwrap(data) || {}
      apply(typeof result.notifications_enabled === 'boolean' ? result.notifications_enabled : next)
      toast.success(next ? 'Notifications enabled.' : 'Notifications muted.')
    } catch (error) {
      apply(previous)
      toast.error(errorMessage(error, 'Could not update notification settings.'))
    } finally {
      setNotificationsSaving(false)
    }
  }

  const submitNote = async (event) => {
    event.preventDefault()
    const dest = destRef.current
    if (!dest || noteSaving) return
    if (!dest.canPost) {
      toast.info('Join the channel to add notes.')
      return
    }
    const title = noteTitle.trim()
    if (!title) return
    let scheduledFor = null
    if (noteSchedule) {
      const parsed = new Date(noteSchedule)
      if (Number.isNaN(parsed.getTime())) {
        toast.error('Enter a valid reminder date and time.')
        return
      }
      scheduledFor = parsed.toISOString()
    }
    setNoteSaving(true)
    try {
      const { data } = await api.post(`${dest.url}/notes/`, { title, scheduled_for: scheduledFor })
      const created = unwrap(data)
      if (destRef.current?.key !== dest.key) return
      if (created?.id) setNotes((prev) => [...prev, created])
      else setNotesReloadKey((key) => key + 1)
      setNoteTitle('')
      setNoteSchedule('')
      toast.success('Note added.')
    } catch (error) {
      toast.error(errorMessage(error, 'Could not add the note.'))
    } finally {
      setNoteSaving(false)
    }
  }

  const toggleNote = async (note) => {
    const dest = destRef.current
    if (!note || !dest || noteBusyId) return
    if (!dest.canPost) {
      toast.info('Join the channel to update notes.')
      return
    }
    const nextCompleted = !note.completed
    setNoteBusyId(note.id)
    try {
      const { data } = await api.patch(`/v1/notes/${note.id}/`, { completed: nextCompleted })
      const updated = unwrap(data)
      setNotes((prev) =>
        prev.map((item) =>
          sameId(item.id, note.id)
            ? {
                ...item,
                ...(updated && typeof updated === 'object' ? updated : {}),
                completed:
                  updated && typeof updated.completed === 'boolean' ? updated.completed : nextCompleted,
              }
            : item,
        ),
      )
    } catch (error) {
      toast.error(errorMessage(error, 'Could not update the note.'))
    } finally {
      setNoteBusyId(null)
    }
  }

  const deleteNote = async (note) => {
    const dest = destRef.current
    if (!note || !dest || !dest.canPost || noteBusyId) return
    setNoteBusyId(note.id)
    try {
      await api.delete(`/v1/notes/${note.id}/`)
      setNotes((prev) => prev.filter((item) => !sameId(item.id, note.id)))
      toast.success('Note deleted.')
    } catch (error) {
      toast.error(errorMessage(error, 'Could not delete the note.'))
    } finally {
      setNoteBusyId(null)
    }
  }

  const downloadFile = async (item) => {
    if (!item || downloadingId) return
    const key = String(item.id)
    if (item.is_image && mediaBlobs[key]) {
      triggerDownload(mediaBlobs[key], item.filename)
      return
    }
    if (!item.download_url) return
    setDownloadingId(key)
    try {
      const { data } = await api.get(item.download_url, { responseType: 'blob' })
      const url = URL.createObjectURL(data)
      triggerDownload(url, item.filename, true)
    } catch (error) {
      toast.error(errorMessage(error, 'Could not download the file.'))
    } finally {
      setDownloadingId(null)
    }
  }

  const handleMediaClick = (item, index) => {
    if (!item) return
    if (!mediaExpanded && hiddenMediaCount > 0 && index === 5) {
      setMediaExpanded(true)
      return
    }
    if (item.is_image) {
      if (mediaBlobs[String(item.id)]) setLightbox(item)
      return
    }
    downloadFile(item)
  }

  const confirmDeleteChat = async () => {
    const dest = destRef.current
    if (!dest || deleting) return
    setDeleting(true)
    try {
      await api.delete(`${dest.url}/`)
      toast.success(dest.kind === 'channel' ? `#${dest.title || 'Channel'} deleted.` : `${dest.title || 'Group'} deleted.`)
      setDeleteOpen(false)
      await loadDestinations({ silent: true })
    } catch (error) {
      toast.error(errorMessage(error, 'Could not delete this chat.'))
    } finally {
      setDeleting(false)
    }
  }

  const openNewChat = (tab = 'direct') => {
    if (tab === 'group' && !isOrganizationOwner) {
      toast.error('Only the organization owner can create groups.')
      return
    }
    if (!workspaceIdRef.current) {
      toast.error('Create a workspace first.')
      return
    }
    setNewChatTab(tab)
    setNewChatQuery('')
    setNewChatSelected([])
    setNewChatName('')
    setNewChatDescription('')
    setNewChatType('public')
    setNewChatError('')
    setNewChatSaving(false)
    setNewChatOpen(true)
  }

  const closeNewChat = () => {
    if (newChatSaving) return
    setNewChatOpen(false)
  }

  const switchNewChatTab = (tab) => {
    if (newChatSaving || tab === newChatTab) return
    if (tab === 'group' && !isOrganizationOwner) return
    setNewChatTab(tab)
    setNewChatSelected([])
    setNewChatError('')
  }

  const toggleNewChatMember = (id) => {
    setNewChatError('')
    setNewChatSelected((prev) => {
      if (newChatTab === 'direct') return sameId(prev[0], id) ? [] : [id]
      return prev.some((item) => sameId(item, id)) ? prev.filter((item) => !sameId(item, id)) : [...prev, id]
    })
  }

  const submitNewChat = async (event) => {
    event.preventDefault()
    const wsId = workspaceIdRef.current
    if (!wsId || newChatSaving) return
    setNewChatError('')
    if (newChatTab === 'group' && !isOrganizationOwner) {
      setNewChatError('Only the organization owner can create groups.')
      return
    }
    if (newChatTab === 'direct') {
      if (newChatSelected.length !== 1) {
        setNewChatError('Choose a person to message.')
        return
      }
    } else if (newChatTab === 'group') {
      if (!newChatName.trim()) {
        setNewChatError('Enter a name for the group.')
        return
      }
      if (newChatSelected.length < 2) {
        setNewChatError('Choose at least two other members for a group.')
        return
      }
    } else if (newChatTab === 'channel') {
      if (!newChatName.trim()) {
        setNewChatError('Enter a name for the channel.')
        return
      }
    }
    setNewChatSaving(true)
    try {
      let created = null
      let kind = 'conversation'
      if (newChatTab === 'direct') {
        const { data } = await api.post(`/v1/workspaces/${wsId}/conversations/direct/`, {
          user_id: newChatSelected[0],
        })
        created = unwrap(data)
      } else if (newChatTab === 'group') {
        const { data } = await api.post(`/v1/workspaces/${wsId}/conversations/`, {
          name: newChatName.trim(),
          description: newChatDescription.trim(),
          participant_ids: newChatSelected,
        })
        created = unwrap(data)
      } else {
        const { data } = await api.post(`/v1/workspaces/${wsId}/channels/`, {
          name: newChatName.trim(),
          channel_type: newChatType,
          description: newChatDescription.trim(),
        })
        created = unwrap(data)
        kind = 'channel'
      }
      if (!sameId(workspaceIdRef.current, wsId)) return
      setNewChatOpen(false)
      toast.success(
        newChatTab === 'direct' ? 'Direct conversation ready.' : newChatTab === 'group' ? 'Group created.' : 'Channel created.',
      )
      await loadDestinations({ silent: true })
      if (created?.id && sameId(workspaceIdRef.current, wsId)) {
        const next = { kind, id: created.id }
        setActive(next)
        activeRef.current = next
      }
    } catch (error) {
      setNewChatError(errorMessage(error, 'Could not create the conversation. Please try again.'))
    } finally {
      setNewChatSaving(false)
    }
  }

  const openWorkspaceModal = () => {
    setWorkspaceForm({ name: '', slug: '', description: '' })
    setWorkspaceSlugEdited(false)
    setWorkspaceFormError('')
    setWorkspaceModal(true)
  }

  const submitWorkspace = async (event) => {
    event.preventDefault()
    if (workspaceSaving) return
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
    } catch (error) {
      setWorkspaceFormError(
        errorMessage(error, 'Workspace could not be created. Organization permission may be required.'),
      )
    } finally {
      setWorkspaceSaving(false)
    }
  }

  /* ----------------------------- Render helpers ----------------------------- */

  const renderChatItem = (item) => {
    const isActive = item.key === destKey
    return (
      <button
        key={item.key}
        type="button"
        onClick={() => selectChat(item.kind, item.id)}
        aria-current={isActive ? 'true' : undefined}
        className={cls(
          'group flex w-full items-center gap-3 rounded-[13px] px-2.5 py-2.5 text-left transition',
          isActive ? 'bg-[#FFF4EC] dark:bg-orange-500/15' : 'hover:bg-[#F8F8F8] dark:hover:bg-surface-2',
        )}
      >
        <ChatAvatar name={item.avatarName} src={item.avatarSrc} variant={item.avatarKind} size="md" />
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5">
            <span
              className={cls(
                'truncate text-[13.5px]',
                item.unread > 0
                  ? 'font-bold text-[#111111] dark:text-heading'
                  : isActive
                    ? 'font-semibold text-[#1F1F1F] dark:text-heading'
                    : 'font-medium text-[#3F3F3F] dark:text-body',
              )}
            >
              {item.title}
            </span>
            {item.isPinned ? <Pin size={12} className="shrink-0 text-[#F37A24] dark:text-orange-400" aria-label="Pinned" /> : null}
            <span
              className={cls(
                'ml-auto shrink-0 pl-2 text-[10.5px] tabular-nums',
                item.unread > 0 ? 'font-semibold text-[#F37A24] dark:text-orange-400' : 'text-[#A3A3A3] dark:text-muted',
              )}
            >
              {item.lastMessage ? formatListTime(item.lastMessage.created_at) : ''}
            </span>
          </span>
          <span className="mt-0.5 flex items-center gap-2">
            <span
              className={cls(
                'min-w-0 flex-1 truncate text-[12px]',
                item.unread > 0 ? 'font-bold text-[#1F1F1F] dark:text-heading' : 'text-[#9A9A9A] dark:text-muted',
              )}
            >
              {item.preview}
            </span>
            {item.unread > 0 ? (
              <span className="grid h-[18px] min-w-[18px] shrink-0 place-items-center rounded-full bg-[#F37A24] dark:bg-orange-500 px-1 text-[10px] font-bold leading-none text-white">
                {item.unread > 99 ? '99+' : item.unread}
              </span>
            ) : null}
          </span>
        </span>
      </button>
    )
  }

  const renderSidebar = (inDrawer = false) => (
    <div className="flex h-full min-h-0 flex-col bg-white dark:bg-surface text-[#1F1F1F] dark:text-heading">
      {inDrawer ? (
        <div className="flex shrink-0 items-center justify-between border-b border-[#EFEFEF] dark:border-border px-4 py-3.5">
          <span className="text-[14px] font-semibold text-[#1F1F1F] dark:text-heading">Messages</span>
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            className="grid size-8 place-items-center rounded-full text-[#6B6B6B] dark:text-muted transition hover:bg-[#F6F6F6] dark:hover:bg-surface-2"
            aria-label="Close conversations"
          >
            <X size={18} />
          </button>
        </div>
      ) : null}
      <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-5 pt-4">
        {destinationsLoading && !channels.length && !conversations.length ? (
          <SidebarLoading />
        ) : destinationsError && !channels.length && !conversations.length ? (
          <div className="rounded-[14px] border border-[#F5D6D6] dark:border-rose-500/30 bg-[#FEF6F6] dark:bg-rose-500/10 p-3.5 text-[13px] text-[#B23B3B] dark:text-rose-300">
            <p className="font-semibold">Could not load chats</p>
            <p className="mt-1 text-[12px] leading-relaxed opacity-80">{destinationsError}</p>
            <button
              type="button"
              onClick={() => loadDestinations({ silent: false })}
              className="mt-2.5 inline-flex items-center gap-1.5 rounded-[10px] bg-white dark:bg-surface px-2.5 py-1.5 text-[12px] font-semibold text-[#1F1F1F] dark:text-heading shadow-sm ring-1 ring-[#EFEFEF] dark:ring-border transition hover:ring-[#F5C9A8] dark:hover:ring-orange-500/30"
            >
              <RefreshCw size={12} /> Try again
            </button>
          </div>
        ) : (
          <>
            <div>
              <div className="mb-2 flex items-center justify-between px-2">
                <h2 className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#A3A3A3] dark:text-muted">Group</h2>
                {isOrganizationOwner ? (
                  <button
                    type="button"
                    onClick={() => openNewChat('group')}
                    className="grid size-6 place-items-center rounded-full text-[#A3A3A3] dark:text-muted transition hover:bg-[#FFF4EC] dark:hover:bg-orange-500/15 hover:text-[#F37A24] dark:hover:text-orange-400"
                    aria-label="New group"
                  >
                    <Plus size={15} />
                  </button>
                ) : null}
              </div>
              {groupChats.length ? (
                <div className="space-y-0.5">{groupChats.map(renderChatItem)}</div>
              ) : (
                <p className="px-2.5 py-1 text-[12px] text-[#A3A3A3] dark:text-muted">No group chats yet.</p>
              )}
            </div>
            <div className="mt-6">
              <div className="mb-2 flex items-center justify-between px-2">
                <h2 className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#A3A3A3] dark:text-muted">All Messages</h2>
                <button
                  type="button"
                  onClick={() => openNewChat('direct')}
                  className="grid size-6 place-items-center rounded-full text-[#A3A3A3] dark:text-muted transition hover:bg-[#FFF4EC] dark:hover:bg-orange-500/15 hover:text-[#F37A24] dark:hover:text-orange-400"
                  aria-label="New direct message"
                >
                  <Plus size={15} />
                </button>
              </div>
              {directChats.length ? (
                <div className="space-y-0.5">{directChats.map(renderChatItem)}</div>
              ) : (
                <p className="px-2.5 py-1 text-[12px] text-[#A3A3A3] dark:text-muted">No direct messages yet.</p>
              )}
            </div>
          </>
        )}
      </div>
      {workspaces.length > 1 ? (
        <div className="shrink-0 border-t border-[#EFEFEF] dark:border-border px-3 py-3">
          <label
            htmlFor="collab-workspace-select"
            className="mb-1.5 block px-1 text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#A3A3A3] dark:text-muted"
          >
            Workspace
          </label>
          <div className="relative">
            <select
              id="collab-workspace-select"
              value={workspaceId || ''}
              onChange={(event) => handleWorkspaceChange(event.target.value)}
              className="h-10 w-full appearance-none rounded-[12px] border border-[#EFEFEF] dark:border-border bg-[#F8F8F8] dark:bg-surface-2 px-3 pr-8 text-[13px] font-medium text-[#1F1F1F] dark:text-heading outline-none transition focus:border-[#F37A24] dark:focus:border-orange-400"
            >
              {workspaces.map((ws) => (
                <option key={ws.id} value={ws.id}>
                  {ws.name}
                </option>
              ))}
            </select>
            <ChevronDown
              size={15}
              className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[#9A9A9A] dark:text-muted"
            />
          </div>
        </div>
      ) : null}
    </div>
  )

  const renderTopbar = () => {
    const query = search.trim()
    const showSearchPanel = searchOpen && query.length >= 2
    return (
      <header className="relative z-30 flex h-[68px] shrink-0 items-center gap-2 border-b border-[#EFEFEF] dark:border-border bg-white dark:bg-surface px-3 sm:gap-3 sm:px-5">
        <button
          type="button"
          onClick={() => setMobileNavOpen(true)}
          className="grid size-10 shrink-0 place-items-center rounded-full text-[#5C5C5C] dark:text-body transition hover:bg-[#F6F6F6] dark:hover:bg-surface-2 md:hidden"
          aria-label="Open conversations"
        >
          <Menu size={20} />
        </button>

        <div ref={searchBoxRef} className="relative min-w-0 flex-1 sm:max-w-[400px]">
          <div className="flex h-11 items-center gap-2.5 rounded-[14px] border border-[#EFEFEF] dark:border-border bg-[#F8F8F8] dark:bg-surface-2 px-3.5 transition focus-within:border-[#F37A24] dark:focus-within:border-orange-400 focus-within:bg-white dark:focus-within:bg-surface">
            <Search size={17} className="shrink-0 text-[#9A9A9A] dark:text-muted" />
            <input
              value={search}
              onChange={(event) => {
                setSearch(event.target.value)
                setSearchOpen(true)
              }}
              onFocus={() => setSearchOpen(true)}
              placeholder="Search messages…"
              disabled={!workspaceId}
              aria-label="Search messages"
              autoComplete="off"
              className="h-full min-w-0 flex-1 bg-transparent text-[14px] text-[#1F1F1F] dark:text-heading outline-none placeholder:text-[#A3A3A3] dark:placeholder:text-muted disabled:cursor-not-allowed"
            />
            {search ? (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="grid size-5 shrink-0 place-items-center rounded-full text-[#9A9A9A] dark:text-muted transition hover:bg-[#EFEFEF] dark:hover:bg-surface-2 hover:text-[#5C5C5C] dark:hover:text-body"
                aria-label="Clear search"
              >
                <X size={13} />
              </button>
            ) : null}
          </div>
          {showSearchPanel ? (
            <div className="absolute left-0 right-0 top-[50px] z-40 overflow-hidden rounded-[16px] border border-[#EFEFEF] dark:border-border bg-white dark:bg-surface shadow-[0_18px_40px_rgba(16,24,40,0.12)]">
              <div className="max-h-[360px] overflow-y-auto p-1.5">
                {searching && !searchResults.length ? (
                  <div className="flex items-center gap-2 px-3 py-4 text-[13px] text-[#8A8A8A] dark:text-muted">
                    <Loader2 size={15} className="animate-spin" /> Searching…
                  </div>
                ) : searchError ? (
                  <div className="px-3 py-4 text-[13px] text-[#D64545] dark:text-rose-400">{searchError}</div>
                ) : searchResults.length ? (
                  searchResults.map((item) => {
                    const target = item.channel_id
                      ? allChats.find((chat) => chat.kind === 'channel' && sameId(chat.id, item.channel_id))
                      : allChats.find((chat) => chat.kind === 'conversation' && sameId(chat.id, item.conversation_id))
                    const targetName = target?.title || item.channel_name || 'Chat'
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => openSearchResult(item)}
                        className="flex w-full items-start gap-3 rounded-[12px] px-2.5 py-2.5 text-left transition hover:bg-[#F8F8F8] dark:hover:bg-surface-2"
                      >
                        <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-[10px] bg-[#FFF4EC] dark:bg-orange-500/15 text-[#F37A24] dark:text-orange-400">
                          {item.channel_id ? <Hash size={15} /> : <MessageCircle size={15} />}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center justify-between gap-2">
                            <span className="truncate text-[12.5px] font-semibold text-[#1F1F1F] dark:text-heading">
                              {item.channel_id ? `#${targetName}` : targetName}
                            </span>
                            <span className="shrink-0 text-[11px] text-[#A3A3A3] dark:text-muted">
                              {formatRelative(item.created_at, '')}
                            </span>
                          </span>
                          <span className="mt-0.5 line-clamp-2 block text-[12.5px] leading-snug text-[#6B6B6B] dark:text-muted">
                            {item.content}
                          </span>
                          <span className="mt-0.5 block text-[11px] text-[#A3A3A3] dark:text-muted">{item.sender}</span>
                        </span>
                      </button>
                    )
                  })
                ) : searchTouched ? (
                  <div className="px-3 py-4 text-[13px] text-[#8A8A8A] dark:text-muted">No messages match “{query}”.</div>
                ) : (
                  <div className="flex items-center gap-2 px-3 py-4 text-[13px] text-[#8A8A8A] dark:text-muted">
                    <Loader2 size={15} className="animate-spin" /> Searching…
                  </div>
                )}
              </div>
            </div>
          ) : null}
        </div>

        <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-2">
          <div ref={langRef} className="relative">
            <button
              type="button"
              onClick={() => {
                setLangOpen((value) => !value)
                setBellOpen(false)
              }}
              className="grid size-10 place-items-center rounded-full text-[#5C5C5C] dark:text-body transition hover:bg-[#F6F6F6] dark:hover:bg-surface-2"
              aria-label="Language"
              aria-expanded={langOpen}
            >
              <Globe size={19} />
            </button>
            {langOpen ? (
              <div className="absolute right-0 top-[46px] z-40 w-[190px] rounded-[14px] border border-[#EFEFEF] dark:border-border bg-white dark:bg-surface p-1.5 shadow-[0_18px_40px_rgba(16,24,40,0.12)]">
                <p className="px-2.5 pb-1 pt-2 text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#A3A3A3] dark:text-muted">
                  Language
                </p>
                <button
                  type="button"
                  onClick={() => setLangOpen(false)}
                  className="flex w-full items-center justify-between rounded-[10px] bg-[#FFF4EC] dark:bg-orange-500/15 px-2.5 py-2 text-left text-[13px] font-semibold text-[#1F1F1F] dark:text-heading"
                >
                  <span>English (US)</span>
                  <Check size={15} className="text-[#F37A24] dark:text-orange-400" />
                </button>
              </div>
            ) : null}
          </div>

          <div ref={bellRef} className="relative">
            <button
              type="button"
              onClick={() => {
                setBellOpen((value) => !value)
                setLangOpen(false)
              }}
              className="relative grid size-10 place-items-center rounded-full text-[#5C5C5C] dark:text-body transition hover:bg-[#F6F6F6] dark:hover:bg-surface-2"
              aria-label={`Notifications${totalUnread ? `, ${totalUnread} unread` : ''}`}
              aria-expanded={bellOpen}
            >
              <Bell size={19} />
              {totalUnread > 0 ? (
                <span className="absolute right-1 top-1 grid h-4 min-w-[16px] place-items-center rounded-full bg-[#F37A24] dark:bg-orange-500 px-1 text-[9.5px] font-bold leading-none text-white ring-2 ring-white">
                  {totalUnread > 99 ? '99+' : totalUnread}
                </span>
              ) : null}
            </button>
            {bellOpen ? (
              <div className="absolute right-0 top-[46px] z-40 w-[300px] max-w-[86vw] overflow-hidden rounded-[16px] border border-[#EFEFEF] dark:border-border bg-white dark:bg-surface shadow-[0_18px_40px_rgba(16,24,40,0.12)]">
                <div className="flex items-center justify-between border-b border-[#F2F2F2] dark:border-border px-4 py-3">
                  <p className="text-[13.5px] font-semibold text-[#1F1F1F] dark:text-heading">Notifications</p>
                  {totalUnread > 0 ? (
                    <span className="rounded-full bg-[#FFF4EC] dark:bg-orange-500/15 px-2 py-0.5 text-[10.5px] font-bold text-[#F37A24] dark:text-orange-400">
                      {totalUnread} unread
                    </span>
                  ) : null}
                </div>
                {unreadChats.length ? (
                  <div className="max-h-[320px] overflow-y-auto p-1.5">
                    {unreadChats.slice(0, 8).map((item) => (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => {
                          setBellOpen(false)
                          selectChat(item.kind, item.id)
                        }}
                        className="flex w-full items-center gap-3 rounded-[12px] px-2.5 py-2.5 text-left transition hover:bg-[#F8F8F8] dark:hover:bg-surface-2"
                      >
                        <ChatAvatar name={item.avatarName} src={item.avatarSrc} variant={item.avatarKind} size="sm" />
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center justify-between gap-2">
                            <span className="truncate text-[12.5px] font-semibold text-[#1F1F1F] dark:text-heading">{item.title}</span>
                            <span className="shrink-0 text-[10.5px] text-[#A3A3A3] dark:text-muted">
                              {item.lastMessage ? formatListTime(item.lastMessage.created_at) : ''}
                            </span>
                          </span>
                          <span className="mt-0.5 block truncate text-[11.5px] text-[#8A8A8A] dark:text-muted">{item.preview}</span>
                        </span>
                        <span className="grid h-[18px] min-w-[18px] shrink-0 place-items-center rounded-full bg-[#F37A24] dark:bg-orange-500 px-1 text-[10px] font-bold leading-none text-white">
                          {item.unread > 99 ? '99+' : item.unread}
                        </span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-1.5 px-5 py-8 text-center">
                    <span className="grid size-10 place-items-center rounded-full bg-[#EEF8F0] dark:bg-emerald-500/10 text-[#319F43] dark:text-emerald-400">
                      <Check size={18} />
                    </span>
                    <p className="text-[13px] font-semibold text-[#1F1F1F] dark:text-heading">You’re all caught up</p>
                    <p className="text-[12px] text-[#9A9A9A] dark:text-muted">New unread messages will show up here.</p>
                  </div>
                )}
              </div>
            ) : null}
          </div>

          <button
            type="button"
            onClick={() => openNewChat('direct')}
            disabled={!workspaceId}
            className="ml-1 inline-flex h-10 items-center gap-1.5 rounded-[13px] bg-[#F37A24] dark:bg-orange-500 px-3 text-[13.5px] font-semibold text-white shadow-[0_6px_14px_rgba(243,122,36,0.28)] transition hover:bg-[#E06A16] dark:hover:bg-orange-600 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 sm:gap-2 sm:px-4"
          >
            <Plus size={17} strokeWidth={2.6} />
            <span className="hidden sm:inline">New Chat</span>
          </button>
        </div>
      </header>
    )
  }

  const renderDetails = ({ showClose = false } = {}) => {
    if (!activeDest) return null
    const avatarVariant = activeItem?.avatarKind || (activeChannel ? 'channel' : isDirectActive ? 'direct' : 'group')
    const openNotes = sortedNotes.filter((note) => !note.completed).length
    return (
      <div className="flex flex-col text-[#1F1F1F] dark:text-heading">
        <div className="flex items-start gap-3 px-5 pb-4 pt-5">
          <ChatAvatar
            name={activeItem?.avatarName || activeTitle}
            src={activeItem?.avatarSrc}
            variant={avatarVariant}
            size="lg"
          />
          <div className="min-w-0 flex-1 pt-0.5">
            <h2 className="truncate text-[16px] font-semibold leading-tight text-[#1F1F1F] dark:text-heading">{activeTitle}</h2>
            <p className="mt-1 text-[12px] text-[#8A8A8A] dark:text-muted">{destSubtitle}</p>
          </div>
          {showClose ? (
            <button
              type="button"
              onClick={() => setDetailsOpen(false)}
              aria-label="Close details"
              className="-mr-1 -mt-1 grid size-8 shrink-0 place-items-center rounded-full text-[#6B6B6B] dark:text-muted transition hover:bg-[#F6F6F6] dark:hover:bg-surface-2"
            >
              <X size={17} />
            </button>
          ) : null}
        </div>

        {showDescription ? (
          <div className="border-t border-[#F2F2F2] dark:border-border px-5 py-4">
            <DetailsTitle
              action={
                canEditDescription && !editingDescription ? (
                  <button
                    type="button"
                    onClick={() => {
                      setDescriptionDraft(activeDest.description || '')
                      setEditingDescription(true)
                    }}
                    className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11.5px] font-semibold text-[#F37A24] dark:text-orange-400 transition hover:bg-[#FFF4EC] dark:hover:bg-orange-500/15"
                    aria-label="Edit description"
                  >
                    <Pencil size={12} /> Edit
                  </button>
                ) : null
              }
            >
              Description
            </DetailsTitle>
            {editingDescription ? (
              <div>
                <textarea
                  value={descriptionDraft}
                  onChange={(event) => setDescriptionDraft(event.target.value)}
                  rows={3}
                  maxLength={1000}
                  placeholder="Add a short description…"
                  aria-label="Chat description"
                  autoFocus
                  className="w-full resize-none rounded-[12px] border border-[#EAEAEA] dark:border-border bg-[#F8F8F8] dark:bg-surface-2 px-3 py-2.5 text-[13px] leading-relaxed text-[#1F1F1F] dark:text-heading outline-none transition placeholder:text-[#A3A3A3] dark:placeholder:text-muted focus:border-[#F37A24] dark:focus:border-orange-400 focus:bg-white dark:focus:bg-surface"
                />
                <div className="mt-2 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingDescription(false)
                      setDescriptionDraft(activeDest.description || '')
                    }}
                    disabled={descriptionSaving}
                    className="rounded-[10px] px-3 py-1.5 text-[12.5px] font-semibold text-[#6B6B6B] dark:text-muted transition hover:bg-[#F6F6F6] dark:hover:bg-surface-2 disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={saveDescription}
                    disabled={descriptionSaving}
                    className="inline-flex items-center gap-1.5 rounded-[10px] bg-[#F37A24] dark:bg-orange-500 px-3 py-1.5 text-[12.5px] font-semibold text-white transition hover:bg-[#E06A16] dark:hover:bg-orange-600 disabled:opacity-60"
                  >
                    {descriptionSaving ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} />} Save
                  </button>
                </div>
              </div>
            ) : (
              <p
                className={cls(
                  'whitespace-pre-wrap break-words text-[13px] leading-relaxed',
                  activeDest.description ? 'text-[#5F5F5F] dark:text-body' : 'italic text-[#A3A3A3] dark:text-muted',
                )}
              >
                {activeDest.description || (activeChannel ? 'No description for this channel yet.' : 'No description for this group yet.')}
              </p>
            )}
          </div>
        ) : null}

        <div className="border-t border-[#F2F2F2] dark:border-border px-5 py-4">
          <DetailsTitle
            action={
              !notesLoading && !notesError && sortedNotes.length ? (
                <span className="rounded-full bg-[#F4F4F4] dark:bg-surface-2 px-2 py-0.5 text-[10.5px] font-semibold text-[#7A7A7A] dark:text-muted">
                  {openNotes}/{sortedNotes.length} open
                </span>
              ) : null
            }
          >
            Notes
          </DetailsTitle>
          {destCanPost ? (
            <form
              onSubmit={submitNote}
              className="mb-3 rounded-[13px] border border-[#EAEAEA] dark:border-border bg-[#F8F8F8] dark:bg-surface-2 p-2 transition focus-within:border-[#F37A24] dark:focus-within:border-orange-400 focus-within:bg-white dark:focus-within:bg-surface"
            >
              <div className="flex items-center gap-2">
                <input
                  value={noteTitle}
                  onChange={(event) => setNoteTitle(event.target.value)}
                  maxLength={255}
                  placeholder="Add a note…"
                  aria-label="Note title"
                  className="h-8 min-w-0 flex-1 bg-transparent px-1.5 text-[13px] text-[#1F1F1F] dark:text-heading outline-none placeholder:text-[#A3A3A3] dark:placeholder:text-muted"
                />
                <button
                  type="submit"
                  disabled={noteSaving || !noteTitle.trim()}
                  className="grid size-8 shrink-0 place-items-center rounded-[10px] bg-[#F37A24] dark:bg-orange-500 text-white transition hover:bg-[#E06A16] dark:hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-40"
                  aria-label="Add note"
                >
                  {noteSaving ? <Loader2 size={15} className="animate-spin" /> : <Plus size={16} strokeWidth={2.6} />}
                </button>
              </div>
              <div className="mt-1.5 flex items-center gap-2 border-t border-[#ECECEC] dark:border-border px-1 pt-2">
                <CalendarDays size={13} className="shrink-0 text-[#9A9A9A] dark:text-muted" />
                <input
                  type="datetime-local"
                  value={noteSchedule}
                  onChange={(event) => setNoteSchedule(event.target.value)}
                  aria-label="Reminder date and time (optional)"
                  className="min-w-0 flex-1 bg-transparent text-[11.5px] text-[#6B6B6B] dark:text-muted outline-none [color-scheme:light]"
                />
                {noteSchedule ? (
                  <button
                    type="button"
                    onClick={() => setNoteSchedule('')}
                    className="shrink-0 text-[11px] font-semibold text-[#F37A24] dark:text-orange-400 hover:underline"
                  >
                    Clear
                  </button>
                ) : (
                  <span className="shrink-0 text-[10.5px] text-[#A3A3A3] dark:text-muted">Optional reminder</span>
                )}
              </div>
            </form>
          ) : (
            <p className="mb-3 rounded-[12px] bg-[#FFF8F3] dark:bg-orange-500/10 px-3 py-2 text-[12px] text-[#A5622F] dark:text-amber-200">
              Join this channel to add and manage notes.
            </p>
          )}

          {notesLoading ? (
            <InlineChatLoader label="Loading notes…" className="rounded-[12px] bg-[#FAFAFA] dark:bg-surface-2 py-5" />
          ) : notesError ? (
            <div className="rounded-[12px] bg-[#FEF6F6] dark:bg-rose-500/10 px-3 py-2.5 text-[12px] text-[#B23B3B] dark:text-rose-300">
              <p>{notesError}</p>
              <button
                type="button"
                onClick={() => setNotesReloadKey((key) => key + 1)}
                className="mt-1.5 font-semibold underline"
              >
                Try again
              </button>
            </div>
          ) : sortedNotes.length === 0 ? (
            <p className="rounded-[12px] border border-dashed border-[#E5E5E5] dark:border-border px-3 py-3 text-center text-[12px] text-[#A3A3A3] dark:text-muted">
              No notes yet. Add one to keep track of follow-ups.
            </p>
          ) : (
            <ul className="space-y-2">
              {sortedNotes.map((note) => {
                const busy = sameId(noteBusyId, note.id)
                return (
                  <li
                    key={note.id}
                    className={cls(
                      'flex items-start gap-2.5 rounded-[12px] border px-3 py-2.5 transition',
                      note.completed ? 'border-[#F0F0F0] dark:border-border bg-[#FAFAFA] dark:bg-surface-2' : 'border-[#EFEFEF] dark:border-border bg-white dark:bg-surface',
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => toggleNote(note)}
                      disabled={!destCanPost || busy}
                      aria-label={note.completed ? `Mark “${note.title}” as not done` : `Mark “${note.title}” as done`}
                      aria-pressed={Boolean(note.completed)}
                      className={cls(
                        'mt-0.5 grid size-[18px] shrink-0 place-items-center rounded-[6px] border transition disabled:cursor-not-allowed disabled:opacity-50',
                        note.completed
                          ? 'border-[#319F43] dark:border-emerald-500/50 bg-[#319F43] dark:bg-emerald-600 text-white'
                          : 'border-[#D9D9D9] dark:border-border bg-white dark:bg-surface text-transparent hover:border-[#F37A24] dark:hover:border-orange-400',
                      )}
                    >
                      {busy ? (
                        <Loader2
                          size={11}
                          className={cls('animate-spin', note.completed ? 'text-white' : 'text-[#F37A24] dark:text-orange-400')}
                        />
                      ) : (
                        <Check size={12} strokeWidth={3} />
                      )}
                    </button>
                    <div className="min-w-0 flex-1">
                      <p
                        className={cls(
                          'break-words text-[13px] leading-snug',
                          note.completed ? 'text-[#A3A3A3] dark:text-muted line-through' : 'font-medium text-[#1F1F1F] dark:text-heading',
                        )}
                      >
                        {note.title}
                      </p>
                      {note.scheduled_for ? (
                        <p className="mt-1 flex items-center gap-1 text-[11px] font-medium text-[#F37A24] dark:text-orange-400">
                          <Clock size={11} />
                          {formatNoteSchedule(note.scheduled_for)}
                        </p>
                      ) : null}
                    </div>
                    {destCanPost ? (
                      <button
                        type="button"
                        onClick={() => deleteNote(note)}
                        disabled={busy}
                        aria-label={`Delete note “${note.title}”`}
                        className="grid size-7 shrink-0 place-items-center rounded-full text-[#B5B5B5] dark:text-slate-500 transition hover:bg-[#FEF2F2] dark:hover:bg-rose-500/10 hover:text-[#D64545] dark:hover:text-rose-400 disabled:opacity-40"
                      >
                        <Trash2 size={13} />
                      </button>
                    ) : null}
                  </li>
                )
              })}
            </ul>
          )}
        </div>

        <div className="border-t border-[#F2F2F2] dark:border-border px-5 py-4">
          <div className="mb-3 flex items-center gap-5 border-b border-[#F0F0F0] dark:border-border">
            {[
              { key: 'media', label: 'Media', count: mediaItems.length },
              { key: 'links', label: 'Links', count: linkItems.length },
            ].map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setDetailTab(tab.key)}
                aria-pressed={detailTab === tab.key}
                className={cls(
                  '-mb-px inline-flex items-center gap-1.5 border-b-2 pb-2 text-[13px] font-semibold transition',
                  detailTab === tab.key
                    ? 'border-[#F37A24] dark:border-orange-400 text-[#F37A24] dark:text-orange-400'
                    : 'border-transparent text-[#9A9A9A] dark:text-muted hover:text-[#5F5F5F] dark:hover:text-body',
                )}
              >
                {tab.label}
                {tab.count > 0 ? (
                  <span
                    className={cls(
                      'rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none',
                      detailTab === tab.key ? 'bg-[#FFF4EC] dark:bg-orange-500/15 text-[#F37A24] dark:text-orange-400' : 'bg-[#F4F4F4] dark:bg-surface-2 text-[#8A8A8A] dark:text-muted',
                    )}
                  >
                    {tab.count}
                  </span>
                ) : null}
              </button>
            ))}
          </div>

          {shareablesLoading ? (
            <InlineChatLoader label="Loading shared files…" className="rounded-[12px] bg-[#FAFAFA] dark:bg-surface-2 py-8" />
          ) : shareablesError ? (
            <div className="rounded-[12px] bg-[#FEF6F6] dark:bg-rose-500/10 px-3 py-2.5 text-[12px] text-[#B23B3B] dark:text-rose-300">
              <p>{shareablesError}</p>
              <button
                type="button"
                onClick={() => setShareablesReloadKey((key) => key + 1)}
                className="mt-1.5 font-semibold underline"
              >
                Try again
              </button>
            </div>
          ) : detailTab === 'media' ? (
            mediaItems.length === 0 ? (
              <div className="flex flex-col items-center gap-1.5 rounded-[12px] border border-dashed border-[#E5E5E5] dark:border-border px-3 py-6 text-center">
                <ImageIcon size={20} className="text-[#C4C4C4] dark:text-slate-500" />
                <p className="text-[12px] text-[#A3A3A3] dark:text-muted">No media shared yet.</p>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-3 gap-2">
                  {visibleMedia.map((item, index) => {
                    const key = String(item.id)
                    const blobUrl = mediaBlobs[key]
                    const overflow = !mediaExpanded && hiddenMediaCount > 0 && index === 5
                    const downloading = sameId(downloadingId, key)
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => handleMediaClick(item, index)}
                        title={item.filename}
                        aria-label={
                          overflow
                            ? `Show all media (${mediaItems.length})`
                            : item.is_image
                              ? `Preview ${item.filename}`
                              : `Download ${item.filename}`
                        }
                        className="group relative aspect-square overflow-hidden rounded-[10px] border border-[#EFEFEF] dark:border-border bg-[#F5F5F5] dark:bg-surface-2 text-left transition hover:border-[#F5C9A8] dark:hover:border-orange-500/30"
                      >
                        {item.is_image ? (
                          blobUrl ? (
                            <img
                              src={blobUrl}
                              alt={item.filename || 'Shared image'}
                              className="h-full w-full object-cover transition duration-200 group-hover:scale-[1.04]"
                              loading="lazy"
                            />
                          ) : (
                            <span className="grid h-full w-full place-items-center text-[#C0C0C0] dark:text-slate-500">
                              <ImageIcon size={20} />
                            </span>
                          )
                        ) : (
                          <span className="flex h-full w-full flex-col items-center justify-center gap-1.5 px-2 text-center">
                            <FileText size={20} className="text-[#F37A24] dark:text-orange-400" />
                            <span className="w-full truncate text-[10px] font-bold uppercase tracking-wide text-[#7A7A7A] dark:text-muted">
                              {item.extension || 'file'}
                            </span>
                          </span>
                        )}
                        {overflow ? (
                          <span className="absolute inset-0 grid place-items-center bg-black/55 text-[16px] font-bold text-white">
                            +{hiddenMediaCount}
                          </span>
                        ) : null}
                        {downloading ? (
                          <span className="absolute inset-0 grid place-items-center bg-white/70 dark:bg-slate-900/70 text-[#F37A24] dark:text-orange-400">
                            <Loader2 size={18} className="animate-spin" />
                          </span>
                        ) : null}
                        {!item.is_image && !overflow && !downloading ? (
                          <span className="absolute bottom-1 right-1 grid size-5 place-items-center rounded-full bg-white/90 dark:bg-slate-900/90 text-[#5F5F5F] dark:text-body shadow-sm">
                            <Download size={11} />
                          </span>
                        ) : null}
                      </button>
                    )
                  })}
                </div>
                {mediaExpanded && mediaItems.length > 24 ? (
                  <p className="mt-2 text-center text-[11px] text-[#A3A3A3] dark:text-muted">Showing the 24 most recent files.</p>
                ) : null}
              </>
            )
          ) : linkItems.length === 0 ? (
            <div className="flex flex-col items-center gap-1.5 rounded-[12px] border border-dashed border-[#E5E5E5] dark:border-border px-3 py-6 text-center">
              <Link2 size={20} className="text-[#C4C4C4] dark:text-slate-500" />
              <p className="text-[12px] text-[#A3A3A3] dark:text-muted">No links shared yet.</p>
            </div>
          ) : (
            <ul className="space-y-2">
              {linkItems.map((link) => {
                const host = linkHost(link.url)
                return (
                  <li key={`${link.url}-${link.message_id}`}>
                    <a
                      href={link.url}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="group flex items-start gap-2.5 rounded-[12px] border border-[#EFEFEF] dark:border-border bg-white dark:bg-surface px-3 py-2.5 transition hover:border-[#F5C9A8] dark:hover:border-orange-500/30 hover:bg-[#FFFBF8] dark:hover:bg-orange-500/10"
                    >
                      <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-[10px] bg-[#FFF4EC] dark:bg-orange-500/15 text-[#F37A24] dark:text-orange-400">
                        <Link2 size={15} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-1 text-[12.5px] font-semibold text-[#1F1F1F] dark:text-heading">
                          <span className="truncate">{host || link.url}</span>
                          <ExternalLink
                            size={12}
                            className="shrink-0 text-[#B5B5B5] dark:text-slate-500 transition group-hover:text-[#F37A24] dark:group-hover:text-orange-400"
                          />
                        </span>
                        <span className="mt-0.5 block truncate text-[11.5px] text-[#8A8A8A] dark:text-muted">{link.url}</span>
                        <span className="mt-1 block text-[11px] text-[#A3A3A3] dark:text-muted">
                          {link.sender_name || 'Member'} · {formatListTime(link.created_at)}
                        </span>
                      </span>
                    </a>
                  </li>
                )
              })}
            </ul>
          )}
        </div>

        <div className="border-t border-[#F2F2F2] dark:border-border px-5 py-4">
          <DetailsTitle
            action={
              <span className="rounded-full bg-[#F4F4F4] dark:bg-surface-2 px-2 py-0.5 text-[10.5px] font-semibold text-[#7A7A7A] dark:text-muted">
                {activeMemberCount}
              </span>
            }
          >
            Members
          </DetailsTitle>
          {membersLoading && !members.length ? (
            <InlineChatLoader label="Loading members…" className="py-5" />
          ) : membersError && !members.length ? (
            <div className="rounded-[12px] bg-[#FEF6F6] dark:bg-rose-500/10 px-3 py-2.5 text-[12px] text-[#B23B3B] dark:text-rose-300">
              <p>{membersError}</p>
              <button
                type="button"
                onClick={() => setMembersReloadKey((key) => key + 1)}
                className="mt-1.5 font-semibold underline"
              >
                Try again
              </button>
            </div>
          ) : members.length === 0 ? (
            <p className="text-[12px] text-[#A3A3A3] dark:text-muted">No members to show.</p>
          ) : (
            <ul className="space-y-2.5">
              {members.map((member) => {
                const memberId = memberUserId(member)
                const isSelf = sameId(memberId, userId)
                const roleLabel = activeChannel
                  ? member.role === 'moderator'
                    ? 'Moderator'
                    : ''
                  : !isDirectActive && member.role === 'admin'
                    ? 'Admin'
                    : ''
                return (
                  <li key={member.id || memberId} className="flex items-center gap-2.5">
                    <ChatAvatar name={member.name} src={member.avatar} variant="direct" size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-medium text-[#1F1F1F] dark:text-heading">
                        {member.name || 'Member'}
                        {isSelf ? <span className="ml-1.5 text-[11px] font-normal text-[#A3A3A3] dark:text-muted">(You)</span> : null}
                      </p>
                      {member.email ? (
                        <p className="truncate text-[11px] text-[#A3A3A3] dark:text-muted">{member.email}</p>
                      ) : null}
                    </div>
                    {roleLabel ? (
                      <span className="shrink-0 rounded-full bg-[#FFF4EC] dark:bg-orange-500/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#F37A24] dark:text-orange-400">
                        {roleLabel}
                      </span>
                    ) : null}
                  </li>
                )
              })}
            </ul>
          )}
        </div>

        <div className="border-t border-[#F2F2F2] dark:border-border px-5 py-4">
          <div className="flex items-center gap-3 rounded-[13px] bg-[#F8F8F8] dark:bg-surface-2 px-3.5 py-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-white dark:bg-surface text-[#F37A24] dark:text-orange-400 shadow-sm">
              {notificationsOn ? <Bell size={16} /> : <BellOff size={16} />}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-semibold text-[#1F1F1F] dark:text-heading">Notifications</p>
              <p className="mt-0.5 text-[11.5px] leading-snug text-[#8A8A8A] dark:text-muted">
                {!destCanPost
                  ? 'Join the channel to change this setting.'
                  : notificationsOn
                    ? 'You’ll be notified about new messages.'
                    : 'This chat is muted.'}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={notificationsOn}
              aria-label="Toggle notifications"
              disabled={!destCanPost || notificationsSaving}
              onClick={toggleNotifications}
              className={cls(
                'relative h-6 w-11 shrink-0 rounded-full transition disabled:cursor-not-allowed disabled:opacity-50',
                notificationsOn ? 'bg-[#F37A24] dark:bg-orange-500' : 'bg-[#D9D9D9] dark:bg-slate-600',
              )}
            >
              <span
                className={cls(
                  'absolute top-0.5 grid size-5 place-items-center rounded-full bg-white dark:bg-surface text-[#F37A24] dark:text-orange-400 shadow-sm transition-all',
                  notificationsOn ? 'left-[22px]' : 'left-0.5',
                )}
              >
                {notificationsSaving ? <Loader2 size={11} className="animate-spin" /> : null}
              </span>
            </button>
          </div>
        </div>

        {canDeleteActive ? (
          <div className="border-t border-[#F2F2F2] dark:border-border px-5 py-4">
            <button
              type="button"
              onClick={() => setDeleteOpen(true)}
              className="flex w-full items-center justify-center gap-2 rounded-[12px] border border-[#F5C2C0] dark:border-rose-500/40 bg-white dark:bg-surface py-2.5 text-[13px] font-semibold text-[#D64545] dark:text-rose-400 transition hover:bg-[#FEF2F2] dark:hover:bg-rose-500/10"
            >
              <Trash2 size={15} />
              {activeChannel ? 'Delete Channel' : 'Delete Group'}
            </button>
          </div>
        ) : activeChannel && canManageChannel && isDefaultChannel ? (
          <div className="border-t border-[#F2F2F2] dark:border-border px-5 py-4">
            <p className="rounded-[12px] bg-[#F8F8F8] dark:bg-surface-2 px-3 py-2.5 text-center text-[11.5px] text-[#9A9A9A] dark:text-muted">
              The workspace default channel can’t be deleted.
            </p>
          </div>
        ) : null}
      </div>
    )
  }

  const renderCenter = () => {
    if (!activeDest) {
      return (
        <section className="flex min-h-0 min-w-0 flex-1 flex-col bg-[#F8F8F8] dark:bg-surface-2">
          <div className="flex min-h-0 flex-1 items-center justify-center p-6">
            {destinationsLoading ? (
              <div className="flex flex-col items-center gap-3 text-center">
                <Loader2 size={24} className="animate-spin text-[#F37A24] dark:text-orange-400" />
                <p className="text-[13px] text-[#8A8A8A] dark:text-muted">Loading conversations…</p>
              </div>
            ) : (
              <div className="flex max-w-[360px] flex-col items-center text-center">
                <span className="grid size-16 place-items-center rounded-[20px] bg-white dark:bg-surface text-[#F37A24] dark:text-orange-400 shadow-[0_10px_28px_rgba(16,24,40,0.06)] ring-1 ring-[#EFEFEF] dark:ring-border">
                  <MessagesSquare size={28} />
                </span>
                <h2 className="mt-4 text-[17px] font-semibold text-[#1F1F1F] dark:text-heading">
                  {destinationsError
                    ? 'Couldn’t load conversations'
                    : channels.length || conversations.length
                      ? 'Pick a conversation'
                      : 'No conversations yet'}
                </h2>
                <p className="mt-1.5 text-[13px] leading-relaxed text-[#7A7A7A] dark:text-muted">
                  {destinationsError ||
                    'Choose a chat from the sidebar or start a new one with your team.'}
                </p>
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                  {destinationsError ? (
                    <button
                      type="button"
                      onClick={() => loadDestinations({ silent: false })}
                      className="inline-flex h-10 items-center gap-2 rounded-[12px] border border-[#EFEFEF] dark:border-border bg-white dark:bg-surface px-4 text-[13px] font-semibold text-[#3F3F3F] dark:text-body transition hover:border-[#F5C9A8] dark:hover:border-orange-500/30 hover:text-[#F37A24] dark:hover:text-orange-400"
                    >
                      <RefreshCw size={14} /> Try again
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => openNewChat('direct')}
                    className="inline-flex h-10 items-center gap-2 rounded-[12px] bg-[#F37A24] dark:bg-orange-500 px-4 text-[13px] font-semibold text-white shadow-[0_6px_14px_rgba(243,122,36,0.28)] transition hover:bg-[#E06A16] dark:hover:bg-orange-600"
                  >
                    <Plus size={16} strokeWidth={2.6} /> New Chat
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>
      )
    }

    const avatarVariant =
      activeItem?.avatarKind || (activeChannel ? 'channel' : isDirectActive ? 'direct' : 'group')
    const chatName = activeTitle || 'Chat'
    const showSenderNames = Boolean(activeChannel) || isGroupConversation
    const placeholder = activeChannel ? `Message #${chatName}` : `Message ${chatName}`

    const nodes = []
    let previous = null
    let lastDay = ''
    messages.forEach((message) => {
      const key = dayKey(message.created_at)
      if (key && key !== lastDay) {
        nodes.push(
          <div key={`day-${key}`} className="my-4 flex items-center justify-center">
            <span className="rounded-full border border-[#EFEFEF] dark:border-border bg-white dark:bg-surface px-3 py-1 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#8A8A8A] dark:text-muted">
              {dayLabel(message.created_at)}
            </span>
          </div>,
        )
        lastDay = key
        previous = null
      }
      const sender = messageSenderId(message)
      const own = sameId(sender, userId)
      const deleted = Boolean(message.deleted_at)
      const createdTime = messageTime(message.created_at)
      const grouped =
        Boolean(previous) &&
        !deleted &&
        !previous.deleted_at &&
        sameId(messageSenderId(previous), sender) &&
        createdTime - messageTime(previous.created_at) <= GROUP_WINDOW_MS
      const resolved = own ? selfProfile : resolveProfile(sender)
      const senderName = message.sender_name || resolved.name || 'Member'
      const senderAvatar = message.sender_avatar ?? resolved.avatar ?? null
      nodes.push(
        <div
          key={message.id}
          className={cls(
            'flex w-full items-start gap-2.5',
            own ? 'justify-end' : 'justify-start',
            grouped ? 'mt-1.5' : 'mt-4',
          )}
        >
          {!own ? (
            <div className="w-8 shrink-0">
              {!grouped ? (
                <ChatAvatar name={senderName} src={senderAvatar} variant="direct" size="sm" />
              ) : null}
            </div>
          ) : null}
          <div
            className={cls(
              'flex min-w-0 max-w-[84%] flex-col sm:max-w-[72%]',
              own ? 'items-end' : 'items-start',
            )}
          >
            {!own && showSenderNames && !grouped ? (
              <span className="mb-1 pl-1 text-[11.5px] font-semibold text-[#319F43] dark:text-emerald-400">{senderName}</span>
            ) : null}
            {deleted ? (
              <div
                className={cls(
                  'whitespace-pre-wrap break-words rounded-[16px] px-3.5 py-2.5 text-[13.5px] italic leading-relaxed',
                  own
                    ? 'rounded-br-[5px] bg-[#F1ECE9] dark:bg-slate-700 text-[#A0908A] dark:text-slate-400'
                    : 'rounded-bl-[5px] border border-[#EFEFEF] dark:border-border bg-white dark:bg-surface text-[#A3A3A3] dark:text-muted',
                )}
              >
                This message was deleted
              </div>
            ) : message.content ? (
              <div
                className={cls(
                  'whitespace-pre-wrap break-words rounded-[16px] px-3.5 py-2.5 text-[13.5px] leading-relaxed',
                  own
                    ? 'rounded-br-[5px] bg-[#3B1E0E] text-white shadow-[0_1px_2px_rgba(59,30,14,0.18)]'
                    : 'rounded-bl-[5px] border border-[#EFEFEF] dark:border-border bg-white dark:bg-surface text-[#262626] dark:text-heading shadow-[0_1px_2px_rgba(16,24,40,0.04)]',
                )}
              >
                {message.content}
              </div>
            ) : null}
            {!deleted && message.attachments?.length ? (
              <div className={cls('flex max-w-full flex-col gap-1.5', message.content ? 'mt-1.5' : '')}>
                {(() => {
                  const images = message.attachments.filter((att) => isImageFile(att))
                  const files = message.attachments.filter((att) => !isImageFile(att))
                  return (
                    <>
                      {images.length ? (
                        <Suspense fallback={<InlineChatLoader label="Loading image…" className="py-2" />}>
                          <ChatImageMessage
                            attachments={images}
                            mediaBlobs={mediaBlobs}
                            onCacheMediaBlob={cacheMediaBlob}
                            onOpenLightbox={setLightbox}
                          />
                        </Suspense>
                      ) : null}
                      {files.map((attachment) => (
                        <Suspense key={String(attachment.id)} fallback={<InlineChatLoader label="Loading attachment…" className="py-2" />}>
                          <ChatFileMessage attachment={attachment} own={own} />
                        </Suspense>
                      ))}
                    </>
                  )
                })()}
              </div>
            ) : null}
            <div className="mt-1 flex items-center gap-1.5 px-1 text-[10.5px] text-[#A3A3A3] dark:text-muted">
              <span>{formatBubbleTime(message.created_at)}</span>
              {message.edited_at && !deleted ? <span>· Edited</span> : null}
              {message.pending ? (
                <span className="inline-flex items-center gap-1 font-medium text-[#F37A24] dark:text-orange-400">
                  <Clock size={10} /> Sending…
                </span>
              ) : null}
            </div>
          </div>
        </div>,
      )
      previous = message
    })

    const typingUser = typingUsers[0] || null

    return (
      <section className="flex min-h-0 min-w-0 flex-1 flex-col bg-[#F8F8F8] dark:bg-surface-2">
        <div className="flex h-[68px] shrink-0 items-center gap-3 border-b border-[#EFEFEF] dark:border-border bg-white dark:bg-surface px-4 sm:px-5">
          <button
            type="button"
            onClick={() => {
              activeRef.current = null
              setActive(null)
              setDetailsOpen(false)
            }}
            aria-label="Back to chats"
            className="grid size-8 shrink-0 place-items-center rounded-full text-[#555] dark:text-body transition hover:bg-[#F3F3F3] dark:hover:bg-surface-2 md:hidden"
          >
            <ArrowLeft size={18} />
          </button>
          <ChatAvatar
            name={activeItem?.avatarName || chatName}
            src={activeItem?.avatarSrc}
            variant={avatarVariant}
            size="md"
          />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <h1 className="truncate text-[15px] font-semibold leading-tight text-[#1F1F1F] dark:text-heading">
                {chatName}
              </h1>
              {activeChannel?.channel_type === 'private' ? (
                <Lock size={12} className="shrink-0 text-[#A3A3A3] dark:text-muted" aria-label="Private channel" />
              ) : null}
              {activeDest.is_pinned ? (
                <Pin size={12} className="shrink-0 text-[#F37A24] dark:text-orange-400" aria-label="Pinned" />
              ) : null}
            </div>
            <p className="mt-0.5 truncate text-[12px] text-[#8A8A8A] dark:text-muted">
              {typingActive ? (
                <span className="font-medium text-[#319F43] dark:text-emerald-400">{typingLabel}</span>
              ) : (
                destSubtitle
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setDetailsOpen((open) => !open)}
            className={cls(
              'grid size-9 shrink-0 place-items-center rounded-full transition',
              detailsOpen
                ? 'bg-[#FFF4EC] dark:bg-orange-500/15 text-[#F37A24] dark:text-orange-400'
                : 'text-[#5C5C5C] dark:text-body hover:bg-[#F6F6F6] dark:hover:bg-surface-2',
            )}
            aria-label={detailsOpen ? 'Close chat details' : 'Open chat details'}
            aria-expanded={detailsOpen}
            title="Chat details"
          >
            <EllipsisVertical size={18} />
          </button>
        </div>

        <div className="relative min-h-0 flex-1">
          <div
            ref={scrollRef}
            onScroll={handleScroll}
            className="h-full overflow-y-auto overscroll-contain px-4 py-5 sm:px-7"
          >
            <div className="mx-auto w-full max-w-[820px]">
              {messagesLoading && !messages.length ? (
                <InlineChatLoader label="Loading messages…" className="min-h-[320px]" />
              ) : messagesError && !messages.length ? (
                <div className="flex min-h-[320px] flex-col items-center justify-center text-center">
                  <span className="grid size-12 place-items-center rounded-full bg-[#FEF2F2] dark:bg-rose-500/10 text-[#D64545] dark:text-rose-400">
                    <MessagesSquare size={22} />
                  </span>
                  <h2 className="mt-3 text-[15px] font-semibold text-[#1F1F1F] dark:text-heading">
                    Couldn’t load messages
                  </h2>
                  <p className="mt-1 max-w-[320px] text-[13px] leading-relaxed text-[#7A7A7A] dark:text-muted">
                    {messagesError}
                  </p>
                  <button
                    type="button"
                    onClick={() => setMessagesReloadKey((key) => key + 1)}
                    className="mt-4 inline-flex h-10 items-center gap-2 rounded-[12px] bg-[#F37A24] dark:bg-orange-500 px-4 text-[13px] font-semibold text-white transition hover:bg-[#E06A16] dark:hover:bg-orange-600"
                  >
                    <RefreshCw size={14} /> Try again
                  </button>
                </div>
              ) : !messages.length ? (
                <div className="flex min-h-[320px] flex-col items-center justify-center px-4 text-center">
                  <ChatAvatar
                    name={activeItem?.avatarName || chatName}
                    src={activeItem?.avatarSrc}
                    variant={avatarVariant}
                    size="lg"
                  />
                  <h2 className="mt-3.5 text-[16px] font-semibold text-[#1F1F1F] dark:text-heading">
                    {activeChannel
                      ? `Welcome to #${chatName}`
                      : isGroupConversation
                        ? `Welcome to ${chatName}`
                        : `Say hello to ${chatName}`}
                  </h2>
                  <p className="mt-1.5 max-w-[340px] text-[13px] leading-relaxed text-[#7A7A7A] dark:text-muted">
                    {activeChannel
                      ? destCanPost
                        ? 'This is the start of the channel. Send the first message to get things going.'
                        : 'This is the start of the channel. Join it to take part in the conversation.'
                      : isGroupConversation
                        ? 'This is the start of the group. Send a message to get the conversation going.'
                        : 'This is the start of your conversation. Send a message to get things going.'}
                  </p>
                  {destCanPost ? (
                    <button
                      type="button"
                      onClick={() => textareaRef.current?.focus()}
                      className="mt-4 inline-flex items-center gap-2 rounded-[12px] border border-[#EFEFEF] dark:border-border bg-white dark:bg-surface px-3.5 py-2 text-[12.5px] font-semibold text-[#3F3F3F] dark:text-body transition hover:border-[#F5C9A8] dark:hover:border-orange-500/30 hover:text-[#F37A24] dark:hover:text-orange-400"
                    >
                      <Send size={13} /> Send a message
                    </button>
                  ) : null}
                </div>
              ) : (
                <>
                  {hasMore ? (
                    <div className="mb-2 flex justify-center">
                      <button
                        type="button"
                        onClick={loadOlder}
                        disabled={loadingOlder}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[#EFEFEF] dark:border-border bg-white dark:bg-surface px-3.5 py-1.5 text-[12px] font-semibold text-[#5F5F5F] dark:text-body transition hover:border-[#F5C9A8] dark:hover:border-orange-500/30 hover:text-[#F37A24] dark:hover:text-orange-400 disabled:cursor-wait disabled:opacity-60"
                      >
                        {loadingOlder ? (
                          <Loader2 size={13} className="animate-spin" />
                        ) : (
                          <RefreshCw size={13} />
                        )}
                        {loadingOlder ? 'Loading…' : 'Load earlier messages'}
                      </button>
                    </div>
                  ) : null}
                  {nodes}
                  {typingActive ? (
                    <div className="mt-4 flex items-end gap-2.5">
                      <ChatAvatar
                        name={typingUser?.name || 'Member'}
                        variant="direct"
                        size="sm"
                      />
                      <div className="rounded-[16px] rounded-bl-[5px] border border-[#EFEFEF] dark:border-border bg-white dark:bg-surface px-3.5 py-2.5 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
                        <p className="text-[11.5px] font-semibold text-[#319F43] dark:text-emerald-400">{typingLabel}</p>
                        <div className="mt-1.5 flex items-center gap-1">
                          {[0, 1, 2].map((dot) => (
                            <span
                              key={dot}
                              className="size-1.5 animate-bounce rounded-full bg-[#A3A3A3] dark:bg-slate-600"
                              style={{ animationDelay: `${dot * 140}ms` }}
                            />
                          ))}
                        </div>
                      </div>
                    </div>
                  ) : null}
                </>
              )}
            </div>
          </div>

          {unseen > 0 && !messagesLoading ? (
            <button
              type="button"
              onClick={jumpToLatest}
              className="absolute bottom-4 left-1/2 z-10 inline-flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-[#1F1F1F] dark:bg-slate-700 px-3.5 py-2 text-[12px] font-semibold text-white shadow-[0_10px_24px_rgba(16,24,40,0.22)] transition hover:bg-black"
              aria-label={`Jump to ${unseen} new ${unseen === 1 ? 'message' : 'messages'}`}
            >
              <ArrowDown size={13} />
              {unseen} new {unseen === 1 ? 'message' : 'messages'}
            </button>
          ) : null}
        </div>

        <div className="shrink-0 border-t border-[#EFEFEF] dark:border-border bg-white dark:bg-surface px-4 py-3.5 sm:px-6">
          {destCanPost ? (
            <>
              <form
                onSubmit={sendMessage}
                className="flex flex-wrap items-end gap-2.5 rounded-[18px] border border-[#EAEAEA] dark:border-border bg-[#F8F8F8] dark:bg-surface-2 p-2 pl-4 transition focus-within:border-[#F37A24] dark:focus-within:border-orange-400 focus-within:bg-white dark:focus-within:bg-surface focus-within:shadow-[0_0_0_3px_rgba(243,122,36,0.08)]"
              >
                <Suspense fallback={null}>
                  <ChatAttachmentPreview
                    items={stagedAttachments}
                    onRemove={handleRemoveStagedAttachment}
                    onRetry={handleRetryStagedAttachment}
                  />
                </Suspense>
                <Suspense
                  fallback={
                    <span className="grid size-10 shrink-0 place-items-center" role="status" aria-label="Loading attachment picker">
                      <Loader2 size={16} className="animate-spin text-[#A3A3A3] dark:text-muted" aria-hidden="true" />
                    </span>
                  }
                >
                  <ChatAttachmentButton onSelectFiles={handleSelectAttachments} disabled={sending} />
                </Suspense>
                <textarea
                  ref={textareaRef}
                  value={draft}
                  onChange={handleDraftChange}
                  onKeyDown={handleComposerKeyDown}
                  rows={1}
                  maxLength={4000}
                  placeholder={placeholder}
                  aria-label="Message"
                  className="max-h-[168px] min-h-[38px] min-w-0 flex-1 resize-none self-center bg-transparent py-2 text-[13.5px] leading-relaxed text-[#1F1F1F] dark:text-heading outline-none placeholder:text-[#A3A3A3] dark:placeholder:text-muted"
                />
                <button
                  type="submit"
                  disabled={
                    (!draft.trim() && !stagedAttachments.some((item) => item.status === 'ready')) ||
                    stagedAttachments.some((item) => item.status === 'uploading') ||
                    sending
                  }
                  aria-label="Send message"
                  className="grid size-10 shrink-0 place-items-center rounded-[14px] bg-[#F37A24] dark:bg-orange-500 text-white shadow-[0_6px_14px_rgba(243,122,36,0.28)] transition hover:bg-[#E06A16] dark:hover:bg-orange-600 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none"
                >
                  {sending ? <Loader2 size={17} className="animate-spin" /> : <Send size={16} />}
                </button>
              </form>
              <p className="mt-2 hidden text-center text-[10.5px] text-[#B0B0B0] dark:text-slate-500 sm:block">
                Enter to send · Shift + Enter for a new line
              </p>
            </>
          ) : (
            <div className="flex flex-col items-center justify-between gap-3 rounded-[16px] border border-[#F5D9C5] dark:border-orange-500/30 bg-[#FFF8F3] dark:bg-orange-500/10 px-4 py-3 sm:flex-row">
              <div className="flex items-center gap-2.5 text-center sm:text-left">
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-white dark:bg-surface text-[#F37A24] dark:text-orange-400 shadow-sm">
                  <Lock size={16} />
                </span>
                <div>
                  <p className="text-[13px] font-semibold text-[#1F1F1F] dark:text-heading">
                    You’re previewing #{chatName}
                  </p>
                  <p className="mt-0.5 text-[11.5px] text-[#8A7A70] dark:text-amber-200/70">
                    Join this channel to send messages and add notes.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={joinActiveChannel}
                disabled={joining}
                className="inline-flex h-10 shrink-0 items-center gap-2 rounded-[12px] bg-[#F37A24] dark:bg-orange-500 px-4 text-[13px] font-semibold text-white transition hover:bg-[#E06A16] dark:hover:bg-orange-600 disabled:opacity-60"
              >
                {joining ? (
                  <Loader2 size={15} className="animate-spin" />
                ) : (
                  <LogIn size={15} />
                )}
                {joining ? 'Joining…' : 'Join Channel'}
              </button>
            </div>
          )}
        </div>
      </section>
    )
  }

  const newChatTabs = [
    { key: 'direct', label: 'Direct', icon: MessageCircle },
    ...(isOrganizationOwner ? [{ key: 'group', label: 'Group', icon: Users }] : []),
    { key: 'channel', label: 'Channel', icon: Hash },
  ]
  const fieldClass =
    'h-11 w-full rounded-[12px] border border-[#EAEAEA] dark:border-border bg-[#F8F8F8] dark:bg-surface-2 px-3.5 text-[13.5px] text-[#1F1F1F] dark:text-heading outline-none transition placeholder:text-[#A3A3A3] dark:placeholder:text-muted focus:border-[#F37A24] dark:focus:border-orange-400 focus:bg-white dark:focus:bg-surface'
  const areaClass =
    'w-full resize-none rounded-[12px] border border-[#EAEAEA] dark:border-border bg-[#F8F8F8] dark:bg-surface-2 px-3.5 py-2.5 text-[13.5px] leading-relaxed text-[#1F1F1F] dark:text-heading outline-none transition placeholder:text-[#A3A3A3] dark:placeholder:text-muted focus:border-[#F37A24] dark:focus:border-orange-400 focus:bg-white dark:focus:bg-surface'

  return (
    <div
      ref={rootRef}
      className="flex h-[calc(100dvh-64px)] w-full flex-col overflow-hidden bg-[#F8F8F8] dark:bg-surface-2 text-[#1F1F1F] dark:text-heading [color-scheme:light]"
      style={boxHeight ? { height: `${boxHeight}px` } : undefined}
    >
      {renderTopbar()}

      {!organizationReady || (workspacesLoading && !workspaces.length) ? (
        <div className="flex min-h-0 flex-1 items-center justify-center bg-[#F8F8F8] dark:bg-surface-2 p-6">
          <div className="flex flex-col items-center gap-3 text-center">
            <Loader2 size={24} className="animate-spin text-[#F37A24] dark:text-orange-400" />
            <p className="text-[13px] font-medium text-[#6B6B6B] dark:text-muted">Loading workspaces…</p>
          </div>
        </div>
      ) : workspaceError ? (
        <div className="flex min-h-0 flex-1 items-center justify-center bg-[#F8F8F8] dark:bg-surface-2 p-6">
          <div className="w-full max-w-[420px] rounded-[20px] border border-[#F5D6D6] dark:border-rose-500/30 bg-white dark:bg-surface p-7 text-center shadow-[0_16px_40px_rgba(16,24,40,0.06)]">
            <span className="mx-auto grid size-14 place-items-center rounded-[18px] bg-[#FEF2F2] dark:bg-rose-500/10 text-[#D64545] dark:text-rose-400">
              <MessagesSquare size={26} />
            </span>
            <h2 className="mt-4 text-[18px] font-semibold text-[#1F1F1F] dark:text-heading">Couldn’t load workspaces</h2>
            <p className="mt-1.5 text-[13px] leading-relaxed text-[#7A7A7A] dark:text-muted">{workspaceError}</p>
            <button
              type="button"
              onClick={() => loadWorkspaces(null)}
              className="mt-5 inline-flex h-10 items-center gap-2 rounded-[12px] bg-[#F37A24] dark:bg-orange-500 px-4 text-[13px] font-semibold text-white shadow-[0_6px_14px_rgba(243,122,36,0.28)] transition hover:bg-[#E06A16] dark:hover:bg-orange-600"
            >
              <RefreshCw size={14} /> Try again
            </button>
          </div>
        </div>
      ) : !workspaceId ? (
        <div className="flex min-h-0 flex-1 items-center justify-center bg-[#F8F8F8] dark:bg-surface-2 p-6">
          <div className="w-full max-w-[420px] rounded-[20px] border border-[#EFEFEF] dark:border-border bg-white dark:bg-surface p-7 text-center shadow-[0_16px_40px_rgba(16,24,40,0.06)]">
            <span className="mx-auto grid size-14 place-items-center rounded-[18px] bg-[#FFF4EC] dark:bg-orange-500/15 text-[#F37A24] dark:text-orange-400">
              <MessagesSquare size={26} />
            </span>
            <h2 className="mt-4 text-[18px] font-semibold text-[#1F1F1F] dark:text-heading">No workspace yet</h2>
            <p className="mt-1.5 text-[13px] leading-relaxed text-[#7A7A7A] dark:text-muted">
              Create a workspace to start channels, group chats and direct messages with your team.
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={openWorkspaceModal}
                className="inline-flex h-10 items-center gap-2 rounded-[12px] bg-[#F37A24] dark:bg-orange-500 px-4 text-[13px] font-semibold text-white shadow-[0_6px_14px_rgba(243,122,36,0.28)] transition hover:bg-[#E06A16] dark:hover:bg-orange-600"
              >
                <Plus size={16} strokeWidth={2.6} /> Create Workspace
              </button>
              <button
                type="button"
                onClick={() => loadWorkspaces(null)}
                className="inline-flex h-10 items-center gap-2 rounded-[12px] border border-[#EFEFEF] dark:border-border bg-white dark:bg-surface px-4 text-[13px] font-semibold text-[#3F3F3F] dark:text-body transition hover:border-[#F5C9A8] dark:hover:border-orange-500/30 hover:text-[#F37A24] dark:hover:text-orange-400"
              >
                <RefreshCw size={14} /> Refresh
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 overflow-hidden">
          <aside
            className={cls(
              'min-h-0 shrink-0 flex-col border-r border-[#EFEFEF] dark:border-border bg-white dark:bg-surface md:flex md:w-[300px]',
              activeDest ? 'hidden' : 'flex w-full',
            )}
          >
            {renderSidebar()}
          </aside>
          <main className={cls('min-h-0 min-w-0 flex-1 flex-col', activeDest ? 'flex' : 'hidden md:flex')}>
            {renderCenter()}
          </main>
          {activeDest && detailsOpen ? (
            <aside className="hidden min-h-0 w-[300px] shrink-0 overflow-y-auto border-l border-[#EFEFEF] dark:border-border bg-white dark:bg-surface xl:block">
              {renderDetails({ showClose: true })}
            </aside>
          ) : null}
        </div>
      )}

      {/* Mobile conversation drawer */}
      {mobileNavOpen
        ? createPortal(
            <div className="fixed inset-0 z-[80] md:hidden" role="dialog" aria-modal="true" aria-label="Conversations">
              <div
                className="absolute inset-0 bg-slate-950/40 backdrop-blur-[2px]"
                aria-hidden="true"
                onClick={() => setMobileNavOpen(false)}
              />
              <div className="absolute inset-y-0 left-0 flex w-[86%] max-w-[320px] flex-col bg-white dark:bg-surface shadow-2xl">
                {renderSidebar(true)}
              </div>
            </div>,
            document.body,
          )
        : null}

      {/* Mobile chat details drawer */}
      {detailsOpen && activeDest
        ? createPortal(
            <div className="fixed inset-0 z-[80] xl:hidden" role="dialog" aria-modal="true" aria-label="Chat details">
              <div
                className="absolute inset-0 bg-slate-950/40 backdrop-blur-[2px]"
                aria-hidden="true"
                onClick={() => setDetailsOpen(false)}
              />
              <div className="absolute inset-y-0 right-0 flex w-[90%] max-w-[360px] flex-col bg-white dark:bg-surface shadow-2xl">
                <div className="flex h-[56px] shrink-0 items-center justify-between border-b border-[#EFEFEF] dark:border-border px-4">
                  <span className="text-[14px] font-semibold text-[#1F1F1F] dark:text-heading">Details</span>
                  <button
                    type="button"
                    onClick={() => setDetailsOpen(false)}
                    aria-label="Close details"
                    className="grid size-8 place-items-center rounded-full text-[#6B6B6B] dark:text-muted transition hover:bg-[#F6F6F6] dark:hover:bg-surface-2"
                  >
                    <X size={18} />
                  </button>
                </div>
                <div className="min-h-0 flex-1 overflow-y-auto">{renderDetails()}</div>
              </div>
            </div>,
            document.body,
          )
        : null}

      {/* Media lightbox */}
      {lightbox ? (
        <Suspense
          fallback={
            <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80" role="status" aria-label="Loading image preview">
              <Loader2 size={28} className="animate-spin text-white/80" aria-hidden="true" />
            </div>
          }
        >
          <ImageLightbox
            item={lightbox}
            fallbackSrc={mediaBlobs[String(lightbox.id)] || lightbox.previewSrc || ''}
            onClose={() => setLightbox(null)}
          />
        </Suspense>
      ) : null}

      {/* Delete confirmation */}
      <OverlayModal
        open={deleteOpen}
        onClose={() => {
          if (!deleting) setDeleteOpen(false)
        }}
        busy={deleting}
        label={activeChannel ? 'Delete channel' : 'Delete group'}
        width="max-w-[410px]"
      >
        <div className="p-6 text-center">
          <span className="mx-auto grid size-12 place-items-center rounded-full bg-[#FEF2F2] dark:bg-rose-500/10 text-[#D64545] dark:text-rose-400">
            <Trash2 size={20} />
          </span>
          <h3 className="mt-3 text-[16px] font-semibold text-[#1F1F1F] dark:text-heading">
            {activeChannel ? 'Delete this channel?' : 'Delete this group?'}
          </h3>
          <p className="mt-1.5 text-[13px] leading-relaxed text-[#7A7A7A] dark:text-muted">
            {activeChannel ? `#${activeTitle}` : activeTitle} and all of its messages, notes and shared files
            will be permanently removed for everyone. This can’t be undone.
          </p>
          <div className="mt-5 flex items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => setDeleteOpen(false)}
              disabled={deleting}
              className="h-10 rounded-[12px] px-4 text-[13px] font-semibold text-[#5F5F5F] dark:text-body transition hover:bg-[#F6F6F6] dark:hover:bg-surface-2 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={confirmDeleteChat}
              disabled={deleting}
              className="inline-flex h-10 items-center gap-2 rounded-[12px] bg-[#D64545] dark:bg-rose-600 px-4 text-[13px] font-semibold text-white shadow-[0_6px_14px_rgba(214,69,69,0.25)] transition hover:bg-[#BF3A3A] dark:hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {deleting ? <Loader2 size={15} className="animate-spin" /> : <Trash2 size={14} />}
              {deleting ? 'Deleting…' : activeChannel ? 'Delete Channel' : 'Delete Group'}
            </button>
          </div>
        </div>
      </OverlayModal>

      {/* New chat */}
      <OverlayModal
        open={newChatOpen}
        onClose={closeNewChat}
        busy={newChatSaving}
        label="New chat"
        width="max-w-[540px]"
      >
        <form onSubmit={submitNewChat}>
          <div className="flex items-start justify-between gap-3 px-5 pb-4 pt-5">
            <div>
              <h2 className="text-[16px] font-semibold text-[#1F1F1F] dark:text-heading">New Chat</h2>
              <p className="mt-1 text-[12.5px] text-[#8A8A8A] dark:text-muted">
                {isOrganizationOwner
                  ? 'Start a direct message, create a group, or open a channel.'
                  : 'Start a direct message or open a channel.'}
              </p>
            </div>
            <button
              type="button"
              onClick={closeNewChat}
              disabled={newChatSaving}
              aria-label="Close new chat"
              className="grid size-8 shrink-0 place-items-center rounded-full text-[#8A8A8A] dark:text-muted transition hover:bg-[#F6F6F6] dark:hover:bg-surface-2 disabled:opacity-50"
            >
              <X size={17} />
            </button>
          </div>

          <div className="px-5 pb-4">
            <div
              className="flex items-center gap-1 rounded-[13px] bg-[#F4F4F4] dark:bg-surface-2 p-1"
              role="tablist"
              aria-label="Chat type"
            >
              {newChatTabs.map((tab) => {
                const Icon = tab.icon
                const selected = newChatTab === tab.key
                return (
                  <button
                    key={tab.key}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    disabled={newChatSaving}
                    onClick={() => switchNewChatTab(tab.key)}
                    className={cls(
                      'inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-[10px] text-[12.5px] font-semibold transition disabled:opacity-60',
                      selected
                        ? 'bg-white dark:bg-surface text-[#F37A24] dark:text-orange-400 shadow-[0_1px_3px_rgba(16,24,40,0.08)]'
                        : 'text-[#7A7A7A] dark:text-muted hover:text-[#3F3F3F] dark:hover:text-body',
                    )}
                  >
                    <Icon size={14} /> {tab.label}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="space-y-4 border-t border-[#F2F2F2] dark:border-border px-5 py-4">
            {newChatTab !== 'direct' ? (
              <div>
                <label
                  htmlFor="new-chat-name"
                  className="mb-1.5 block text-[12px] font-semibold text-[#4A4A4A] dark:text-body"
                >
                  {newChatTab === 'group' ? 'Group name' : 'Channel name'}
                </label>
                <input
                  id="new-chat-name"
                  value={newChatName}
                  onChange={(event) => {
                    setNewChatName(event.target.value)
                    if (newChatError) setNewChatError('')
                  }}
                  disabled={newChatSaving}
                  maxLength={80}
                  autoComplete="off"
                  placeholder={newChatTab === 'group' ? 'e.g. Design Team' : 'e.g. product-updates'}
                  className={fieldClass}
                />
              </div>
            ) : null}

            {newChatTab === 'channel' ? (
              <div>
                <span className="mb-1.5 block text-[12px] font-semibold text-[#4A4A4A] dark:text-body">Channel type</span>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    {
                      key: 'public',
                      label: 'Public',
                      desc: 'Anyone in the workspace can join.',
                      icon: Globe,
                    },
                    {
                      key: 'private',
                      label: 'Private',
                      desc: 'Invite-only channel.',
                      icon: Lock,
                    },
                  ].map((option) => {
                    const Icon = option.icon
                    const selected = newChatType === option.key
                    return (
                      <button
                        key={option.key}
                        type="button"
                        aria-pressed={selected}
                        disabled={newChatSaving}
                        onClick={() => setNewChatType(option.key)}
                        className={cls(
                          'rounded-[13px] border px-3 py-2.5 text-left transition disabled:opacity-60',
                          selected
                            ? 'border-[#F37A24] dark:border-orange-400 bg-[#FFF8F3] dark:bg-orange-500/10 shadow-[0_0_0_3px_rgba(243,122,36,0.08)]'
                            : 'border-[#EAEAEA] dark:border-border bg-white dark:bg-surface hover:border-[#F5C9A8] dark:hover:border-orange-500/30',
                        )}
                      >
                        <span className="flex items-center gap-1.5 text-[12.5px] font-semibold text-[#1F1F1F] dark:text-heading">
                          <Icon size={14} className={selected ? 'text-[#F37A24] dark:text-orange-400' : 'text-[#8A8A8A] dark:text-muted'} />
                          {option.label}
                        </span>
                        <span className="mt-0.5 block text-[11px] leading-snug text-[#8A8A8A] dark:text-muted">
                          {option.desc}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>
            ) : null}

            {newChatTab !== 'direct' ? (
              <div>
                <label
                  htmlFor="new-chat-description"
                  className="mb-1.5 block text-[12px] font-semibold text-[#4A4A4A] dark:text-body"
                >
                  Description <span className="font-normal text-[#A3A3A3] dark:text-muted">(optional)</span>
                </label>
                <textarea
                  id="new-chat-description"
                  value={newChatDescription}
                  onChange={(event) => setNewChatDescription(event.target.value)}
                  disabled={newChatSaving}
                  rows={2}
                  maxLength={1000}
                  placeholder={
                    newChatTab === 'group'
                      ? 'What is this group about?'
                      : 'What can members expect here?'
                  }
                  className={cls(areaClass, 'min-h-[68px]')}
                />
              </div>
            ) : null}

            {newChatTab !== 'channel' ? (
              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <span className="text-[12px] font-semibold text-[#4A4A4A] dark:text-body">
                    {newChatTab === 'direct' ? 'Choose a person' : 'Add members'}
                  </span>
                  <span className="text-[11px] text-[#A3A3A3] dark:text-muted">
                    {newChatTab === 'direct'
                      ? newChatSelected.length
                        ? '1 selected'
                        : 'Pick one'
                      : `${newChatSelected.length} selected · min 2`}
                  </span>
                </div>
                <div className="relative mb-2">
                  <Search
                    size={15}
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#9A9A9A] dark:text-muted"
                  />
                  <input
                    value={newChatQuery}
                    onChange={(event) => setNewChatQuery(event.target.value)}
                    placeholder="Search people…"
                    aria-label="Search people"
                    autoComplete="off"
                    className="h-10 w-full rounded-[12px] border border-[#EAEAEA] dark:border-border bg-[#F8F8F8] dark:bg-surface-2 pl-9 pr-3 text-[13px] text-[#1F1F1F] dark:text-heading outline-none transition placeholder:text-[#A3A3A3] dark:placeholder:text-muted focus:border-[#F37A24] dark:focus:border-orange-400 focus:bg-white dark:focus:bg-surface"
                  />
                </div>
                {newChatCandidates.length ? (
                  <div className="max-h-[190px] space-y-0.5 overflow-y-auto rounded-[13px] border border-[#EFEFEF] dark:border-border p-1">
                    {newChatCandidates.map((member) => {
                      const selected = newChatSelected.some((id) => sameId(id, member.user))
                      const memberName = member.name || member.email || 'Member'
                      return (
                        <button
                          key={member.id || member.user}
                          type="button"
                          onClick={() => toggleNewChatMember(member.user)}
                          disabled={newChatSaving}
                          aria-pressed={selected}
                          className={cls(
                            'flex w-full items-center gap-3 rounded-[11px] border px-2.5 py-2 text-left transition disabled:opacity-60',
                            selected
                              ? 'border-[#F5C9A8] dark:border-orange-500/30 bg-[#FFF8F3] dark:bg-orange-500/10'
                              : 'border-transparent hover:bg-[#F8F8F8] dark:hover:bg-surface-2',
                          )}
                        >
                          <ChatAvatar
                            name={memberName}
                            src={member.avatar || null}
                            variant="direct"
                            size="sm"
                          />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[13px] font-medium text-[#1F1F1F] dark:text-heading">
                              {memberName}
                            </span>
                            {member.email ? (
                              <span className="block truncate text-[11.5px] text-[#9A9A9A] dark:text-muted">
                                {member.email}
                              </span>
                            ) : null}
                          </span>
                          <span
                            className={cls(
                              'grid size-[18px] shrink-0 place-items-center border transition',
                              newChatTab === 'direct' ? 'rounded-full' : 'rounded-[6px]',
                              selected
                                ? 'border-[#F37A24] dark:border-orange-400 bg-[#F37A24] dark:bg-orange-500 text-white'
                                : 'border-[#D9D9D9] dark:border-border bg-white dark:bg-surface text-transparent',
                            )}
                          >
                            <Check size={12} strokeWidth={3} />
                          </span>
                        </button>
                      )
                    })}
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-1.5 rounded-[13px] border border-dashed border-[#E5E5E5] dark:border-border px-3 py-6 text-center">
                    <UserPlus size={18} className="text-[#C4C4C4] dark:text-slate-500" />
                    <p className="text-[12px] text-[#9A9A9A] dark:text-muted">
                      {workspaceMembers.some((member) => !sameId(member.user, userId))
                        ? 'No members match your search.'
                        : 'No other members in this workspace yet.'}
                    </p>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-start gap-2.5 rounded-[13px] bg-[#FFF8F3] dark:bg-orange-500/10 px-3.5 py-3 text-[12px] leading-relaxed text-[#8A6A55] dark:text-amber-200/80">
                {newChatType === 'private' ? (
                  <Lock size={15} className="mt-0.5 shrink-0 text-[#F37A24] dark:text-orange-400" />
                ) : (
                  <Globe size={15} className="mt-0.5 shrink-0 text-[#F37A24] dark:text-orange-400" />
                )}
                <span>
                  {newChatType === 'private'
                    ? 'Private channels are invite-only. You can add people once the channel is created.'
                    : 'Public channels are visible to everyone in the workspace. Anyone can join and read along.'}
                </span>
              </div>
            )}

            {newChatError ? (
              <p
                role="alert"
                className="rounded-[12px] border border-[#F5D6D6] dark:border-rose-500/30 bg-[#FEF6F6] dark:bg-rose-500/10 px-3.5 py-2.5 text-[12.5px] leading-relaxed text-[#B23B3B] dark:text-rose-300"
              >
                {newChatError}
              </p>
            ) : null}
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-[#F2F2F2] dark:border-border px-5 py-4">
            <button
              type="button"
              onClick={closeNewChat}
              disabled={newChatSaving}
              className="h-10 rounded-[12px] px-4 text-[13px] font-semibold text-[#5F5F5F] dark:text-body transition hover:bg-[#F6F6F6] dark:hover:bg-surface-2 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={newChatSaving}
              className="inline-flex h-10 items-center gap-2 rounded-[12px] bg-[#F37A24] dark:bg-orange-500 px-4 text-[13px] font-semibold text-white shadow-[0_6px_14px_rgba(243,122,36,0.28)] transition hover:bg-[#E06A16] dark:hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {newChatSaving ? (
                <Loader2 size={15} className="animate-spin" />
              ) : newChatTab === 'direct' ? (
                <MessageCircle size={15} />
              ) : newChatTab === 'group' ? (
                <Users size={15} />
              ) : (
                <Hash size={15} />
              )}
              {newChatSaving
                ? 'Working…'
                : newChatTab === 'direct'
                  ? 'Start Chat'
                  : newChatTab === 'group'
                    ? 'Create Group'
                    : 'Create Channel'}
            </button>
          </div>
        </form>
      </OverlayModal>

      {/* Create workspace */}
      <OverlayModal
        open={workspaceModal}
        onClose={() => {
          if (!workspaceSaving) setWorkspaceModal(false)
        }}
        busy={workspaceSaving}
        label="Create workspace"
        width="max-w-[460px]"
      >
        <form onSubmit={submitWorkspace}>
          <div className="flex items-start justify-between gap-3 px-5 pb-4 pt-5">
            <div>
              <h2 className="text-[16px] font-semibold text-[#1F1F1F] dark:text-heading">Create Workspace</h2>
              <p className="mt-1 text-[12.5px] text-[#8A8A8A] dark:text-muted">
                Workspaces keep channels and conversations separate.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                if (!workspaceSaving) setWorkspaceModal(false)
              }}
              disabled={workspaceSaving}
              aria-label="Close create workspace"
              className="grid size-8 shrink-0 place-items-center rounded-full text-[#8A8A8A] dark:text-muted transition hover:bg-[#F6F6F6] dark:hover:bg-surface-2 disabled:opacity-50"
            >
              <X size={17} />
            </button>
          </div>

          <div className="space-y-4 border-t border-[#F2F2F2] dark:border-border px-5 py-4">
            <div>
              <label
                htmlFor="workspace-name"
                className="mb-1.5 block text-[12px] font-semibold text-[#4A4A4A] dark:text-body"
              >
                Name
              </label>
              <input
                id="workspace-name"
                value={workspaceForm.name}
                onChange={(event) => {
                  const value = event.target.value
                  setWorkspaceForm((prev) => ({
                    ...prev,
                    name: value,
                    slug: workspaceSlugEdited ? prev.slug : slugify(value),
                  }))
                  if (workspaceFormError) setWorkspaceFormError('')
                }}
                disabled={workspaceSaving}
                maxLength={120}
                autoFocus
                autoComplete="off"
                placeholder="e.g. Acme Inc"
                className={fieldClass}
              />
            </div>

            <div>
              <label
                htmlFor="workspace-slug"
                className="mb-1.5 block text-[12px] font-semibold text-[#4A4A4A] dark:text-body"
              >
                Slug
              </label>
              <input
                id="workspace-slug"
                value={workspaceForm.slug}
                onChange={(event) => {
                  setWorkspaceSlugEdited(true)
                  const value = event.target.value
                    .toLowerCase()
                    .replace(/[^a-z0-9-]+/g, '-')
                    .replace(/^-+/, '')
                  setWorkspaceForm((prev) => ({ ...prev, slug: value }))
                  if (workspaceFormError) setWorkspaceFormError('')
                }}
                disabled={workspaceSaving}
                maxLength={60}
                autoComplete="off"
                placeholder="acme-inc"
                className={fieldClass}
              />
              <p className="mt-1 text-[11px] text-[#A3A3A3] dark:text-muted">
                Lowercase letters, numbers and hyphens. Used to identify the workspace.
              </p>
            </div>

            <div>
              <label
                htmlFor="workspace-description"
                className="mb-1.5 block text-[12px] font-semibold text-[#4A4A4A] dark:text-body"
              >
                Description <span className="font-normal text-[#A3A3A3] dark:text-muted">(optional)</span>
              </label>
              <textarea
                id="workspace-description"
                value={workspaceForm.description}
                onChange={(event) =>
                  setWorkspaceForm((prev) => ({ ...prev, description: event.target.value }))
                }
                disabled={workspaceSaving}
                rows={2}
                maxLength={500}
                placeholder="What does your team use this workspace for?"
                className={cls(areaClass, 'min-h-[68px]')}
              />
            </div>

            {workspaceFormError ? (
              <p
                role="alert"
                className="rounded-[12px] border border-[#F5D6D6] dark:border-rose-500/30 bg-[#FEF6F6] dark:bg-rose-500/10 px-3.5 py-2.5 text-[12.5px] leading-relaxed text-[#B23B3B] dark:text-rose-300"
              >
                {workspaceFormError}
              </p>
            ) : null}
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-[#F2F2F2] dark:border-border px-5 py-4">
            <button
              type="button"
              onClick={() => {
                if (!workspaceSaving) setWorkspaceModal(false)
              }}
              disabled={workspaceSaving}
              className="h-10 rounded-[12px] px-4 text-[13px] font-semibold text-[#5F5F5F] dark:text-body transition hover:bg-[#F6F6F6] dark:hover:bg-surface-2 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={workspaceSaving}
              className="inline-flex h-10 items-center gap-2 rounded-[12px] bg-[#F37A24] dark:bg-orange-500 px-4 text-[13px] font-semibold text-white shadow-[0_6px_14px_rgba(243,122,36,0.28)] transition hover:bg-[#E06A16] dark:hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {workspaceSaving ? (
                <Loader2 size={15} className="animate-spin" />
              ) : (
                <Plus size={16} strokeWidth={2.6} />
              )}
              {workspaceSaving ? 'Creating…' : 'Create Workspace'}
            </button>
          </div>
        </form>
      </OverlayModal>
    </div>
  )
}
