import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Loader2, X } from 'lucide-react'
import api from '../../lib/api'
import AttachmentDownloadButton from './AttachmentDownloadButton'
import { formatFileSize } from './attachmentUtils'

function formatTimestamp(value) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
}

export default function ImageLightbox({ item, fallbackSrc = '', onClose }) {
  const [fullSrc, setFullSrc] = useState(fallbackSrc || item?.previewSrc || '')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!item) return undefined
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onClose?.()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [item, onClose])

  useEffect(() => {
    if (!item?.download_url) {
      setFullSrc(fallbackSrc || item?.previewSrc || '')
      return undefined
    }
    let cancelled = false
    let objectUrl = ''
    setFullSrc(fallbackSrc || item.previewSrc || '')
    setLoading(true)
    api
      .get(item.download_url, { responseType: 'blob' })
      .then(({ data }) => {
        if (cancelled) return
        objectUrl = URL.createObjectURL(data)
        setFullSrc(objectUrl)
      })
      .catch(() => {
        /* keep fallbackSrc if full image fetch fails */
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
      if (objectUrl) {
        try {
          URL.revokeObjectURL(objectUrl)
        } catch {
          /* ignore */
        }
      }
    }
  }, [item, fallbackSrc])

  if (!item) return null

  const filename = item.original_filename || item.filename || 'Shared image'
  const dims = item.width && item.height ? ` · ${item.width}×${item.height}` : ''
  const sizeLabel = item.file_size ? ` · ${formatFileSize(item.file_size)}` : ''

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={filename}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose?.()
      }}
    >
      <div className="flex max-h-full w-full max-w-[920px] flex-col overflow-hidden rounded-[18px] bg-[#111111] shadow-2xl">
        <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
          <div className="min-w-0">
            <p className="truncate text-[13px] font-semibold text-white">{filename}</p>
            <p className="mt-0.5 text-[11px] text-white/60">
              Shared by {item.uploader_name || item.sender_name || 'Member'}
              {item.uploaded_at ? ` · ${formatTimestamp(item.uploaded_at)}` : ''}
              {dims}
              {sizeLabel}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <AttachmentDownloadButton
              attachment={item}
              cachedUrl={fullSrc || null}
              title="Download image"
              className="grid size-9 place-items-center rounded-full text-white/80 transition hover:bg-white/10 hover:text-white disabled:opacity-50"
              iconSize={16}
            />
            <button
              type="button"
              onClick={onClose}
              aria-label="Close preview"
              className="grid size-9 place-items-center rounded-full text-white/80 transition hover:bg-white/10 hover:text-white"
            >
              <X size={18} />
            </button>
          </div>
        </div>
        <div className="relative flex min-h-[240px] flex-1 items-center justify-center overflow-auto bg-black/40 p-3">
          {fullSrc ? (
            <img
              src={fullSrc}
              alt={filename}
              className="max-h-[74vh] w-auto max-w-full rounded-[10px] object-contain"
            />
          ) : (
            <Loader2 size={24} className="animate-spin text-white/75" />
          )}
          {loading && fullSrc ? (
            <span className="absolute bottom-4 right-4 inline-flex items-center gap-1.5 rounded-full bg-black/70 px-2.5 py-1 text-[11px] text-white/85">
              <Loader2 size={12} className="animate-spin" />
              Loading full resolution…
            </span>
          ) : null}
        </div>
      </div>
    </div>,
    document.body,
  )
}
