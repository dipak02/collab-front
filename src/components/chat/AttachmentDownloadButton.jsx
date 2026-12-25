import { useState } from 'react'
import { Download, Loader2 } from 'lucide-react'
import api from '../../lib/api'
import { errorMessage } from '../../lib/format'
import { toast } from '../ui'
import { triggerBlobDownload } from './attachmentUtils'

export default function AttachmentDownloadButton({
  attachment,
  cachedUrl = null,
  className = '',
  iconSize = 15,
  label = '',
  title = 'Download',
}) {
  const [downloading, setDownloading] = useState(false)
  const [progress, setProgress] = useState(0)

  const filename = attachment?.original_filename || attachment?.filename || 'download'

  const handleDownload = async (event) => {
    event?.stopPropagation?.()
    if (!attachment || downloading) return
    if (cachedUrl) {
      triggerBlobDownload(cachedUrl, filename)
      return
    }
    if (!attachment.download_url) return
    setDownloading(true)
    setProgress(0)
    try {
      const { data } = await api.get(attachment.download_url, {
        responseType: 'blob',
        onDownloadProgress: (evt) => {
          if (evt.total) {
            setProgress(Math.round((evt.loaded * 100) / evt.total))
          }
        },
      })
      const url = URL.createObjectURL(data)
      triggerBlobDownload(url, filename, true)
    } catch (error) {
      toast.error(errorMessage(error, `Could not download ${filename}.`))
    } finally {
      setDownloading(false)
      setProgress(0)
    }
  }

  return (
    <button
      type="button"
      onClick={handleDownload}
      disabled={downloading}
      aria-label={`Download ${filename}`}
      title={title}
      className={className}
    >
      {downloading ? (
        <span className="inline-flex items-center gap-1">
          <Loader2 size={iconSize} className="animate-spin" />
          {progress > 0 ? <span className="text-[10px] font-medium">{progress}%</span> : null}
        </span>
      ) : (
        <>
          <Download size={iconSize} />
          {label ? <span>{label}</span> : null}
        </>
      )}
    </button>
  )
}
