import type { INestApplication } from '@nestjs/common'
import { afterEach, describe, expect, it } from 'vitest'
import { createApp } from './app.js'
import type { DataSource, EntityTarget } from 'typeorm'
import { User } from './modules/auth/entities/user.entity.js'
import { signSession } from './modules/auth/session/session-token.js'

// Routes that answer before touching the database: every repository refuses every call, so a query is a
// test failure. The DataSource reads as connected, so TypeOrmModule takes it as it is.
const rejectQuery = () => Promise.reject(new Error('no database in unit tests'))
const REPOSITORY_METHODS = ['find', 'findBy', 'findOne', 'findOneBy', 'count', 'exists', 'save', 'insert', 'update', 'delete']
const rejectingMethods = Object.fromEntries(REPOSITORY_METHODS.map((method) => [method, rejectQuery]))
const fakeDataSource = (repositories = new Map<EntityTarget<unknown>, object>()) =>
  ({
    isInitialized: true,
    options: { type: 'postgres' },
    entityMetadatas: [],
    manager: { ...rejectingMethods, transaction: rejectQuery },
    transaction: rejectQuery,
    createQueryBuilder: rejectQuery,
    getRepository: (entity: EntityTarget<unknown>) => ({ ...rejectingMethods, createQueryBuilder: rejectQuery, ...repositories.get(entity) }),
    destroy: async () => undefined,
  }) as unknown as DataSource
const noDb = fakeDataSource()

type Sent = { method?: string; url: string; headers?: Record<string, string>; payload?: unknown }
type Answer = { statusCode: number; headers: Headers; json: () => unknown }

const open: INestApplication[] = []
afterEach(async () => {
  await Promise.all(open.splice(0).map((app) => app.close()))
})

async function buildApp({ db }: { db: DataSource }) {
  const app = await createApp({ dataSource: db })
  open.push(app)
  await app.listen(0, '127.0.0.1')
  const base = (await app.getUrl()).replace('[::1]', '127.0.0.1')
  return {
    async inject({ method = 'GET', url, headers = {}, payload }: Sent): Promise<Answer> {
      let body: string | Uint8Array | undefined
      const sent = { ...headers }
      if (Buffer.isBuffer(payload) || typeof payload === 'string') body = payload
      else if (payload !== undefined) {
        body = JSON.stringify(payload)
        sent['content-type'] ??= 'application/json'
      }
      const response = await fetch(base + url, { method, headers: sent, body })
      const text = await response.text()
      return { statusCode: response.status, headers: response.headers, json: () => JSON.parse(text) as unknown }
    },
  }
}

