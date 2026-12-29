import { useEffect, useRef, useState } from 'react'
import { registerSW } from 'virtual:pwa-register'
import { Download, RefreshCw, WifiOff, X } from 'lucide-react'
import api from '../lib/api'

const APP_VERSION = __APP_VERSION__
const UPDATE_EVENT = 'sahacollab:pwa-update-ready'
const OFFLINE_READY_EVENT = 'sahacollab:pwa-offline-ready'
const API_ACTIVITY_EVENT = 'sahacollab:api-write-activity'
const DOCUMENT_ACTIVITY_EVENT = 'sahacollab:document-activity'
const BACKEND_VERSION_KEY = 'sahacollab:pwa-backend-version'

let updateServiceWorker = null
let waitingUpdate = false

function emit(name, detail) {
  window.dispatchEvent(new CustomEvent(name, { detail }))
}

function createTabId() {
  return globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`
}

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  updateServiceWorker = registerSW({
    immediate: true,
    onNeedRefresh() {
      waitingUpdate = true
      emit(UPDATE_EVENT)
    },
    onOfflineReady() {
      emit(OFFLINE_READY_EVENT)
    },
    onRegisteredSW(_scriptUrl, registration) {
      if (!registration) return
      registration.update().catch(() => {})
      window.setInterval(() => {
        if (navigator.onLine) registration.update().catch(() => {})
      }, 30 * 60 * 1000)
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && navigator.onLine) registration.update().catch(() => {})
      })
    },
    onRegisterError(error) {
      console.error('SahaCollab service worker registration failed.', error)
    },
  })
}

function snapshotControl(element) {
  if (element.isContentEditable) return element.innerHTML
  if (element.type === 'checkbox' || element.type === 'radio') return element.checked
  if (element.tagName === 'SELECT' && element.multiple) {
    return Array.from(element.options, (option) => option.selected)
  }
  return element.value
}

function sameSnapshot(left, right) {
  return Array.isArray(left) && Array.isArray(right)
    ? left.length === right.length && left.every((value, index) => value === right[index])
    : left === right
}

function isEditable(element) {
  return element instanceof HTMLElement && (
    element.isContentEditable
    || element.matches('input:not([type="hidden"]), textarea, select')
  )
}

function isSaveAction(element) {
  if (!(element instanceof HTMLElement)) return false
  const button = element.closest('button,[role="button"],label')
  if (!button) return false
  const label = `${button.innerText || ''} ${button.getAttribute('aria-label') || ''}`.trim().toLowerCase()
  return /^(save|save changes|update|update changes|submit|submit for review|post|post comment|send|create|upload|replace|publish|apply|finish|done|invite|share)(\b|$)/.test(label)
}

export default function PwaManager() {
  const [online, setOnline] = useState(() => navigator.onLine)
  const [updateAvailable, setUpdateAvailable] = useState(waitingUpdate)
  const [backendUpdateAvailable, setBackendUpdateAvailable] = useState(false)
  const [backendVersion, setBackendVersion] = useState(null)
  const [installPrompt, setInstallPrompt] = useState(null)
  const [installed, setInstalled] = useState(() => window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true)
  const [showInstallHelp, setShowInstallHelp] = useState(false)
  const [activity, setActivity] = useState({ writes: 0, dirty: 0, documentBusy: false })
  const [applyRequested, setApplyRequested] = useState(false)
  const [deferredUntil, setDeferredUntil] = useState(0)
  const [controllerChanged, setControllerChanged] = useState(false)
  const [peerRevision, setPeerRevision] = useState(0)
  const [updateDismissed, setUpdateDismissed] = useState(false)
  const activityRef = useRef(activity)
  const dirtyControlsRef = useRef(new Set())
  const baselinesRef = useRef(new WeakMap())
  const pendingFormsRef = useRef(new Map())
  const writeCountRef = useRef(0)
  const documentBusyRef = useRef(false)
  const saveIntentUntilRef = useRef(0)
  const saveIntentSnapshotsRef = useRef(new Map())
  const reloadedRef = useRef(false)
  const peersRef = useRef(new Map())
  const tabIdRef = useRef(createTabId())
  const channelRef = useRef(null)

  const isBusy = activity.writes > 0 || activity.dirty > 0 || activity.documentBusy
  const hasUpdate = updateAvailable || backendUpdateAvailable

  useEffect(() => {
    if (!import.meta.env.PROD) return undefined
    let active = true
    const checkBackendVersion = async () => {
      if (!navigator.onLine) return
      try {
        const { data } = await api.get('/version/', { headers: { 'Cache-Control': 'no-cache' } })
        const version = String(data?.version || '')
        if (!active || !version) return
        setBackendVersion(version)
        let knownVersion = null
        try {
          knownVersion = localStorage.getItem(BACKEND_VERSION_KEY)
          if (!knownVersion) localStorage.setItem(BACKEND_VERSION_KEY, version)
        } catch {
          // The current session can still detect and apply backend updates.
        }
        if (knownVersion && knownVersion !== version) {
          setBackendUpdateAvailable(true)
          setUpdateDismissed(false)
        }
      } catch {
        // Keep the installed app usable when the API is offline or restarting.
      }
    }
    const checkWhenVisible = () => {
      if (document.visibilityState === 'visible') checkBackendVersion()
    }
    checkBackendVersion()
    const interval = window.setInterval(checkBackendVersion, 60_000)
    document.addEventListener('visibilitychange', checkWhenVisible)
    return () => {
      active = false
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', checkWhenVisible)
    }
  }, [])

  useEffect(() => {
    const channel = 'BroadcastChannel' in window ? new BroadcastChannel('sahacollab-pwa') : null
    channelRef.current = channel
    const setBusyState = () => {
      const next = {
        writes: writeCountRef.current,
        dirty: dirtyControlsRef.current.size,
        documentBusy: documentBusyRef.current,
      }
      activityRef.current = next
      setActivity(next)
      channel?.postMessage({ type: 'status', id: tabIdRef.current, safe: !(next.writes || next.dirty || next.documentBusy), time: Date.now() })
    }
    const clearControls = (form = null) => {
      const nodes = form
        ? Array.from(form.querySelectorAll('input:not([type="hidden"]), textarea, select, [contenteditable="true"]'))
        : Array.from(dirtyControlsRef.current)
      for (const node of nodes) {
        baselinesRef.current.set(node, snapshotControl(node))
        dirtyControlsRef.current.delete(node)
      }
    }
    const acceptSavedSnapshots = (snapshots) => {
      for (const [element, submittedValue] of snapshots) {
        if (sameSnapshot(snapshotControl(element), submittedValue)) {
          baselinesRef.current.set(element, submittedValue)
          dirtyControlsRef.current.delete(element)
        }
      }
    }
    const handleFocus = (event) => {
      const element = event.target
      if (isEditable(element) && !baselinesRef.current.has(element)) {
        baselinesRef.current.set(element, snapshotControl(element))
      }
    }
    const handleInput = (event) => {
      const element = event.target
      if (!isEditable(element)) return
      if (!baselinesRef.current.has(element)) baselinesRef.current.set(element, snapshotControl(element))
      if (sameSnapshot(snapshotControl(element), baselinesRef.current.get(element))) dirtyControlsRef.current.delete(element)
      else dirtyControlsRef.current.add(element)
      setBusyState()
    }
    const handleSubmit = (event) => {
      if (event.target instanceof HTMLFormElement) {
        const snapshots = new Map()
        for (const element of event.target.querySelectorAll('input:not([type="hidden"]), textarea, select, [contenteditable="true"]')) {
          snapshots.set(element, snapshotControl(element))
        }
        pendingFormsRef.current.set(event.target, snapshots)
      }
    }
    const handleClick = (event) => {
      if (isSaveAction(event.target)) {
        saveIntentUntilRef.current = Date.now() + 20_000
        saveIntentSnapshotsRef.current = new Map(
          Array.from(dirtyControlsRef.current, (element) => [element, snapshotControl(element)]),
        )
      }
    }
    const handleApiActivity = (event) => {
      const { phase, ok } = event.detail || {}
      if (phase === 'start') writeCountRef.current += 1
      if (phase === 'end') {
        writeCountRef.current = Math.max(0, writeCountRef.current - 1)
        if (ok && pendingFormsRef.current.size) {
          for (const snapshots of pendingFormsRef.current.values()) acceptSavedSnapshots(snapshots)
          pendingFormsRef.current.clear()
        } else if (ok && saveIntentUntilRef.current > Date.now()) {
          acceptSavedSnapshots(saveIntentSnapshotsRef.current)
          saveIntentSnapshotsRef.current.clear()
          saveIntentUntilRef.current = 0
        }
      }
      setBusyState()
    }
    const handleDocumentActivity = (event) => {
      documentBusyRef.current = Boolean(event.detail?.busy)
      if (!documentBusyRef.current) {
        const editor = document.querySelector('[data-document-editor="true"]')
        if (editor) clearControls(editor)
      }
      setBusyState()
    }
    const handleMessage = (event) => {
      const message = event.data || {}
      if (message.id === tabIdRef.current) return
      if (message.type === 'status') {
        peersRef.current.set(message.id, { safe: message.safe, time: message.time })
        setPeerRevision((value) => value + 1)
      }
      if (message.type === 'check-safe') {
        channel?.postMessage({ type: 'status', id: tabIdRef.current, safe: !(
          activityRef.current.writes || activityRef.current.dirty || activityRef.current.documentBusy
        ), time: Date.now() })
      }
    }
    const handleOnline = () => setOnline(true)
    const handleOffline = () => setOnline(false)
    const handleUpdate = () => {
      setUpdateAvailable(true)
      setUpdateDismissed(false)
    }
    const handleControllerChange = () => {
      if (!navigator.serviceWorker.controller || reloadedRef.current) return
      try {
        if (sessionStorage.getItem(`sahacollab:pwa-reloaded:${APP_VERSION}`)) return
      } catch {
        // Reload protection still uses the in-memory guard when storage is unavailable.
      }
      reloadedRef.current = true
      setControllerChanged(true)
    }
    const handleBeforeUnload = (event) => {
      if (dirtyControlsRef.current.size || documentBusyRef.current) {
        event.preventDefault()
        event.returnValue = ''
      }
    }

    document.addEventListener('focusin', handleFocus, true)
    document.addEventListener('input', handleInput, true)
    document.addEventListener('change', handleInput, true)
    document.addEventListener('submit', handleSubmit, true)
    document.addEventListener('click', handleClick, true)
    window.addEventListener(API_ACTIVITY_EVENT, handleApiActivity)
    window.addEventListener(DOCUMENT_ACTIVITY_EVENT, handleDocumentActivity)
    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)
    window.addEventListener(UPDATE_EVENT, handleUpdate)
    window.addEventListener('beforeunload', handleBeforeUnload)
    navigator.serviceWorker?.addEventListener('controllerchange', handleControllerChange)
    channel?.addEventListener('message', handleMessage)

    const announce = () => channel?.postMessage({
      type: 'status', id: tabIdRef.current,
      safe: !(activityRef.current.writes || activityRef.current.dirty || activityRef.current.documentBusy),
      time: Date.now(),
    })
    announce()
    const heartbeat = window.setInterval(announce, 2500)

    return () => {
      window.clearInterval(heartbeat)
      document.removeEventListener('focusin', handleFocus, true)
      document.removeEventListener('input', handleInput, true)
      document.removeEventListener('change', handleInput, true)
      document.removeEventListener('submit', handleSubmit, true)
      document.removeEventListener('click', handleClick, true)
      window.removeEventListener(API_ACTIVITY_EVENT, handleApiActivity)
      window.removeEventListener(DOCUMENT_ACTIVITY_EVENT, handleDocumentActivity)
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
      window.removeEventListener(UPDATE_EVENT, handleUpdate)
      window.removeEventListener('beforeunload', handleBeforeUnload)
      navigator.serviceWorker?.removeEventListener('controllerchange', handleControllerChange)
      channel?.removeEventListener('message', handleMessage)
      channel?.close()
      channelRef.current = null
    }
  }, [])

  useEffect(() => {
    if (!applyRequested || !hasUpdate || isBusy || Date.now() < deferredUntil) return undefined
    const channel = channelRef.current
    const applyIfSafe = async () => {
      channel?.postMessage({ type: 'check-safe', id: tabIdRef.current })
      await new Promise((resolve) => window.setTimeout(resolve, 450))
      const activePeers = Array.from(peersRef.current.values()).filter((peer) => Date.now() - peer.time < 8000)
      if (activePeers.some((peer) => !peer.safe)) return
      const activate = async () => {
        if (backendVersion) {
          try {
            localStorage.setItem(BACKEND_VERSION_KEY, backendVersion)
          } catch {
            // Reload still applies the backend update when storage is unavailable.
          }
        }
        if (!updateAvailable || !updateServiceWorker) {
          window.location.reload()
          return
        }
        try {
          await updateServiceWorker(false)
        } catch (error) {
          console.error('SahaCollab update activation failed.', error)
        }
      }
      if (navigator.locks?.request) {
        await navigator.locks.request('sahacollab-pwa-activation', { ifAvailable: true }, async (lock) => {
          if (lock) await activate()
        })
      } else {
        const lockKey = 'sahacollab:pwa-activation-lock'
        try {
          const lock = JSON.parse(localStorage.getItem(lockKey) || 'null')
          if (lock?.expires > Date.now() && lock.id !== tabIdRef.current) return
          localStorage.setItem(lockKey, JSON.stringify({ id: tabIdRef.current, expires: Date.now() + 10_000 }))
          await activate()
          localStorage.removeItem(lockKey)
        } catch {
          await activate()
        }
      }
    }
    const timer = window.setTimeout(applyIfSafe, applyRequested ? 0 : 1800)
    return () => window.clearTimeout(timer)
  }, [applyRequested, backendVersion, deferredUntil, hasUpdate, isBusy, peerRevision, updateAvailable])

  useEffect(() => {
    if (!controllerChanged || isBusy) return
    try {
      sessionStorage.setItem(`sahacollab:pwa-reloaded:${APP_VERSION}`, '1')
    } catch {
      // The per-mount guard still prevents a duplicate reload in this page.
    }
    window.location.reload()
  }, [controllerChanged, isBusy])

  useEffect(() => {
    const handlePrompt = (event) => {
      event.preventDefault()
      setInstallPrompt(event)
      setShowInstallHelp(false)
    }
    const handleInstalled = () => {
      setInstalled(true)
      setInstallPrompt(null)
      setShowInstallHelp(false)
    }
    window.addEventListener('beforeinstallprompt', handlePrompt)
    window.addEventListener('appinstalled', handleInstalled)
    const media = window.matchMedia('(display-mode: standalone)')
    const handleDisplayMode = (event) => setInstalled(event.matches)
    media.addEventListener?.('change', handleDisplayMode)
    return () => {
      window.removeEventListener('beforeinstallprompt', handlePrompt)
      window.removeEventListener('appinstalled', handleInstalled)
      media.removeEventListener?.('change', handleDisplayMode)
    }
  }, [])

  const installApp = async () => {
    if (!installPrompt) {
      setShowInstallHelp((value) => !value)
      return
    }
    await installPrompt.prompt()
    await installPrompt.userChoice
    setInstallPrompt(null)
  }

  const deferUpdate = () => {
    setApplyRequested(false)
    setUpdateDismissed(true)
    setDeferredUntil(Date.now() + 60_000)
  }

  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent)
  const safari = ios || (/safari/i.test(navigator.userAgent) && !/chrome|chromium|android/i.test(navigator.userAgent))
  const installInstructions = ios
    ? 'In Safari, tap Share, then choose Add to Home Screen.'
    : safari
      ? 'Use your browser’s Share or File menu and choose Add to Dock or Add to Home Screen.'
      : 'Open your browser menu and choose Install SahaCollab or Install app.'

  return (
    <>
      {!online ? (
        <div role="status" className="fixed inset-x-3 top-3 z-[120] mx-auto flex max-w-lg items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-950 shadow-lg dark:border-amber-700 dark:bg-amber-950 dark:text-amber-100">
          <WifiOff size={17} aria-hidden="true" /> You’re offline. SahaCollab can show its app shell, but changes need a connection to save.
        </div>
      ) : null}

      {import.meta.env.PROD && !installed ? (
        <div className="fixed bottom-4 left-4 z-[110] max-w-[calc(100vw-2rem)]">
          {showInstallHelp ? (
            <div className="mb-2 max-w-xs rounded-xl border border-border bg-surface p-3 text-xs leading-5 text-body shadow-xl">
              <div className="mb-1 font-semibold text-heading">Install SahaCollab</div>
              {installInstructions}
            </div>
          ) : null}
          <button type="button" onClick={installApp} className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-4 py-2.5 text-xs font-semibold text-heading shadow-lg transition hover:bg-surface-2">
            <Download size={15} aria-hidden="true" /> Install SahaCollab
          </button>
        </div>
      ) : null}

      {hasUpdate && !updateDismissed ? (
        <section role="status" aria-live="polite" className="fixed bottom-4 right-4 z-[115] w-[min(24rem,calc(100vw-2rem))] rounded-2xl border border-border bg-surface p-4 shadow-2xl">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-heading">A new version of SahaCollab is ready.</h2>
              <p className="mt-1 text-xs leading-5 text-muted">Your workspace has been updated. Refresh to access the latest improvements.</p>
              {isBusy ? <p className="mt-2 text-xs font-medium text-amber-700 dark:text-amber-300">Your work is being protected. The update will apply when it’s safe.</p> : null}
            </div>
            <button type="button" onClick={deferUpdate} aria-label="Later" className="rounded-lg p-1.5 text-muted transition hover:bg-surface-2 hover:text-heading"><X size={16} aria-hidden="true" /></button>
          </div>
          <div className="mt-3 flex items-center gap-2">
            <button type="button" onClick={() => { setApplyRequested(true); setDeferredUntil(0) }} className="inline-flex items-center gap-2 rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-white transition hover:bg-primary-hover">
              <RefreshCw size={14} aria-hidden="true" /> {isBusy ? 'Update when safe' : 'Update now'}
            </button>
            <button type="button" onClick={deferUpdate} className="rounded-lg px-3 py-2 text-xs font-semibold text-muted transition hover:bg-surface-2 hover:text-heading">Later</button>
          </div>
        </section>
      ) : null}

      <span className="sr-only" aria-hidden="true">SahaCollab version {APP_VERSION}</span>
    </>
  )
}
