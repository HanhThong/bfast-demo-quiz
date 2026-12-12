import jwt from 'jsonwebtoken'
import { describe, expect, it } from 'vitest'
import { jwtSecret } from '../../../config/config.js'
import { signSession, verifySession } from './session-token.js'

describe('tokens', () => {
  const userId = '7d0f7c1e-3a39-4c4e-9a43-1f6f3b0f2b11'
  const quizId = '0b8c6a52-41e6-4f7a-8f0c-2a1d9e6e4c33'

  it('reads back the user of a session token', () => {
    expect(verifySession(signSession(userId))).toBe(userId)
  })

  it('refuses a forged or foreign token as a session', () => {
    // A join token is the quizzes module's; this one is signed the way it signs them.
    const joinToken = jwt.sign({ kind: 'join', quizId, pin: 'tag' }, jwtSecret(), { algorithm: 'HS256', expiresIn: '2h' })
    expect(verifySession('not.a.token')).toBeUndefined()
    expect(verifySession(jwt.sign({ kind: 'session' }, 'another-secret', { subject: userId }))).toBeUndefined()
    expect(verifySession(joinToken)).toBeUndefined()
  })
})
