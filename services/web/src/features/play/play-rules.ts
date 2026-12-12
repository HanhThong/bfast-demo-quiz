import type { ErrorCode } from '@/app/i18n/index.ts'

/** AC-3.4.1: an empty name gets the same words as a short one. */
export function checkPlayerName(name: string): ErrorCode | null {
  const length = name.trim().length
  return length >= 2 && length <= 32 ? null : 'INVALID_NAME'
}

/** Seconds left before `deadline`, rounded up so the clock reads 0:00 only when time is really up. */
export function secondsLeft(deadline: string, now: number): number {
  return Math.max(0, Math.ceil((Date.parse(deadline) - now) / 1000))
}
