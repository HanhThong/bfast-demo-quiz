import { afterEach, describe, expect, it, vi } from 'vitest'

// config.ts keeps the secret it read, so each case imports a fresh copy.
async function freshSecret(value: string | undefined): Promise<string> {
  vi.resetModules()
  if (value === undefined) delete process.env.JWT_SECRET
  else process.env.JWT_SECRET = value
  const { jwtSecret } = await import('./config.js')
  return jwtSecret()
}

describe('jwtSecret', () => {
  const saved = process.env.JWT_SECRET
  afterEach(() => {
    if (saved === undefined) delete process.env.JWT_SECRET
    else process.env.JWT_SECRET = saved
  })

  it('takes JWT_SECRET from the environment', async () => {
    expect(await freshSecret('x'.repeat(40))).toBe('x'.repeat(40))
  })

  it('refuses a JWT_SECRET shorter than 32 characters', async () => {
    await expect(freshSecret('short')).rejects.toThrow('at least 32 characters')
  })

  it('makes a random secret when none is set, the same one for the whole process', async () => {
    vi.resetModules()
    delete process.env.JWT_SECRET
    const { jwtSecret } = await import('./config.js')
    const first = jwtSecret()
    expect(first.length).toBeGreaterThanOrEqual(32)
    expect(jwtSecret()).toBe(first)
    expect(await freshSecret(undefined)).not.toBe(first)
  })
})
