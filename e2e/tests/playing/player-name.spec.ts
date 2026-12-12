import { expect, test } from '../../fixtures/test.ts'
import { singleAnswerQuestion } from '../../data/quiz-data.ts'

// ST-3.4 Enter the player's name.

test('TC-3.4.1.2 A 1-character name is stopped by the form', async ({ app, api }) => {
  const teacher = await api.register()
  const quiz = await api.createQuiz(teacher.token, { questions: [singleAnswerQuestion('First question', 0)] })
  const requests = app.recordRequests()
  await app.home.openQuiz(quiz.title)

  await app.play.enterName('A')

  await expect(app.play.nameErrorMessage).toBeVisible()
  await expect(app.play.question(1)).toHaveCount(0)
  expect(requests.filter((path) => path.endsWith(`/quizzes/${quiz.id}/attempts`))).toEqual([])
})

test("TC-3.4.2.1 Signed in, question 1 shows at once and the result shows the account's name", async ({ app, api }) => {
  const teacher = await api.register()
  const quiz = await api.createQuiz(teacher.token, { questions: [singleAnswerQuestion('First question', 0), singleAnswerQuestion('Second question', 1)] })
  const lena = await api.register('Lena')
  await app.signInAs(lena)
  await app.home.openQuiz(quiz.title)

  await expect(app.play.question(1)).toBeVisible()
  await expect(app.play.nameInput).toHaveCount(0)
  await app.play.choose(1, 'A')
  await app.play.choose(2, 'B')
  await app.play.submit()

  await expect(app.result.score).toHaveText('2/2')
  await expect(app.result.player('Lena')).toBeVisible()
})
