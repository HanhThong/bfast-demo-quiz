import { expect, test } from '../../fixtures/test.ts'
import { singleAnswerQuestion } from '../../data/quiz-data.ts'

// EP-3.3 Time limits.

test('TC-3.3.1.1.1 A 30-second quiz moves to the result page when time runs out', async ({ app, api }) => {
  const teacher = await api.register()
  const quiz = await api.createQuiz(teacher.token, {
    timeLimitSeconds: 30,
    questions: [singleAnswerQuestion('First question', 0), singleAnswerQuestion('Second question', 1), singleAnswerQuestion('Third question', 2)],
  })
  // Before the page loads, so the countdown's Date.now and setInterval are the fake ones.
  await app.page.clock.install()
  await app.home.openQuiz(quiz.title)
  await app.play.startAsGuest('Sam')
  await expect(app.play.timer).toHaveText('0:30')

  await app.play.choose(1, 'A')
  await app.page.clock.runFor(31_000)

  await expect(app.result.heading).toBeVisible()
  await expect(app.result.score).toHaveText('1/3')
  await expect(app.result.timeUpMessage).toBeVisible()
})
