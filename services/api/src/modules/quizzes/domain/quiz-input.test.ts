import { describe, expect, it } from 'vitest'
import { ApiError } from '../../../common/errors/api-error.js'
import { validateNewQuiz, validateQuizChanges } from './quiz-input.js'

const question = (correct = [true, false]) => ({
  text: 'What is the capital of France?',
  options: correct.map((isCorrect, i) => ({ text: `Answer ${i + 1}`, correct: isCorrect })),
})

/** What a validator makes of question(): the content built from the text, no image. */
const validatedQuestion = (correct = [true, false]) => ({
  ...question(correct),
  content: { paragraphs: [{ runs: [{ text: 'What is the capital of France?' }] }] },
  imageId: null,
})

const IMAGE = '11111111-1111-4111-8111-111111111111'
const content = { paragraphs: [{ runs: [{ text: 'Bold', bold: true }, { text: ' question' }] }] }

function refusal(run: () => unknown): { code: string; question?: number } | undefined {
  try {
    run()
    return undefined
  } catch (error) {
    if (error instanceof ApiError) return error.body()
    throw error
  }
}

describe('validateNewQuiz', () => {
  it('fills in the defaults and trims', () => {
    expect(validateNewQuiz({ title: '  Geography  ', questions: [question()] })).toEqual({
      title: 'Geography',
      description: '',
      visibility: 'public',
      timeLimitSeconds: null,
      topic: 'general',
      questions: [validatedQuestion()],
    })
  })

  it('wants a title and at least one question', () => {
    expect(refusal(() => validateNewQuiz({ title: '   ', questions: [question()] }))).toEqual({ code: 'TITLE_REQUIRED' })
    expect(refusal(() => validateNewQuiz({ questions: [question()] }))).toEqual({ code: 'TITLE_REQUIRED' })
    expect(refusal(() => validateNewQuiz({ title: 'Quiz', questions: [] }))).toEqual({ code: 'QUIZ_EMPTY' })
  })

  it('names the question with too few or too many options', () => {
    expect(refusal(() => validateNewQuiz({ title: 'Quiz', questions: [question(), question([true])] }))).toEqual({
      code: 'OPTIONS_COUNT',
      question: 2,
    })
    expect(refusal(() => validateNewQuiz({ title: 'Quiz', questions: [question(Array(7).fill(true))] }))).toEqual({
      code: 'OPTIONS_COUNT',
      question: 1,
    })
  })

  it('names the question with no correct option', () => {
    expect(
      refusal(() => validateNewQuiz({ title: 'Quiz', questions: [question([false, false, false, false])] })),
    ).toEqual({ code: 'NO_CORRECT_OPTION', question: 1 })
  })

  it('accepts several correct options', () => {
    const quiz = validateNewQuiz({ title: 'Quiz', questions: [question([true, false, true])] })
    expect(quiz.questions[0]!.options.filter((o) => o.correct)).toHaveLength(2)
  })

  it('takes no time limit, or 10 to 3600 whole seconds', () => {
    expect(validateNewQuiz({ title: 'Q', timeLimitSeconds: 10, questions: [question()] }).timeLimitSeconds).toBe(10)
    expect(validateNewQuiz({ title: 'Q', timeLimitSeconds: null, questions: [question()] }).timeLimitSeconds).toBeNull()
    for (const seconds of [9, 3601, 12.5, -1]) {
      expect(refusal(() => validateNewQuiz({ title: 'Q', timeLimitSeconds: seconds, questions: [question()] }))).toEqual({
        code: 'INVALID_TIME_LIMIT',
      })
    }
  })

  it('answers VALIDATION for a body of the wrong shape', () => {
    for (const body of [
      null,
      [],
      'quiz',
      { title: 1, questions: [question()] },
      { title: 'Q', visibility: 'secret', questions: [question()] },
      { title: 'Q', timeLimitSeconds: '30', questions: [question()] },
      { title: 'Q', questions: 'many' },
    ]) {
      expect(refusal(() => validateNewQuiz(body))?.code).toBe('VALIDATION')
    }
    expect(refusal(() => validateNewQuiz({ title: 'Q', questions: [{ options: [] }] }))).toEqual({
      code: 'VALIDATION',
      question: 1,
    })
  })

  it('names the question with no text, or too much', () => {
    expect(refusal(() => validateNewQuiz({ title: 'Q', questions: [question(), { ...question(), text: '  ' }] }))).toEqual({
      code: 'QUESTION_TEXT_REQUIRED',
      question: 2,
    })
    expect(refusal(() => validateNewQuiz({ title: 'Q', questions: [{ ...question(), text: 'x'.repeat(2001) }] }))).toEqual({
      code: 'QUESTION_TOO_LONG',
      question: 1,
    })
  })

  it('caps the title, the description, an answer and the number of questions', () => {
    expect(validateNewQuiz({ title: 'x'.repeat(120), description: 'd'.repeat(1000), questions: [question()] }).title).toHaveLength(120)
    expect(refusal(() => validateNewQuiz({ title: 'x'.repeat(121), questions: [question()] }))).toEqual({ code: 'TITLE_TOO_LONG' })
    expect(refusal(() => validateNewQuiz({ title: 'Q', description: 'd'.repeat(1001), questions: [question()] }))).toEqual({
      code: 'DESCRIPTION_TOO_LONG',
    })
    const longAnswer = { ...question(), options: [{ text: 'a'.repeat(201), correct: true }, { text: 'b', correct: false }] }
    expect(refusal(() => validateNewQuiz({ title: 'Q', questions: [question(), longAnswer] }))).toEqual({ code: 'OPTION_TOO_LONG', question: 2 })
    expect(validateNewQuiz({ title: 'Q', questions: Array.from({ length: 100 }, () => question()) }).questions).toHaveLength(100)
    expect(refusal(() => validateNewQuiz({ title: 'Q', questions: Array.from({ length: 101 }, () => question()) }))).toEqual({
      code: 'TOO_MANY_QUESTIONS',
    })
  })

  it('counts an emoji in a title as one character', () => {
    expect(validateNewQuiz({ title: '🧮'.repeat(120), questions: [question()] }).title).toBe('🧮'.repeat(120))
  })

  it('takes formatted content over text, and an image id', () => {
    const quiz = validateNewQuiz({ title: 'Q', questions: [{ ...question(), content, imageId: IMAGE }] })
    expect(quiz.questions[0]).toMatchObject({ text: 'Bold question', content, imageId: IMAGE })
    expect(refusal(() => validateNewQuiz({ title: 'Q', questions: [question(), { ...question(), imageId: 3 }] }))).toEqual({
      code: 'VALIDATION',
      question: 2,
    })
  })
})

