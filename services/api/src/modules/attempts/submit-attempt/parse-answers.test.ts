import { describe, expect, it } from 'vitest'
import { ApiError } from '../../../common/errors/api-error.js'
import { parseAnswers } from './parse-answers.js'

function refusal(run: () => unknown): { code: string; question?: number } | undefined {
  try {
    run()
    return undefined
  } catch (error) {
    if (error instanceof ApiError) return error.body()
    throw error
  }
}

describe('parseAnswers', () => {
  it('reads the answers of a submit body', () => {
    expect(parseAnswers({ answers: [{ questionId: 'q', optionIds: ['a', 'b'] }] })).toEqual([
      { questionId: 'q', optionIds: ['a', 'b'] },
    ])
    expect(parseAnswers({ answers: [] })).toEqual([])
  })

  it('answers VALIDATION for anything else', () => {
    for (const body of [undefined, {}, { answers: 'x' }, { answers: [{ questionId: 1, optionIds: [] }] }, { answers: [{ questionId: 'q', optionIds: [1] }] }]) {
      expect(refusal(() => parseAnswers(body))?.code).toBe('VALIDATION')
    }
  })
})
