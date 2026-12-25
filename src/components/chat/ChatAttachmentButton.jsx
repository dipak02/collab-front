import { useEffect, useRef, useState } from 'react'
import { FileText, Image as ImageIcon, Paperclip } from 'lucide-react'
import { ALLOWED_FILE_EXTENSIONS, ALLOWED_IMAGE_EXTENSIONS } from './attachmentUtils'

export default function ChatAttachmentButton({ onSelectFiles, disabled = false }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const containerRef = useRef(null)
  const imageInputRef = useRef(null)
  const fileInputRef = useRef(null)

  useEffect(() => {
    if (!menuOpen) return undefined
    const handlePointerDown = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setMenuOpen(false)
      }
    }
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setMenuOpen(false)
    }
    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [menuOpen])

  const handleFiles = (event) => {
    const files = Array.from(event.target.files || [])
    event.target.value = ''
    setMenuOpen(false)
    if (files.length && onSelectFiles) onSelectFiles(files)
  }

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setMenuOpen((prev) => !prev)}
        disabled={disabled}
        aria-label="Attach image or file"
        aria-expanded={menuOpen}
        title="Attach image or file"
        className="grid size-10 shrink-0 place-items-center rounded-[14px] text-[#7A7A7A] transition hover:bg-[#EFEFEF] hover:text-indigo-600 disabled:opacity-40"
      >
        <Paperclip size={17} />
      </button>

      {menuOpen ? (
        <div
          role="menu"
          className="absolute bottom-12 left-0 z-30 w-48 overflow-hidden rounded-xl border border-[#EAEAEA] bg-white p-1.5 shadow-lg"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => imageInputRef.current?.click()}
            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[13px] font-medium text-[#262626] transition hover:bg-indigo-50 hover:text-indigo-700"
          >
            <ImageIcon size={16} className="shrink-0 text-indigo-600" />
            <span>Upload Image</span>
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => fileInputRef.current?.click()}
            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[13px] font-medium text-[#262626] transition hover:bg-indigo-50 hover:text-indigo-700"
          >
            <FileText size={16} className="shrink-0 text-indigo-600" />
            <span>Upload File</span>
          </button>
        </div>
      ) : null}

      <input
        ref={imageInputRef}
        type="file"
        multiple
        accept={ALLOWED_IMAGE_EXTENSIONS.join(',')}
        className="hidden"
        onChange={handleFiles}
      />
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept={ALLOWED_FILE_EXTENSIONS.join(',')}
        className="hidden"
        onChange={handleFiles}
      />
    </div>
  )
}
