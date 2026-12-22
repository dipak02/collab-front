import { useState } from 'react'
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Code2,
  Heading1,
  Heading2,
  Heading3,
  Highlighter,
  Image as ImageIcon,
  Italic,
  Link2,
  List as ListIcon,
  ListOrdered,
  ListTodo,
  Minus,
  Quote,
  Redo2,
  Strikethrough,
  Table as TableIcon,
  Underline as UnderlineIcon,
  Undo2,
  Unlink,
} from 'lucide-react'
import { EditorContent, useEditor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import UnderlineExtension from '@tiptap/extension-underline'
import Highlight from '@tiptap/extension-highlight'
import TextAlign from '@tiptap/extension-text-align'
import LinkExtension from '@tiptap/extension-link'
import ImageExtension from '@tiptap/extension-image'
import { Table as TableExtension } from '@tiptap/extension-table'
import TableRow from '@tiptap/extension-table-row'
import TableCell from '@tiptap/extension-table-cell'
import TableHeader from '@tiptap/extension-table-header'
import TaskList from '@tiptap/extension-task-list'
import TaskItem from '@tiptap/extension-task-item'
import { cls } from '../lib/format'
import { Button, Skeleton } from './ui'

const EMPTY_DOC = { type: 'doc', content: [{ type: 'paragraph' }] }

function normalizeContent(content) {
  return content && typeof content === 'object' && content.type === 'doc' ? content : EMPTY_DOC
}

function ToolButton({ icon: Icon, label, active = false, disabled = false, onClick }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      className={cls(
        'inline-flex size-8 shrink-0 items-center justify-center rounded-lg transition disabled:cursor-not-allowed disabled:opacity-40',
        active
          ? 'bg-indigo-50 text-primary dark:bg-indigo-500/20 dark:text-indigo-300'
          : 'text-muted hover:bg-surface-2 hover:text-heading',
      )}
    >
      <Icon size={16} aria-hidden="true" />
    </button>
  )
}

function ToolDivider() {
  return <span className="mx-1 hidden h-5 w-px shrink-0 bg-border sm:block" aria-hidden="true" />
}

