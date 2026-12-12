// Every test makes its own users and quizzes, so the suite runs in any order and never leans on the seed.
import { randomUUID } from 'node:crypto'
import pg from 'pg'

// Through nginx, the stack's only way in: the API publishes no port of its own.
export const API = process.env.API_URL ?? `http://localhost:${process.env.WEB_PORT ?? 8080}/api`

export type Response<T = any> = { status: number; headers: Headers; body: T }

export async function callApi<T = any>(
  method: string,
  path: string,
  options: { body?: unknown; token?: string; headers?: Record<string, string> } = {},
): Promise<Response<T>> {
  const headers: Record<string, string> = { ...options.headers }
  if (options.body !== undefined) headers['content-type'] = 'application/json'
  if (options.token) headers.authorization = `Bearer ${options.token}`
  const response = await fetch(`${API}${path}`, {
    method,
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  })
  const text = await response.text()
  return { status: response.status, headers: response.headers, body: text === '' ? undefined : JSON.parse(text) }
}

export async function uploadImage(token: string | undefined, type: string | undefined, bytes: Uint8Array): Promise<Response> {
  const headers: Record<string, string> = {}
  if (type !== undefined) headers['content-type'] = type
  if (token) headers.authorization = `Bearer ${token}`
  const response = await fetch(`${API}/images`, { method: 'POST', headers, body: bytes })
  const text = await response.text()
  return { status: response.status, headers: response.headers, body: text === '' ? undefined : JSON.parse(text) }
}

export const randomEmail = (name = 'user'): string => `${name}-${randomUUID().slice(0, 12)}@example.com`

export const PASSWORD = 'password123'

export type Session = { token: string; user: { id: string; email: string; displayName: string } }

export async function register(displayName = 'Teacher', email = randomEmail()): Promise<Session> {
  const response = await callApi<Session>('POST', '/auth/register', { body: { email, password: PASSWORD, displayName } })
  if (response.status !== 201) throw new Error(`register failed: ${response.status} ${JSON.stringify(response.body)}`)
  return response.body
}

type OptionInput = { text: string; correct: boolean }
type QuestionInput = { text: string; options: OptionInput[]; imageId?: string }

export const abcdQuestion = (text: string, ...correct: ('A' | 'B' | 'C' | 'D')[]): QuestionInput => ({
  text,
  options: (['A', 'B', 'C', 'D'] as const).map((letter) => ({ text: letter, correct: correct.includes(letter) })),
})

export async function createQuiz(
  token: string,
  input: { title?: string; visibility?: 'public' | 'private'; timeLimitSeconds?: number | null; topic?: string; questions?: QuestionInput[] } = {},
) {
  const response = await callApi('POST', '/quizzes', {
    token,
    body: { title: `Quiz ${randomUUID().slice(0, 8)}`, questions: [abcdQuestion('Question 1', 'B')], ...input },
  })
  if (response.status !== 201) throw new Error(`create quiz failed: ${response.status} ${JSON.stringify(response.body)}`)
  return response.body as OwnerQuiz
}

export type OwnerQuiz = {
  id: string
  title: string
  topic: string
  visibility: 'public' | 'private'
  pin: string | null
  timeLimitSeconds: number | null
  questions: {
    id: string
    text: string
    content: { paragraphs: { runs: { text: string; bold?: true; italic?: true; underline?: true; size?: string }[] }[] }
    imageId: string | null
    multiple: boolean
    options: { id: string; text: string; correct: boolean }[]
  }[]
}

export function optionIds(quiz: OwnerQuiz, questionIndex: number, ...letters: string[]): string[] {
  const options = quiz.questions[questionIndex]!.options
  return letters.map((letter) => options.find((option) => option.text === letter)!.id)
}

export async function startAttempt(quizId: string, body: Record<string, unknown> = { name: 'Sam' }, token?: string) {
  const response = await callApi('POST', `/quizzes/${quizId}/attempts`, { body, token })
  if (response.status !== 201) throw new Error(`start failed: ${response.status} ${JSON.stringify(response.body)}`)
  return response.body as { attemptId: string; name: string; isGuest: boolean; deadline: string | null }
}

/**
 * POST /quizzes/join, waiting out a lock first: five wrong PINs within a minute lock this machine out, right
 * PINs included, and other tests and earlier runs leave wrong PINs behind.
 */
export async function joinWithPin(pin: unknown): Promise<Response> {
  for (;;) {
    const response = await callApi('POST', '/quizzes/join', { body: { pin } })
    if (response.status !== 429) return response
    await new Promise((resolve) => setTimeout(resolve, Number(response.headers.get('retry-after') ?? 1) * 1000))
  }
}

export const submitAnswers = (attemptId: string, answers: { questionId: string; optionIds: string[] }[]) =>
  callApi('POST', `/attempts/${attemptId}/submit`, { body: { answers } })

export async function answerFirst(quiz: OwnerQuiz, chosen: string[], name = 'Sam') {
  const attempt = await startAttempt(quiz.id, { name })
  return submitAnswers(attempt.attemptId, [{ questionId: quiz.questions[0]!.id, optionIds: chosen }])
}

/**
 * For the few checks the API itself does not expose. Undefined when no database URL is set, and those checks
 * are then skipped.
 */
export async function withDb<T>(work: (db: pg.Client) => Promise<T>): Promise<T | undefined> {
  const url =
    process.env.E2E_DATABASE_URL ??
    (process.env.DB_PORT ? `postgres://quiz:quiz@localhost:${process.env.DB_PORT}/quiz` : undefined)
  if (!url) return undefined
  const db = new pg.Client({ connectionString: url })
  await db.connect()
  try {
    return await work(db)
  } finally {
    await db.end()
  }
}
