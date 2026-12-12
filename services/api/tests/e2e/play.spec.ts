import { readFile } from 'node:fs/promises'
import { describe, expect, it } from 'vitest'
import { abcdQuestion, answerFirst, callApi, createQuiz, joinWithPin, optionIds, register, startAttempt, submitAnswers, uploadImage, withDb } from './helpers.js'

describe('ST-3.1 Play a public quiz', () => {
  it('TC-3.1.1.1 Picking the correct answer scores 1', async () => {
    const { token } = await register()
    const quiz = await createQuiz(token, { questions: [abcdQuestion('Which answer is right?', 'B')] })
    const result = await answerFirst(quiz, optionIds(quiz, 0, 'B'))
    expect(result.status).toBe(200)
    expect(result.body).toEqual(expect.objectContaining({ score: 1, total: 1 }))
  })

  it('TC-3.1.1.2 Picking a wrong answer scores 0', async () => {
    const { token } = await register()
    const quiz = await createQuiz(token, { questions: [abcdQuestion('Which answer is right?', 'B')] })
    const result = await answerFirst(quiz, optionIds(quiz, 0, 'C'))
    expect(result.status).toBe(200)
    expect(result.body).toEqual(expect.objectContaining({ score: 0, total: 1 }))
  })

  it('TC-3.1.4.2 The result never names the correct answers, even of a question left blank', async () => {
    const { token } = await register()
    const quiz = await createQuiz(token, { questions: [abcdQuestion('Pick A and C', 'A', 'C'), abcdQuestion('Which answer is right?', 'B')] })
    const attempt = await startAttempt(quiz.id)
    const result = await submitAnswers(attempt.attemptId, [])
    expect(result.status).toBe(200)
    expect(result.body.questions).toEqual([
      { questionId: quiz.questions[0]!.id, correct: false, chosenOptionIds: [] },
      { questionId: quiz.questions[1]!.id, correct: false, chosenOptionIds: [] },
    ])
  })

  it('TC-3.1.2.1 Missing one correct answer scores the question wrong', async () => {
    const { token } = await register()
    const quiz = await createQuiz(token, { questions: [abcdQuestion('Pick A and C', 'A', 'C')] })
    const result = await answerFirst(quiz, optionIds(quiz, 0, 'A'))
    expect(result.status).toBe(200)
    expect(result.body.score).toBe(0)
    expect(result.body.questions[0].correct).toBe(false)
  })

  it('TC-3.1.2.2 One extra wrong answer scores the question wrong', async () => {
    const { token } = await register()
    const quiz = await createQuiz(token, { questions: [abcdQuestion('Pick A and C', 'A', 'C')] })
    const result = await answerFirst(quiz, optionIds(quiz, 0, 'A', 'B', 'C'))
    expect(result.status).toBe(200)
    expect(result.body.score).toBe(0)
  })

  it('TC-3.1.2.3 Picking every correct answer scores 1', async () => {
    const { token } = await register()
    const quiz = await createQuiz(token, { questions: [abcdQuestion('Pick A and C', 'A', 'C')] })
    const result = await answerFirst(quiz, optionIds(quiz, 0, 'C', 'A'))
    expect(result.status).toBe(200)
    expect(result.body).toEqual(expect.objectContaining({ score: 1, total: 1 }))
  })

  it("TC-3.1.5.1 GET /quizzes gives each quiz the first question's image as its preview", async () => {
    const { token } = await register()
    const png = await readFile(new URL('../../seed-images/fraction-circle.png', import.meta.url))
    const image = await uploadImage(token, 'image/png', png)
    expect(image.status).toBe(201)
    const pictured = await createQuiz(token, {
      questions: [abcdQuestion('No picture here', 'A'), { ...abcdQuestion('Look at the picture', 'B'), imageId: image.body.id }],
    })
    const plain = await createQuiz(token)

    const response = await callApi('GET', '/quizzes?pageSize=48')
    expect(response.status).toBe(200)
    const byId = new Map((response.body.items as { id: string; coverImageId: string | null }[]).map((quiz) => [quiz.id, quiz]))
    expect(byId.get(pictured.id)?.coverImageId).toBe(image.body.id)
    expect(byId.get(plain.id)?.coverImageId).toBeNull()
  })
})

