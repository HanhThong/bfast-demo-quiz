/**
 * A code, never a sentence: neither the API nor the forms' checks send one; the screen translates
 * `errors.<code>`. A null code (the network, a proxy's HTML page) shows the generic message.
 */
export type Failure = { code: string | null; question?: number }

export const GENERIC_FAILURE: Failure = { code: null }

/** Takes an RTK Query error (body under `data`), a rejected thunk's payload (the body itself), or anything else. */
export function readFailure(error: unknown): Failure {
  if (typeof error !== 'object' || error === null) return GENERIC_FAILURE
  const data = 'data' in error ? (error as { data: unknown }).data : error
  if (typeof data !== 'object' || data === null) return GENERIC_FAILURE
  const { code, question } = data as { code?: unknown; question?: unknown }
  if (typeof code !== 'string' || code === '') return GENERIC_FAILURE
  return typeof question === 'number' ? { code, question } : { code }
}
