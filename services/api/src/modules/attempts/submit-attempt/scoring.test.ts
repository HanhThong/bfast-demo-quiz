import { describe, expect, it } from 'vitest'
import { isAnswerCorrect, scoreAttempt } from './scoring.js'

describe('isAnswerCorrect', () => {
  it('scores the one correct option of a single-answer question', () => {
    expect(isAnswerCorrect(['b'], ['b'])).toBe(true)
  })

  it('scores a wrong option of a single-answer question as 0', () => {
    expect(isAnswerCorrect(['c'], ['b'])).toBe(false)
  })

  it('scores no answer as 0', () => {
    expect(isAnswerCorrect([], ['b'])).toBe(false)
  })

  it('scores the exact set of correct options, in any order', () => {
    expect(isAnswerCorrect(['a', 'c'], ['a', 'c'])).toBe(true)
    expect(isAnswerCorrect(['c', 'a'], ['a', 'c'])).toBe(true)
  })

  it('scores a subset of the correct options as 0: no partial credit', () => {
    expect(isAnswerCorrect(['a'], ['a', 'c'])).toBe(false)
    expect(isAnswerCorrect(['a', 'a'], ['a', 'c'])).toBe(false)
  })

  it('scores a superset of the correct options as 0', () => {
    expect(isAnswerCorrect(['a', 'b', 'c'], ['a', 'c'])).toBe(false)
  })

  it('scores a set holding only wrong options as 0', () => {
    expect(isAnswerCorrect(['b', 'd'], ['a', 'c'])).toBe(false)
  })
})

describe('scoreAttempt', () => {
  const questions = [
    { id: 'q1', correctOptionIds: ['q1b'] },
    { id: 'q2', correctOptionIds: ['q2a', 'q2c'] },
    { id: 'q3', correctOptionIds: ['q3a'] },
  ]

  it('adds one point per right question and counts every question in the total', () => {
    const result = scoreAttempt(
      questions,
      new Map([
        ['q1', ['q1b']],
        ['q2', ['q2c', 'q2a']],
      ]),
    )
    expect(result.score).toBe(2)
    expect(result.total).toBe(3)
    expect(result.questions.map((q) => q.correct)).toEqual([true, true, false])
  })

  it('reports what was chosen and whether it was right, never the correct options', () => {
    const result = scoreAttempt(questions, new Map([['q2', ['q2a', 'q2b', 'q2c']]]))
    expect(result.score).toBe(0)
    expect(result.questions[1]).toEqual({
      questionId: 'q2',
      correct: false,
      chosenOptionIds: ['q2a', 'q2b', 'q2c'],
    })
    expect(result.questions[0]!.chosenOptionIds).toEqual([])
  })
})
