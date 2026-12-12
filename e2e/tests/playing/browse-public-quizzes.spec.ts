import { randomUUID } from 'node:crypto'
import { expect, test } from '../../fixtures/test.ts'
import { singleAnswerQuestion } from '../../data/quiz-data.ts'

// ST-3.5 Browse public quizzes by topic, a page at a time.

test('TC-3.5.1.2 Twelve quizzes a page: Next shows the next page, and the pages say which one is open', async ({ app, api }) => {
  // Science: no other test writes science quizzes, so these thirteen are its newest.
  const teacher = await api.register()
  const made = []
  for (let index = 1; index <= 13; index++) {
    made.push(await api.createQuiz(teacher.token, { title: `Science ${index} ${randomUUID().slice(0, 4)}`, topic: 'science', questions: [singleAnswerQuestion('Q', 0)] }))
  }

  await app.home.goto()
  await app.home.pickTopic('Science')
  const { cards, pager } = app.home
  await expect(cards.first()).toContainText(made[12]!.title)
  await expect(cards).toHaveCount(12)
  await expect(pager.pageButton(1)).toHaveAttribute('aria-current', 'page')
  await expect(app.home.quizButton(made[0]!.title)).toHaveCount(0)

  await pager.next()
  await expect(cards.first()).toContainText(made[0]!.title)
  await expect(pager.pageButton(2)).toHaveAttribute('aria-current', 'page')
  await expect(pager.previousButton).toBeEnabled()
})

test('TC-3.5.2.2 Picking a topic shows only its quizzes, and All shows every topic again', async ({ app, api }) => {
  const teacher = await api.register()
  const history = await api.createQuiz(teacher.token, { topic: 'history', questions: [singleAnswerQuestion('Q', 0)] })
  const general = await api.createQuiz(teacher.token, { questions: [singleAnswerQuestion('Q', 0)] })

  await app.home.goto()
  await expect(app.home.quizButton(general.title)).toBeVisible()

  await app.home.pickTopic('History')
  await expect(app.home.topic('History')).toHaveAttribute('aria-pressed', 'true')
  const historyCard = app.home.quizCard(history.title)
  await expect(historyCard).toBeVisible()
  await expect(historyCard.getByText('History', { exact: true })).toBeVisible()
  await expect(app.home.quizButton(general.title)).toHaveCount(0)

  await app.home.pickTopic('All')
  await expect(app.home.quizButton(general.title)).toBeVisible()
})
