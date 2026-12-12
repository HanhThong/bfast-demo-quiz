import { readFile } from 'node:fs/promises'
import { describe, expect, it } from 'vitest'
import { validateNewQuiz } from '../../modules/quizzes/domain/quiz-input.js'
import { isRichText, questionContent } from '../../modules/quizzes/domain/rich-text.js'
import { SEED_PIN, SEED_QUIZZES } from './seed.js'

// The PNG signature written out rather than taken from upload-image's rules, which are that endpoint's own.
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

describe('the seed', () => {
  it('has three public quizzes and the private one with its PIN', () => {
    expect(SEED_QUIZZES.filter((quiz) => quiz.visibility === 'public')).toHaveLength(3)
    expect(SEED_QUIZZES.filter((quiz) => quiz.visibility === 'private').map((quiz) => quiz.pin)).toEqual([SEED_PIN])
  })

  it('gives every quiz a question with two correct options', () => {
    for (const quiz of SEED_QUIZZES) {
      expect(quiz.questions.some((question) => question.options.filter((o) => o.correct).length === 2), quiz.title).toBe(true)
    }
  })

  it('writes only content the API itself would accept', () => {
    for (const quiz of SEED_QUIZZES) {
      for (const [index, question] of quiz.questions.entries()) {
        expect(isRichText(question.content)).toBe(true)
        expect(() => questionContent({ content: question.content }, index + 1)).not.toThrow()
        expect(question.options.length).toBeGreaterThanOrEqual(2)
      }
    }
  })

  it('formats some questions and puts two images in the maths quiz', () => {
    const runs = SEED_QUIZZES.flatMap((quiz) => quiz.questions.flatMap((q) => q.content.paragraphs.flatMap((p) => p.runs)))
    expect(runs.some((run) => run.bold)).toBe(true)
    expect(runs.some((run) => run.italic)).toBe(true)
    expect(runs.some((run) => run.underline)).toBe(true)
    expect(runs.some((run) => run.size === 'large')).toBe(true)
    expect(SEED_QUIZZES.some((quiz) => quiz.questions.some((q) => q.content.paragraphs.length > 1))).toBe(true)
    const maths = SEED_QUIZZES.find((quiz) => quiz.title === 'Grade 5 maths: fractions and decimals')!
    expect(maths.questions.flatMap((q) => q.image ?? [])).toEqual(['fraction-circle.png', 'books-chart.png'])
  })

  it('finds its images, and they are PNGs', async () => {
    for (const name of ['fraction-circle.png', 'books-chart.png']) {
      const bytes = await readFile(new URL(`../../../seed-images/${name}`, import.meta.url))
      expect(bytes.subarray(0, PNG_SIGNATURE.length).equals(PNG_SIGNATURE), name).toBe(true)
    }
  })

  it('passes the rules a quiz written through the API must pass', () => {
    for (const quiz of SEED_QUIZZES) {
      const questions = quiz.questions.map(({ content, options }) => ({ content, options }))
      expect(() => validateNewQuiz({ ...quiz, questions })).not.toThrow()
    }
  })
})
