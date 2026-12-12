import { expect, test } from '../../fixtures/test.ts'
import { unknownPin } from '../../data/quiz-data.ts'

// ST-4.2 API errors in the chosen language. The Japanese test locates by the translated text, as in
// interface-language.spec.ts.

test.describe('ja-JP', () => {
  test.use({ locale: 'ja-JP' })

  test('TC-4.2.1.2 The Japanese interface shows the message in Japanese', async ({ app, api }) => {
    await api.waitForPinTry()
    await app.home.goto()
    await app.page.getByLabel('PINを入力').fill(unknownPin())
    await app.page.getByRole('button', { name: '参加' }).click()
    await expect(app.page.getByText('PINが正しくありません', { exact: true })).toBeVisible()
  })
})

test.describe('en-US', () => {
  test.use({ locale: 'en-US' })

  test('TC-4.2.1.1 The English interface shows "Wrong PIN"', async ({ app, api }) => {
    await api.waitForPinTry()
    await app.home.goto()
    await app.home.joinWithPin(unknownPin())
    await expect(app.home.wrongPinMessage).toBeVisible()
  })

  test('TC-4.2.2.1 A code with no translation shows "Something went wrong, please try again"', async ({ app }) => {
    await app.page.route('**/api/quizzes/join', (route) =>
      route.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ code: 'SOMETHING_NEW' }) }),
    )
    await app.home.goto()
    await app.home.joinWithPin('123456')

    await expect(app.home.unknownErrorMessage).toBeVisible()
    expect(await app.page.content()).not.toContain('SOMETHING_NEW')
  })
})
