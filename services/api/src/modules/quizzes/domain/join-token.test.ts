import jwt from 'jsonwebtoken'
import { describe, expect, it } from 'vitest'
import { jwtSecret } from '../../../config/config.js'
import { joinTokenAllows, signJoinToken } from './join-token.js'

describe('tokens', () => {
  const userId = '7d0f7c1e-3a39-4c4e-9a43-1f6f3b0f2b11'
  const quizId = '0b8c6a52-41e6-4f7a-8f0c-2a1d9e6e4c33'
  // A session token is the auth module's; this one is signed the way it signs them.
  const sessionToken = () => jwt.sign({ kind: 'session' }, jwtSecret(), { algorithm: 'HS256', subject: userId, expiresIn: '7d' })

  it('lets a join token open its own quiz only', () => {
    const token = signJoinToken(quizId, '482913')
    expect(joinTokenAllows(token, quizId, '482913')).toBe(true)
    expect(joinTokenAllows(token, userId, '482913')).toBe(false)
    expect(joinTokenAllows(sessionToken(), quizId, '482913')).toBe(false)
    expect(joinTokenAllows(undefined, quizId, '482913')).toBe(false)
    expect(joinTokenAllows('garbage', quizId, '482913')).toBe(false)
  })

  it('ends a join token once the quiz has another PIN, or none', () => {
    const token = signJoinToken(quizId, '482913')
    expect(joinTokenAllows(token, quizId, '120456')).toBe(false)
    expect(joinTokenAllows(token, quizId, null)).toBe(false)
  })

  it('never carries the PIN where the readable payload could give it away', () => {
    const payload = jwt.decode(signJoinToken(quizId, '482913'))
    expect(JSON.stringify(payload)).not.toContain('482913')
  })
})
