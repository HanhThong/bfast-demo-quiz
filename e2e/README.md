# End-to-end tests (Playwright)

One Playwright test per BFAST test case, run in a real browser against the running stack (nginx on
`WEB_PORT`). Each test's name starts with its test case id, which is how BFAST runs it
(`--grep "<TC id> "`) and how its video and trace are filed as evidence.

```bash
WEB_PORT=20000 pnpm --dir e2e exec playwright test                    # every test
WEB_PORT=20000 pnpm --dir e2e exec playwright test --grep "TC-3.1 "   # one test case
pnpm --dir e2e typecheck
```

## Layout

```
e2e/
  tests/<feature>/*.spec.ts   the tests, one folder per epic: accounts, quiz-authoring, playing, languages
  pages/                      a page object per screen, and quiz-app.ts, which joins them for one tab
  components/                 parts of a screen with their own page object: header, pager, quiz row, editor question
  fixtures/test.ts            Playwright's `test` with this suite's fixtures: app, api, openAnotherBrowser
  api/quiz-api.ts             arranges a test's starting state through the API
  data/                       data builders (quiz-data.ts) and the files tests upload (files/)
  support/                    the evidence reporter and slow mode
  scripts/ui-tour.ts          screenshots of every screen, for reviewing the UI
```

## How a test is written

```ts
import { expect, test } from '../../fixtures/test.ts'
import { singleAnswerQuestion } from '../../data/quiz-data.ts'

test('TC-3.4.2.1 Signed in, question 1 shows at once', async ({ app, api }) => {
  // Arrange through the API: fast, and independent of the seed and of other tests.
  const teacher = await api.register()
  const quiz = await api.createQuiz(teacher.token, { questions: [singleAnswerQuestion('First question', 0)] })
  const lena = await api.register('Lena')

  // Act through the page objects, as a user would.
  await app.signInAs(lena)
  await app.home.openQuiz(quiz.title)

  // Assert on the page objects' locators.
  await expect(app.play.question(1)).toBeVisible()
  await expect(app.play.nameInput).toHaveCount(0)
})
```

- **Import `test` and `expect` from `fixtures/test.ts`**, never from `@playwright/test`: that is where the
  fixtures and slow mode's last frame come from.
- **`app`** is the web app in the test's own tab, whose video and trace are the evidence: `app.home`,
  `app.auth`, `app.myQuizzes`, `app.editor`, `app.play`, `app.result`, `app.takers` and `app.header`.
- **`api`** creates accounts and quizzes. Every test makes its own, so tests run in any order.
- **`openAnotherBrowser()`** opens a second player in a browser context of its own, closed after the test.
- **Locators live in page objects, assertions in tests.** A page object exposes locators and actions and
  asserts nothing, so one test can check what another only uses.
- **Page objects locate by the English interface**, by role and accessible name first. A test about
  translations (`tests/languages/`) locates by the translated text itself, since that text is what it checks.

## Adding to it

- **A test for a new test case:** add it to the spec of its story in `tests/<epic>/`, or start a new
  `<story>.spec.ts` there. Start its name with the test case id and a space.
- **A new screen:** add `pages/<screen>.page.ts` (a class that takes the `Page` and builds its locators in the
  constructor), then a field for it in `pages/quiz-app.ts`.
- **A part several screens share, or a repeated item on one screen:** add it to `components/`, with the
  root locator passed in (see `quiz-row.ts`).
- **New data to arrange:** a method on `QuizApi`, or a builder in `data/quiz-data.ts`.

The page objects avoid TypeScript-only syntax such as parameter properties (`erasableSyntaxOnly`), so a script
run by plain `node`, like `scripts/ui-tour.ts`, can import them too.
