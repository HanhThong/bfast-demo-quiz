import { readFileSync } from 'node:fs'
import type { INestApplication } from '@nestjs/common'
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger'
import { JOIN_TOKEN_SCHEME, SESSION_SCHEME } from './common/openapi/security.js'

// One level up from both src/ and dist/.
const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as { version: string }

const DESCRIPTION = `
**A demo project.** Quick Quiz exists mainly to demonstrate the features of [BFAST](https://bfast.hanhthong.me/), a VS Code
extension that keeps a project's tickets in its repository. It is not built or hardened for production use.

Quick Quiz is a small quiz app: teachers write quizzes, and players take them and get their score at once.

- **Accounts:** teachers register and sign in with an email and a password. Players need no account.
- **Writing quizzes:** a quiz has a title, its questions, and optionally a topic and a time limit. Each question has
  2 to 6 answers, one or more of them correct, and can be formatted and carry an image.
- **Public and private quizzes:** anyone can browse and play a public quiz. A private quiz is opened with its
  6-digit PIN, which the teacher can change at any time.
- **Playing:** a player types a name, answers the questions before the time runs out, and sees their score and
  which questions they got right.
- **Takers:** a teacher sees who took each of their quizzes and what they scored.
`.trim()

type SwaggerResponse = { url: string; status: number; body?: unknown }
type SwaggerUi = {
  preauthorizeApiKey(scheme: string, value: string): void
  authActions: {
    authorizeOauth2WithPersistOption(payload: { auth: { name: string; schema: unknown; username?: string }; token: { access_token: string; token_type: string } }): void
    persistAuthorizationIfNeeded(): void
  }
  specSelectors: { specJson(): { getIn(path: string[]): unknown } }
}

/**
 * Swagger UI runs this in the browser from its source text, so it can refer to nothing outside itself: the scheme
 * names are spelled out, and openapi.test.ts holds them to security.ts. The session scheme is OAuth2, so a token
 * from login or register is handed over as the token the Authorize dialog would have fetched. preauthorizeApiKey
 * does not save what it authorizes (only the dialog does), hence persistAuthorizationIfNeeded.
 */
function authorizeFromResponse(response: SwaggerResponse): SwaggerResponse {
  const ui = (globalThis as unknown as { ui?: SwaggerUi }).ui
  if (!ui || response.status < 200 || response.status >= 300) return response
  const path = response.url.split('?')[0] ?? ''
  const body = response.body as { token?: unknown; user?: { email?: string }; joinToken?: unknown } | undefined
  if (/\/auth\/(login|register)$/.test(path) && typeof body?.token === 'string') {
    const schema = ui.specSelectors.specJson().getIn(['components', 'securitySchemes', 'session'])
    ui.authActions.authorizeOauth2WithPersistOption({
      auth: { name: 'session', schema, username: body.user?.email },
      token: { access_token: body.token, token_type: 'Bearer' },
    })
  } else if (path.endsWith('/quizzes/join') && typeof body?.joinToken === 'string') {
    ui.preauthorizeApiKey('join-token', body.joinToken)
    ui.authActions.persistAuthorizationIfNeeded()
  }
  return response
}

// The token endpoint takes no client and no scope, so the dialog's fields for them, and its primer on scopes, only
// get in the way of signing in.
const HIDE_OAUTH2_CLIENT_FIELDS = `
.auth-container .scope-def,
.auth-container .wrapper:has(> label[for='password_type']),
.auth-container .wrapper:has(> label[for^='client_id']),
.auth-container .wrapper:has(> label[for^='client_secret']) { display: none; }
`

/**
 * Swagger UI at `docs` and the document at `docs-json`, which nginx serves as /api/docs and /api/docs-json. The UI's
 * asset URLs are relative (`./docs/…`), so they hold under that prefix. Called before app.init(): routes added after
 * it would sit behind Nest's 404 handler.
 */
export function setUpOpenApi(app: INestApplication): void {
  const config = new DocumentBuilder()
    .setTitle('Quick Quiz API')
    .setDescription(DESCRIPTION)
    .setVersion(version)
    .addServer('/api', 'Through nginx, which forwards /api/<path> to the API')
    .addOAuth2(
      {
        type: 'oauth2',
        description: "An account's email and password, traded for a session token at `POST /auth/token`.",
        flows: { password: { tokenUrl: 'auth/token', scopes: {} } },
      },
      SESSION_SCHEME,
    )
    .addApiKey(
      { type: 'apiKey', in: 'header', name: 'X-Join-Token', description: 'The join token from /quizzes/join: opens one private quiz.' },
      JOIN_TOKEN_SCHEME,
    )
    .addTag('Auth', 'Accounts and sessions')
    .addTag('Quizzes', 'Writing, listing, reading and joining quizzes')
    .addTag('Attempts', 'Playing a quiz, and its takers')
    .addTag('Images', "Questions' images")
    .addTag('Health')
    .build()
  const document = SwaggerModule.createDocument(app, config)
  SwaggerModule.setup('docs', app, document, {
    jsonDocumentUrl: 'docs-json',
    raw: ['json'],
    customSiteTitle: 'Quick Quiz API',
    customCss: HIDE_OAUTH2_CLIENT_FIELDS,
    swaggerOptions: { responseInterceptor: authorizeFromResponse, persistAuthorization: true },
  })
}
