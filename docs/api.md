# Quick Quiz API — the contract

`services/api` implements this file and `services/web` and `e2e/` consume it. Change a shape here first.
The running API also describes itself in OpenAPI: Swagger UI at `/api/docs`, the JSON at `/api/docs-json`. Its
**Authorize** dialog signs in with an email and password through #17; signing in, registering or joining with
**Try it out** authorizes the page with the token answered too.
That description is written from this file, and a unit test fails when a route has none.

- JSON in and out (but #17's request, form-encoded as OAuth2 has it). Every error is `{ "code": "<CODE>" }` with the status below, plus `question` (1-based
  number) on the per-question validation errors. The API never sends a sentence for the user: the web
  translates `errors.<CODE>`.
- Auth is `Authorization: Bearer <token>` (JWT, HS256, 7 days). A route marked **auth** answers
  `401 UNAUTHENTICATED` without a valid token; **owner** additionally answers `403 NOT_OWNER` when the
  quiz belongs to someone else. A route marked **optional auth** reads a valid token when present and
  ignores a missing one (an invalid one is `401 UNAUTHENTICATED`).
- Everything goes through nginx (the `web` service), the stack's one published port (`WEB_PORT`): it
  serves the web and forwards `/api/<path>` to the API's `<path>` at `http://api:3000`. The API publishes
  no port of its own, and takes the client's address from the `X-Forwarded-For` nginx sets (one hop).
- nginx limits per client `/api/auth/*` to 5 requests a second, `/api/quizzes/join` to 2 and starting an
  attempt to 10, each with a burst queued; past that it answers `429 TOO_MANY_REQUESTS` itself, before the
  API sees anything. It sends the web's pages with a `Content-Security-Policy` that allows only the site's own
  scripts, styles and images. The API answers no cross-origin request: the web is on its own origin.
- Ids are UUIDs. Times are ISO 8601 strings in UTC.
- A route that does not exist answers `404 NOT_FOUND`; an unexpected failure answers `500 INTERNAL`.

## Shapes

```ts
type User = { id: string; email: string; displayName: string }
type Session = { token: string; user: User }

// A question's formatted text. Safe by construction: only these keys exist, the web renders it with
// React elements (never as HTML), and anything else is 400 VALIDATION.
type Run = { text: string; bold?: true; italic?: true; underline?: true; size?: 'small' | 'large' | 'xlarge' }
type Paragraph = { runs: Run[] }          // an empty `runs` is an empty line
type RichText = { paragraphs: Paragraph[] }

type OptionInput = { text: string; correct?: boolean }   // correct: default false; a blank text is 400 VALIDATION {question}
// Either `text` (plain) or `content` (formatted); with both, `content` wins and `text` is ignored.
type QuestionInput = { text?: string; content?: RichText; imageId?: string | null; options: OptionInput[] }
type QuizInput = {
  title: string
  description?: string            // default ''
  visibility?: 'public' | 'private' // default 'public'
  timeLimitSeconds?: number | null  // null = no limit; otherwise whole seconds, 10–3600
  topic?: Topic                     // default 'general'
  questions: QuestionInput[]
}

// A quiz's topic: a fixed list, so the web names each one in the reader's language. Anything else is
// 400 VALIDATION.
type Topic = 'general' | 'math' | 'science' | 'geography' | 'history' | 'languages'

// GET /quizzes item
type QuizSummary = {
  id: string; title: string; description: string
  questionCount: number; timeLimitSeconds: number | null; topic: Topic; ownerName: string
  coverImageId: string | null  // the image of the first question that has one: the card's preview on the home
                               // screen (GET /images/:id); null when no question has an image
}
// GET /quizzes: one page of public quizzes, and what the home page's pages and topic filter need
type PublicQuizPage = {
  items: QuizSummary[]         // newest first; empty for a page past the last
  total: number                // public quizzes of the topic asked for, or of every topic
  page: number; pageSize: number
  topics: { topic: Topic; count: number }[]  // every topic, in the order of Topic, counted over every public
                                             // quiz whatever the filter
}
// GET /quizzes/mine item
type MyQuiz = {
  id: string; title: string; visibility: 'public' | 'private'; pin: string | null
  questionCount: number; timeLimitSeconds: number | null; topic: Topic; submittedCount: number; updatedAt: string
}
// GET /quizzes/:id for anyone but the owner. The questions come only with an attempt (#11), so a time
// limit covers reading them too.
type QuizPreview = {
  id: string; title: string; description: string; timeLimitSeconds: number | null; topic: Topic
  questionCount: number
  multipleCount: number        // questions with several correct options
  coverImageId: string | null  // the first question's image that has one, as QuizSummary
}
// What a player sees once an attempt started: no correct flags.
type PlayQuiz = {
  id: string; title: string; description: string; timeLimitSeconds: number | null; topic: Topic
  questions: {
    id: string
    text: string               // the plain text of `content`: paragraphs joined by "\n"
    content: RichText          // a question stored as plain text comes back as one paragraph per line
    imageId: string | null     // shown above the answers: GET /images/:id (the web: /api/images/:id)
    multiple: boolean
    options: { id: string; text: string }[]
  }[]
}
// What the owner sees (GET /quizzes/:id with the owner's token, and every write's answer).
type OwnerQuiz = QuizPreview & {
  visibility: 'public' | 'private'; pin: string | null
  questions: {
    id: string; text: string; content: RichText; imageId: string | null; multiple: boolean
    options: { id: string; text: string; correct: boolean }[]
  }[]
}
type Attempt = { attemptId: string; name: string; isGuest: boolean; deadline: string | null; quiz: PlayQuiz }
type Result = {
  attemptId: string; name: string; score: number; total: number; timedOut: boolean
  // Never the correct options: a player who saw them could start another attempt and score full marks.
  questions: { questionId: string; correct: boolean; chosenOptionIds: string[] }[]
}
// GET /quizzes/:id/attempts: one page of takers, newest submission first
type TakersPage = { items: Taker[]; total: number; page: number; pageSize: number }
type Taker = {
  attemptId: string; name: string; isGuest: boolean; score: number; total: number
  submittedAt: string; durationSeconds: number
}
```

