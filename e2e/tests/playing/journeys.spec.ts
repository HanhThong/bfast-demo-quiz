import { expect, test } from '../../fixtures/test.ts'
import { PASSWORD, randomEmail, singleAnswerQuestion } from '../../data/quiz-data.ts'

// EP-3's journeys: each crosses several stories, from the teacher's side to the players' and back.

test('TC-3.1 Journey: create private → share the PIN → play → score → takers', async ({ app, api, context, openAnotherBrowser }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  const title = `15-minute check ${Date.now()}`

  await app.home.goto()
  await app.header.openMyQuizzes()
  await app.auth.signUp({ displayName: 'Ms. Taylor', email: randomEmail(), password: PASSWORD })
  await expect(app.myQuizzes.emptyMessage).toBeVisible()

  await app.myQuizzes.createQuiz()
  await app.editor.write(title, [
    { text: '2 + 2 = ?', answers: ['4', '5'], correct: [1] },
    { text: 'Capital of Japan?', answers: ['Osaka', 'Tokyo'], correct: [2] },
    { text: 'At how many degrees C does water boil?', answers: ['90', '100'], correct: [2] },
  ])
  await app.editor.save()

  const row = app.myQuizzes.row(title)
  await row.togglePrivate()
  await expect(row.privateToggle).toBeChecked()
  await expect(row.pin).toHaveText(/^\d{6}$/)
  await row.copyPin()
  await expect(row.status).toHaveText('PIN copied')
  const pin = await app.page.evaluate(() => navigator.clipboard.readText())
  await expect(row.pin).toHaveText(pin)

  await api.waitForPinTry()
  const student = await openAnotherBrowser()
  await student.home.goto()
  await student.home.joinWithPin(pin)
  await expect(student.play.quizHeading(title)).toBeVisible()
  await student.play.startAsGuest('Student Alex')
  await student.play.choose(1, '4')
  await student.play.choose(2, 'Tokyo')
  await student.play.choose(3, '90')
  await student.play.submit()
  await expect(student.result.score).toHaveText('2/3')
  await expect(student.result.player('Student Alex')).toBeVisible()

  await row.openTakers()
  await expect(app.takers.heading).toBeVisible()
  const alex = app.takers.taker('Student Alex')
  await expect(alex.row).toHaveCount(1)
  await expect(alex.account).toHaveText('Guest')
  await expect(alex.score).toHaveText('2/3')
})

test('TC-3.2 Journey: two players on one quiz each get their own score', async ({ app: sam, api, openAnotherBrowser }) => {
  const teacher = await api.register()
  const quiz = await api.createQuiz(teacher.token, {
    questions: [singleAnswerQuestion('First question', 0), singleAnswerQuestion('Second question', 1), singleAnswerQuestion('Third question', 2)],
  })
  // Sam plays in the test's own tab (its video is the evidence), Lena in a second browser.
  const lena = await openAnotherBrowser()

  await Promise.all([sam.home.openQuiz(quiz.title), lena.home.openQuiz(quiz.title)])
  await Promise.all([sam.play.startAsGuest('Sam'), lena.play.startAsGuest('Lena')])
  for (const [number, right, wrong] of [[1, 'A', 'D'], [2, 'B', 'A'], [3, 'C', 'B']] as const) {
    await sam.play.choose(number, right)
    await lena.play.choose(number, wrong)
  }
  await Promise.all([sam.play.submit(), lena.play.submit()])

  await expect(sam.result.score).toHaveText('3/3')
  await expect(sam.result.player('Sam')).toBeVisible()
  await expect(lena.result.score).toHaveText('0/3')
  await expect(lena.result.player('Lena')).toBeVisible()
})
