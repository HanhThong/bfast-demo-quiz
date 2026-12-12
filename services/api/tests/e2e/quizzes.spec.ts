import { describe, expect, it } from 'vitest'
import { abcdQuestion, callApi, createQuiz, joinWithPin, optionIds, register, startAttempt, submitAnswers, withDb } from './helpers.js'

describe('ST-2.1 Create a quiz and its questions', () => {
  it('TC-2.1.1.1 A quiz with no question answers 400 QUIZ_EMPTY', async () => {
    const { token } = await register()
    const response = await callApi('POST', '/quizzes', { token, body: { title: 'Empty quiz', questions: [] } })
    expect(response.status).toBe(400)
    expect(response.body).toEqual({ code: 'QUIZ_EMPTY' })

    const mine = await callApi('GET', '/quizzes/mine', { token })
    expect(mine.status).toBe(200)
    expect(mine.body).toEqual([])
  })

  it('TC-2.1.1.2 A quiz with no title is refused', async () => {
    const { token } = await register()
    const response = await callApi('POST', '/quizzes', { token, body: { title: '   ', questions: [abcdQuestion('Question 1', 'A')] } })
    expect(response.status).toBe(400)
    expect(response.body).toEqual({ code: 'TITLE_REQUIRED' })
  })

  it('TC-2.1.2.1 A question with a single answer is refused', async () => {
    const { token } = await register()
    const response = await callApi('POST', '/quizzes', {
      token,
      body: {
        title: 'Two questions',
        questions: [abcdQuestion('Question 1', 'A'), { text: 'Question 2', options: [{ text: 'Only one', correct: true }] }],
      },
    })
    expect(response.status).toBe(400)
    expect(response.body).toEqual({ code: 'OPTIONS_COUNT', question: 2 })
  })

  it('TC-2.1.2.2 A question with no correct answer is refused', async () => {
    const { token } = await register()
    const response = await callApi('POST', '/quizzes', { token, body: { title: 'No correct answer', questions: [abcdQuestion('Question 1')] } })
    expect(response.status).toBe(400)
    expect(response.body).toEqual({ code: 'NO_CORRECT_OPTION', question: 1 })
  })
})

describe('ST-2.1 Create a quiz and its questions: its size', () => {
  it('TC-2.1.5.1 A title over 120 characters, an answer over 200 and a 101st question are refused', async () => {
    const { token } = await register()
    const postQuiz = (body: Record<string, unknown>) => callApi('POST', '/quizzes', { token, body: { title: 'Sized', questions: [abcdQuestion('Q', 'A')], ...body } })

    expect((await postQuiz({ title: 'x'.repeat(120) })).status).toBe(201)
    expect((await postQuiz({ title: 'x'.repeat(121) })).body).toEqual({ code: 'TITLE_TOO_LONG' })
    expect((await postQuiz({ description: 'd'.repeat(1001) })).body).toEqual({ code: 'DESCRIPTION_TOO_LONG' })
    const longAnswer = { text: 'Q', options: [{ text: 'a'.repeat(201), correct: true }, { text: 'b', correct: false }] }
    expect((await postQuiz({ questions: [abcdQuestion('Q', 'A'), longAnswer] })).body).toEqual({ code: 'OPTION_TOO_LONG', question: 2 })
    expect((await postQuiz({ questions: Array.from({ length: 100 }, () => abcdQuestion('Q', 'A')) })).status).toBe(201)
    expect((await postQuiz({ questions: Array.from({ length: 101 }, () => abcdQuestion('Q', 'A')) })).body).toEqual({ code: 'TOO_MANY_QUESTIONS' })
  })
})

