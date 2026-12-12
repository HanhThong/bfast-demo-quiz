import { randomInt, randomUUID } from 'node:crypto'
import path from 'node:path'

// What tests build their accounts and quizzes from. docs/api.md is the contract for these shapes.

export type Session = { token: string; user: { id: string; email: string; displayName: string } }
export type OptionInput = { text: string; correct: boolean }
export type QuestionInput = { text: string; options: OptionInput[]; imageId?: string }
export type QuizInput = {
  title?: string
  visibility?: 'public' | 'private'
  timeLimitSeconds?: number | null
  topic?: string
  questions: QuestionInput[]
}

export const PASSWORD = 'password123'

/** A PNG small enough for any question: a circle with one quarter shaded. */
export const FRACTION_CIRCLE_PNG = path.join(import.meta.dirname, 'files', 'fraction-circle.png')

export function randomEmail(): string {
  return `e2e-${randomUUID().slice(0, 8)}@example.com`
}

/** A single-answer question whose correct option is the `correct`-th (0-based). */
export function singleAnswerQuestion(text: string, correct: number, options = ['A', 'B', 'C', 'D']): QuestionInput {
  return { text, options: options.map((option, index) => ({ text: option, correct: index === correct })) }
}

/** A six-digit PIN no quiz has: the API answers PIN_INVALID for it. */
export function unknownPin(): string {
  return String(randomInt(1_000_000)).padStart(6, '0')
}
