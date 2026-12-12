// The PIN is a password, so it comes from the cryptographic generator, never Math.random(). Uniqueness is the
// unique index on quizzes.pin's to guard (assignPin retries).
import { randomInt } from 'node:crypto'

export const PIN_FORMAT = /^\d{6}$/

export function generatePin(): string {
  return String(randomInt(1_000_000)).padStart(6, '0')
}

export function normalizePin(input: unknown): string | undefined {
  if (typeof input !== 'string') return undefined
  const pin = input.trim()
  return PIN_FORMAT.test(pin) ? pin : undefined
}