describe('ST-3.5 Browse public quizzes by topic, a page at a time', () => {
  type Page = { items: { id: string; topic: string }[]; total: number; page: number; pageSize: number; topics: { topic: string; count: number }[] }

  it('TC-3.5.1.1 GET /quizzes answers one page at a time, newest first, with the total', async () => {
    // Science only: no other test writes science quizzes, so nothing created beside this test moves its pages.
    const { token } = await register()
    const [first, second, third] = [await createQuiz(token, { topic: 'science' }), await createQuiz(token, { topic: 'science' }), await createQuiz(token, { topic: 'science' })]

    const one = (await callApi('GET', '/quizzes?topic=science&page=1&pageSize=2')).body as Page
    const two = (await callApi('GET', '/quizzes?topic=science&page=2&pageSize=2')).body as Page
    expect(one.items.map((quiz) => quiz.id)).toEqual([third!.id, second!.id])
    expect(two.items[0]!.id).toBe(first!.id)
    expect([one.page, one.pageSize, two.page]).toEqual([1, 2, 2])
    expect(one.total).toBeGreaterThanOrEqual(3)
    expect(two.total).toBe(one.total)

    const past = (await callApi('GET', `/quizzes?topic=science&page=${Math.ceil(one.total / 2) + 1}&pageSize=2`)).body as Page
    expect(past.items).toEqual([])
    expect((await callApi('GET', '/quizzes')).body.pageSize).toBe(12)
    for (const query of ['page=0', 'page=x', 'pageSize=49']) {
      expect((await callApi('GET', `/quizzes?${query}`)).status, query).toBe(400)
    }
  })

  it('TC-3.5.2.1 GET /quizzes?topic= lists only that topic, and counts every topic', async () => {
    const { token } = await register()
    const history = await createQuiz(token, { topic: 'history' })
    const maths = await createQuiz(token, { topic: 'math' })

    const response = await callApi('GET', '/quizzes?topic=history&pageSize=48')
    expect(response.status).toBe(200)
    const page = response.body as Page
    expect(page.items.map((quiz) => quiz.id)).toContain(history.id)
    expect(page.items.map((quiz) => quiz.id)).not.toContain(maths.id)
    expect(page.items.every((quiz) => quiz.topic === 'history')).toBe(true)
    expect(page.topics.map((each) => each.topic)).toEqual(['general', 'math', 'science', 'geography', 'history', 'languages'])
    expect(page.topics.find((each) => each.topic === 'history')!.count).toBe(page.total)
    expect(page.topics.find((each) => each.topic === 'math')!.count).toBeGreaterThanOrEqual(1)

    const unknown = await callApi('GET', '/quizzes?topic=Maths')
    expect(unknown.status).toBe(400)
    expect(unknown.body).toEqual({ code: 'VALIDATION' })
  })
})

describe('ST-3.2 Join a private quiz with a PIN', () => {
  it('TC-3.2.1.2 A PIN with spaces around it is still accepted', async () => {
    const { token } = await register()
    const quiz = await createQuiz(token, { visibility: 'private' })
    const response = await joinWithPin(` ${quiz.pin} `)
    expect(response.status).toBe(200)
    expect(response.body.quizId).toBe(quiz.id)
    expect(response.body.joinToken).toEqual(expect.any(String))
  })

  it('TC-3.2.2.1 A wrong PIN answers 404 PIN_INVALID', async () => {
    // A PIN that surely matches nothing: the PIN of a private quiz that was just deleted.
    const { token } = await register()
    const quiz = await createQuiz(token, { visibility: 'private' })
    expect((await callApi('DELETE', `/quizzes/${quiz.id}`, { token })).status).toBe(204)

    const response = await joinWithPin(quiz.pin)
    expect(response.status).toBe(404)
    expect(response.body).toStrictEqual({ code: 'PIN_INVALID' })
  })

  it('TC-3.2.4.1 GET /quizzes/:id of a private quiz without the PIN answers 404', async () => {
    const { token } = await register()
    const quiz = await createQuiz(token, { visibility: 'private' })

    const without = await callApi('GET', `/quizzes/${quiz.id}`)
    expect(without.status).toBe(404)
    expect(without.body).toEqual({ code: 'QUIZ_NOT_FOUND' })

    const joined = await joinWithPin(quiz.pin)
    expect(joined.status).toBe(200)
    const withToken = await callApi('GET', `/quizzes/${quiz.id}`, { headers: { 'X-Join-Token': joined.body.joinToken } })
    expect(withToken.status).toBe(200)
    expect(withToken.body.id).toBe(quiz.id)
    expect(withToken.body).not.toHaveProperty('pin')
  })
})

