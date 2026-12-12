import { expect, test } from '../../fixtures/test.ts'
import { singleAnswerQuestion } from '../../data/quiz-data.ts'

// ST-2.6 See who took a quiz.

test('TC-2.6.1.2 Guest Sam and signed-in Lena are both listed, Sam marked Guest', async ({ app, api, openAnotherBrowser }) => {
  const teacher = await api.register()
  const quiz = await api.createQuiz(teacher.token, { questions: [singleAnswerQuestion('Capital of France?', 0, ['Paris', 'Lyon'])] })
  const lenaAccount = await api.register('Lena')

  const sam = await openAnotherBrowser()
  await sam.home.openQuiz(quiz.title)
  await sam.play.startAsGuest('Sam')
  await sam.play.choose(1, 'Paris')
  await sam.play.submit()
  await expect(sam.result.player('Sam')).toBeVisible()

  const lena = await openAnotherBrowser()
  await lena.signInAs(lenaAccount)
  await lena.home.openQuiz(quiz.title)
  await lena.play.choose(1, 'Lyon')
  await lena.play.submit()
  await expect(lena.result.player('Lena')).toBeVisible()

  await app.signInAs(teacher)
  await app.header.openMyQuizzes()
  await app.myQuizzes.row(quiz.title).openTakers()
  await expect(app.takers.rows).toHaveCount(2)
  const newest = app.takers.takerAt(0)
  await expect(newest.name).toHaveText('Lena')
  await expect(newest.account).toHaveText('Account')
  await expect(newest.score).toHaveText('0/1')
  const first = app.takers.takerAt(1)
  await expect(first.name).toHaveText('Sam')
  await expect(first.account).toHaveText('Guest')
  await expect(first.score).toHaveText('1/1')
})
