import { describe, expect, it } from 'vitest'
import { ApiError } from '../../../common/errors/api-error.js'
import { fromPlainText, isRichText, MAX_TEXT_LENGTH, plainText, questionContent, questionImageId, type RichText } from './rich-text.js'

function refusal(run: () => unknown): { code: string; question?: number } | undefined {
  try {
    run()
    return undefined
  } catch (error) {
    if (error instanceof ApiError) return error.body()
    throw error
  }
}

const rich: RichText = {
  paragraphs: [
    { runs: [{ text: 'Which is ' }, { text: 'bold', bold: true }, { text: ' and ' }, { text: 'big', size: 'large', italic: true }] },
    { runs: [] },
    { runs: [{ text: 'underlined', underline: true }, { text: '?', size: 'xlarge' }] },
  ],
}

const withRun = (run: unknown) => ({ paragraphs: [{ runs: [run] }] })
const paragraphs = (count: number) => ({ paragraphs: Array.from({ length: count }, () => ({ runs: [{ text: 'x' }] })) })

describe('plainText', () => {
  it('joins runs, joins paragraphs with a newline, and trims', () => {
    expect(plainText(rich)).toBe('Which is bold and big\n\nunderlined?')
    expect(plainText({ paragraphs: [{ runs: [] }, { runs: [{ text: '  Hi  ' }] }, { runs: [] }] })).toBe('Hi')
    expect(plainText({ paragraphs: [] })).toBe('')
  })
})

describe('fromPlainText', () => {
  it('makes one paragraph per line and one plain run per non-empty line', () => {
    expect(fromPlainText('First line\n\nThird line')).toEqual({
      paragraphs: [{ runs: [{ text: 'First line' }] }, { runs: [] }, { runs: [{ text: 'Third line' }] }],
    })
    expect(fromPlainText('a\r\nb')).toEqual({ paragraphs: [{ runs: [{ text: 'a' }] }, { runs: [{ text: 'b' }] }] })
  })

  it('round-trips through plainText', () => {
    for (const text of ['One line', 'Two\nlines', 'Gap\n\nbetween']) expect(plainText(fromPlainText(text))).toBe(text)
  })
})

describe('isRichText', () => {
  it('accepts every documented key and value', () => {
    expect(isRichText(rich)).toBe(true)
    expect(isRichText({ paragraphs: [] })).toBe(true)
    expect(isRichText({ paragraphs: [{ runs: [{ text: 's', size: 'small', bold: true, italic: true, underline: true }] }] })).toBe(
      true,
    )
  })

  it('refuses any other key, value or shape', () => {
    for (const value of [
      null,
      'text',
      {},
      { paragraphs: {} },
      { paragraphs: [], extra: 1 },
      { paragraphs: [{}] },
      { paragraphs: [{ runs: [], style: 'x' }] },
      { paragraphs: [{ runs: {} }] },
      withRun('plain'),
      withRun({}),
      withRun({ text: '' }),
      withRun({ text: 1 }),
      withRun({ text: 'a', color: 'red' }),
      withRun({ text: 'a', size: 'huge' }),
      withRun({ text: 'a', bold: false }),
      withRun({ text: 'a', italic: 'true' }),
      withRun({ text: 'a', underline: 1 }),
    ]) {
      expect(isRichText(value), JSON.stringify(value)).toBe(false)
    }
  })
})

describe('questionContent', () => {
  it('uses content as sent, and ignores text then', () => {
    expect(questionContent({ text: 'ignored', content: rich }, 1)).toEqual({ text: plainText(rich), content: rich })
    expect(questionContent({ text: 42, content: rich }, 1).text).toBe(plainText(rich))
  })

  it('builds content from plain text, trimmed', () => {
    expect(questionContent({ text: '  Line one\nLine two  ' }, 1)).toEqual({
      text: 'Line one\nLine two',
      content: { paragraphs: [{ runs: [{ text: 'Line one' }] }, { runs: [{ text: 'Line two' }] }] },
    })
  })

  it('answers VALIDATION with the question for a missing text or a malformed content', () => {
    expect(refusal(() => questionContent({}, 3))).toEqual({ code: 'VALIDATION', question: 3 })
    expect(refusal(() => questionContent({ text: 5 }, 1))).toEqual({ code: 'VALIDATION', question: 1 })
    expect(refusal(() => questionContent({ content: null }, 2))).toEqual({ code: 'VALIDATION', question: 2 })
    expect(
      refusal(() => questionContent({ content: { paragraphs: [{ runs: [{ text: 'a', color: 'red' }] }] } }, 2)),
    ).toEqual({ code: 'VALIDATION', question: 2 })
  })

  it('answers QUESTION_TEXT_REQUIRED when the plain text is empty', () => {
    for (const question of [{ text: '   ' }, { text: '' }, { content: { paragraphs: [] } }, { content: { paragraphs: [{ runs: [{ text: ' ' }] }, { runs: [] }] } }]) {
      expect(refusal(() => questionContent(question, 4))).toEqual({ code: 'QUESTION_TEXT_REQUIRED', question: 4 })
    }
  })

  it('takes at most 20 paragraphs and 2000 characters', () => {
    expect(questionContent({ content: paragraphs(20) }, 1).content.paragraphs).toHaveLength(20)
    expect(refusal(() => questionContent({ content: paragraphs(21) }, 1))).toEqual({ code: 'QUESTION_TOO_LONG', question: 1 })
    expect(refusal(() => questionContent({ text: Array(21).fill('x').join('\n') }, 2))).toEqual({
      code: 'QUESTION_TOO_LONG',
      question: 2,
    })

    expect(questionContent({ text: 'x'.repeat(MAX_TEXT_LENGTH) }, 1).text).toHaveLength(2000)
    expect(refusal(() => questionContent({ text: 'x'.repeat(MAX_TEXT_LENGTH + 1) }, 1))).toEqual({
      code: 'QUESTION_TOO_LONG',
      question: 1,
    })
    // Characters, not UTF-16 units: 2000 emoji are fine.
    expect(questionContent({ text: '😀'.repeat(MAX_TEXT_LENGTH) }, 1).text).toBe('😀'.repeat(MAX_TEXT_LENGTH))
  })
})

describe('questionImageId', () => {
  it('reads null or absent as no image, and keeps a string for the ownership check', () => {
    expect(questionImageId({}, 1)).toBeNull()
    expect(questionImageId({ imageId: null }, 1)).toBeNull()
    expect(questionImageId({ imageId: 'abc' }, 1)).toBe('abc')
    expect(refusal(() => questionImageId({ imageId: 7 }, 2))).toEqual({ code: 'VALIDATION', question: 2 })
  })
})
