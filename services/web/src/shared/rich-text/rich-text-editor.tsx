import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { ClipboardEvent, KeyboardEvent, ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import type { RichText as RichTextContent, TextSize } from '@/shared/types.ts'
import { LEGACY_FONT_SIZE, fillEditable, marksAt, nodeOfRange, serializeEditable } from './rich-text-dom.ts'
import type { Marks } from './rich-text-model.ts'
import './rich-text-editor.css'

type Command = 'bold' | 'italic' | 'underline'
type SizeChoice = TextSize | 'normal'

const SIZE_CHOICES: readonly SizeChoice[] = ['small', 'normal', 'large', 'xlarge']
const SIZE_LABEL = { small: 'editor.sizeSmall', normal: 'editor.sizeNormal', large: 'editor.sizeLarge', xlarge: 'editor.sizeXlarge' } as const
const SHORTCUTS: Record<string, Command> = { b: 'bold', i: 'italic', u: 'underline' }

type RichTextEditorProps = {
  id: string
  labelledBy: string
  toolbarLabel: string
  /** Read once, when the editor mounts; from then on the editable holds the text. */
  initial: RichTextContent
  onChange: (content: RichTextContent) => void
  describedBy?: string
  invalid?: boolean
  children?: ReactNode
}

/** jsdom has no `execCommand`. */
function execCommand(command: string, value?: string): void {
  if (typeof document.execCommand !== 'function') return
  document.execCommand(command, false, value)
}

function commandState(command: Command): boolean | null {
  if (typeof document.queryCommandState !== 'function') return null
  try {
    return document.queryCommandState(command)
  } catch {
    return null
  }
}

/**
 * The formatting is the browser's own (`execCommand`); only what `serializeEditable` reads back on every
 * change is kept, so nothing else the browser might put in the element is ever saved.
 */
export function RichTextEditor({ id, labelledBy, toolbarLabel, initial, onChange, describedBy, invalid, children }: RichTextEditorProps) {
  const { t } = useTranslation()
  const editable = useRef<HTMLDivElement>(null)
  // The selection inside the editable, kept while a toolbar control has the focus.
  const saved = useRef<Range | null>(null)
  const [marks, setMarks] = useState<Marks>({})
  const [pressed, setPressed] = useState<Record<Command, boolean>>({ bold: false, italic: false, underline: false })

  // Read on mount only: the editable owns its content from then on.
  const initialContent = useRef(initial)
  useLayoutEffect(() => {
    if (editable.current !== null) fillEditable(editable.current, initialContent.current)
  }, [])

  const selectionInside = (): Range | null => {
    const root = editable.current
    const selection = window.getSelection()
    if (root === null || selection === null || selection.rangeCount === 0) return null
    const range = selection.getRangeAt(0)
    return root.contains(range.commonAncestorContainer) ? range : null
  }

  const refreshToolbar = () => {
    const root = editable.current
    const range = selectionInside()
    if (root === null || range === null) return
    saved.current = range.cloneRange()
    const found = marksAt(nodeOfRange(range, root), root)
    setMarks(found)
    setPressed({
      bold: commandState('bold') ?? found.bold === true,
      italic: commandState('italic') ?? found.italic === true,
      underline: commandState('underline') ?? found.underline === true,
    })
  }

  useEffect(() => {
    const onSelection = () => refreshToolbar()
    document.addEventListener('selectionchange', onSelection)
    return () => document.removeEventListener('selectionchange', onSelection)
  })

  const emitChange = () => {
    if (editable.current !== null) onChange(serializeEditable(editable.current))
  }

  const apply = (command: string, value?: string) => {
    const root = editable.current
    if (root === null) return
    // Taken before the focus moves, which may put the caret elsewhere, and put back after it.
    const range = selectionInside()?.cloneRange() ?? saved.current
    root.focus()
    if (range !== null) {
      const selection = window.getSelection()
      selection?.removeAllRanges()
      selection?.addRange(range)
    }
    execCommand('styleWithCSS', 'false')
    execCommand(command, value)
    emitChange()
    refreshToolbar()
  }

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey) return
    const command = SHORTCUTS[event.key.toLowerCase()]
    if (command === undefined) return
    event.preventDefault()
    apply(command)
  }

  const onPaste = (event: ClipboardEvent<HTMLDivElement>) => {
    event.preventDefault()
    const text = event.clipboardData.getData('text/plain')
    if (text !== '') execCommand('insertText', text)
    emitChange()
  }

  const size: SizeChoice = marks.size ?? 'normal'

  return (
    <div className="rich-editor">
      <div className="rich-toolbar" role="toolbar" aria-label={toolbarLabel}>
        <FormatButton label={t('editor.bold')} shortcut="B" pressed={pressed.bold} onPress={() => apply('bold')}>
          <strong>B</strong>
        </FormatButton>
        <FormatButton label={t('editor.italic')} shortcut="I" pressed={pressed.italic} onPress={() => apply('italic')}>
          <em>I</em>
        </FormatButton>
        <FormatButton label={t('editor.underline')} shortcut="U" pressed={pressed.underline} onPress={() => apply('underline')}>
          <u>U</u>
        </FormatButton>
        <select
          className="size-select"
          aria-label={t('editor.textSize')}
          value={size}
          onChange={(event) => apply('fontSize', LEGACY_FONT_SIZE[event.target.value as SizeChoice])}
        >
          {SIZE_CHOICES.map((choice) => (
            <option key={choice} value={choice}>
              {t(SIZE_LABEL[choice])}
            </option>
          ))}
        </select>
        {children}
      </div>
      <div
        ref={editable}
        id={id}
        className="rich-input"
        contentEditable
        role="textbox"
        aria-multiline="true"
        aria-labelledby={labelledBy}
        aria-describedby={describedBy}
        aria-invalid={invalid ? true : undefined}
        spellCheck
        onInput={() => {
          emitChange()
          refreshToolbar()
        }}
        onKeyDown={onKeyDown}
        onPaste={onPaste}
        onDrop={(event) => event.preventDefault()}
      />
    </div>
  )
}

function FormatButton({ label, shortcut, pressed, onPress, children }: { label: string; shortcut: string; pressed: boolean; onPress: () => void; children: ReactNode }) {
  return (
    <button
      className="icon-button format-button"
      type="button"
      aria-label={label}
      aria-pressed={pressed}
      title={`${label} (Ctrl+${shortcut})`}
      // The editable keeps the focus and its selection: the command applies to what is selected.
      onMouseDown={(event) => event.preventDefault()}
      onClick={onPress}
    >
      <span aria-hidden="true">{children}</span>
    </button>
  )
}
