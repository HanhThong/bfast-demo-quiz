import jwt from 'jsonwebtoken'
import { jwtSecret, SESSION_TTL_SECONDS } from '../../../config/config.js'

export function signSession(userId: string): string {
  return jwt.sign({ kind: 'session' }, jwtSecret(), { algorithm: 'HS256', subject: userId, expiresIn: SESSION_TTL_SECONDS })
}

export function verifySession(token: string): string | undefined {
  try {
    const payload = jwt.verify(token, jwtSecret(), { algorithms: ['HS256'] })
    if (typeof payload === 'string' || payload.kind !== 'session' || typeof payload.sub !== 'string') return undefined
    return payload.sub
  } catch {
    return undefined
  }
}