describe("ST-3.4 Enter the player's name", () => {
  it('TC-3.4.1.1 Starting with no token and no name answers 400 NAME_REQUIRED', async () => {
    const { token } = await register()
    const quiz = await createQuiz(token)
    const response = await callApi('POST', `/quizzes/${quiz.id}/attempts`, { body: {} })
    expect(response.status).toBe(400)
    expect(response.body).toEqual({ code: 'NAME_REQUIRED' })

    const rows = await withDb(async (db) => (await db.query('SELECT 1 FROM attempts WHERE quiz_id = $1', [quiz.id])).rowCount)
    if (rows !== undefined) expect(rows).toBe(0)
  })

  it("TC-3.4.2.2 With a token the attempt keeps the user_id and the account's name, ignoring name", async () => {
    const teacher = await register('Teacher')
    const quiz = await createQuiz(teacher.token)
    const lena = await register('Lena')

    const attempt = await startAttempt(quiz.id, { name: 'Someone else' }, lena.token)
    expect(attempt).toEqual(expect.objectContaining({ name: 'Lena', isGuest: false }))
    expect((await submitAnswers(attempt.attemptId, [{ questionId: quiz.questions[0]!.id, optionIds: optionIds(quiz, 0, 'B') }])).status).toBe(200)

    const takers = await callApi('GET', `/quizzes/${quiz.id}/attempts`, { token: teacher.token })
    expect(takers.body.items).toEqual([expect.objectContaining({ attemptId: attempt.attemptId, name: 'Lena', isGuest: false })])
    const userId = await withDb(async (db) => (await db.query('SELECT user_id FROM attempts WHERE id = $1', [attempt.attemptId])).rows[0]?.user_id)
    if (userId !== undefined) expect(userId).toBe(lena.user.id)
  })
})

describe('ST-3.3.1 Count down and submit automatically when time runs out', () => {
  it('TC-3.3.1.3.1 A player gets the questions only with the attempt, so the clock covers reading them', async () => {
    const { token } = await register()
    const quiz = await createQuiz(token, { timeLimitSeconds: 30, questions: [abcdQuestion('Pick A and C', 'A', 'C'), abcdQuestion('Which answer is right?', 'B')] })

    const preview = await callApi('GET', `/quizzes/${quiz.id}`)
    expect(preview.status).toBe(200)
    expect(preview.body).not.toHaveProperty('questions')
    expect(preview.body).toMatchObject({ id: quiz.id, timeLimitSeconds: 30, questionCount: 2, multipleCount: 1, coverImageId: null })

    const attempt = await callApi('POST', `/quizzes/${quiz.id}/attempts`, { body: { name: 'Sam' } })
    expect(attempt.body.quiz.questions.map((question: { id: string }) => question.id)).toEqual(quiz.questions.map((question) => question.id))
    expect(attempt.body.deadline).not.toBeNull()

    const owner = await callApi('GET', `/quizzes/${quiz.id}`, { token })
    expect(owner.body.questions).toHaveLength(2)
  })

  it('TC-3.3.1.2.1 Submitting 10 seconds late answers 409 TIME_UP', async () => {
    const { token } = await register()
    const quiz = await createQuiz(token, { timeLimitSeconds: 30 })

    const attempt = await callApi('POST', `/quizzes/${quiz.id}/attempts`, { body: { name: 'Sam' } })
    expect(attempt.status).toBe(201)
    const { attemptId, deadline } = attempt.body
    const startedAt: Date | undefined = await withDb(
      async (db) => (await db.query('SELECT started_at FROM attempts WHERE id = $1', [attemptId])).rows[0]?.started_at,
    )
    // Not skipped like the other database checks: without the database this test proves nothing.
    if (startedAt === undefined) throw new Error('TC-3.3.1.2.1 needs the database: set DB_PORT or E2E_DATABASE_URL')
    expect(new Date(deadline).getTime() - startedAt.getTime()).toBe(30_000)

    // Rather than wait 40 seconds, move the attempt 40 seconds into the past: its deadline is now 10 seconds
    // gone, past the 5-second grace.
    await withDb((db) =>
      db.query(
        `UPDATE attempts SET started_at = started_at - interval '40 seconds', deadline = deadline - interval '40 seconds' WHERE id = $1`,
        [attemptId],
      ),
    )

    const response = await submitAnswers(attemptId, [{ questionId: quiz.questions[0]!.id, optionIds: optionIds(quiz, 0, 'B') }])
    expect(response.status).toBe(409)
    expect(response.body).toEqual({ code: 'TIME_UP' })
  })
})