describe('ST-2.1 Create a quiz and its questions: its topic', () => {
  it('TC-2.1.4.1 A quiz is General unless another topic from the list is given', async () => {
    const { token } = await register()
    expect((await createQuiz(token)).topic).toBe('general')
    const maths = await createQuiz(token, { topic: 'math' })
    expect(maths.topic).toBe('math')

    const unknown = await callApi('POST', '/quizzes', { token, body: { title: 'Odd topic', topic: 'Maths', questions: [abcdQuestion('Q', 'A')] } })
    expect(unknown.status).toBe(400)
    expect(unknown.body).toEqual({ code: 'VALIDATION' })

    const moved = await callApi('PUT', `/quizzes/${maths.id}`, { token, body: { topic: 'geography' } })
    expect(moved.status).toBe(200)
    expect(moved.body.topic).toBe('geography')
    expect((await callApi('GET', `/quizzes/${maths.id}`)).body.topic).toBe('geography')
  })
})

describe('ST-2.2 Make a quiz public or private', () => {
  it('TC-2.2.1.1 The PIN has exactly 6 digits', async () => {
    const { token } = await register()
    const quiz = await createQuiz(token)
    expect(quiz.pin).toBeNull()

    const response = await callApi('PUT', `/quizzes/${quiz.id}`, { token, body: { visibility: 'private' } })
    expect(response.status).toBe(200)
    expect(response.body.visibility).toBe('private')
    expect(response.body.pin).toMatch(/^\d{6}$/)
  })

  it('TC-2.2.1.2 50 private quizzes never share a PIN', async () => {
    const { token } = await register()
    const pins: string[] = []
    for (let batch = 0; batch < 5; batch++) {
      const quizzes = await Promise.all(Array.from({ length: 10 }, () => createQuiz(token, { visibility: 'private' })))
      pins.push(...quizzes.map((quiz) => quiz.pin!))
    }
    expect(pins).toHaveLength(50)
    for (const pin of pins) expect(pin).toMatch(/^\d{6}$/)
    expect(new Set(pins).size).toBe(50)

    // The unique index on quizzes.pin, read from the database when the suite can reach it (DB_PORT or E2E_DATABASE_URL).
    const unique = await withDb(async (db) => {
      const found = await db.query(
        "SELECT indexdef FROM pg_indexes WHERE tablename = 'quizzes' AND indexdef ILIKE 'CREATE UNIQUE INDEX%(pin)%'",
      )
      return found.rowCount
    })
    if (unique !== undefined) expect(unique).toBe(1)
  })

  it('TC-2.2.2.1 GET /quizzes does not contain a private quiz', async () => {
    const { token } = await register()
    const openWithJoinToken = await createQuiz(token, { visibility: 'public' })
    const hidden = await createQuiz(token, { visibility: 'private' })

    // The newest public quizzes, a full page of them, so tests running beside this one cannot push it off.
    const response = await callApi('GET', '/quizzes?pageSize=48')
    expect(response.status).toBe(200)
    const ids = (response.body.items as { id: string }[]).map((quiz) => quiz.id)
    expect(ids).toContain(openWithJoinToken.id)
    expect(ids).not.toContain(hidden.id)
  })

  it('TC-2.2.3.1 After a PIN change, the old PIN answers PIN_INVALID', async () => {
    const { token } = await register()
    const quiz = await createQuiz(token, { visibility: 'private' })
    const pinA = quiz.pin!

    const changed = await callApi('PUT', `/quizzes/${quiz.id}/pin`, { token })
    expect(changed.status).toBe(200)
    const pinB = changed.body.pin as string
    expect(pinB).toMatch(/^\d{6}$/)
    expect(pinB).not.toBe(pinA)

    const old = await joinWithPin(pinA)
    expect(old.status).toBe(404)
    expect(old.body).toEqual({ code: 'PIN_INVALID' })
    const fresh = await joinWithPin(pinB)
    expect(fresh.status).toBe(200)
    expect(fresh.body.quizId).toBe(quiz.id)
  })

  it('TC-2.2.3.2 A join token the old PIN gave stops opening the quiz once the PIN changes', async () => {
    const { token } = await register()
    const quiz = await createQuiz(token, { visibility: 'private' })
    const joined = await joinWithPin(quiz.pin)
    const joinToken = joined.body.joinToken as string
    const openWithJoinToken = () => callApi('GET', `/quizzes/${quiz.id}`, { headers: { 'X-Join-Token': joinToken } })
    expect((await openWithJoinToken()).status).toBe(200)

    expect((await callApi('PUT', `/quizzes/${quiz.id}/pin`, { token })).status).toBe(200)
    expect((await openWithJoinToken()).body).toEqual({ code: 'QUIZ_NOT_FOUND' })
    const start = await callApi('POST', `/quizzes/${quiz.id}/attempts`, { body: { name: 'Sam', joinToken } })
    expect(start.body).toEqual({ code: 'QUIZ_NOT_FOUND' })
  })

  it('TC-2.2.4.1 A quiz made public cannot be joined with its old PIN', async () => {
    const { token } = await register()
    const quiz = await createQuiz(token, { visibility: 'private' })
    const pinA = quiz.pin!

    const response = await callApi('PUT', `/quizzes/${quiz.id}`, { token, body: { visibility: 'public' } })
    expect(response.status).toBe(200)
    expect(response.body.pin).toBeNull()

    const joined = await joinWithPin(pinA)
    expect(joined.status).toBe(404)
    expect(joined.body).toEqual({ code: 'PIN_INVALID' })
  })
})

