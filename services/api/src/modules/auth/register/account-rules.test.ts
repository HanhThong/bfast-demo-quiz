import { describe, expect, it } from 'vitest'
import { isValidEmail, passwordProblem } from './account-rules.js'

describe('passwordProblem', () => {
  it('refuses fewer than 8 characters first', () => {
    expect(passwordProblem('abc1234')).toBe('PASSWORD_TOO_SHORT')
    expect(passwordProblem('')).toBe('PASSWORD_TOO_SHORT')
  })

  it('asks for a digit', () => {
    expect(passwordProblem('abcdefgh')).toBe('PASSWORD_NEEDS_DIGIT')
  })

  it('asks for a letter, non-ASCII letters included', () => {
    expect(passwordProblem('12345678')).toBe('PASSWORD_NEEDS_LETTER')
    expect(passwordProblem('1234567ß')).toBeUndefined()
  })

  it('accepts 8 characters with a letter and a digit', () => {
    expect(passwordProblem('password1')).toBeUndefined()
    expect(passwordProblem('password123')).toBeUndefined()
  })
})

describe('isValidEmail', () => {
  it('accepts an ordinary address', () => {
    expect(isValidEmail('lena@example.com')).toBe(true)
    expect(isValidEmail('Lena@Example.COM')).toBe(true)
  })

  it('refuses what is not an address', () => {
    for (const email of ['', 'lena', 'lena@', '@example.com', 'lena@example', 'lena @example.com']) {
      expect(isValidEmail(email)).toBe(false)
    }
  })
})
