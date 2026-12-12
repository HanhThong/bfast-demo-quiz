import { expect, test } from '../../fixtures/test.ts'
import { PASSWORD } from '../../data/quiz-data.ts'

// ST-1.2 Sign in, ST-1.3 Sign out.

test('TC-1.2.1.1 A wrong password shows "Wrong email or password"', async ({ app, api }) => {
  const account = await api.register()
  await app.home.goto()
  await app.header.openMyQuizzes()
  await app.auth.signIn(account.email, 'wrongpass1')

  await expect(app.auth.wrongCredentialsMessage).toBeVisible()
  await expect(app.auth.signInTabSelected).toBeVisible()
  await expect(app.auth.emailInput).toHaveValue(account.email)
  await expect(app.header.signOutButton).toHaveCount(0)
})

test('TC-1.2.2.1 Reloading the page keeps the user signed in', async ({ app, api }) => {
  const account = await api.register('Mr. Brown')
  await app.home.goto()
  await app.header.openMyQuizzes()
  await app.auth.signIn(account.email, PASSWORD)
  await expect(app.header.signOutButton).toBeVisible()

  await app.page.reload()
  await expect(app.header.userName('Mr. Brown')).toBeVisible()
  await expect(app.header.signOutButton).toBeVisible()
})

test('TC-1.3.1.1 After signing out, My quizzes asks to sign in again', async ({ app, api }) => {
  const account = await api.register('Ms. Carter')
  await app.signInAs(account)
  await expect(app.header.signOutButton).toBeVisible()

  await app.header.signOut()
  await app.header.openMyQuizzes()
  await expect(app.auth.signInTab).toBeVisible()
  await expect(app.auth.signInButton).toBeVisible()
  expect(await app.storedSession()).toBeNull()

  await app.page.reload()
  await app.header.openMyQuizzes()
  await expect(app.auth.signInButton).toBeVisible()
  await expect(app.header.signOutButton).toHaveCount(0)
  await expect(app.header.userName('Ms. Carter')).toHaveCount(0)
})
