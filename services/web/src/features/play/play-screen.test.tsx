import { act, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { mockApi, requestsTo } from '@/test/api.ts'
import { FORMATTED_PLAY_QUIZ, LENA, PLAY_QUIZ, RESULT_2_OF_3, attemptOf, previewOf, renderApp } from '@/test/render.tsx'
import { checkPlayerName } from './play-rules.ts'

const PLAY = [{ name: 'home' as const }, { name: 'play' as const, quizId: 'q-1', joinToken: null }]

const submitButton = () => screen.getByRole('button', { name: 'Submit' }) as HTMLButtonElement
const question = (number: number) => screen.getByRole('group', { name: new RegExp(`^Question ${number}\\b`) })

describe("a guest's name (AC-3.4.1)", () => {
  it('is 2–32 characters once trimmed', () => {
    expect(checkPlayerName('')).toBe('INVALID_NAME')
    expect(checkPlayerName(' A ')).toBe('INVALID_NAME')
    expect(checkPlayerName('Sam')).toBeNull()
    expect(checkPlayerName('x'.repeat(33))).toBe('INVALID_NAME')
  })

  it('TC-3.4.1.2 a 1-character name says "The name needs 2–32 characters", with no request to /attempts', async () => {
    const seen = mockApi({ 'GET /api/quizzes/:id': { status: 200, body: previewOf(PLAY_QUIZ) } })
    const user = userEvent.setup()
    renderApp(undefined, { screens: PLAY })

    await user.type(await screen.findByLabelText('Your name'), 'A')
    await user.click(screen.getByRole('button', { name: 'Start' }))

    expect(screen.getByText('The name needs 2–32 characters')).toBeTruthy()
    expect(requestsTo(seen, 'POST', '/api/quizzes/q-1/attempts')).toHaveLength(0)
  })

  it('the start screen counts the questions from the preview: none is shown before the attempt', async () => {
    mockApi({ 'GET /api/quizzes/:id': { status: 200, body: previewOf(PLAY_QUIZ) } })
    renderApp(undefined, { screens: PLAY })

    await screen.findByLabelText('Your name')
    expect(screen.getByText('1 of 3')).toBeTruthy()
    expect(screen.queryByText('Capital of Japan?')).toBeNull()
  })

  it('a valid name opens the attempt under that name', async () => {
    const seen = mockApi({
      'GET /api/quizzes/:id': { status: 200, body: previewOf(PLAY_QUIZ) },
      'POST /api/quizzes/:id/attempts': { status: 201, body: attemptOf() },
    })
    const user = userEvent.setup()
    renderApp(undefined, { screens: PLAY })

    await user.type(await screen.findByLabelText('Your name'), '  Sam ')
    await user.click(screen.getByRole('button', { name: 'Start' }))

    expect(await screen.findByText('Playing as Sam')).toBeTruthy()
    expect(requestsTo(seen, 'POST', '/api/quizzes/q-1/attempts')[0]?.body).toEqual({ name: 'Sam' })
  })
})

describe('playing a quiz (ST-3.1)', () => {
  it('TC-3.4.2.1 signed in, there is no name field: question 1 shows at once', async () => {
    const seen = mockApi({ 'POST /api/quizzes/:id/attempts': { status: 201, body: attemptOf(PLAY_QUIZ, { name: 'Lena', isGuest: false }) } })
    renderApp(undefined, { session: LENA, screens: PLAY })

    expect(await screen.findByText('Capital of Japan?')).toBeTruthy()
    expect(screen.queryByLabelText('Your name')).toBeNull()
    const starts = requestsTo(seen, 'POST', '/api/quizzes/q-1/attempts')
    expect(starts).toHaveLength(1)
    expect(starts[0]?.body).toEqual({})
    expect(starts[0]?.authorization).toBe(`Bearer ${LENA.token}`)
  })

  it('AC-2.1.3 a question with several correct answers has checkboxes and "Select all correct answers"; the others radios', async () => {
    mockApi({ 'POST /api/quizzes/:id/attempts': { status: 201, body: attemptOf() } })
    renderApp(undefined, { session: LENA, screens: PLAY })

    await screen.findByText('Capital of Japan?')
    expect(within(question(1)).getAllByRole('radio')).toHaveLength(2)
    expect(within(question(1)).queryByText('Select all correct answers')).toBeNull()
    expect(within(question(2)).getAllByRole('checkbox')).toHaveLength(3)
    expect(within(question(2)).getByText('Select all correct answers')).toBeTruthy()
  })

  it('TC-3.1.3.1 "Submit" is off with "1 question left unanswered" until every question has an answer', async () => {
    mockApi({ 'POST /api/quizzes/:id/attempts': { status: 201, body: attemptOf() } })
    const user = userEvent.setup()
    renderApp(undefined, { session: LENA, screens: PLAY })

    await screen.findByText('Capital of Japan?')
    expect(submitButton().disabled).toBe(true)
    expect(screen.getByText('3 questions left unanswered')).toBeTruthy()

    await user.click(within(question(1)).getByLabelText('Tokyo'))
    await user.click(within(question(3)).getByLabelText('Paris'))
    expect(submitButton().disabled).toBe(true)
    expect(screen.getByText('1 question left unanswered')).toBeTruthy()

    await user.click(within(question(2)).getByLabelText('Paris'))
    expect(submitButton().disabled).toBe(false)
    expect(screen.queryByText(/left unanswered/)).toBeNull()

    // Unticking the only checkbox leaves the question unanswered again.
    await user.click(within(question(2)).getByLabelText('Paris'))
    expect(submitButton().disabled).toBe(true)
  })

  it('submitting sends every answer and shows the result', async () => {
    const seen = mockApi({
      'POST /api/quizzes/:id/attempts': { status: 201, body: attemptOf() },
      'POST /api/attempts/:id/submit': { status: 200, body: RESULT_2_OF_3 },
    })
    const user = userEvent.setup()
    renderApp(undefined, { session: LENA, screens: PLAY })

    await screen.findByText('Capital of Japan?')
    await user.click(within(question(1)).getByLabelText('Tokyo'))
    await user.click(within(question(2)).getByLabelText('Rome'))
    await user.click(within(question(2)).getByLabelText('Paris'))
    await user.click(within(question(3)).getByLabelText('Lyon'))
    await user.click(within(question(3)).getByLabelText('Paris'))
    await user.click(submitButton())

    expect(await screen.findByRole('heading', { name: 'Result' })).toBeTruthy()
    expect(requestsTo(seen, 'POST', '/api/attempts/a-1/submit')[0]?.body).toEqual({
      answers: [
        { questionId: 'qs-1', optionIds: ['o-11'] },
        { questionId: 'qs-2', optionIds: ['o-23', 'o-21'] },
        { questionId: 'qs-3', optionIds: ['o-32'] },
      ],
    })
  })

  it('a quiz that is gone says so instead of the name form', async () => {
    mockApi({ 'GET /api/quizzes/:id': { status: 404, body: { code: 'QUIZ_NOT_FOUND' } } })
    renderApp(undefined, { screens: PLAY })
    expect(await screen.findByText('This quiz does not exist or is no longer open')).toBeTruthy()
    expect(screen.queryByLabelText('Your name')).toBeNull()
  })
})

describe('the countdown (AC-3.3.1.1)', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('TC-3.3.1.1.1 at 0 it submits what is answered and the result says the time is up', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['setInterval', 'clearInterval', 'setTimeout', 'clearTimeout', 'Date'] })
    const deadline = new Date(Date.now() + 30_000).toISOString()
    const seen = mockApi({
      'POST /api/quizzes/:id/attempts': { status: 201, body: attemptOf(PLAY_QUIZ, { deadline }) },
      'POST /api/attempts/:id/submit': {
        status: 200,
        body: { ...RESULT_2_OF_3, score: 1, questions: RESULT_2_OF_3.questions.map((each, index) => (index === 0 ? each : { ...each, correct: false, chosenOptionIds: [] })) },
      },
    })
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    renderApp(undefined, { session: LENA, screens: PLAY })

    await screen.findByText('Capital of Japan?')
    expect(screen.getByRole('timer').textContent).toBe('0:30')
    await user.click(within(question(1)).getByLabelText('Tokyo'))

    await act(async () => {
      await vi.advanceTimersByTimeAsync(31_000)
    })

    expect(await screen.findByRole('heading', { name: 'Result' })).toBeTruthy()
    expect(screen.getByText("Time's up")).toBeTruthy()
    expect(screen.getByText('1/3')).toBeTruthy()
    const submits = requestsTo(seen, 'POST', '/api/attempts/a-1/submit')
    expect(submits).toHaveLength(1)
    expect(submits[0]?.body).toEqual({
      answers: [
        { questionId: 'qs-1', optionIds: ['o-11'] },
        { questionId: 'qs-2', optionIds: [] },
        { questionId: 'qs-3', optionIds: [] },
      ],
    })
  })
})

