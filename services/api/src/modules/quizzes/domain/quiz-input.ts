import { fail } from '../../../common/errors/api-error.js'
import { isObject } from '../../../common/http/body-fields.js'
import type { QuizFields } from './quiz.types.js'
import { questionContent, questionImageId } from './rich-text.js'
import { DEFAULT_TOPIC, isTopic } from './topics.js'

// Without a cap one quiz could fill the 1 MB body, and the home page sends twelve descriptions at a time.
export const MAX_TITLE_LENGTH = 120
export const MAX_DESCRIPTION_LENGTH = 1000
export const MAX_OPTION_LENGTH = 200
export const MAX_QUESTIONS = 100

/** In code points, as the web counts them: an emoji is one. */
const codePointLength = (text: string): number => [...text].length

export function validateNewQuiz(body: unknown): QuizFields {
  if (!isObject(body)) return fail(400, 'VALIDATION')
  // Every field present, so every check below runs and every field comes back.
  return validateQuizChanges({
    title: body.title ?? '',
    description: body.description ?? '',
    visibility: body.visibility ?? 'public',
    timeLimitSeconds: body.timeLimitSeconds ?? null,
    topic: body.topic ?? DEFAULT_TOPIC,
    questions: body.questions ?? [],
  }) as QuizFields
}

/** Only the fields sent are checked and returned. */
export function validateQuizChanges(body: unknown): Partial<QuizFields> {
  if (!isObject(body)) return fail(400, 'VALIDATION')
  const changes: Partial<QuizFields> = {}
  const { title, description, visibility, timeLimitSeconds, topic, questions } = body

  if (title !== undefined && typeof title !== 'string') fail(400, 'VALIDATION')
  if (description !== undefined && typeof description !== 'string') fail(400, 'VALIDATION')
  if (visibility !== undefined && visibility !== 'public' && visibility !== 'private') fail(400, 'VALIDATION')
  if (timeLimitSeconds !== undefined && timeLimitSeconds !== null && typeof timeLimitSeconds !== 'number') {
    fail(400, 'VALIDATION')
  }
  if (topic !== undefined && !isTopic(topic)) fail(400, 'VALIDATION')
  if (questions !== undefined && !Array.isArray(questions)) fail(400, 'VALIDATION')

  if (title !== undefined) {
    if ((title as string).trim() === '') fail(400, 'TITLE_REQUIRED')
    if (codePointLength((title as string).trim()) > MAX_TITLE_LENGTH) fail(400, 'TITLE_TOO_LONG')
    changes.title = (title as string).trim()
  }
  if (description !== undefined) {
    if (codePointLength((description as string).trim()) > MAX_DESCRIPTION_LENGTH) fail(400, 'DESCRIPTION_TOO_LONG')
    changes.description = (description as string).trim()
  }
  if (visibility !== undefined) changes.visibility = visibility as QuizFields['visibility']
  if (isTopic(topic)) changes.topic = topic
  if (Array.isArray(questions)) changes.questions = validateQuestions(questions)
  if (timeLimitSeconds !== undefined) {
    if (timeLimitSeconds !== null) {
      const seconds = timeLimitSeconds as number
      if (!Number.isInteger(seconds) || seconds < 10 || seconds > 3600) fail(400, 'INVALID_TIME_LIMIT')
    }
    changes.timeLimitSeconds = timeLimitSeconds as number | null
  }

  return changes
}

function validateQuestions(questions: unknown[]): QuizFields['questions'] {
  if (questions.length === 0) fail(400, 'QUIZ_EMPTY')
  if (questions.length > MAX_QUESTIONS) fail(400, 'TOO_MANY_QUESTIONS')
  return questions.map((question, index) => {
    const number = index + 1
    if (!isObject(question) || !Array.isArray(question.options)) {
      return fail(400, 'VALIDATION', number)
    }
    const { text, content } = questionContent(question, number)
    const imageId = questionImageId(question, number)
    const options = question.options.map((option: unknown) => {
      if (!isObject(option) || typeof option.text !== 'string' || option.text.trim() === '') {
        return fail(400, 'VALIDATION', number)
      }
      if (option.correct !== undefined && typeof option.correct !== 'boolean') fail(400, 'VALIDATION', number)
      if (codePointLength(option.text.trim()) > MAX_OPTION_LENGTH) fail(400, 'OPTION_TOO_LONG', number)
      return { text: option.text.trim(), correct: option.correct === true }
    })
    if (options.length < 2 || options.length > 6) fail(400, 'OPTIONS_COUNT', number)
    if (!options.some((option) => option.correct)) fail(400, 'NO_CORRECT_OPTION', number)
    return { text, content, imageId, options }
  })
}
