import { describe, expect, it } from 'vitest'

import type { RichText } from '@/shared/types.ts'
import { fillEditable, marksAt, serializeEditable, sizeOfLegacy } from './rich-text-dom.ts'
import { isTooLong, normalizeRuns, plainTextOf, richTextFromPlain } from './rich-text-model.ts'

/** As the browser (or a paste) would have left it. Test input only. */
function editable(html: string): HTMLDivElement {
  const root = document.createElement('div')
  root.innerHTML = html
  return root
}

const serialize = (html: string) => serializeEditable(editable(html))

describe('serializing the editor (ST-2.7)', () => {
  it('reads the lines Chrome writes: a bare first line, a <div> per line, <div><br></div> for an empty one', () => {
    expect(serialize('First<div>Second <b>bold</b></div><div><br></div><div>Last</div>')).toEqual({
      paragraphs: [
        { runs: [{ text: 'First' }] },
        { runs: [{ text: 'Second ' }, { text: 'bold', bold: true }] },
        { runs: [] },
        { runs: [{ text: 'Last' }] },
      ],
    })
  })

  it('a <br> ends a line; two make an empty one; a trailing one is only a placeholder', () => {
    expect(serialize('a<br>b<br><br>c<br>')).toEqual({ paragraphs: [{ runs: [{ text: 'a' }] }, { runs: [{ text: 'b' }] }, { runs: [] }, { runs: [{ text: 'c' }] }] })
    expect(serialize('<p>a</p><p>b<br></p>')).toEqual({ paragraphs: [{ runs: [{ text: 'a' }] }, { runs: [{ text: 'b' }] }] })
  })

  it('what the toolbar writes: <b>/<strong>, <i>/<em>, <u>, and <font size> as small, large and extra large', () => {
    expect(serialize('<b>B</b><strong>S</strong> <i>I</i><em>E</em> <u>U</u>').paragraphs[0]!.runs).toEqual([
      { text: 'BS', bold: true },
      { text: ' ' },
      { text: 'IE', italic: true },
      { text: ' ' },
      { text: 'U', underline: true },
    ])
    expect(serialize('<font size="2">s</font><font size="3">n</font><font size="5">l</font><font size="6">x</font>').paragraphs[0]!.runs).toEqual([
      { text: 's', size: 'small' },
      { text: 'n' },
      { text: 'l', size: 'large' },
      { text: 'x', size: 'xlarge' },
    ])
  })

  it('marks nest and the innermost size wins; "Normal" inside "Large" is normal again', () => {
    expect(serialize('<font size="5"><b>big <i>both</i></b><font size="3"> plain</font></font>').paragraphs[0]!.runs).toEqual([
      { text: 'big ', bold: true, size: 'large' },
      { text: 'both', bold: true, italic: true, size: 'large' },
      { text: ' plain' },
    ])
  })

  it('reads bold, italic and underline from inline styles, and an un-bolded span inside <b>', () => {
    expect(serialize('<span style="font-weight: 700">w</span><span style="font-style: italic">i</span><span style="text-decoration: underline">u</span>').paragraphs[0]!.runs).toEqual([
      { text: 'w', bold: true },
      { text: 'i', italic: true },
      { text: 'u', underline: true },
    ])
    expect(serialize('<b>on<span style="font-weight: normal">off</span></b>').paragraphs[0]!.runs).toEqual([{ text: 'on', bold: true }, { text: 'off' }])
  })

  it('drops pasted junk: scripts, styles, images, links (their text kept), colours, any other attribute', () => {
    const content = serialize(
      '<script>alert(1)</script><style>p { color: red }</style><a href="javascript:alert(1)" onclick="alert(2)">link</a> <span style="color:red; background: url(x)" class="x" data-x="1">red</span><img src="x" onerror="alert(3)"><iframe src="https://example.com"></iframe>',
    )
    expect(content).toEqual({ paragraphs: [{ runs: [{ text: 'link red' }] }] })
    expect(JSON.stringify(content)).not.toMatch(/script|alert|href|color|img|style/)
  })

  it('text that looks like HTML stays text', () => {
    const root = document.createElement('div')
    root.append(document.createTextNode('<b>not bold</b><img src=x onerror=alert(1)>'))
    expect(serializeEditable(root)).toEqual({ paragraphs: [{ runs: [{ text: '<b>not bold</b><img src=x onerror=alert(1)>' }] }] })
  })

  it('merges adjacent runs with equal marks, drops empty ones, and blank lines at either end', () => {
    expect(serialize('<div><br></div><div><b>a</b><b></b><b>b</b>c</div><div> </div><div><br></div>')).toEqual({
      paragraphs: [{ runs: [{ text: 'ab', bold: true }, { text: 'c' }] }],
    })
    expect(normalizeRuns([{ text: '' }, { text: 'x​', italic: true }, { text: 'y', italic: true }])).toEqual([{ text: 'xy', italic: true }])
  })

  it('a no-break space is a space, and a line break inside a text node is a new line', () => {
    expect(serialize('a b\nc')).toEqual({ paragraphs: [{ runs: [{ text: 'a b' }] }, { runs: [{ text: 'c' }] }] })
  })

  it('an emptied editable is empty text', () => {
    expect(serialize('<br>')).toEqual({ paragraphs: [] })
    expect(serialize('')).toEqual({ paragraphs: [] })
  })

  it('legacy font sizes: 1–2 small, 3 normal, 4–5 large, 6–7 extra large, relative sizes from 3', () => {
    expect(['1', '2', '3', '4', '5', '6', '7', '+2', '-1', 'big'].map(sizeOfLegacy)).toEqual(['small', 'small', undefined, 'large', 'large', 'xlarge', 'xlarge', 'large', 'small', null])
  })
})

