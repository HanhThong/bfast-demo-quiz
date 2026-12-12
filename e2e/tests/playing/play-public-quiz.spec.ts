import { expect, test } from '../../fixtures/test.ts'
import { FRACTION_CIRCLE_PNG, singleAnswerQuestion } from '../../data/quiz-data.ts'

// ST-3.1 Play a public quiz.

test('TC-3.1.1 Smoke: play a public quiz from start to finish in the browser', async ({ app }) => {
  await app.home.openNewestQuiz()
  await app.play.startAsGuest('Sam')

  const count = await app.play.answerEveryQuestion()
  expect(count).toBeGreaterThan(0)
  await app.play.submit()

  await expect(app.result.heading).toBeVisible()
  await expect(app.result.score).toHaveText(new RegExp(`^\\d+/${count}$`))
  await expect(app.result.player('Sam')).toBeVisible()
})

test('TC-3.1.3.1 Submit is disabled while a question is unanswered', async ({ app, api }) => {
  const teacher = await api.register()
  const quiz = await api.createQuiz(teacher.token, {
    questions: [singleAnswerQuestion('First question', 0), singleAnswerQuestion('Second question', 1), singleAnswerQuestion('Third question', 2)],
  })
  await app.home.openQuiz(quiz.title)
  await app.play.startAsGuest('Sam')

  await app.play.choose(1, 'A')
  await app.play.choose(3, 'C')
  await expect(app.play.submitButton).toBeDisabled()
  await expect(app.play.unansweredNotice).toHaveText('1 question left unanswered')

  await app.play.choose(2, 'B')
  await expect(app.play.submitButton).toBeEnabled()
  await expect(app.play.unansweredNotice).toHaveCount(0)
})

test('TC-3.1.4.1 Scoring 3 of 5 shows 3/5 and marks 2 questions wrong', async ({ app, api }) => {
  const teacher = await api.register()
  const texts = ['First question', 'Second question', 'Third question', 'Fourth question', 'Fifth question']
  // Correct: A, B, C, D, A.
  const quiz = await api.createQuiz(teacher.token, { questions: texts.map((text, index) => singleAnswerQuestion(text, index % 4)) })
  await app.home.openQuiz(quiz.title)
  await app.play.startAsGuest('Sam')

  for (const [number, option] of [[1, 'A'], [2, 'B'], [3, 'A'], [4, 'D'], [5, 'B']] as const) await app.play.choose(number, option)
  await app.play.submit()

  await expect(app.result.score).toHaveText('3/5')
  for (const text of [texts[0]!, texts[1]!, texts[3]!]) await expect(app.result.markedCorrect(text)).toBeVisible()
  await expect(app.result.markedWrong(texts[2]!)).toBeVisible()
  await expect(app.result.yourAnswer(texts[2]!, 'A')).toBeVisible()
  await expect(app.result.markedWrong(texts[4]!)).toBeVisible()
  await expect(app.result.yourAnswer(texts[4]!, 'B')).toBeVisible()
  await expect(app.result.correctAnswerHints).toHaveCount(0)
})

test("TC-3.1.5.2 A public quiz's card shows its first question's image, or a cover when it has none", async ({ app, api }) => {
  const teacher = await api.register()
  const imageId = await api.uploadPng(teacher.token, FRACTION_CIRCLE_PNG)
  const pictured = await api.createQuiz(teacher.token, {
    questions: [singleAnswerQuestion('No picture here', 0), { ...singleAnswerQuestion('Look at the picture', 1), imageId }],
  })
  const plain = await api.createQuiz(teacher.token, { questions: [singleAnswerQuestion('Plain question', 0)] })

  await app.home.goto()
  const preview = app.home.quizPreview(pictured.title)
  await expect(preview).toBeVisible()
  await expect(preview).toHaveAttribute('src', `/api/images/${imageId}`)
  await expect.poll(() => preview.evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0)).toBe(true)

  // No image: a drawn cover, nothing for a screen reader to announce.
  const plainCard = app.home.quizCard(plain.title)
  await expect(plainCard.getByRole('img')).toHaveCount(0)
  await expect(plainCard.locator('.quiz-cover')).toBeVisible()
  await plainCard.click()
  await expect(app.play.quizHeading(plain.title)).toBeVisible()
})
