import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import type { PlayQuiz, Result } from '@/features/play/play-types.ts'
import { FORMATTED_PLAY_QUIZ, PLAY_QUIZ, RESULT_2_OF_3, makeStore, plainQuestion, renderApp } from '@/test/render.tsx'
import { resultShown } from './result-slice.ts'

function showResult(result: Result, quiz: PlayQuiz = PLAY_QUIZ, timedOutHere = false) {
  const store = makeStore()
  store.dispatch(resultShown({ result, quiz, timedOutHere }))
  return renderApp(undefined, { store, screens: [{ name: 'home' }, { name: 'result' }] })
}

const resultItems = () => within(screen.getByRole('list')).getAllByRole('listitem')

describe('the result (AC-3.1.4)', () => {
  it('shows the score as "2/3", the player\'s name, and marks each question "Correct" or "Wrong"', () => {
    showResult(RESULT_2_OF_3)

    expect(screen.getByRole('heading', { name: 'Result' })).toBeTruthy()
    expect(screen.getByText('2/3')).toBeTruthy()
    expect(screen.getByText('Sam')).toBeTruthy()
    expect(resultItems()).toHaveLength(3)
    expect(within(resultItems()[0]!).getByText('Correct', { exact: true })).toBeTruthy()
    expect(within(resultItems()[1]!).getByText('Wrong', { exact: true })).toBeTruthy()
    expect(within(resultItems()[2]!).getByText('Correct', { exact: true })).toBeTruthy()
    expect(screen.queryByText("Time's up")).toBeNull()
  })

  it('a wrong question shows what was chosen, never the correct answers', () => {
    showResult(RESULT_2_OF_3)

    expect(within(resultItems()[1]!).getByText('Your answer: Paris')).toBeTruthy()
    expect(within(resultItems()[1]!).queryByText(/Rome/)).toBeNull()
    expect(screen.queryByText(/Correct answer/)).toBeNull()
  })

  it('TC-3.1.4.1 3/5 marks the two wrong questions "Wrong" without their correct answers', () => {
    const quiz: PlayQuiz = {
      ...PLAY_QUIZ,
      questions: [1, 2, 3, 4, 5].map((n) => ({ id: `q${n}`, ...plainQuestion(`Question number ${n}`), multiple: false, options: [{ id: `q${n}a`, text: `A${n}` }, { id: `q${n}b`, text: `B${n}` }] })),
    }
    const right = [true, true, false, true, false]
    showResult({
      attemptId: 'a',
      name: 'Sam',
      score: 3,
      total: 5,
      timedOut: false,
      questions: right.map((correct, index) => ({ questionId: `q${index + 1}`, correct, chosenOptionIds: [`q${index + 1}${correct ? 'a' : 'b'}`] })),
    }, quiz)

    expect(screen.getByText('3/5')).toBeTruthy()
    const wrong = resultItems().filter((item) => within(item).queryByText('Wrong', { exact: true }) !== null)
    expect(wrong.map((item) => within(item).getByText(/^Your answer:/).textContent)).toEqual(['Your answer: B3', 'Your answer: B5'])
    expect(screen.queryByText(/A3|A5/)).toBeNull()
  })

  it('says the time is up when the server says the attempt timed out', () => {
    showResult({ ...RESULT_2_OF_3, timedOut: true })
    expect(screen.getByText("Time's up")).toBeTruthy()
  })

  it('says the time is up when the countdown submitted it', () => {
    showResult(RESULT_2_OF_3, PLAY_QUIZ, true)
    expect(screen.getByText("Time's up")).toBeTruthy()
  })

  it('an unanswered question says so', () => {
    showResult({ ...RESULT_2_OF_3, questions: RESULT_2_OF_3.questions.map((each, index) => (index === 1 ? { ...each, chosenOptionIds: [] } : each)) })
    expect(within(resultItems()[1]!).getByText('Your answer: (no answer)')).toBeTruthy()
  })
})

describe('formatted questions on the result (ST-2.7)', () => {
  it('each question keeps its formatting and its image', () => {
    showResult(RESULT_2_OF_3, FORMATTED_PLAY_QUIZ)

    expect(resultItems()[0]!.querySelector('strong')?.textContent).toBe('Japan')
    expect(within(resultItems()[0]!).getByRole('img', { name: 'Image for question 1' }).getAttribute('src')).toBe('/api/images/img-1')
    expect(within(resultItems()[2]!).getByText('<b>not bold</b><img src=x onerror=alert(1)>')).toBeTruthy()
    expect(resultItems()[2]!.querySelector('b, img')).toBeNull()
  })
})