describe('loading RichText into the editor', () => {
  const content: RichText = {
    paragraphs: [
      { runs: [{ text: 'What is ' }, { text: '2 + 2', bold: true, underline: true }, { text: '?', size: 'xlarge' }] },
      { runs: [] },
      { runs: [{ text: '<script>alert(1)</script>', italic: true, size: 'small' }] },
    ],
  }

  it('builds nodes from it, never HTML: what round-trips through the serializer is the same content', () => {
    const root = document.createElement('div')
    fillEditable(root, content)
    expect(root.querySelector('script')).toBeNull()
    expect(root.querySelectorAll('div')).toHaveLength(3)
    expect(root.querySelector('b')?.textContent).toBe('2 + 2')
    expect(root.querySelector('font[size="6"]')?.textContent).toBe('?')
    expect(serializeEditable(root)).toEqual(content)
  })

  it('the marks at a node are what the toolbar shows', () => {
    const root = document.createElement('div')
    fillEditable(root, content)
    const bold = root.querySelector('b')!.firstChild
    expect(marksAt(bold, root)).toEqual({ bold: true, underline: true })
    expect(marksAt(root.querySelector('font[size="6"]')!.firstChild, root)).toEqual({ size: 'xlarge' })
    expect(marksAt(root.firstChild!.firstChild, root)).toEqual({})
  })
})

describe('the text rules', () => {
  it('plain text is the runs joined and the lines joined by "\\n", trimmed', () => {
    expect(plainTextOf({ paragraphs: [{ runs: [{ text: ' a' }, { text: 'b', bold: true }] }, { runs: [] }, { runs: [{ text: 'c ' }] }] })).toBe('ab\n\nc')
    expect(richTextFromPlain('one\ntwo')).toEqual({ paragraphs: [{ runs: [{ text: 'one' }] }, { runs: [{ text: 'two' }] }] })
  })

  it('more than 20 lines or 2000 characters is too long', () => {
    expect(isTooLong(richTextFromPlain(Array.from({ length: 20 }, (_, i) => `line ${i}`).join('\n')))).toBe(false)
    expect(isTooLong(richTextFromPlain(Array.from({ length: 21 }, (_, i) => `line ${i}`).join('\n')))).toBe(true)
    expect(isTooLong(richTextFromPlain('x'.repeat(2000)))).toBe(false)
    expect(isTooLong(richTextFromPlain('x'.repeat(2001)))).toBe(true)
  })
})
