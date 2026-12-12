// An id that is not a UUID names nothing, and Postgres would refuse to compare it with a uuid column.
import { QueryFailedError } from 'typeorm'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export const isUuid = (value: unknown): value is string => typeof value === 'string' && UUID.test(value)

/** 23505 is Postgres's unique_violation. */
export function isUniqueViolation(error: unknown, constraint?: string): boolean {
  const cause: unknown = error instanceof QueryFailedError ? error.driverError : error
  if (typeof cause !== 'object' || cause === null) return false
  const { code, constraint: name } = cause as { code?: string; constraint?: string }
  return code === '23505' && (constraint === undefined || name === constraint)
}
