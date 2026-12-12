import type { RichText, Run, TextSize } from '@/shared/types.ts'
import { makeRun, normalizeRichText } from './rich-text-model.ts'
import type { Marks } from './rich-text-model.ts'

// Formatted text is HTML only inside the editable element and never leaves it as HTML: what is saved is
// what `serializeEditable` reads out, text and the four marks (bold, italic, underline, size), so links,
// colours, scripts and images are dropped. Loading builds the nodes one by one, never through innerHTML.

/** `document.execCommand('fontSize')` takes the legacy sizes 1–7; the editor uses four of them. */
export const LEGACY_FONT_SIZE: Record<TextSize | 'normal', string> = { small: '2', normal: '3', large: '5', xlarge: '6' }

export function sizeOfLegacy(value: string): TextSize | undefined | null {
  const trimmed = value.trim()
  if (!/^[+-]?\d+$/.test(trimmed)) return null
  const size = /^[+-]/.test(trimmed) ? 3 + Number(trimmed) : Number(trimmed)
  if (size <= 2) return 'small'
  if (size === 3) return undefined
  if (size <= 5) return 'large'
  return 'xlarge'
}

/** Never read: what they hold is not text a person typed. */
const SKIPPED = new Set(['SCRIPT', 'STYLE', 'TEMPLATE', 'NOSCRIPT', 'IFRAME', 'OBJECT', 'EMBED', 'SVG', 'MATH', 'IMG', 'VIDEO', 'AUDIO', 'CANVAS', 'HEAD', 'TITLE', 'META', 'LINK', 'INPUT', 'TEXTAREA', 'SELECT', 'BUTTON'])

const BLOCKS = new Set([
  'ADDRESS', 'ARTICLE', 'ASIDE', 'BLOCKQUOTE', 'DD', 'DIV', 'DL', 'DT', 'FIELDSET', 'FIGCAPTION', 'FIGURE', 'FOOTER', 'FORM',
  'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'HEADER', 'HR', 'LI', 'MAIN', 'NAV', 'OL', 'P', 'PRE', 'SECTION', 'TABLE', 'TR', 'UL',
])

function boldOfWeight(weight: string): boolean | null {
  if (weight === 'bold' || weight === 'bolder') return true
  if (weight === 'normal' || weight === 'lighter') return false
  const number = Number(weight)
  return Number.isFinite(number) && weight !== '' ? number >= 600 : null
}

/** Only the four marks are read; any other style is ignored. */
export function marksOf(element: Element, around: Marks): Marks {
  const marks: Marks = { ...around }
  const tag = element.tagName.toUpperCase()
  if (tag === 'B' || tag === 'STRONG') marks.bold = true
  if (tag === 'I' || tag === 'EM') marks.italic = true
  if (tag === 'U' || tag === 'INS') marks.underline = true
  if (tag === 'FONT' && element.hasAttribute('size')) {
    const size = sizeOfLegacy(element.getAttribute('size') ?? '')
    if (size === undefined) delete marks.size
    else if (size !== null) marks.size = size
  }
  const style = (element as HTMLElement).style as CSSStyleDeclaration | undefined
  if (style !== undefined) {
    const bold = boldOfWeight(style.fontWeight)
    if (bold === true) marks.bold = true
    if (bold === false) delete marks.bold
    if (style.fontStyle === 'italic' || style.fontStyle === 'oblique') marks.italic = true
    if (style.fontStyle === 'normal') delete marks.italic
    if (`${style.textDecorationLine} ${style.textDecoration}`.includes('underline')) marks.underline = true
  }
  return marks
}

export function serializeEditable(root: Node): RichText {
  const paragraphs: Run[][] = []
  // The line text is being added to; null between blocks, until something needs a line.
  let current: Run[] | null = null
  const currentLine = () => {
    if (current === null) {
      current = []
      paragraphs.push(current)
    }
    return current
  }
  const endLine = () => {
    current = null
  }

  const serializeNode = (node: Node, marks: Marks) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const pieces = (node.nodeValue ?? '').split(/\r?\n/)
      pieces.forEach((piece, index) => {
        if (index > 0) {
          currentLine()
          endLine()
        }
        if (piece !== '') currentLine().push(makeRun(piece, marks))
      })
      return
    }
    if (node.nodeType !== Node.ELEMENT_NODE && node.nodeType !== Node.DOCUMENT_FRAGMENT_NODE) return
    if (node.nodeType === Node.DOCUMENT_FRAGMENT_NODE) {
      for (const child of Array.from(node.childNodes)) serializeNode(child, marks)
      return
    }
    const element = node as Element
    const tag = element.tagName.toUpperCase()
    if (SKIPPED.has(tag)) return
    if (tag === 'BR') {
      // A <br> ends its line; one that ends a block is only there to give an empty line its height.
      currentLine()
      endLine()
      return
    }
    const block = BLOCKS.has(tag)
    if (block) endLine()
    const inner = marksOf(element, marks)
    for (const child of Array.from(element.childNodes)) serializeNode(child, inner)
    if (block) endLine()
  }

  for (const child of Array.from(root.childNodes)) serializeNode(child, {})
  return normalizeRichText({ paragraphs: paragraphs.map((runs) => ({ runs })) })
}

/** The elements execCommand writes, nested as it nests them. */
function runNode(document: Document, run: Run): Node {
  let node: Node = document.createTextNode(run.text)
  const wrapIn = (tag: string) => {
    const element = document.createElement(tag)
    element.appendChild(node)
    node = element
  }
  if (run.bold) wrapIn('b')
  if (run.italic) wrapIn('i')
  if (run.underline) wrapIn('u')
  if (run.size !== undefined) {
    wrapIn('font')
    ;(node as Element).setAttribute('size', LEGACY_FONT_SIZE[run.size])
  }
  return node
}

export function fillEditable(root: HTMLElement, content: RichText): void {
  const document = root.ownerDocument
  const lines = content.paragraphs.map((paragraph) => {
    const div = document.createElement('div')
    if (paragraph.runs.length === 0) div.appendChild(document.createElement('br'))
    for (const run of paragraph.runs) div.appendChild(runNode(document, run))
    return div
  })
  root.replaceChildren(...lines)
}

export function marksAt(node: Node | null, root: Node): Marks {
  const chain: Element[] = []
  for (let at = node; at !== null && at !== root; at = at.parentNode) if (at.nodeType === Node.ELEMENT_NODE) chain.unshift(at as Element)
  return chain.reduce<Marks>((marks, element) => marksOf(element, marks), {})
}

/** The node whose marks a selection shows: the first text it actually covers, not one it only touches at an edge. */
export function nodeOfRange(range: Range, root: Node): Node {
  if (range.collapsed) return range.startContainer
  const walker = root.ownerDocument!.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  for (let text = walker.nextNode(); text !== null; text = walker.nextNode()) {
    if (!range.intersectsNode(text)) continue
    if (text === range.startContainer && range.startOffset >= (text.nodeValue ?? '').length) continue
    if (text === range.endContainer && range.endOffset === 0) continue
    return text
  }
  return range.startContainer
}
