import { expect, test } from '../../fixtures/test.ts'
import { singleAnswerQuestion } from '../../data/quiz-data.ts'

// ST-2.1 Create a quiz, ST-2.2 Public or private.

test('TC-2.1.3.1 Create a question with two correct answers in the editor', async ({ app, api }) => {
  const teacher = await api.register()
  const title = `Multi-answer quiz ${Date.now()}`
  await app.signInAs(teacher)
  await app.header.openMyQuizzes()
  await app.myQuizzes.createQuiz()
  await expect(app.editor.newQuizHeading).toBeVisible()

  await app.editor.write(title, [{ text: 'Which numbers are even?', answers: ['2', '3', '4'], correct: [1, 3] }])
  await app.editor.save()
  await expect(app.myQuizzes.row(title).root).toBeVisible()

  await app.home.openQuiz(title)
  const played = app.play.question(1)
  await expect(played.getByRole('checkbox')).toHaveCount(3)
  await expect(played.getByRole('radio')).toHaveCount(0)
  await expect(played.getByText('Select all correct answers')).toBeVisible()
})

test('TC-2.2.2.2 A quiz made private disappears from the home page', async ({ app, api }) => {
  const teacher = await api.register()
  const quiz = await api.createQuiz(teacher.token, { questions: [singleAnswerQuestion('One plus one?', 1, ['1', '2'])] })

  await app.signInAs(teacher)
  await expect(app.home.quizButton(quiz.title)).toBeVisible()

  await app.header.openMyQuizzes()
  const row = app.myQuizzes.row(quiz.title)
  await row.togglePrivate()
  await expect(row.privateToggle).toBeChecked()
  await expect(row.pin).toHaveText(/^\d{6}$/)

  await app.page.reload()
  // The list is never empty (the seed's public quizzes), so this waits for it to load first.
  await expect(app.home.cards.first()).toBeVisible()
  await expect(app.home.quizButton(quiz.title)).toHaveCount(0)
})
