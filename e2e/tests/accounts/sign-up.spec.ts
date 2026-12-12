import { expect, test } from '../../fixtures/test.ts'
import { PASSWORD, randomEmail } from '../../data/quiz-data.ts'

// ST-1.1 Register with email.

test('TC-1.1.2.3 The form shows the error at once and sends nothing', async ({ app }) => {
  const requests = app.recordRequests()
  await app.home.goto()
  await app.header.openMyQuizzes()
  await app.auth.signUp({ displayName: 'Lena', email: randomEmail(), password: 'abc' })

  await expect(app.auth.passwordTooShortMessage).toBeVisible()
  expect(requests.filter((path) => path.endsWith('/auth/register'))).toEqual([])
})

test('TC-1.1.5.1 Two different passwords are refused and nothing is sent', async ({ app }) => {
  const requests = app.recordRequests()
  await app.home.goto()
  await app.header.openMyQuizzes()
  await app.auth.signUp({ displayName: 'Lena', email: randomEmail(), password: PASSWORD, confirmPassword: `${PASSWORD}x` })

  await expect(app.auth.passwordsDifferMessage).toBeVisible()
  await expect(app.auth.confirmPasswordInput).toHaveAttribute('aria-invalid', 'true')
  expect(requests.filter((path) => path.endsWith('/auth/register'))).toEqual([])
})

test('TC-1.1.3.1 A new account sees an empty My quizzes', async ({ app }) => {
  await app.home.goto()
  await app.header.openMyQuizzes()
  await app.auth.signUp({ displayName: 'New Teacher', email: randomEmail(), password: PASSWORD })

  await expect(app.myQuizzes.heading).toBeVisible()
  await expect(app.myQuizzes.emptyMessage).toBeVisible()
  await expect(app.header.signOutButton).toBeVisible()
})