describe('ST-2.5 Edit and delete a quiz', () => {
  it('TC-2.5.1.1 Another user editing a quiz answers 403 NOT_OWNER', async () => {
    const a = await register('Person A')
    const b = await register('Person B')
    const quiz = await createQuiz(a.token, { title: "A's quiz" })

    const response = await callApi('PUT', `/quizzes/${quiz.id}`, { token: b.token, body: { title: 'Renamed by B' } })
    expect(response.status).toBe(403)
    expect(response.body).toEqual({ code: 'NOT_OWNER' })

    const after = await callApi('GET', `/quizzes/${quiz.id}`, { token: a.token })
    expect(after.body.title).toBe("A's quiz")
  })

  it('TC-2.5.1.2 Editing a quiz while signed out answers 401', async () => {
    const a = await register()
    const quiz = await createQuiz(a.token)
    const response = await callApi('PUT', `/quizzes/${quiz.id}`, { body: { title: 'No token' } })
    expect(response.status).toBe(401)
    expect(response.body).toEqual({ code: 'UNAUTHENTICATED' })
  })

  it('TC-2.5.2.1 Opening a deleted quiz answers 404', async () => {
    const { token } = await register()
    const quiz = await createQuiz(token)
    const done = await startAttempt(quiz.id)
    expect((await submitAnswers(done.attemptId, [{ questionId: quiz.questions[0]!.id, optionIds: optionIds(quiz, 0, 'B') }])).status).toBe(200)
    const openWithJoinToken = await startAttempt(quiz.id, { name: 'Lena' })

    const removed = await callApi('DELETE', `/quizzes/${quiz.id}`, { token })
    expect(removed.status).toBe(204)

    for (const asking of [token, undefined]) {
      const response = await callApi('GET', `/quizzes/${quiz.id}`, { token: asking })
      expect(response.status).toBe(404)
      expect(response.body).toEqual({ code: 'QUIZ_NOT_FOUND' })
    }
    // Its attempts went with it.
    expect((await submitAnswers(openWithJoinToken.attemptId, [])).body).toEqual({ code: 'ATTEMPT_NOT_FOUND' })
    const left = await withDb(async (db) => (await db.query('SELECT 1 FROM attempts WHERE quiz_id = $1', [quiz.id])).rowCount)
    if (left !== undefined) expect(left).toBe(0)
  })
})

