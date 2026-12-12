import { createHmac, timingSafeEqual } from 'node:crypto'
import jwt from 'jsonwebtoken'
import { JOIN_TTL, jwtSecret } from '../../../config/config.js'

/**
 * Ties a join token to the PIN it was given for, so a new PIN ends every token the old one gave. Keyed with
 * the secret: a token's payload is readable, and a plain hash of six digits is undone in a moment.
 */
const pinTag = (quizId: string, pin: string): string => createHmac('sha256', jwtSecret()).update(`join:${quizId}:${pin}`).digest('base64url')

export function signJoinToken(quizId: string, pin: string): string {
  return jwt.sign({ kind: 'join', quizId, pin: pinTag(quizId, pin) }, jwtSecret(), { algorithm: 'HS256', expiresIn: JOIN_TTL })
}

/** `pin` is the quiz's current PIN: null once it is public, and no token opens it then. */
export function joinTokenAllows(token: unknown, quizId: string, pin: string | null): boolean {
  if (typeof token !== 'string' || token === '' || pin === null) return false
  try {
    const payload = jwt.verify(token, jwtSecret(), { algorithms: ['HS256'] })
    if (typeof payload === 'string' || payload.kind !== 'join' || payload.quizId !== quizId || typeof payload.pin !== 'string') return false
    const sent = Buffer.from(payload.pin)
    const expected = Buffer.from(pinTag(quizId, pin))
    return sent.length === expected.length && timingSafeEqual(sent, expected)
  } catch {
    return false
  }
}
