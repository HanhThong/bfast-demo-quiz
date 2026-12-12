import { expect, test } from '../../fixtures/test.ts'

// ST-4.1 Choose the interface language.
//
// The page objects locate by the English interface. A test about translations locates by the translated text
// itself, since that text is what it checks. Each group gets a context with its own browser locale and nothing
// in storage, which is what the language is first resolved from.

test.describe('ja-JP', () => {
  test.use({ locale: 'ja-JP' })

  test('TC-4.1.1.1 A ja-JP browser opens the home page in Japanese', async ({ app }) => {
    await app.home.goto()
    await expect(app.page.getByLabel('PINを入力')).toBeVisible()
    // Exact: the private-quiz heading 非公開クイズに参加 contains 公開クイズ too.
    await expect(app.page.getByRole('heading', { name: '公開クイズ', exact: true })).toBeVisible()
    await expect(app.page.locator('html')).toHaveAttribute('lang', 'ja')
  })
})

test.describe('fr-FR', () => {
  test.use({ locale: 'fr-FR' })

  test('TC-4.1.1.2 An fr-FR browser opens the home page in English', async ({ app }) => {
    await app.home.goto()
    await expect(app.home.pinInput).toBeVisible()
    await expect(app.page.locator('html')).toHaveAttribute('lang', 'en')
  })
})

test.describe('en-US', () => {
  test.use({ locale: 'en-US' })

  test('TC-4.1.2.1 Pick 日本語, and a reload keeps Japanese', async ({ app }) => {
    await app.home.goto()
    await app.page.getByRole('button', { name: 'Language: English. Change language' }).click()
    await app.page.getByRole('menu', { name: 'Language' }).getByRole('menuitemradio', { name: '日本語' }).click()
    await expect(app.page.getByLabel('PINを入力')).toBeVisible()
    await expect(app.page.locator('html')).toHaveAttribute('lang', 'ja')

    await app.page.reload()
    await expect(app.page.getByLabel('PINを入力')).toBeVisible()
    await expect(app.page.getByRole('button', { name: /^言語: 日本語/ })).toBeVisible()
    await expect(app.page.locator('html')).toHaveAttribute('lang', 'ja')
  })
})