export default function RichTextEditor({ initialContent, onChange }) {
  const [panel, setPanel] = useState(null)
  const [linkValue, setLinkValue] = useState('')
  const [imageValue, setImageValue] = useState('')
  const [panelError, setPanelError] = useState('')

  const editor = useEditor({
    extensions: [
      StarterKit,
      UnderlineExtension,
      Highlight,
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
      LinkExtension.configure({ openOnClick: false, autolink: true, protocols: ['http', 'https', 'mailto'] }),
      ImageExtension.configure({
        allowBase64: false,
        HTMLAttributes: { loading: 'lazy', decoding: 'async' },
      }),
      TableExtension.configure({ resizable: true }),
      TableRow,
      TableHeader,
      TableCell,
      TaskList,
      TaskItem.configure({ nested: true }),
    ],
    content: normalizeContent(initialContent),
    onUpdate: ({ editor: activeEditor }) => onChange(activeEditor.getJSON()),
    editorProps: {
      attributes: {
        class: 'prose-editor min-h-[420px] px-4 py-4 sm:px-6 sm:py-5',
        spellcheck: 'true',
      },
    },
  })

  if (!editor) {
    return (
      <div className="rounded-xl border border-border bg-surface-2/40 p-5">
        <div className="flex flex-wrap gap-2">
          {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((item) => (
            <Skeleton key={item} className="size-8" />
          ))}
        </div>
        <div className="mt-6 space-y-3">
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-5/6" />
          <Skeleton className="h-4 w-2/3" />
        </div>
      </div>
    )
  }

  const openLinkPanel = () => {
    setPanel((current) => (current === 'link' ? null : 'link'))
    setLinkValue(editor.getAttributes('link')?.href || '')
    setImageValue('')
    setPanelError('')
  }

  const openImagePanel = () => {
    setPanel((current) => (current === 'image' ? null : 'image'))
    setImageValue('')
    setLinkValue('')
    setPanelError('')
  }

  const removeLink = () => {
    editor.chain().focus().extendMarkRange('link').unsetLink().run()
    setPanel(null)
    setPanelError('')
    setLinkValue('')
  }

  const applyLink = (event) => {
    event.preventDefault()
    let raw = linkValue.trim()
    if (!raw) {
      removeLink()
      return
    }
    if (!/^[a-z][a-z0-9+.-]*:/i.test(raw)) raw = `https://${raw}`
    let url
    try {
      url = new URL(raw)
    } catch {
      setPanelError('Enter a valid link, for example https://example.com or name@company.com.')
      return
    }
    if (url.protocol === 'mailto:') {
      // mailto URLs are valid as long as there is a recipient after the scheme.
      if (!raw.slice(7).trim()) {
        setPanelError('Enter an email address after mailto:.')
        return
      }
    } else if (!['http:', 'https:'].includes(url.protocol)) {
      setPanelError('Only https://, http://, and mailto: links are allowed.')
      return
    }
    editor.chain().focus().extendMarkRange('link').setLink({ href: raw }).run()
    setPanel(null)
    setPanelError('')
    setLinkValue('')
  }

  const applyImage = (event) => {
    event.preventDefault()
    const raw = imageValue.trim()
    if (!raw) {
      setPanelError('Enter an image URL starting with https://.')
      return
    }
    let url
    try {
      url = new URL(raw)
    } catch {
      setPanelError('Enter a valid image URL starting with https://.')
      return
    }
    if (url.protocol !== 'https:') {
      setPanelError('Images must be loaded over HTTPS.')
      return
    }
    editor.chain().focus().setImage({ src: url.toString() }).run()
    setPanel(null)
    setPanelError('')
    setImageValue('')
  }

  const text = editor.getText()
  const words = text.trim() ? text.trim().split(/\s+/).length : 0
  const characters = text.length

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-surface">
      <div className="hide-scrollbar flex flex-wrap items-center gap-0.5 border-b border-border bg-surface-2/60 px-2 py-1.5 sm:px-3">
        <ToolButton icon={Undo2} label="Undo" disabled={!editor.can().undo()} onClick={() => editor.chain().focus().undo().run()} />
        <ToolButton icon={Redo2} label="Redo" disabled={!editor.can().redo()} onClick={() => editor.chain().focus().redo().run()} />
        <ToolDivider />
        <ToolButton icon={Heading1} label="Heading 1" active={editor.isActive('heading', { level: 1 })} onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()} />
        <ToolButton icon={Heading2} label="Heading 2" active={editor.isActive('heading', { level: 2 })} onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()} />
        <ToolButton icon={Heading3} label="Heading 3" active={editor.isActive('heading', { level: 3 })} onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()} />
        <ToolDivider />
        <ToolButton icon={Bold} label="Bold" active={editor.isActive('bold')} onClick={() => editor.chain().focus().toggleBold().run()} />
        <ToolButton icon={Italic} label="Italic" active={editor.isActive('italic')} onClick={() => editor.chain().focus().toggleItalic().run()} />
        <ToolButton icon={UnderlineIcon} label="Underline" active={editor.isActive('underline')} onClick={() => editor.chain().focus().toggleUnderline().run()} />
        <ToolButton icon={Strikethrough} label="Strikethrough" active={editor.isActive('strike')} onClick={() => editor.chain().focus().toggleStrike().run()} />
        <ToolButton icon={Highlighter} label="Highlight" active={editor.isActive('highlight')} onClick={() => editor.chain().focus().toggleHighlight().run()} />
        <ToolDivider />
        <ToolButton icon={AlignLeft} label="Align left" active={editor.isActive({ textAlign: 'left' })} onClick={() => editor.chain().focus().setTextAlign('left').run()} />
        <ToolButton icon={AlignCenter} label="Align center" active={editor.isActive({ textAlign: 'center' })} onClick={() => editor.chain().focus().setTextAlign('center').run()} />
        <ToolButton icon={AlignRight} label="Align right" active={editor.isActive({ textAlign: 'right' })} onClick={() => editor.chain().focus().setTextAlign('right').run()} />
        <ToolDivider />
        <ToolButton icon={ListIcon} label="Bullet list" active={editor.isActive('bulletList')} onClick={() => editor.chain().focus().toggleBulletList().run()} />
        <ToolButton icon={ListOrdered} label="Numbered list" active={editor.isActive('orderedList')} onClick={() => editor.chain().focus().toggleOrderedList().run()} />
        <ToolButton icon={ListTodo} label="Task list" active={editor.isActive('taskList')} onClick={() => editor.chain().focus().toggleTaskList().run()} />
        <ToolButton icon={Quote} label="Quote" active={editor.isActive('blockquote')} onClick={() => editor.chain().focus().toggleBlockquote().run()} />
        <ToolButton icon={Code2} label="Code block" active={editor.isActive('codeBlock')} onClick={() => editor.chain().focus().toggleCodeBlock().run()} />
        <ToolButton icon={Minus} label="Horizontal rule" onClick={() => editor.chain().focus().setHorizontalRule().run()} />
        <ToolDivider />
        <ToolButton icon={TableIcon} label="Insert table" active={editor.isActive('table')} onClick={() => editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()} />
        <ToolButton icon={Link2} label="Add or edit link" active={editor.isActive('link') || panel === 'link'} onClick={openLinkPanel} />
        <ToolButton icon={ImageIcon} label="Insert image" active={panel === 'image'} onClick={openImagePanel} />
      </div>

      {editor.isActive('table') ? (
        <div className="flex flex-wrap items-center gap-1.5 border-b border-border bg-indigo-50/60 px-3 py-2 text-xs dark:bg-indigo-500/10">
          <span className="mr-1 font-semibold text-primary">Table</span>
          <button type="button" className="rounded-md bg-surface px-2 py-1 font-medium text-body shadow-sm transition hover:text-primary" onClick={() => editor.chain().focus().addRowAfter().run()}>
            Add row
          </button>
          <button type="button" className="rounded-md bg-surface px-2 py-1 font-medium text-body shadow-sm transition hover:text-primary" onClick={() => editor.chain().focus().addColumnAfter().run()}>
            Add column
          </button>
          <button type="button" className="rounded-md bg-surface px-2 py-1 font-medium text-body shadow-sm transition hover:text-primary" onClick={() => editor.chain().focus().deleteRow().run()}>
            Delete row
          </button>
          <button type="button" className="rounded-md bg-surface px-2 py-1 font-medium text-body shadow-sm transition hover:text-primary" onClick={() => editor.chain().focus().deleteColumn().run()}>
            Delete column
          </button>
          <button type="button" className="rounded-md bg-surface px-2 py-1 font-medium text-rose-600 shadow-sm transition hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/15" onClick={() => editor.chain().focus().deleteTable().run()}>
            Delete table
          </button>
        </div>
      ) : null}

      {panel === 'link' ? (
        <form onSubmit={applyLink} className="border-b border-border bg-surface-2/60 px-3 py-3" noValidate>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <input
              type="text"
              value={linkValue}
              onChange={(event) => {
                setLinkValue(event.target.value)
                setPanelError('')
              }}
              placeholder="https://example.com or name@company.com"
              className="input input-sm min-w-0 flex-1"
              aria-label="Link URL"
              autoFocus
            />
            <div className="flex flex-wrap items-center gap-1.5">
              <Button type="submit" size="sm" icon={Link2}>
                {linkValue.trim() ? 'Apply link' : 'Remove link'}
              </Button>
              {editor.isActive('link') && linkValue.trim() ? (
                <Button type="button" size="sm" variant="ghost" icon={Unlink} onClick={removeLink}>
                  Remove
                </Button>
              ) : null}
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => {
                  setPanel(null)
                  setPanelError('')
                }}
              >
                Cancel
              </Button>
            </div>
          </div>
          {panelError ? (
            <p className="field-error" role="alert">
              {panelError}
            </p>
          ) : (
            <p className="mt-1.5 text-xs text-muted">Select text first to turn it into a link. Allowed: https://, http://, and mailto:.</p>
          )}
        </form>
      ) : null}

      {panel === 'image' ? (
        <form onSubmit={applyImage} className="border-b border-border bg-surface-2/60 px-3 py-3" noValidate>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <input
              type="url"
              value={imageValue}
              onChange={(event) => {
                setImageValue(event.target.value)
                setPanelError('')
              }}
              placeholder="https://images.example.com/photo.png"
              className="input input-sm min-w-0 flex-1"
              aria-label="Image URL"
              autoFocus
            />
            <div className="flex flex-wrap items-center gap-1.5">
              <Button type="submit" size="sm" icon={ImageIcon}>
                Insert image
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => {
                  setPanel(null)
                  setPanelError('')
                }}
              >
                Cancel
              </Button>
            </div>
          </div>
          {panelError ? (
            <p className="field-error" role="alert">
              {panelError}
            </p>
          ) : (
            <p className="mt-1.5 text-xs text-muted">Images must be served over HTTPS. The image is embedded at the cursor position.</p>
          )}
        </form>
      ) : null}

      <EditorContent editor={editor} />

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-4 py-2.5 text-[11px] text-muted sm:px-6">
        <span className="tabular-nums">
          {words} {words === 1 ? 'word' : 'words'} · {characters} {characters === 1 ? 'character' : 'characters'}
        </span>
        <span>Changes save automatically</span>
      </div>
    </div>
  )
}