describe('app', () => {
  it('answers /health', async () => {
    const app = await buildApp({ db: noDb })
    const response = await app.inject({ method: 'GET', url: '/health' })
    expect(response.statusCode).toBe(200)
    expect(response.json()).toEqual({ status: 'ok' })
  })

  it('answers 401 UNAUTHENTICATED on an auth route without a token', async () => {
    const app = await buildApp({ db: noDb })
    const response = await app.inject({ method: 'GET', url: '/quizzes/mine' })
    expect(response.statusCode).toBe(401)
    expect(response.json()).toEqual({ code: 'UNAUTHENTICATED' })
  })

  it('answers 401 for a token that is not ours', async () => {
    const app = await buildApp({ db: noDb })
    const response = await app.inject({ method: 'GET', url: '/quizzes/mine', headers: { authorization: 'Bearer abc' } })
    expect(response.statusCode).toBe(401)
  })

  it('answers 400 VALIDATION for JSON it cannot read', async () => {
    const app = await buildApp({ db: noDb })
    const response = await app.inject({
      method: 'POST',
      url: '/auth/register',
      headers: { 'content-type': 'application/json' },
      payload: '{"email":',
    })
    expect(response.statusCode).toBe(400)
    expect(response.json()).toEqual({ code: 'VALIDATION' })
  })

  it('refuses a malformed registration before any query', async () => {
    const app = await buildApp({ db: noDb })
    const register = (payload: object) => app.inject({ method: 'POST', url: '/auth/register', payload })
    expect((await register({ email: 'x', password: 'password123', displayName: 'Lena' })).json()).toEqual({ code: 'INVALID_EMAIL' })
    expect((await register({ email: 'lena@example.com', password: 'abc1234', displayName: 'Lena' })).json()).toEqual({
      code: 'PASSWORD_TOO_SHORT',
    })
    expect((await register({ email: 'lena@example.com', password: 'password123', displayName: ' A ' })).json()).toEqual({
      code: 'INVALID_DISPLAY_NAME',
    })
    expect((await register({ email: 42 })).json()).toEqual({ code: 'VALIDATION' })
  })

  it('answers PIN_INVALID for a malformed PIN, and PIN_LOCKED after five', async () => {
    const app = await buildApp({ db: noDb })
    const joinWithPin = (pin: unknown) => app.inject({ method: 'POST', url: '/quizzes/join', payload: { pin } })
    for (let i = 0; i < 5; i++) {
      const response = await joinWithPin('12')
      expect(response.statusCode).toBe(404)
      expect(response.json()).toEqual({ code: 'PIN_INVALID' })
    }
    const locked = await joinWithPin('482913')
    expect(locked.statusCode).toBe(429)
    expect(locked.json()).toEqual({ code: 'PIN_LOCKED' })
    expect(locked.headers.get('retry-after')).toBe('60')
  })

  it('answers SIGN_IN_LOCKED after ten wrong passwords for one account from one client, before any password is checked', async () => {
    let lookups = 0
    const noUsers = { createQueryBuilder: () => ({ where: () => ({ getOne: async () => (lookups++, null) }) }) }
    const app = await buildApp({ db: fakeDataSource(new Map([[User, noUsers]])) })
    const signInWithWrongPassword = () => app.inject({ method: 'POST', url: '/auth/login', payload: { email: 'lena@example.com', password: 'wrong-password1' } })
    for (let i = 0; i < 10; i++) expect((await signInWithWrongPassword()).json()).toEqual({ code: 'INVALID_CREDENTIALS' })
    const locked = await signInWithWrongPassword()
    expect(locked.statusCode).toBe(429)
    expect(locked.json()).toEqual({ code: 'SIGN_IN_LOCKED' })
    // Counted from the first failure, ten scrypt hashes ago.
    expect(Number(locked.headers.get('retry-after'))).toBeGreaterThan(580)
    expect(Number(locked.headers.get('retry-after'))).toBeLessThanOrEqual(600)
    expect(lookups).toBe(10)

    // Another account from the same client is still checked: the per-client limit is far looser.
    const other = await app.inject({ method: 'POST', url: '/auth/login', payload: { email: 'sam@example.com', password: 'wrong-password1' } })
    expect(other.json()).toEqual({ code: 'INVALID_CREDENTIALS' })
  })

  it('answers 404 for an unknown route and for an id that is not a UUID', async () => {
    const app = await buildApp({ db: noDb })
    expect((await app.inject({ method: 'GET', url: '/nope' })).json()).toEqual({ code: 'NOT_FOUND' })
    const attempt = await app.inject({ method: 'POST', url: '/attempts/123/submit', payload: { answers: [] } })
    expect(attempt.statusCode).toBe(404)
    expect(attempt.json()).toEqual({ code: 'ATTEMPT_NOT_FOUND' })
  })

  it('refuses an unknown formatting key or value before any quiz is read, and never strips it', async () => {
    // A session that names a user, so the request passes the guard and reaches the body check.
    const user = { id: '11111111-1111-4111-8111-111111111111', email: 'lena@example.com', displayName: 'Lena' }
    const usersOnly = fakeDataSource(new Map([[User, { findOneBy: async () => user }]]))
    const app = await buildApp({ db: usersOnly })
    const authorization = `Bearer ${signSession(user.id)}`
    const createQuizWithRun = (run: object) =>
      app.inject({
        method: 'POST',
        url: '/quizzes',
        headers: { authorization },
        payload: { title: 'Q', questions: [{ content: { paragraphs: [{ runs: [run] }] }, options: [] }] },
      })
    for (const run of [{ text: 'a', color: 'red' }, { text: 'a', size: 'huge' }, { text: 'a', bold: 'true' }, { text: '' }]) {
      const response = await createQuizWithRun(run)
      expect(response.statusCode, JSON.stringify(run)).toBe(400)
      expect(response.json()).toEqual({ code: 'VALIDATION' })
    }
    // A well-formed content reaches the handler's own checks: two options at least.
    expect((await createQuizWithRun({ text: 'a', bold: true, size: 'large' })).json()).toEqual({ code: 'OPTIONS_COUNT', question: 1 })
    const update = await app.inject({
      method: 'PUT',
      url: '/quizzes/x',
      headers: { authorization },
      payload: { questions: [{ imageId: 5, options: [] }] },
    })
    expect(update.json()).toEqual({ code: 'VALIDATION' })
    // Without a session, the guard answers first.
    expect((await app.inject({ method: 'PUT', url: '/quizzes/x' })).statusCode).toBe(401)
  })

  it('answers 401 to an upload with no valid session before reading the image', async () => {
    const app = await buildApp({ db: noDb })
    const payload = Buffer.alloc(1024)
    for (const headers of [{}, { authorization: 'Bearer forged' }] as Record<string, string>[]) {
      const response = await app.inject({ method: 'POST', url: '/images', headers: { 'content-type': 'image/png', ...headers }, payload })
      expect(response.statusCode).toBe(401)
      expect(response.json()).toEqual({ code: 'UNAUTHENTICATED' })
    }
  })

  it('answers 413 IMAGE_TOO_LARGE for an upload over 2 MB, before reading the rest', async () => {
    const app = await buildApp({ db: noDb })
    const payload = Buffer.alloc(2 * 1024 * 1024 + 1)
    const response = await app.inject({ method: 'POST', url: '/images', headers: { 'content-type': 'image/png' }, payload })
    expect(response.statusCode).toBe(413)
    expect(response.json()).toEqual({ code: 'IMAGE_TOO_LARGE' })
  })

  it('wants a session to upload an image, whatever its type', async () => {
    const app = await buildApp({ db: noDb })
    for (const type of ['image/png', 'image/svg+xml', 'application/json']) {
      const response = await app.inject({ method: 'POST', url: '/images', headers: { 'content-type': type }, payload: '{}' })
      expect(response.statusCode, type).toBe(401)
    }
  })

  it('answers 404 IMAGE_NOT_FOUND for an image id that is not a UUID', async () => {
    const app = await buildApp({ db: noDb })
    const response = await app.inject({ method: 'GET', url: '/images/nope' })
    expect(response.statusCode).toBe(404)
    expect(response.json()).toEqual({ code: 'IMAGE_NOT_FOUND' })
  })
})
