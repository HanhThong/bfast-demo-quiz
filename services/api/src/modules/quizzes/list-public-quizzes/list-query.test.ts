import { describe, expect, it } from 'vitest'
import { ApiError } from '../../../common/errors/api-error.js'
import { parseListQuery } from './list-query.js'

const refusal = (run: () => unknown) => {
  try {
    run()
  } catch (error) {
    return error instanceof ApiError ? error.body() : error
  }
  return undefined
}

describe('parseListQuery', () => {
  it('starts on page 1, 12 a page, every topic', () => {
    expect(parseListQuery({})).toEqual({ page: 1, pageSize: 12, topic: undefined })
    expect(parseListQuery({ page: '', topic: '' })).toEqual({ page: 1, pageSize: 12, topic: undefined })
  })

  it('reads the page, the page size and the topic', () => {
    expect(parseListQuery({ page: '3', pageSize: '24', topic: 'math' })).toEqual({ page: 3, pageSize: 24, topic: 'math' })
  })

  it('refuses a page or size that is not a whole number in range, and an unknown topic', () => {
    for (const query of [{ page: '0' }, { page: '-1' }, { page: '1.5' }, { page: 'two' }, { pageSize: '0' }, { pageSize: '49' }, { topic: 'Maths' }, { page: ['1', '2'] }]) {
      expect(refusal(() => parseListQuery(query)), JSON.stringify(query)).toEqual({ code: 'VALIDATION' })
    }
  })
})
