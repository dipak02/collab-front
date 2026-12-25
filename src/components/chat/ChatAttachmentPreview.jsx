import { AlertCircle, CheckCircle2, FileText, Loader2, RefreshCw, X } from 'lucide-react'
import { formatFileSize } from './attachmentUtils'

export default function ChatAttachmentPreview({ items, onRemove, onRetry }) {
  if (!items || !items.length) return null

  return (
    <div className="flex w-full flex-wrap gap-2 pb-1">
      {items.map((item) => {
        const isUploading = item.status === 'uploading'
        const isError = item.status === 'error'
        const isReady = item.status === 'ready'
        return (
          <div
            key={item.localId}
            className={`relative flex max-w-[260px] items-center gap-2.5 rounded-xl border p-2 pr-7 shadow-sm transition ${
              isError
                ? 'border-red-200 bg-red-50/70 text-red-900'
                : 'border-[#EAEAEA] bg-white text-[#262626]'
            }`}
          >
            {item.isImage && item.previewUrl ? (
              <img
                src={item.previewUrl}
                alt={item.name}
                className="size-11 shrink-0 rounded-lg border border-[#EAEAEA] object-cover"
              />
            ) : (
              <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-indigo-50 text-indigo-600">
                <FileText size={18} />
              </span>
            )}

            <div className="min-w-0 flex-1">
              <p className="truncate text-[12px] font-medium leading-tight">{item.name}</p>
              <div className="mt-0.5 flex items-center gap-1.5 text-[10.5px] text-[#7A7A7A]">
                <span>{formatFileSize(item.size)}</span>
                {isUploading ? (
                  <span className="inline-flex items-center gap-1 font-medium text-indigo-600">
                    <Loader2 size={10} className="animate-spin" />
                    {item.progress}%
                  </span>
                ) : null}
                {isReady ? (
                  <span className="inline-flex items-center gap-0.5 font-medium text-emerald-600">
                    <CheckCircle2 size={10} />
                    Ready
                  </span>
                ) : null}
                {isError ? (
                  <span className="inline-flex items-center gap-0.5 font-medium text-red-600">
                    <AlertCircle size={10} />
                    Failed
                  </span>
                ) : null}
              </div>

              {isUploading ? (
                <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-indigo-100">
                  <div
                    className="h-full rounded-full bg-indigo-600 transition-all duration-150"
                    style={{ width: `${Math.min(100, Math.max(5, item.progress || 0))}%` }}
                  />
                </div>
              ) : null}

              {isError ? (
                <div className="mt-1 flex items-center gap-2">
                  <span className="truncate text-[10px] text-red-600" title={item.error}>
                    {item.error || 'Upload failed'}
                  </span>
                  <button
                    type="button"
                    onClick={() => onRetry?.(item.localId)}
                    className="inline-flex shrink-0 items-center gap-1 rounded-md bg-red-100 px-1.5 py-0.5 text-[10px] font-semibold text-red-700 hover:bg-red-200"
                  >
                    <RefreshCw size={10} />
                    Retry
                  </button>
                </div>
              ) : null}
            </div>

            <button
              type="button"
              onClick={() => onRemove?.(item.localId)}
              aria-label={`Remove ${item.name}`}
              className="absolute right-1.5 top-1.5 grid size-5 place-items-center rounded-full text-[#7A7A7A] transition hover:bg-[#F1F1F1] hover:text-[#1F1F1F]"
            >
              <X size={12} />
            </button>
          </div>
        )
      })}
    </div>
  )
}
