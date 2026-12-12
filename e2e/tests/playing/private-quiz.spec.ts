import { expect, test } from '../../fixtures/test.ts'
import { singleAnswerQuestion } from '../../data/quiz-data.ts'

// ST-3.2 Join a private quiz with a PIN.

test('TC-3.2.1.1 Typing the right PIN opens the play screen', async ({ app, api }) => {
  const teacher = await api.register()
  const quiz = await api.createQuiz(teacher.token, { visibility: 'private', questions: [singleAnswerQuestion('The first private question', 0)] })
  expect(quiz.pin).toMatch(/^\d{6}$/)

  await api.waitForPinTry()
  await app.home.goto()
  await app.home.joinWithPin(quiz.pin!)

  await expect(app.play.quizHeading(quiz.title)).toBeVisible()
  await app.play.startAsGuest('Sam')
  await expect(app.play.question(1)).toContainText('The first private question')
})

test('TC-3.2.2.2 A PIN shorter than 6 digits is stopped by the form', async ({ app }) => {
  const requests = app.recordRequests()
  await app.home.goto()
  await app.home.pinInput.fill('4829')

  await expect(app.home.joinButton).toBeDisabled()
  await app.home.pinInput.press('Enter')
  await expect(app.home.joinButton).toBeDisabled()
  expect(requests.filter((path) => path.endsWith('/quizzes/join'))).toEqual([])
})
