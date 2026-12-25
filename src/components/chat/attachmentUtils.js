export const ALLOWED_IMAGE_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp']
export const ALLOWED_FILE_EXTENSIONS = ['.pdf', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx', '.txt', '.md']
export const ALL_ALLOWED_EXTENSIONS = [...ALLOWED_IMAGE_EXTENSIONS, ...ALLOWED_FILE_EXTENSIONS]
export const MAX_ATTACHMENT_BYTES = 25 * 1024 * 1024

export function formatFileSize(bytes) {
  const size = Number(bytes) || 0
  if (size < 1024) return `${size} B`
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`
  return `${(size / (1024 * 1024)).toFixed(1)} MB`
}

export function fileExtension(filename) {
  const name = String(filename || '')
  const dot = name.lastIndexOf('.')
  return dot >= 0 ? name.slice(dot).toLowerCase() : ''
}

export function isImageFile(fileOrAttachment) {
  if (!fileOrAttachment) return false
  if (typeof fileOrAttachment.is_image === 'boolean') return fileOrAttachment.is_image
  const mime = String(fileOrAttachment.type || fileOrAttachment.mime_type || '').toLowerCase()
  if (mime.startsWith('image/')) return true
  const ext = fileExtension(fileOrAttachment.name || fileOrAttachment.original_filename)
  return ALLOWED_IMAGE_EXTENSIONS.includes(ext)
}

export function validateChatAttachment(file) {
  if (!file) return 'No file selected.'
  const ext = fileExtension(file.name)
  if (!ALL_ALLOWED_EXTENSIONS.includes(ext)) {
    return `Unsupported file type (${ext || 'unknown'}). Allowed: ${ALL_ALLOWED_EXTENSIONS.join(', ')}`
  }
  if (file.size <= 0) return 'Selected file is empty.'
  if (file.size > MAX_ATTACHMENT_BYTES) return 'File exceeds the 25 MB size limit.'
  return null
}

export function triggerBlobDownload(url, filename, revoke = false) {
  const link = document.createElement('a')
  link.href = url
  link.download = filename || 'download'
  link.rel = 'noopener'
  document.body.appendChild(link)
  link.click()
  link.remove()
  if (revoke) window.setTimeout(() => URL.revokeObjectURL(url), 2000)
}