describe('ST-2.6 See who took a quiz', () => {
  it('TC-2.6.1.1 Two submitted attempts are both listed, newest first', async () => {
    const { token } = await register()
    const quiz = await createQuiz(token)
    const questionId = quiz.questions[0]!.id

    const first = await startAttempt(quiz.id, { name: 'Sam' })
    expect((await submitAnswers(first.attemptId, [{ questionId, optionIds: optionIds(quiz, 0, 'B') }])).status).toBe(200)
    await new Promise((resolve) => setTimeout(resolve, 1000))
    const second = await startAttempt(quiz.id, { name: 'Lena' })
    expect((await submitAnswers(second.attemptId, [{ questionId, optionIds: optionIds(quiz, 0, 'C') }])).status).toBe(200)

    const response = await callApi('GET', `/quizzes/${quiz.id}/attempts`, { token })
    expect(response.status).toBe(200)
    expect(response.body).toMatchObject({ total: 2, page: 1, pageSize: 50 })
    const takers = response.body.items
    expect(takers.map((taker: { attemptId: string }) => taker.attemptId)).toEqual([second.attemptId, first.attemptId])
    for (const taker of takers) {
      expect(taker).toEqual(
        expect.objectContaining({
          name: expect.any(String),
          isGuest: true,
          score: expect.any(Number),
          submittedAt: expect.any(String),
          durationSeconds: expect.any(Number),
        }),
      )
    }
    expect(takers[0]).toEqual(expect.objectContaining({ name: 'Lena', score: 0, total: 1 }))
    expect(takers[1]).toEqual(expect.objectContaining({ name: 'Sam', score: 1, total: 1 }))
  })

  it('TC-2.6.1.3 The list comes a page at a time, with the total', async () => {
    const { token } = await register()
    const quiz = await createQuiz(token)
    const questionId = quiz.questions[0]!.id
    for (const name of ['Ann', 'Ben', 'Cal']) {
      const attempt = await startAttempt(quiz.id, { name })
      await submitAnswers(attempt.attemptId, [{ questionId, optionIds: optionIds(quiz, 0, 'B') }])
    }
    const first = await callApi('GET', `/quizzes/${quiz.id}/attempts?pageSize=2`, { token })
    const second = await callApi('GET', `/quizzes/${quiz.id}/attempts?pageSize=2&page=2`, { token })
    expect(first.body).toMatchObject({ total: 3, page: 1, pageSize: 2 })
    expect(first.body.items).toHaveLength(2)
    expect(second.body.items).toHaveLength(1)
    const names = [...first.body.items, ...second.body.items].map((taker: { name: string }) => taker.name)
    expect(names.toSorted()).toEqual(['Ann', 'Ben', 'Cal'])
    expect((await callApi('GET', `/quizzes/${quiz.id}/attempts?pageSize=101`, { token })).body).toEqual({ code: 'VALIDATION' })
  })

  it('TC-2.6.2.1 Another user asking for the list answers 403 NOT_OWNER', async () => {
    const a = await register('Person A')
    const b = await register('Person B')
    const quiz = await createQuiz(a.token)
    const response = await callApi('GET', `/quizzes/${quiz.id}/attempts`, { token: b.token })
    expect(response.status).toBe(403)
    expect(response.body).toEqual({ code: 'NOT_OWNER' })
  })

  it('TC-2.6.2.2 Asking for the list while signed out answers 401', async () => {
    const a = await register()
    const quiz = await createQuiz(a.token)
    const response = await callApi('GET', `/quizzes/${quiz.id}/attempts`)
    expect(response.status).toBe(401)
    expect(response.body).toEqual({ code: 'UNAUTHENTICATED' })
  })

  it('TC-2.6.3.1 A started but unsubmitted attempt is not listed', async () => {
    const { token } = await register()
    const quiz = await createQuiz(token)
    await startAttempt(quiz.id, { name: 'Not submitted' })
    const done = await startAttempt(quiz.id, { name: 'Submitted' })
    expect((await submitAnswers(done.attemptId, [{ questionId: quiz.questions[0]!.id, optionIds: optionIds(quiz, 0, 'B') }])).status).toBe(200)

    const response = await callApi('GET', `/quizzes/${quiz.id}/attempts`, { token })
    expect(response.status).toBe(200)
    expect(response.body.items).toHaveLength(1)
    expect(response.body.items[0]).toEqual(expect.objectContaining({ attemptId: done.attemptId, name: 'Submitted' }))
  })
})
