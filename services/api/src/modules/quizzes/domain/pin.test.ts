import { describe, expect, it } from 'vitest'
import { generatePin, normalizePin, PIN_FORMAT } from './pin.js'

describe('generatePin', () => {
  it('always gives six digits, leading zeros kept', () => {
    for (let i = 0; i < 1000; i++) expect(generatePin()).toMatch(PIN_FORMAT)
  })
})

describe('normalizePin', () => {
  it('ignores spaces around the PIN', () => {
    expect(normalizePin(' 482913 ')).toBe('482913')
  })

  it('refuses anything that cannot be a PIN', () => {
    for (const input of ['4829', '4829130', 'abcdef', '48 2913', '', 482913, null, undefined]) {
      expect(normalizePin(input)).toBeUndefined()
    }
  })
})
