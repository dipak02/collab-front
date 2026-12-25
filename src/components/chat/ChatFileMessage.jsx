import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Eye, FileSpreadsheet, FileText, Loader2, X } from 'lucide-react'
import api from '../../lib/api'
import { errorMessage } from '../../lib/format'
import { toast } from '../ui'
import AttachmentDownloadButton from './AttachmentDownloadButton'
import { fileExtension, formatFileSize } from './attachmentUtils'

function fileBadge(ext) {
  const clean = ext.replace(/^\./, '').toUpperCase() || 'FILE'
  if (['XLS', 'XLSX'].includes(clean)) return { label: clean, Icon: FileSpreadsheet, tone: 'bg-emerald-50 text-emerald-700' }
  if (clean === 'PDF') return { label: clean, Icon: FileText, tone: 'bg-rose-50 text-rose-700' }
  if (['DOC', 'DOCX'].includes(clean)) return { label: clean, Icon: FileText, tone: 'bg-indigo-50 text-indigo-700' }
  if (['PPT', 'PPTX'].includes(clean)) return { label: clean, Icon: FileText, tone: 'bg-amber-50 text-amber-700' }
  return { label: clean, Icon: FileText, tone: 'bg-slate-100 text-slate-700' }
}

function formatShortTime(value) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
}

export default function ChatFileMessage({ attachment, own = false }) {
  const [previewing, setPreviewing] = useState(false)
  const [pdfUrl, setPdfUrl] = useState('')
  const [previewOpen, setPreviewOpen] = useState(false)

  useEffect(() => {
    if (!previewOpen) return undefined
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setPreviewOpen(false)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [previewOpen])

  useEffect(() => {
    return () => {
      if (pdfUrl) {
        try {
          URL.revokeObjectURL(pdfUrl)
        } catch {
          /* ignore */
        }
      }
    }
  }, [pdfUrl])

  if (!attachment) return null

  const filename = attachment.original_filename || attachment.filename || 'Attachment'
  const ext = (attachment.file_format || attachment.extension || fileExtension(filename)).replace(/^\./, '').toLowerCase()
  const { label, Icon, tone } = fileBadge(ext)
  const isPdf = ext === 'pdf' || (attachment.mime_type || '').toLowerCase() === 'application/pdf'

  const handlePreviewPdf = async () => {
    if (!attachment.download_url || previewing) return
    if (pdfUrl) {
      setPreviewOpen(true)
      return
    }
    setPreviewing(true)
    try {
      const { data } = await api.get(attachment.download_url, { responseType: 'blob' })
      const url = URL.createObjectURL(new Blob([data], { type: 'application/pdf' }))
      setPdfUrl(url)
      setPreviewOpen(true)
    } catch (error) {
      toast.error(errorMessage(error, 'Could not preview this PDF.'))
    } finally {
      setPreviewing(false)
    }
  }

  return (
    <>
      <div
        className={`flex max-w-[340px] items-center gap-3 rounded-xl border p-2.5 shadow-sm transition ${
          own ? 'border-[#E6DDD7] bg-white text-[#1F1F1F]' : 'border-[#EAEAEA] bg-white text-[#1F1F1F]'
        }`}
      >
        <button
          type="button"
          onClick={isPdf ? handlePreviewPdf : undefined}
          className={`grid size-10 shrink-0 place-items-center rounded-lg ${tone} ${isPdf ? 'cursor-pointer hover:opacity-85' : 'cursor-default'}`}
          title={isPdf ? `Preview ${filename}` : filename}
        >
          <Icon size={18} />
        </button>

        <div
          onClick={isPdf ? handlePreviewPdf : undefined}
          className={`min-w-0 flex-1 ${isPdf ? 'cursor-pointer' : ''}`}
        >
          <p className="truncate text-[12.5px] font-semibold text-[#1F1F1F]" title={filename}>
            {filename}
          </p>
          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10.5px] text-[#7A7A7A]">
            <span className="rounded bg-[#F3F4F6] px-1.5 py-0.5 text-[9.5px] font-semibold uppercase tracking-wide text-[#4B5563]">
              {label}
            </span>
            <span>{formatFileSize(attachment.file_size)}</span>
            {attachment.uploaded_at ? <span>· {formatShortTime(attachment.uploaded_at)}</span> : null}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {isPdf ? (
            <button
              type="button"
              onClick={handlePreviewPdf}
              disabled={previewing}
              title="Preview PDF"
              aria-label={`Preview ${filename}`}
              className="grid size-8 place-items-center rounded-lg text-[#6B7280] transition hover:bg-indigo-50 hover:text-indigo-600 disabled:opacity-50"
            >
              {previewing ? <Loader2 size={14} className="animate-spin" /> : <Eye size={15} />}
            </button>
          ) : null}
          <AttachmentDownloadButton
            attachment={attachment}
            cachedUrl={pdfUrl || null}
            title={`Download ${filename}`}
            className="grid size-8 place-items-center rounded-lg bg-indigo-50 text-indigo-600 transition hover:bg-indigo-100 disabled:opacity-50"
            iconSize={15}
          />
        </div>
      </div>

      {previewOpen && pdfUrl
        ? createPortal(
            <div
              className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
              role="dialog"
              aria-modal="true"
              aria-label={filename}
              onMouseDown={(event) => {
                if (event.target === event.currentTarget) setPreviewOpen(false)
              }}
            >
              <div className="flex h-[88vh] w-full max-w-[960px] flex-col overflow-hidden rounded-[18px] bg-[#111111] shadow-2xl">
                <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-semibold text-white">{filename}</p>
                    <p className="mt-0.5 text-[11px] text-white/60">
                      PDF Document · {formatFileSize(attachment.file_size)}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <AttachmentDownloadButton
                      attachment={attachment}
                      cachedUrl={pdfUrl}
                      title={`Download ${filename}`}
                      className="grid size-9 place-items-center rounded-full text-white/80 transition hover:bg-white/10 hover:text-white disabled:opacity-50"
                      iconSize={16}
                    />
                    <button
                      type="button"
                      onClick={() => setPreviewOpen(false)}
                      aria-label="Close PDF preview"
                      className="grid size-9 place-items-center rounded-full text-white/80 transition hover:bg-white/10 hover:text-white"
                    >
                      <X size={18} />
                    </button>
                  </div>
                </div>
                <div className="min-h-0 flex-1 bg-[#1E1E1E]">
                  <iframe src={pdfUrl} title={filename} className="h-full w-full border-0 bg-white" />
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  )
}