describe('formatted questions with an image (ST-2.7)', () => {
  it('a question shows its formatting, then its image above its answers; its group is still "Question 1 …"', async () => {
    mockApi({ 'POST /api/quizzes/:id/attempts': { status: 201, body: attemptOf(FORMATTED_PLAY_QUIZ) } })
    renderApp(undefined, { session: LENA, screens: PLAY })

    const first = await screen.findByRole('group', { name: /^Question 1 Capital of Japan\?/ })
    expect(first.querySelector('strong')?.textContent).toBe('Japan')
    expect(first.querySelector('em')?.textContent).toBe('Pick')
    expect(first.querySelector('u')?.textContent).toBe('one')
    expect(first.querySelector('.text-xlarge')?.textContent).toBe('?')
    expect(first.querySelectorAll('.question-text p')).toHaveLength(2)
    const image = within(first).getByRole('img', { name: 'Image for question 1' })
    expect(image.getAttribute('src')).toBe('/api/images/img-1')
    // Between the text and the answers.
    expect(first.querySelector('.question-text')!.compareDocumentPosition(image) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(image.compareDocumentPosition(within(first).getAllByRole('radio')[0]!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(within(question(2)).queryByRole('img')).toBeNull()
  })

  it('text that looks like HTML is shown as written, with no bold and no image', async () => {
    mockApi({ 'POST /api/quizzes/:id/attempts': { status: 201, body: attemptOf(FORMATTED_PLAY_QUIZ) } })
    renderApp(undefined, { session: LENA, screens: PLAY })

    expect(await screen.findByText('<b>not bold</b><img src=x onerror=alert(1)>')).toBeTruthy()
    expect(question(3).querySelector('b, strong, img')).toBeNull()
  })
})