describe('validateQuizChanges', () => {
  it('returns only the fields sent', () => {
    expect(validateQuizChanges({})).toEqual({})
    expect(validateQuizChanges({ visibility: 'private' })).toEqual({ visibility: 'private' })
    expect(validateQuizChanges({ title: ' New ', timeLimitSeconds: null })).toEqual({ title: 'New', timeLimitSeconds: null })
  })

  it('holds a sent field to the create rules', () => {
    expect(refusal(() => validateQuizChanges({ title: '' }))).toEqual({ code: 'TITLE_REQUIRED' })
    expect(refusal(() => validateQuizChanges({ questions: [] }))).toEqual({ code: 'QUIZ_EMPTY' })
    expect(refusal(() => validateQuizChanges({ questions: [question(), question([false, false])] }))).toEqual({
      code: 'NO_CORRECT_OPTION',
      question: 2,
    })
    expect(refusal(() => validateQuizChanges({ questions: [question([true])] }))).toEqual({ code: 'OPTIONS_COUNT', question: 1 })
    expect(refusal(() => validateQuizChanges({ timeLimitSeconds: 5 }))).toEqual({ code: 'INVALID_TIME_LIMIT' })
    expect(refusal(() => validateQuizChanges({ visibility: 'hidden' }))?.code).toBe('VALIDATION')
    expect(refusal(() => validateQuizChanges('x'))?.code).toBe('VALIDATION')
  })

  it('replaces the questions with clean copies', () => {
    expect(validateQuizChanges({ questions: [question([false, true])] }).questions).toEqual([validatedQuestion([false, true])])
  })

  it('holds the question text and image to the create rules', () => {
    expect(refusal(() => validateQuizChanges({ questions: [{ ...question(), content: { paragraphs: [] } }] }))).toEqual({
      code: 'QUESTION_TEXT_REQUIRED',
      question: 1,
    })
    expect(refusal(() => validateQuizChanges({ questions: [{ ...question(), text: Array(21).fill('x').join('\n') }] }))).toEqual({
      code: 'QUESTION_TOO_LONG',
      question: 1,
    })
    const changes = validateQuizChanges({ questions: [{ ...question(), content, imageId: null }] })
    expect(changes.questions?.[0]).toMatchObject({ text: 'Bold question', content, imageId: null })
  })
})
