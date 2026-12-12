import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import type { APIRequestContext } from '@playwright/test'
import { PASSWORD, randomEmail, singleAnswerQuestion, type QuizInput, type Session } from '../data/quiz-data.ts'

// The API is reached the way the web reaches it: through nginx, under /api.
export const API_URL = `http://localhost:${process.env.WEB_PORT ?? '8080'}/api`

/**
 * Arranges a test's starting state through the API: its own accounts and quizzes, so tests run in any order
 * and never depend on the seed. What a test checks happens in the browser, through the page objects.
 */
export class QuizApi {
  private readonly request: APIRequestContext

  constructor(request: APIRequestContext) {
    this.request = request
  }

  async register(displayName = 'Teacher E2E'): Promise<Session & { email: string }> {
    const email = randomEmail()
    const response = await this.request.post(`${API_URL}/auth/register`, { data: { email, password: PASSWORD, displayName } })
    if (response.status() !== 201) throw new Error(`register: ${response.status()} ${await response.text()}`)
    return { ...((await response.json()) as Session), email }
  }

  async createQuiz(token: string, quiz: QuizInput): Promise<{ id: string; title: string; pin: string | null }> {
    const response = await this.request.post(`${API_URL}/quizzes`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { title: `Quiz E2E ${randomUUID().slice(0, 6)}`, description: '', ...quiz },
    })
    if (response.status() !== 201) throw new Error(`create quiz: ${response.status()} ${await response.text()}`)
    return response.json()
  }

  /** Its id goes in a question's `imageId`. */
  async uploadPng(token: string, file: string): Promise<string> {
    const response = await this.request.post(`${API_URL}/images`, {
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'image/png' },
      data: readFileSync(file),
    })
    if (response.status() !== 201) throw new Error(`upload image: ${response.status()} ${await response.text()}`)
    return ((await response.json()) as { id: string }).id
  }

  /**
   * Five wrong PINs within a minute lock a client out, even of a right PIN, and a right PIN never clears the
   * count. Every browser here is one client (this machine, as nginx names it) and other tests and earlier
   * runs leave wrong PINs behind, so a test about to enter a PIN first waits until a right one gets through:
   * not being locked leaves it at least one try.
   */
  async waitForPinTry(): Promise<void> {
    const teacher = await this.register()
    const quiz = await this.createQuiz(teacher.token, { visibility: 'private', questions: [singleAnswerQuestion('PIN question', 0)] })
    for (;;) {
      const response = await this.request.post(`${API_URL}/quizzes/join`, { data: { pin: quiz.pin } })
      if (response.status() === 200) return
      if (response.status() !== 429) throw new Error(`join: ${response.status()} ${await response.text()}`)
      await new Promise((resolve) => setTimeout(resolve, Number(response.headers()['retry-after'] ?? 1) * 1000))
    }
  }
}