`multiple` is true when a question has more than one correct option: the player then gets checkboxes.

### Formatted questions and images

- A run's `text` is never empty; `bold`, `italic` and `underline` are either absent or `true`; `size` is
  absent (normal), `small`, `large` or `xlarge` (the web draws 0.875, 1.25 and 1.5 times the normal
  size). Any other key, value or shape is `400 VALIDATION`.
- A question's plain text (runs joined, paragraphs joined by `\n`, trimmed) must not be empty
  (`400 QUESTION_TEXT_REQUIRED {question}`), and a question has at most 20 paragraphs and 2000
  characters of text (`400 QUESTION_TOO_LONG {question}`).
- `imageId` names an image uploaded by the same user (`POST /images`); an unknown id or someone else's
  image is `400 IMAGE_NOT_FOUND {question}`. `null` or absent means no image. One image per question.
- An image is PNG, JPEG, WebP or GIF, at most 2 MB, and its bytes must be that format (the magic
  number is checked, the header is not trusted). SVG is refused: it can carry script.

## Endpoints (16)

| # | Route | Auth | Body | Success | Errors |
| --- | --- | --- | --- | --- | --- |
| 1 | `POST /auth/register` | — | `{ email, password, displayName }` | `201 Session` | `400 INVALID_EMAIL` (not an address, or over 254 characters), `400 PASSWORD_TOO_SHORT` (< 8), `400 PASSWORD_NEEDS_DIGIT`, `400 PASSWORD_NEEDS_LETTER`, `400 INVALID_DISPLAY_NAME` (trimmed length not 2–32), `409 EMAIL_TAKEN` (case-insensitive) |
| 2 | `POST /auth/login` | — | `{ email, password }` | `200 Session` | `401 INVALID_CREDENTIALS` — the same status and body for an unknown email and a wrong password; `429 SIGN_IN_LOCKED` with `Retry-After` (seconds) once 10 sign-ins to one email from one client failed within 10 minutes, or 100 to any email, until the oldest of them is 10 minutes old. A right password does not clear the count, and another client is never locked out by them |
| 3 | `GET /quizzes` | — | query `page` (1–1000, default 1), `pageSize` (1–48, default 12), `topic` (a `Topic`; absent or empty = every topic) | `200 PublicQuizPage`: public quizzes only, newest first | `400 VALIDATION` for a page or page size that is not a whole number in range, or an unknown topic |
| 4 | `GET /quizzes/mine` | auth | — | `200 MyQuiz[]`, newest first | — |
| 5 | `POST /quizzes` | auth | `QuizInput` | `201 OwnerQuiz` (a private quiz gets a PIN) | `400 VALIDATION` (an unknown `topic`, among others), `400 TITLE_REQUIRED`, `400 QUIZ_EMPTY`, `400 OPTIONS_COUNT {question}` (not 2–6), `400 NO_CORRECT_OPTION {question}`, `400 INVALID_TIME_LIMIT`, `400 TITLE_TOO_LONG` (> 120 characters), `400 DESCRIPTION_TOO_LONG` (> 1000), `400 OPTION_TOO_LONG {question}` (an answer > 200), `400 TOO_MANY_QUESTIONS` (> 100) |
| 6 | `PUT /quizzes/:id` | owner | `Partial<QuizInput>`: the fields sent replace the stored ones (`questions` replaces all questions) | `200 OwnerQuiz` | as #5, `404 QUIZ_NOT_FOUND` |
| 7 | `DELETE /quizzes/:id` | owner | — | `204`; questions, options and attempts go with it, the PIN is free again | `404 QUIZ_NOT_FOUND` |
| 8 | `PUT /quizzes/:id/pin` | owner | — | `200 { pin }`, a new PIN; the old one stops working | `409 QUIZ_NOT_PRIVATE`, `404 QUIZ_NOT_FOUND` |
| 9 | `POST /quizzes/join` | — | `{ pin }` (spaces around it are ignored) | `200 { quizId, joinToken }`: the token opens that quiz for 2 hours, while its PIN stays the one it was given for | `404 PIN_INVALID` for anything that is not the PIN of a private quiz, malformed included, with no other field (a body that is not JSON is `400 VALIDATION`, as on every route); `429 PIN_LOCKED` with `Retry-After` (seconds) once 5 PINs from one client were wrong within a minute, until the oldest of them is a minute old. A try counts from the moment it arrives, so tries sent at once cannot all pass, and a right PIN does not clear the count. An IPv6 client counts per /64 |
| 10 | `GET /quizzes/:id` | optional auth | header `X-Join-Token` for a private quiz (a header, not the query: a query string is logged) | `200 QuizPreview`, or `OwnerQuiz` for its owner | `404 QUIZ_NOT_FOUND` — also for a private quiz without a valid join token for it, and for one given for a PIN since changed |
| 11 | `POST /quizzes/:id/attempts` | optional auth | `{ name?, joinToken? }` | `201 Attempt`. Signed in: `name` is ignored, the attempt is the user's (`isGuest: false`, their display name). Guest: `name` trimmed. `deadline` = now + time limit, or null | `400 NAME_REQUIRED` (guest, name missing or blank), `400 INVALID_NAME` (guest, trimmed length not 2–32), `404 QUIZ_NOT_FOUND` (as #10) |
| 12 | `GET /quizzes/:id/attempts` | owner | query `page` (1–1000, default 1), `pageSize` (1–100, default 50) | `200 TakersPage`: submitted attempts only, newest submission first | `404 QUIZ_NOT_FOUND`, `400 VALIDATION` for a page or page size out of range |
| 13 | `POST /attempts/:id/submit` | — (the attempt id is the capability) | `{ answers: { questionId, optionIds: string[] }[] }` | `200 Result` | `400 VALIDATION` (a malformed body, or a `questionId` or `optionId` that is not the quiz's), `404 ATTEMPT_NOT_FOUND`, `409 ALREADY_SUBMITTED`, `409 TIME_UP` when it arrives more than 5 s after the deadline (the attempt is then closed with score 0) |
| 14 | `GET /health` | — | — | `200 { status: "ok" }` once migrations ran | — |
| 15 | `POST /images` | auth | the image's bytes, `Content-Type: image/png`, `image/jpeg`, `image/webp` or `image/gif` | `201 { id }` | `400 IMAGE_INVALID` (another type, or bytes that are not the type named), `413 IMAGE_TOO_LARGE` (> 2 MB), `401 UNAUTHENTICATED` before any of the body is read, `409 IMAGE_QUOTA` past 300 images. Before counting, the user's images that no question has used for a day are deleted: the editor uploads one before the quiz is saved |
| 16 | `GET /images/:id` | — (the id is the capability) | — | `200` the bytes, with their `Content-Type`, `Cache-Control: public, max-age=31536000, immutable`, `X-Content-Type-Options: nosniff` and `Content-Security-Policy: default-src 'none'` | `404 IMAGE_NOT_FOUND` |
| 17 | `POST /auth/token` | — | form-encoded (`application/x-www-form-urlencoded`) `grant_type=password`, `username` (the email), `password`: OAuth2's password grant (RFC 6749 §4.3), what Swagger UI's Authorize dialog sends. Client credentials and `scope` are ignored | `200 { access_token, token_type: "Bearer", expires_in }` with `Cache-Control: no-store`: `access_token` is the session token #2 answers, `expires_in` its 604800 seconds | as #2, on the same count; `400 VALIDATION` for a body that is not form-encoded or a `grant_type` other than `password` |

A malformed body (wrong types, unknown shape) is `400 VALIDATION`.

## Scoring

A question scores 1 when the set of chosen options equals the set of correct options, order ignored;
anything else scores 0. No partial credit. An unanswered question scores 0.

## Seed

On start the API runs every TypeORM migration not yet applied (`services/api/src/database/migrations`,
oldest first). With `SEED_DEMO=1` (docker-compose.dev.yml sets it; production does not) it then seeds an
empty database: the user
`teacher@example.com` / `password123` (display name "Ms. Carter"), three public quizzes (geography, maths,
history) and one private quiz (languages) with PIN `482913`, every quiz with at least one question that has two correct options. Some
questions are formatted (bold, italic, underline, sizes) and the maths quiz has questions with an image.
