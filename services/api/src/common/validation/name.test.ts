import { describe, expect, it } from 'vitest'
import { isValidName } from './name.js'

describe('isValidName', () => {
  it('trims before counting', () => {
    expect(isValidName(' A ')).toBe(false)
    expect(isValidName('  Lena  ')).toBe(true)
  })

  it('takes 2 to 32 characters', () => {
    expect(isValidName('Jo')).toBe(true)
    expect(isValidName('x'.repeat(32))).toBe(true)
    expect(isValidName('x'.repeat(33))).toBe(false)
    expect(isValidName('')).toBe(false)
  })

  it('counts an accented name by characters', () => {
    expect(isValidName('Zoë Müller')).toBe(true)
  })
})
