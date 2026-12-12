import { test as base, type BrowserContext } from '@playwright/test'
import { QuizApi } from '../api/quiz-api.ts'
import { QuizApp } from '../pages/quiz-app.ts'
import { HOLD_LAST_FRAME_MS } from '../support/slow.ts'

export { expect } from '@playwright/test'

type Fixtures = {
  /** The web app in the test's own tab, whose video and trace are the test case's evidence. */
  app: QuizApp
  /** Arranges accounts and quizzes through the API. */
  api: QuizApi
  /** Opens the app in a new browser context, with storage of its own: another player. Closed after the test. */
  openAnotherBrowser: () => Promise<QuizApp>
  holdLastFrame: void
}

/** Every spec imports `test` and `expect` from here, never from @playwright/test. */
export const test = base.extend<Fixtures>({
  app: async ({ page }, use) => {
    await use(new QuizApp(page))
  },
  api: async ({ request }, use) => {
    await use(new QuizApi(request))
  },
  openAnotherBrowser: async ({ browser }, use) => {
    const contexts: BrowserContext[] = []
    await use(async () => {
      const context = await browser.newContext()
      contexts.push(context)
      return new QuizApp(await context.newPage())
    })
    for (const context of contexts) await context.close()
  },
  // In slow mode the page waits a moment after the test body before its context closes: a video otherwise
  // stops on the very frame the last assertion passed.
  holdLastFrame: [
    async ({ page }, use) => {
      await use()
      if (HOLD_LAST_FRAME_MS > 0 && !page.isClosed()) await page.waitForTimeout(HOLD_LAST_FRAME_MS)
    },
    { auto: true },
  ],
})
