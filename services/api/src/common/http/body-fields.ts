// Shapes are checked by hand so each refusal answers the API's own code rather than a generic one.
import { fail } from '../errors/api-error.js'

export const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

export function bodyObject(body: unknown): Record<string, unknown> {
  if (body === undefined || body === null) return {}
  return isObject(body) ? body : fail(400, 'VALIDATION')
}

export function stringField(body: Record<string, unknown>, key: string): string {
  const value = body[key]
  if (value === undefined || value === null) return ''
  return typeof value === 'string' ? value : fail(400, 'VALIDATION')
}
