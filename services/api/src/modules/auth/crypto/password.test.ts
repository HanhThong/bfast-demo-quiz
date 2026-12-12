import { describe, expect, it } from 'vitest'
import { scryptSync } from 'node:crypto'
import { COST, hashPassword, needsRehash, verifyPassword } from './password.js'

describe('passwords', () => {
  it('verifies the password it hashed and nothing else', async () => {
    const stored = await hashPassword('password123')
    expect(stored.startsWith('scrypt$')).toBe(true)
    expect(await verifyPassword('password123', stored)).toBe(true)
    expect(await verifyPassword('password124', stored)).toBe(false)
  })

  it('salts every hash', async () => {
    expect(await hashPassword('password123')).not.toBe(await hashPassword('password123'))
  })

  it('refuses a stored value it cannot read', async () => {
    expect(await verifyPassword('x', 'plain-text')).toBe(false)
  })

  it('stores its cost in the hash', async () => {
    const stored = await hashPassword('password123')
    expect(stored.split('$')[1]).toBe(`${COST.N}:${COST.r}:${COST.p}`)
    expect(needsRehash(stored)).toBe(false)
  })

  it('still reads a hash written before the cost was stored, and asks for a new one', async () => {
    const salt = Buffer.from('00112233445566778899aabbccddeeff', 'hex')
    const legacy = ['scrypt', salt.toString('hex'), scryptSync('password123', salt, 64).toString('hex')].join('$')
    expect(await verifyPassword('password123', legacy)).toBe(true)
    expect(await verifyPassword('password124', legacy)).toBe(false)
    expect(needsRehash(legacy)).toBe(true)
  })

  it('refuses a cost no hash of ours would name', async () => {
    expect(await verifyPassword('x', 'scrypt$999999999:8:1$00$00')).toBe(false)
  })
})
