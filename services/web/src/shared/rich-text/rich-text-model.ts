import type { Paragraph, RichText, Run, TextSize } from '@/shared/types.ts'

// The pure half of formatted question text (docs/api.md "Formatted questions and images"): no DOM, no
// React.

/** The API's limits on a question's text. */
export const MAX_PARAGRAPHS = 20
export const MAX_TEXT_LENGTH = 2000

export const TEXT_SIZES: readonly TextSize[] = ['small', 'large', 'xlarge']

export type Marks = { bold?: true; italic?: true; underline?: true; size?: TextSize }

export const EMPTY_RICH_TEXT: RichText = { paragraphs: [] }

export function sameMarks(a: Marks, b: Marks): boolean {
  return a.bold === b.bold && a.italic === b.italic && a.underline === b.underline && a.size === b.size
}

/** The contract allows a mark to be `true` or absent, never `false`. */
export function makeRun(text: string, marks: Marks): Run {
  return {
    text,
    ...(marks.bold ? { bold: true } : {}),
    ...(marks.italic ? { italic: true } : {}),
    ...(marks.underline ? { underline: true } : {}),
    ...(marks.size !== undefined ? { size: marks.size } : {}),
  }
}

/** A no-break space is a space; zero-width characters and other invisible controls are dropped. */
export function cleanText(text: string): string {
  // oxlint-disable-next-line no-control-regex -- control characters are exactly what is removed here
  return text.replace(/ /g, ' ').replace(/[\u0000-\u0008\u000b-\u001f\u007f​-‍⁠﻿]/g, '')
}

export function normalizeRuns(runs: readonly Run[]): Run[] {
  const merged: Run[] = []
  for (const run of runs) {
    const text = cleanText(run.text)
    if (text === '') continue
    const last = merged[merged.length - 1]
    if (last !== undefined && sameMarks(last, run)) merged[merged.length - 1] = makeRun(last.text + text, last)
    else merged.push(makeRun(text, run))
  }
  return merged
}

export function normalizeRichText(content: RichText): RichText {
  const paragraphs: Paragraph[] = content.paragraphs.map((paragraph) => ({ runs: normalizeRuns(paragraph.runs) }))
  const isBlank = (paragraph: Paragraph) => paragraph.runs.every((run) => run.text.trim() === '')
  let start = 0
  let end = paragraphs.length
  while (start < end && isBlank(paragraphs[start]!)) start++
  while (end > start && isBlank(paragraphs[end - 1]!)) end--
  return { paragraphs: paragraphs.slice(start, end) }
}

/** As the API derives it. */
export function plainTextOf(content: RichText): string {
  return content.paragraphs
    .map((paragraph) => paragraph.runs.map((run) => run.text).join(''))
    .join('\n')
    .trim()
}

export function richTextFromPlain(text: string): RichText {
  return normalizeRichText({ paragraphs: text.split(/\r?\n/).map((line) => ({ runs: [{ text: line }] })) })
}

/** An older answer may have no `content`. */
export function contentOf(question: { text: string; content?: RichText | null }): RichText {
  return question.content ?? richTextFromPlain(question.text)
}

export function isTooLong(content: RichText): boolean {
  const normalized = normalizeRichText(content)
  // Characters as the API counts them: code points, so an emoji is one.
  return normalized.paragraphs.length > MAX_PARAGRAPHS || [...plainTextOf(normalized)].length > MAX_TEXT_LENGTH
}
