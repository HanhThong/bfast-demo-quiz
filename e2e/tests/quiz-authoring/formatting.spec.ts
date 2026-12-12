import { expect, test } from '../../fixtures/test.ts'
import type { Locator } from '@playwright/test'
import type { QuizApp } from '../../pages/quiz-app.ts'
import { FRACTION_CIRCLE_PNG, singleAnswerQuestion } from '../../data/quiz-data.ts'

// ST-2.7 Format a question and add an image.

async function startNewQuiz(app: QuizApp, title: string): Promise<void> {
  await app.header.openMyQuizzes()
  await app.myQuizzes.createQuiz()
  await expect(app.editor.newQuizHeading).toBeVisible()
  await app.editor.titleInput.fill(title)
}

/** Gives question 1 its two answers, Jupiter (correct) and Mars, and saves. */
async function finishAndSave(app: QuizApp, title: string): Promise<void> {
  const first = app.editor.question(1)
  await first.answer(1).fill('Jupiter')
  await first.answer(2).fill('Mars')
  await first.correctToggle(1).check()
  await app.editor.save()
  await expect(app.myQuizzes.row(title).root).toBeVisible()
}

const fontSize = (locator: Locator) => locator.evaluate((element) => parseFloat(getComputedStyle(element).fontSize))

test('TC-2.7.1.2 Format a question in the editor and see it on the play screen', async ({ app, api }) => {
  const teacher = await api.register()
  const title = `Formatted quiz ${Date.now()}`
  await app.signInAs(teacher)
  await startNewQuiz(app, title)

  const first = app.editor.question(1)
  await first.text.fill('Which planet is the largest of all?')
  await first.selectWords('planet')
  await first.boldButton.click()
  await expect(first.boldButton).toHaveAttribute('aria-pressed', 'true')
  await first.selectWords('largest')
  await first.italicButton.click()
  await first.selectWords('all')
  await first.underlineButton.click()
  await first.selectWords('is the')
  await first.textSize.selectOption({ label: 'Large' })
  await expect(first.text).toHaveText('Which planet is the largest of all?')
  await finishAndSave(app, title)

  await app.home.openQuiz(title)
  const played = app.play.question(1)
  await expect(played).toBeVisible()
  await expect(played.locator('.question-text')).toHaveText('Which planet is the largest of all?')
  const bold = played.locator('strong')
  await expect(bold).toHaveText('planet')
  expect(Number(await bold.evaluate((element) => getComputedStyle(element).fontWeight))).toBeGreaterThanOrEqual(700)
  const italic = played.locator('em')
  await expect(italic).toHaveText('largest')
  expect(await italic.evaluate((element) => getComputedStyle(element).fontStyle)).toBe('italic')
  const underlined = played.locator('u')
  await expect(underlined).toHaveText('all')
  expect(await underlined.evaluate((element) => getComputedStyle(element).textDecorationLine)).toContain('underline')
  const large = played.locator('.text-large')
  await expect(large).toHaveText('is the')
  expect(await fontSize(large)).toBeGreaterThan(await fontSize(played.locator('.question-text p').first()))
})

test('TC-2.7.2.2 Add an image in the editor and see it on the play screen', async ({ app, api }) => {
  const teacher = await api.register()
  const title = `Image quiz ${Date.now()}`
  await app.signInAs(teacher)
  await startNewQuiz(app, title)

  const first = app.editor.question(1)
  await first.text.fill('What fraction of the circle is shaded?')
  await first.addImage(FRACTION_CIRCLE_PNG)
  await expect(first.image).toBeVisible()
  await expect(first.changeImageButton).toBeVisible()
  await expect(first.removeImageButton).toBeVisible()
  await finishAndSave(app, title)

  await app.home.openQuiz(title)
  const played = app.play.question(1)
  const image = played.getByRole('img', { name: 'Image for question 1' })
  await expect(image).toBeVisible()
  await expect(image).toHaveAttribute('src', /^\/api\/images\/[0-9a-f-]+$/)
  // It really loaded: a broken image has no natural size.
  await expect.poll(() => image.evaluate((element) => (element as HTMLImageElement).naturalWidth)).toBeGreaterThan(0)
  const imageBox = await image.boundingBox()
  const answerBox = await played.getByRole('radio').first().boundingBox()
  expect(imageBox!.y + imageBox!.height).toBeLessThanOrEqual(answerBox!.y)
  expect(imageBox!.y).toBeGreaterThan((await played.locator('.question-text').boundingBox())!.y)
})

test('TC-2.7.4.2 HTML in a question is shown as text', async ({ app, api }) => {
  const markup = '<b>not bold</b><img src=x onerror=alert(1)>'
  const teacher = await api.register()
  const quiz = await api.createQuiz(teacher.token, { questions: [singleAnswerQuestion(markup, 0, ['Yes', 'No'])] })
  const dialogs: string[] = []
  app.page.on('dialog', (dialog) => {
    dialogs.push(dialog.message())
    void dialog.dismiss()
  })

  await app.home.openQuiz(quiz.title)
  await app.play.startAsGuest('Sam')
  const played = app.play.question(1)
  await expect(played.getByText(markup, { exact: true })).toBeVisible()
  await expect(played.locator('b, strong')).toHaveCount(0)
  await expect(played.locator('img')).toHaveCount(0)
  // An onerror that ran would have opened its alert by now.
  await app.page.waitForTimeout(500)
  expect(dialogs).toEqual([])
})
