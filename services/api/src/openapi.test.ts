import { createContext, runInContext } from 'node:vm'
import type { INestApplication } from '@nestjs/common'
import type { DataSource } from 'typeorm'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createApp } from './app.js'
import { JOIN_TOKEN_SCHEME, SESSION_SCHEME } from './common/openapi/security.js'

// Enough for the modules to start: the documentation never reads the database.
const noDb = {
  isInitialized: true,
  options: { type: 'postgres' },
  entityMetadatas: [],
  manager: {},
  getRepository: () => ({}),
  destroy: async () => undefined,
} as unknown as DataSource

type Security = Record<string, string[]>[]
const NONE: Security = []
const SESSION: Security = [{ session: [] }]
const OPTIONAL_SESSION: Security = [{ session: [] }, {}]

// Every route of docs/api.md, with its auth: a route added without docs, or documented without a route, fails here.
const ROUTES: Record<string, { security: Security; owner?: true }> = {
  'POST /auth/register': { security: NONE },
  'POST /auth/login': { security: NONE },
  'POST /auth/token': { security: NONE },
  'GET /quizzes': { security: NONE },
  'GET /quizzes/mine': { security: SESSION },
  'POST /quizzes': { security: SESSION },
  'PUT /quizzes/{id}': { security: SESSION, owner: true },
  'DELETE /quizzes/{id}': { security: SESSION, owner: true },
  'PUT /quizzes/{id}/pin': { security: SESSION, owner: true },
  'POST /quizzes/join': { security: NONE },
  'GET /quizzes/{id}': { security: [...OPTIONAL_SESSION, { 'join-token': [] }] },
  'POST /quizzes/{id}/attempts': { security: OPTIONAL_SESSION },
  'GET /quizzes/{id}/attempts': { security: SESSION, owner: true },
  'POST /attempts/{id}/submit': { security: NONE },
  'GET /health': { security: NONE },
  'POST /images': { security: SESSION },
  'GET /images/{id}': { security: NONE },
}

type Response = { description: string; content?: Record<string, { schema?: { $ref?: string } }> }
type Operation = { tags?: string[]; summary?: string; security?: Security; responses: Record<string, Response> }
type Document = {
  openapi: string
  tags: { name: string }[]
  servers: { url: string }[]
  paths: Record<string, Record<string, Operation>>
  components: { securitySchemes: Record<string, { type: string; in?: string; name?: string; flows?: unknown }> }
}

const sorted = (security: Security) => security.map((requirement) => JSON.stringify(requirement)).toSorted()

let app: INestApplication
let base: string
let document: Document
let operations: [string, Operation][]

beforeAll(async () => {
  app = await createApp({ dataSource: noDb })
  await app.listen(0, '127.0.0.1')
  base = (await app.getUrl()).replace('[::1]', '127.0.0.1')
  const response = await fetch(`${base}/docs-json`)
  expect(response.status).toBe(200)
  document = (await response.json()) as Document
  operations = Object.entries(document.paths).flatMap(([path, item]) =>
    Object.entries(item).map(([method, operation]): [string, Operation] => [`${method.toUpperCase()} ${path}`, operation]),
  )
})

afterAll(async () => {
  await app.close()
})

describe('the OpenAPI document', () => {
  it('is OpenAPI 3, reached through nginx at /api, with the session and join token schemes', () => {
    expect(document.openapi).toMatch(/^3\./)
    expect(document.servers).toEqual([{ url: '/api', description: expect.any(String) }])
    expect(document.components.securitySchemes.session).toMatchObject({ type: 'oauth2', flows: { password: { tokenUrl: 'auth/token' } } })
    expect(document.components.securitySchemes['join-token']).toMatchObject({ type: 'apiKey', in: 'header', name: 'X-Join-Token' })
  })

  it('documents exactly the routes of docs/api.md', () => {
    expect(operations.map(([route]) => route).toSorted()).toEqual(Object.keys(ROUTES).toSorted())
  })

  it('files every operation under one of the declared sections', () => {
    const sections = document.tags.map((tag) => tag.name)
    for (const [route, operation] of operations) {
      expect(operation.tags, route).toHaveLength(1)
      expect(sections, route).toContain(operation.tags![0])
    }
  })

  it('gives every operation a summary, a success response and the security its route has', () => {
    for (const [route, operation] of operations) {
      expect(operation.summary, route).toMatch(/\S/)
      expect(Object.keys(operation.responses).some((status) => status.startsWith('2')), route).toBe(true)
      expect(sorted(operation.security ?? []), route).toEqual(sorted(ROUTES[route]!.security))
    }
  })

  it('lists 401 UNAUTHENTICATED on every route that reads a session, and 403 NOT_OWNER on exactly the owner routes', () => {
    for (const [route, operation] of operations) {
      const { security, owner } = ROUTES[route]!
      if (security.length > 0) expect(operation.responses['401']?.description, route).toContain('`UNAUTHENTICATED`')
      expect(operation.responses['403']?.description, route).toBe(owner ? '`NOT_OWNER`: the quiz belongs to someone else.' : undefined)
    }
  })

  it('answers every error in the { code } shape', () => {
    for (const [route, operation] of operations) {
      for (const [status, response] of Object.entries(operation.responses)) {
        if (Number(status) < 400) continue
        expect(response.content?.['application/json']?.schema?.$ref, `${route} ${status}`).toBe('#/components/schemas/ApiError')
        expect(response.description, `${route} ${status}`).toMatch(/`[A-Z_]+`/)
      }
    }
  })
})

