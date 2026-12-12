import type { ErrorCode } from '@/app/i18n/index.ts'
import { EMPTY_RICH_TEXT, contentOf, isTooLong, normalizeRichText, plainTextOf } from '@/shared/rich-text/rich-text-model.ts'
import type { RichText, Topic } from '@/shared/types.ts'
import type { OwnerQuiz, QuizInput } from './quiz-editor-types.ts'

// AC-2.1.1, AC-2.1.2: the API checks the same rules again and answers the same codes.

export const MIN_OPTIONS = 2
export const MAX_OPTIONS = 6
export const MIN_TIME_LIMIT = 10
export const MAX_TIME_LIMIT = 3600
export const MAX_TITLE_LENGTH = 120
export const MAX_DESCRIPTION_LENGTH = 1000
export const MAX_OPTION_LENGTH = 200
export const MAX_QUESTIONS = 100

export type DraftOption = { key: string; text: string; correct: boolean }
/** ST-2.7: `content` is what the editable holds, read back as RichText. */
export type DraftQuestion = { key: string; content: RichText; imageId: string | null; options: DraftOption[] }
export type Draft = {
  title: string
  description: string
  /** As typed: empty means no limit. */
  timeLimit: string
  topic: Topic
  questions: DraftQuestion[]
}

export type DraftErrors = {
  title?: ErrorCode
  timeLimit?: ErrorCode
  /** QUIZ_EMPTY. */
  questions?: ErrorCode
  /** By the question's index (0-based); the message names its 1-based number. */
  byQuestion: Record<number, ErrorCode>
}

let nextKey = 0
const newKey = () => `k${nextKey++}`

export const blankOption = (): DraftOption => ({ key: newKey(), text: '', correct: false })
export const blankQuestion = (): DraftQuestion => ({ key: newKey(), content: EMPTY_RICH_TEXT, imageId: null, options: [blankOption(), blankOption()] })
export const blankDraft = (): Draft => ({ title: '', description: '', timeLimit: '', topic: 'general', questions: [blankQuestion()] })

export function draftFromQuiz(quiz: OwnerQuiz): Draft {
  return {
    title: quiz.title,
    description: quiz.description,
    timeLimit: quiz.timeLimitSeconds === null ? '' : String(quiz.timeLimitSeconds),
    topic: quiz.topic,
    questions: quiz.questions.map((question) => ({
      key: newKey(),
      content: contentOf(question),
      imageId: question.imageId ?? null,
      options: question.options.map((option) => ({ key: newKey(), text: option.text, correct: option.correct })),
    })),
  }
}

function checkTimeLimit(value: string): ErrorCode | null {
  const trimmed = value.trim()
  if (trimmed === '') return null
  if (!/^\d+$/.test(trimmed)) return 'INVALID_TIME_LIMIT'
  const seconds = Number(trimmed)
  return seconds >= MIN_TIME_LIMIT && seconds <= MAX_TIME_LIMIT ? null : 'INVALID_TIME_LIMIT'
}

function checkQuestion(question: DraftQuestion): ErrorCode | null {
  if (plainTextOf(question.content) === '') return 'QUESTION_TEXT_REQUIRED'
  if (isTooLong(question.content)) return 'QUESTION_TOO_LONG'
  if (question.options.length < MIN_OPTIONS || question.options.length > MAX_OPTIONS) return 'OPTIONS_COUNT'
  if (question.options.some((option) => option.text.trim() === '')) return 'OPTION_TEXT_REQUIRED'
  if (!question.options.some((option) => option.correct)) return 'NO_CORRECT_OPTION'
  return null
}

export function checkDraft(draft: Draft): DraftErrors | null {
  const errors: DraftErrors = { byQuestion: {} }
  let found = false
  if (draft.title.trim() === '') {
    errors.title = 'TITLE_REQUIRED'
    found = true
  }
  const timeLimit = checkTimeLimit(draft.timeLimit)
  if (timeLimit !== null) {
    errors.timeLimit = timeLimit
    found = true
  }
  if (draft.questions.length === 0) {
    errors.questions = 'QUIZ_EMPTY'
    found = true
  } else if (draft.questions.length > MAX_QUESTIONS) {
    errors.questions = 'TOO_MANY_QUESTIONS'
    found = true
  }
  draft.questions.forEach((question, index) => {
    const error = checkQuestion(question)
    if (error !== null) {
      errors.byQuestion[index] = error
      found = true
    }
  })
  return found ? errors : null
}

/** Visibility is set by the toggle on My quizzes, not here. The API derives a question's plain `text` from `content`. */
export function quizInputOf(draft: Draft): QuizInput {
  const timeLimit = draft.timeLimit.trim()
  return {
    title: draft.title.trim(),
    description: draft.description.trim(),
    timeLimitSeconds: timeLimit === '' ? null : Number(timeLimit),
    topic: draft.topic,
    questions: draft.questions.map((question) => ({
      content: normalizeRichText(question.content),
      imageId: question.imageId,
      options: question.options.map((option) => ({ text: option.text.trim(), correct: option.correct })),
    })),
  }
}
