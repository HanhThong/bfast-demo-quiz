import { fail } from '../errors/api-error.js'

export type PageQuery = { page: number; pageSize: number }

/** Deep enough for any real list; past it every page would cost an OFFSET over the whole table. */
export const MAX_PAGE = 1000

export function wholeNumber(value: unknown, min: number, max: number): number | undefined {
  if (value === undefined || value === '') return undefined
  if (typeof value !== 'string' || !/^\d+$/.test(value)) return fail(400, 'VALIDATION')
  const number = Number(value)
  if (number < min || number > max) return fail(400, 'VALIDATION')
  return number
}
