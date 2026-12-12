import { fail } from '../../../common/errors/api-error.js'

export const RUN_SIZES = ['small', 'large', 'xlarge'] as const
export type RunSize = (typeof RUN_SIZES)[number]
export type Run = { text: string; bold?: true; italic?: true; underline?: true; size?: RunSize }
export type Paragraph = { runs: Run[] }
export type RichText = { paragraphs: Paragraph[] }

export const MAX_PARAGRAPHS = 20
export const MAX_TEXT_LENGTH = 2000

const RUN_KEYS = new Set(['text', 'bold', 'italic', 'underline', 'size'])

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const hasOnlyKeys = (value: Record<string, unknown>, keys: Set<string>): boolean =>
  Object.keys(value).every((key) => keys.has(key))

function isRun(value: unknown): value is Run {
  if (!isPlainObject(value) || !hasOnlyKeys(value, RUN_KEYS)) return false
  if (typeof value.text !== 'string' || value.text.length === 0) return false
  for (const mark of ['bold', 'italic', 'underline'] as const) {
    if (value[mark] !== undefined && value[mark] !== true) return false
  }
  return value.size === undefined || (RUN_SIZES as readonly unknown[]).includes(value.size)
}

/** An unknown key is refused, never stripped. */
export function isRichText(value: unknown): value is RichText {
  if (!isPlainObject(value) || !hasOnlyKeys(value, new Set(['paragraphs'])) || !Array.isArray(value.paragraphs)) {
    return false
  }
  return value.paragraphs.every(
    (paragraph) =>
      isPlainObject(paragraph) &&
      hasOnlyKeys(paragraph, new Set(['runs'])) &&
      Array.isArray(paragraph.runs) &&
      paragraph.runs.every(isRun),
  )
}

/** What `questions.text` stores and every response sends. */
export const plainText = (content: RichText): string =>
  content.paragraphs
    .map((paragraph) => paragraph.runs.map((run) => run.text).join(''))
    .join('\n')
    .trim()

export const fromPlainText = (text: string): RichText => ({
  paragraphs: text.split(/\r?\n/).map((line) => ({ runs: line === '' ? [] : [{ text: line }] })),
})

/** `number` is the question's 1-based position. */
export function questionContent(question: Record<string, unknown>, number: number): { text: string; content: RichText } {
  let content: RichText
  if (question.content !== undefined) {
    if (!isRichText(question.content)) return fail(400, 'VALIDATION', number)
    content = question.content
  } else {
    if (typeof question.text !== 'string') return fail(400, 'VALIDATION', number)
    content = fromPlainText(question.text.trim())
  }
  const text = plainText(content)
  if (text === '') fail(400, 'QUESTION_TEXT_REQUIRED', number)
  if (content.paragraphs.length > MAX_PARAGRAPHS || [...text].length > MAX_TEXT_LENGTH) {
    fail(400, 'QUESTION_TOO_LONG', number)
  }
  return { text, content }
}

/** Ownership is ImageOwnership's to check, once the whole quiz is read. */
export function questionImageId(question: Record<string, unknown>, number: number): string | null {
  const { imageId } = question
  if (imageId === undefined || imageId === null) return null
  return typeof imageId === 'string' ? imageId : fail(400, 'VALIDATION', number)
}

/**
 * The part of a quiz body checked before the handler runs (QuizBodyShapePipe): each question's `content`
 * and `imageId`, when present. A wrong one is 400 VALIDATION with no question number. Every other field, and
 * a body or question of the wrong type, is left to the hand-written checks, which name the question and let
 * PUT /quizzes/:id read no body as `{}`. The limits (paragraphs, characters, empty text) are not here either,
 * because they answer their own codes.
 */
export function hasValidQuestionShapes(body: unknown): boolean {
  if (!isPlainObject(body) || !Array.isArray(body.questions)) return true
  return body.questions.every(
    (question) =>
      !isPlainObject(question) ||
      ((question.content === undefined || isRichText(question.content)) &&
        (question.imageId === undefined || question.imageId === null || typeof question.imageId === 'string')),
  )
}