describe('Swagger UI', () => {
  it('answers HTML whose assets resolve relative to it, so they hold under /api', async () => {
    const response = await fetch(`${base}/docs`)
    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toMatch(/^text\/html/)
    const html = await response.text()
    const assets = [...html.matchAll(/(?:href|src)=["']([^"']+)["']/g)].map((match) => match[1]!)
    expect(assets).toContain('./docs/swagger-ui-init.js')
    for (const asset of assets) {
      expect(asset, asset).toMatch(/^\.\//)
      // Resolved against /docs, as a browser does: under nginx, /api/docs resolves them under /api/docs/.
      const served = await fetch(new URL(asset, `${base}/docs`))
      expect(served.status, asset).toBe(200)
      // Read to the end: an unread body keeps its connection open, and app.close() waits for it.
      await served.arrayBuffer()
    }
  })
})

const session = (token: string) => ({ token, user: { id: 'u', email: 'a@example.com', displayName: 'A' } })

describe('signing in from Swagger UI', () => {
  type Interceptor = (response: { url: string; status: number; body?: unknown }) => unknown
  type Authorized = { scheme: string; token: string; username?: string }
  let authorized: Authorized[]
  let saves: number
  let intercept: Interceptor
  const SESSION_SCHEMA = { type: 'oauth2' }

  // Runs the page's own init script as the browser would, with Swagger UI stood in for, and keeps the options it is handed.
  beforeAll(async () => {
    const response = await fetch(`${base}/docs/swagger-ui-init.js`)
    expect(response.status).toBe(200)
    let options: { responseInterceptor: Interceptor; persistAuthorization: boolean } | undefined
    const page = createContext({
      SwaggerUIStandalonePreset: {},
      SwaggerUIBundle: Object.assign(
        (given: typeof options) => {
          options = given
          return {
            preauthorizeApiKey: (scheme: string, token: string) => authorized.push({ scheme, token }),
            authActions: {
              // The real one saves too.
              authorizeOauth2WithPersistOption: ({ auth, token }: { auth: { name: string; schema: unknown; username?: string }; token: { access_token: string; token_type: string } }) => {
                expect(auth.schema).toBe(SESSION_SCHEMA)
                expect(token.token_type).toBe('Bearer')
                authorized.push({ scheme: auth.name, token: token.access_token, username: auth.username })
                saves += 1
              },
              persistAuthorizationIfNeeded: () => (saves += 1),
            },
            specSelectors: {
              specJson: () => ({
                getIn: (path: string[]) => (path.join('.') === `components.securitySchemes.${SESSION_SCHEME}` ? SESSION_SCHEMA : undefined),
              }),
            },
          }
        },
        { presets: { apis: {} }, plugins: { DownloadUrl: {} } },
      ),
    })
    page.window = Object.assign(page, { location: { origin: 'http://localhost:20000' } })
    runInContext(await response.text(), page)
    runInContext('window.onload()', page)
    expect(options?.persistAuthorization).toBe(true)
    intercept = options!.responseInterceptor
  })

  const answer = (url: string, status: number, body: unknown) => {
    authorized = []
    saves = 0
    const response = { url, status, body }
    expect(intercept(response)).toBe(response)
    // Saved for the next visit (persistAuthorization) exactly when the page was authorized.
    expect(saves).toBe(authorized.length)
    return authorized
  }

  it('authorizes the session with the token a sign-in or a registration answers', () => {
    expect(answer('http://localhost:20000/api/auth/login', 200, session('t1'))).toEqual([
      { scheme: SESSION_SCHEME, token: 't1', username: 'a@example.com' },
    ])
    expect(answer('http://localhost:20000/api/auth/register', 201, session('t2'))).toEqual([
      { scheme: SESSION_SCHEME, token: 't2', username: 'a@example.com' },
    ])
  })

  it('authorizes the join token a join answers', () => {
    expect(answer('http://localhost:20000/api/quizzes/join', 200, { quizId: 'q', joinToken: 'j' })).toEqual([{ scheme: JOIN_TOKEN_SCHEME, token: 'j' }])
  })

  it('leaves the page as it was on a refused sign-in, and on any other route', () => {
    expect(answer('http://localhost:20000/api/auth/login', 401, { code: 'INVALID_CREDENTIALS' })).toEqual([])
    expect(answer('http://localhost:20000/api/quizzes/mine?page=1', 200, { token: 'not-a-session' })).toEqual([])
  })
})
