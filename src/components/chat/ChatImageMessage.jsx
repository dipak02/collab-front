import { useEffect, useState } from 'react'
import { AlertCircle, Image as ImageIcon, Loader2, RefreshCw } from 'lucide-react'
import api from '../../lib/api'
import AttachmentDownloadButton from './AttachmentDownloadButton'
import { formatFileSize } from './attachmentUtils'

function ImageThumbnailTile({ attachment, cachedUrl, onCachedUrl, onOpenLightbox, single = false }) {
  const [blobUrl, setBlobUrl] = useState(cachedUrl || '')
  const [loading, setLoading] = useState(!cachedUrl)
  const [failed, setFailed] = useState(false)
  const [retryCount, setRetryCount] = useState(0)

  const url = attachment.thumbnail_url || attachment.download_url
  const key = String(attachment.id)

  useEffect(() => {
    if (cachedUrl) {
      setBlobUrl(cachedUrl)
      setLoading(false)
      setFailed(false)
      return undefined
    }
    if (!url) {
      setLoading(false)
      setFailed(true)
      return undefined
    }
    let cancelled = false
    let createdUrl = ''
    setLoading(true)
    setFailed(false)
    api
      .get(url, { responseType: 'blob' })
      .then(({ data }) => {
        if (cancelled) return
        createdUrl = URL.createObjectURL(data)
        setBlobUrl(createdUrl)
        setLoading(false)
        onCachedUrl?.(key, createdUrl)
      })
      .catch(() => {
        if (!cancelled) {
          setLoading(false)
          setFailed(true)
        }
      })
    return () => {
      cancelled = true
      if (createdUrl && !onCachedUrl) {
        try {
          URL.revokeObjectURL(createdUrl)
        } catch {
          /* ignore */
        }
      }
    }
  }, [key, url, cachedUrl, retryCount, onCachedUrl])

  const filename = attachment.original_filename || attachment.filename || 'Image'
  const dims = attachment.width && attachment.height ? `${attachment.width}×${attachment.height}` : ''

  if (loading) {
    return (
      <div
        className={`flex items-center justify-center rounded-xl border border-[#EAEAEA] bg-[#F5F5F7] ${
          single ? 'h-48 w-64' : 'aspect-square w-full'
        }`}
      >
        <div className="flex flex-col items-center gap-1.5 text-[#8A8A8A]">
          <Loader2 size={18} className="animate-spin text-indigo-600" />
          <span className="text-[11px]">Loading image…</span>
        </div>
      </div>
    )
  }

  if (failed || !blobUrl) {
    return (
      <div
        className={`flex flex-col items-center justify-center gap-2 rounded-xl border border-[#EAEAEA] bg-[#FAFAFA] p-4 text-center ${
          single ? 'h-40 w-64' : 'aspect-square w-full'
        }`}
      >
        <AlertCircle size={18} className="text-amber-500" />
        <p className="max-w-full truncate text-[11.5px] font-medium text-[#555]">{filename}</p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setRetryCount((c) => c + 1)}
            className="inline-flex items-center gap-1 rounded-lg border border-[#EAEAEA] bg-white px-2 py-1 text-[11px] font-medium text-[#333] hover:bg-[#F5F5F5]"
          >
            <RefreshCw size={11} />
            Retry
          </button>
          <AttachmentDownloadButton
            attachment={attachment}
            className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2 py-1 text-[11px] font-medium text-white hover:bg-indigo-700"
            iconSize={11}
            label="Save"
          />
        </div>
      </div>
    )
  }

  return (
    <div
      className={`group relative overflow-hidden rounded-xl border border-[#EAEAEA] bg-white ${
        single ? 'max-w-[340px]' : 'aspect-square w-full'
      }`}
    >
      <button
        type="button"
        onClick={() => onOpenLightbox?.({ ...attachment, filename, previewSrc: blobUrl })}
        className="block h-full w-full focus:outline-none"
      >
        <img
          src={blobUrl}
          alt={filename}
          loading="lazy"
          className={single ? 'max-h-72 w-auto max-w-full object-contain' : 'h-full w-full object-cover'}
        />
      </button>
      <AttachmentDownloadButton
        attachment={attachment}
        cachedUrl={attachment.thumbnail_url ? null : blobUrl}
        title={`Download ${filename}`}
        className="absolute right-2 top-2 grid size-8 place-items-center rounded-full bg-black/65 text-white opacity-0 shadow transition hover:bg-black/85 group-hover:opacity-100 focus:opacity-100"
      />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 bg-gradient-to-t from-black/70 via-black/30 to-transparent px-2.5 py-1.5 text-[10.5px] text-white opacity-0 transition group-hover:opacity-100">
        <span className="inline-flex min-w-0 items-center gap-1 truncate">
          <ImageIcon size={11} className="shrink-0" />
          <span className="truncate">{filename}</span>
        </span>
        <span className="shrink-0 opacity-85">{dims || formatFileSize(attachment.file_size)}</span>
      </div>
    </div>
  )
}

export default function ChatImageMessage({ attachments, mediaBlobs = {}, onCacheMediaBlob, onOpenLightbox }) {
  if (!attachments || !attachments.length) return null
  const single = attachments.length === 1

  return (
    <div className={single ? 'flex flex-col gap-1.5' : 'grid max-w-[360px] grid-cols-2 gap-1.5'}>
      {attachments.map((attachment) => (
        <ImageThumbnailTile
          key={String(attachment.id)}
          attachment={attachment}
          cachedUrl={mediaBlobs[String(attachment.id)]}
          onCachedUrl={onCacheMediaBlob}
          onOpenLightbox={onOpenLightbox}
          single={single}
        />
      ))}
    </div>
  )
}
