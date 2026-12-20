import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Hash, LockKeyhole, MessageCircle, Plus, Search, Send, Smile, Wifi, WifiOff } from 'lucide-react'
import api, { getAccessToken } from './lib/api'

const unwrap = (response) => response.data?.data ?? []

export default function Communication() {
  const [workspaces, setWorkspaces] = useState([])
  const [workspaceId, setWorkspaceId] = useState('')
  const [channels, setChannels] = useState([])
  const [conversations, setConversations] = useState([])
  const [active, setActive] = useState(null)
  const [messages, setMessages] = useState([])
  const [draft, setDraft] = useState('')
  const [search, setSearch] = useState('')
  const [searchResults, setSearchResults] = useState([])
  const [connected, setConnected] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const socketRef = useRef(null)
  const endRef = useRef(null)

  const loadWorkspaces = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const rows = unwrap(await api.get('/v1/workspaces/'))
      setWorkspaces(rows)
      setWorkspaceId((current) => current && rows.some((row) => row.id === current) ? current : rows[0]?.id || '')
    } catch (err) { setError(err.response?.data?.message || 'Could not load workspaces.') }
    finally { setLoading(false) }
  }, [])

  useEffect(() => { loadWorkspaces() }, [loadWorkspaces])

  const loadDestinations = useCallback(async () => {
    if (!workspaceId) return
    setError('')
    try {
      const [channelResponse, conversationResponse] = await Promise.all([
        api.get(`/v1/workspaces/${workspaceId}/channels/`),
        api.get(`/v1/workspaces/${workspaceId}/conversations/`),
      ])
      const nextChannels = unwrap(channelResponse)
      const nextConversations = unwrap(conversationResponse)
      setChannels(nextChannels)
      setConversations(nextConversations)
      setActive((current) => {
        if (current && [...nextChannels.map((item) => ({ ...item, kind: 'channel' })), ...nextConversations.map((item) => ({ ...item, kind: 'conversation' }))].some((item) => item.id === current.id && item.kind === current.kind)) return current
        const first = nextChannels.find((item) => item.channel_type === 'public') || nextChannels[0]
        return first ? { ...first, kind: 'channel' } : nextConversations[0] ? { ...nextConversations[0], kind: 'conversation' } : null
      })
    } catch (err) { setError(err.response?.data?.message || 'Could not load workspace conversations.') }
  }, [workspaceId])

  useEffect(() => { loadDestinations() }, [loadDestinations])

  const destinationUrl = useMemo(() => active ? `/v1/${active.kind === 'channel' ? 'channels' : 'conversations'}/${active.id}` : '', [active])

  const loadMessages = useCallback(async () => {
    if (!destinationUrl) { setMessages([]); return }
    try {
      const response = await api.get(`${destinationUrl}/messages/?limit=100`)
      setMessages(response.data?.data?.results || [])
    } catch (err) { setError(err.response?.data?.message || 'Could not load messages.') }
  }, [destinationUrl])

  useEffect(() => { loadMessages() }, [loadMessages])

  useEffect(() => {
    if (!active || !workspaceId) return undefined
    let disposed = false
    let socket
    const open = async () => {
      const token = getAccessToken()
      if (!token || disposed) return
      const route = active.kind === 'channel' ? `channels/${active.id}` : `conversations/${active.id}`
      const apiBase = import.meta.env.VITE_API_URL || 'http://localhost:8000/api'
      const wsBase = apiBase.replace(/^http/, 'ws').replace(/\/api\/?$/, '')
      socket = new WebSocket(`${wsBase}/ws/v1/workspaces/${workspaceId}/${route}/`)
      socketRef.current = socket
      socket.onopen = () => socket.send(JSON.stringify({ type: 'auth', access: token }))
      socket.onmessage = (event) => {
        let payload
        try { payload = JSON.parse(event.data) } catch { return }
        if (payload.type === 'auth.accepted') setConnected(true)
        if (payload.type === 'communication.event' || payload.event?.startsWith('message.')) loadMessages()
        if (payload.type === 'message.created' || payload.event === 'message.created') loadMessages()
      }
      socket.onclose = () => { if (!disposed) setConnected(false) }
      socket.onerror = () => { if (!disposed) setConnected(false) }
    }
    open()
    return () => { disposed = true; setConnected(false); socket?.close(); socketRef.current = null }
  }, [active, workspaceId, loadMessages])

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }) }, [messages])

  const sendMessage = async (event) => {
    event.preventDefault()
    const content = draft.trim()
    if (!content || !active) return
    const socket = socketRef.current
    if (socket?.readyState === WebSocket.OPEN && connected) {
      socket.send(JSON.stringify({ type: 'message.send', content }))
      setDraft('')
      window.setTimeout(loadMessages, 250)
      return
    }
    try {
      await api.post(`${destinationUrl}/messages/`, { content })
      setDraft('')
      await loadMessages()
    } catch (err) { setError(err.response?.data?.message || 'Message could not be sent.') }
  }

  const runSearch = async (event) => {
    event.preventDefault()
    if (!search.trim()) { setSearchResults([]); return }
    try {
      const { data } = await api.get('/v1/communication/search/', { params: { q: search.trim(), type: 'messages', workspace: workspaceId } })
      setSearchResults(data.data || [])
    } catch (err) { setError(err.response?.data?.message || 'Search is unavailable.') }
  }

  const reactToMessage = async (message) => {
    try { await api.post(`/v1/messages/${message.id}/reactions/`, { emoji: '👍' }) }
    catch (err) { setError(err.response?.data?.message || 'Reaction could not be added.') }
  }

  const saveMessage = async (message) => {
    try { await api.post('/v1/saved-messages/', { message_id: message.id }) }
    catch (err) { setError(err.response?.data?.message || 'Message could not be saved.') }
  }

  const createChannel = async () => {
    const name = window.prompt('Channel name')?.trim()
    if (!name || !workspaceId) return
    try {
      await api.post(`/v1/workspaces/${workspaceId}/channels/`, { name, channel_type: 'public' })
      await loadDestinations()
    } catch (err) { setError(err.response?.data?.message || 'Channel could not be created. Workspace manager permission is required.') }
  }

  const createWorkspace = async () => {
    const name = window.prompt('Workspace name')?.trim()
    if (!name) return
    const slug = name.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
    try {
      const { data } = await api.post('/v1/workspaces/', { name, slug })
      await loadWorkspaces()
      if (data.data?.id) setWorkspaceId(data.data.id)
    } catch (err) { setError(err.response?.data?.message || 'Workspace could not be created. Organization permission is required.') }
  }

  const selectDestination = (item, kind) => setActive({ ...item, kind })
  const visibleSearchResults = searchResults.filter((item) => !item.channel_id || channels.some((channel) => channel.id === item.channel_id))

  return <section className="flex min-h-[calc(100vh-76px)] flex-col bg-slate-50 lg:flex-row">
    <aside className="flex w-full shrink-0 flex-col border-b border-slate-200 bg-white lg:w-72 lg:border-b-0 lg:border-r">
      <div className="border-b border-slate-100 p-4">
        <div className="mb-2 flex items-center justify-between"><label className="block text-[10px] font-bold tracking-widest text-slate-400">WORKSPACE</label><button onClick={createWorkspace} className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-indigo-600" title="Create workspace"><Plus size={14} /></button></div>
        <select value={workspaceId} onChange={(event) => { setWorkspaceId(event.target.value); setActive(null) }} className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 outline-none focus:border-indigo-500">
          {workspaces.map((workspace) => <option key={workspace.id} value={workspace.id}>{workspace.name}</option>)}
        </select>
      </div>
      <div className="flex gap-1 overflow-x-auto px-3 pt-3 text-xs lg:flex-col lg:overflow-visible">
        <div className="flex shrink-0 items-center gap-2 px-2 py-2 text-[10px] font-bold tracking-widest text-slate-400">CHANNELS <button onClick={createChannel} className="ml-auto rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-indigo-600" title="Create channel"><Plus size={14} /></button></div>
        {channels.map((channel) => <button key={channel.id} onClick={() => selectDestination(channel, 'channel')} className={`flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-left text-xs ${active?.id === channel.id && active.kind === 'channel' ? 'bg-indigo-50 font-semibold text-indigo-700' : 'text-slate-600 hover:bg-slate-50'}`}>
          {channel.channel_type === 'private' ? <LockKeyhole size={14} /> : <Hash size={14} />}{channel.name}<span className="ml-auto text-[10px] text-slate-400">{channel.member_count ?? ''}</span>
        </button>)}
        {!loading && workspaces.length === 0 && <div className="max-w-64 px-3 py-5 text-xs leading-relaxed text-slate-500">Create a workspace to start channels and conversations.</div>}
        {conversations.length > 0 && <div className="flex shrink-0 items-center gap-2 px-2 py-2 pt-4 text-[10px] font-bold tracking-widest text-slate-400">DIRECT MESSAGES</div>}
        {conversations.map((conversation) => <button key={conversation.id} onClick={() => selectDestination(conversation, 'conversation')} className={`flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-left text-xs ${active?.id === conversation.id && active.kind === 'conversation' ? 'bg-indigo-50 font-semibold text-indigo-700' : 'text-slate-600 hover:bg-slate-50'}`}><MessageCircle size={14} />{conversation.name || `Conversation · ${conversation.members} members`}{conversation.unread_count > 0 && <span className="ml-auto rounded-full bg-indigo-600 px-1.5 py-0.5 text-[9px] font-bold text-white">{conversation.unread_count}</span>}</button>)}
      </div>
      <div className="mt-auto hidden border-t border-slate-100 p-4 text-[11px] text-slate-400 lg:block">Browse channels and keep team conversations in one place.</div>
    </aside>

    <main className="flex min-h-[520px] min-w-0 flex-1 flex-col">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3 sm:px-6">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-800">{active?.kind === 'channel' ? active.channel_type === 'private' ? <LockKeyhole size={16} /> : <Hash size={16} /> : <MessageCircle size={16} />}{active?.name || (active?.kind === 'conversation' ? 'Direct conversation' : 'Select a conversation')}<span className={`ml-2 flex items-center gap-1 rounded-full px-2 py-1 text-[10px] font-semibold ${connected ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>{connected ? <Wifi size={12} /> : <WifiOff size={12} />}{connected ? 'Live' : 'Offline'}</span></div>
        <form onSubmit={runSearch} className="flex h-9 w-full max-w-xs items-center gap-2 rounded-lg border border-slate-200 px-3 text-slate-400"><Search size={15} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search messages" className="min-w-0 flex-1 bg-transparent text-xs text-slate-700 outline-none" /></form>
      </header>
      {error && <div className="mx-4 mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 sm:mx-6">{error}<button className="ml-3 font-bold" onClick={() => setError('')}>Dismiss</button></div>}
      {searchResults.length > 0 && <div className="border-b border-indigo-100 bg-indigo-50/60 px-4 py-3 sm:px-6"><div className="mb-2 text-[10px] font-bold tracking-widest text-indigo-600">SEARCH RESULTS</div><div className="max-h-36 space-y-2 overflow-auto">{visibleSearchResults.map((item) => <button key={item.id} onClick={() => { const destination = item.channel_id ? channels.find((channel) => channel.id === item.channel_id) : conversations.find((conversation) => conversation.id === item.conversation_id); if (destination) selectDestination(destination, item.channel_id ? 'channel' : 'conversation') }} className="block w-full truncate text-left text-xs text-slate-700 hover:text-indigo-700">{item.sender}: {item.content}</button>)}</div></div>}
      <div className="flex-1 space-y-1 overflow-y-auto px-4 py-5 sm:px-6">
        {!active && !loading && <div className="grid h-full place-items-center text-center"><div><MessageCircle className="mx-auto mb-3 text-slate-300" size={36} /><h3 className="text-base font-bold text-slate-700">Choose a channel to get started</h3><p className="mt-1 text-xs text-slate-400">Your workspace conversations will appear here.</p></div></div>}
        {active && messages.length === 0 && <div className="grid min-h-56 place-items-center text-center"><div><div className="mx-auto mb-3 grid size-12 place-items-center rounded-2xl bg-indigo-50 text-indigo-500"><Hash size={20} /></div><h3 className="text-base font-bold text-slate-700">Welcome to {active.name || 'this conversation'}</h3><p className="mt-1 text-xs text-slate-400">Start the conversation with your team.</p></div></div>}
        {messages.map((message) => <article key={message.id} className="group flex gap-3 rounded-lg px-2 py-2 hover:bg-white"><div className="grid size-9 shrink-0 place-items-center rounded-xl bg-indigo-100 text-xs font-bold text-indigo-700">{message.sender_name?.[0] || '?'}</div><div className="min-w-0 flex-1"><div className="flex items-baseline gap-2"><strong className="text-xs text-slate-800">{message.sender_name}</strong><time className="text-[10px] text-slate-400">{new Date(message.created_at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</time>{message.edited_at && <span className="text-[9px] text-slate-400">edited</span>}</div><p className="mt-1 whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-700">{message.deleted_at ? 'Message deleted' : message.content}</p><div className="mt-1 flex gap-1 opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100"><button onClick={() => reactToMessage(message)} className="rounded-md p-1.5 text-slate-400 hover:bg-amber-50 hover:text-amber-600" title="React with thumbs up"><Smile size={14} /></button><button onClick={() => saveMessage(message)} className="rounded-md px-2 py-1 text-[10px] text-slate-400 hover:bg-indigo-50 hover:text-indigo-600">Save</button></div></div></article>)}
        <div ref={endRef} />
      </div>
      <form onSubmit={sendMessage} className="border-t border-slate-200 bg-white p-3 sm:p-4"><div className="flex items-end gap-2 rounded-xl border border-slate-200 bg-white p-2 shadow-sm focus-within:border-indigo-300"><textarea value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); event.currentTarget.form.requestSubmit() } }} disabled={!active} rows={1} placeholder={active ? `Message ${active.kind === 'channel' ? '#' : ''}${active.name || 'conversation'}` : 'Select a channel to send a message'} className="max-h-32 min-h-10 flex-1 resize-y bg-transparent px-2 py-2 text-sm text-slate-700 outline-none placeholder:text-slate-400 disabled:cursor-not-allowed" /><button disabled={!draft.trim() || !active} className="grid size-9 shrink-0 place-items-center rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-200" aria-label="Send message"><Send size={15} /></button></div><div className="px-2 pt-2 text-[10px] text-slate-400">Enter to send · Shift + Enter for a new line</div></form>
    </main>
  </section>
}
