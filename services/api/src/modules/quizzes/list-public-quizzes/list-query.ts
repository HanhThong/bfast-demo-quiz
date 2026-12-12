import { fail } from '../../../common/errors/api-error.js'
import { MAX_PAGE, wholeNumber } from '../../../common/http/paging.js'
import { isTopic, type Topic } from '../domain/topics.js'

export const DEFAULT_PAGE_SIZE = 12
export const MAX_PAGE_SIZE = 48

export type ListQuery = { page: number; pageSize: number; topic: Topic | undefined }

/** A page past the last is empty, not an error. */
export function parseListQuery(query: Record<string, unknown>): ListQuery {
  const { page, pageSize, topic } = query
  if (topic !== undefined && topic !== '' && !isTopic(topic)) fail(400, 'VALIDATION')
  return {
    page: wholeNumber(page, 1, MAX_PAGE) ?? 1,
    pageSize: wholeNumber(pageSize, 1, MAX_PAGE_SIZE) ?? DEFAULT_PAGE_SIZE,
    topic: topic === undefined || topic === '' ? undefined : (topic as Topic),
  }
}
