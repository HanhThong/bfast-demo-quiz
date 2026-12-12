import { describe, expect, it } from 'vitest'
import { FailureLimit, clientKey } from './failure-limit.js'

function fiveTriesAMinute() {
  let now = 1_000_000
  const limit = new FailureLimit(5, 60_000, () => now)
  return { limit, advance: (ms: number) => (now += ms) }
}

describe('FailureLimit', () => {
  it('refuses a sixth try within the window, and only for that client', () => {
    const { limit } = fiveTriesAMinute()
    for (let i = 0; i < 5; i++) expect(limit.begin('1.2.3.4')).toBe(0)
    expect(limit.begin('1.2.3.4')).toBe(60)
    expect(limit.begin('5.6.7.8')).toBe(0)
  })

  it('counts tries still waiting for their answer, so tries sent at once cannot all pass', () => {
    const { limit } = fiveTriesAMinute()
    const started = Array.from({ length: 20 }, () => limit.begin('c'))
    expect(started.filter((wait) => wait === 0)).toHaveLength(5)
  })

  it('lets a try through again once the oldest failure is a window old', () => {
    const { limit, advance } = fiveTriesAMinute()
    limit.begin('c')
    advance(30_000)
    for (let i = 0; i < 4; i++) limit.begin('c')
    expect(limit.begin('c')).toBe(30)
    advance(30_001)
    expect(limit.begin('c')).toBe(0)
    expect(limit.begin('c')).toBeGreaterThan(0)
  })

  it('a known PIN between guesses does not reset the count', () => {
    const { limit } = fiveTriesAMinute()
    for (let i = 0; i < 4; i++) limit.begin('c')
    expect(limit.begin('c')).toBe(0)
    limit.succeeded('c')
    expect(limit.begin('c')).toBe(0)
    expect(limit.begin('c')).toBeGreaterThan(0)
  })

  it('a success alone never adds to the count', () => {
    const { limit } = fiveTriesAMinute()
    for (let i = 0; i < 20; i++) {
      expect(limit.begin('c')).toBe(0)
      limit.succeeded('c')
    }
  })

  it('forgets a client whose tries are all older than the window', () => {
    const { limit, advance } = fiveTriesAMinute()
    for (let i = 0; i < 5; i++) limit.begin('gone')
    advance(60_001)
    limit.begin('other')
    expect((limit as unknown as { clients: Map<string, number[]> }).clients.has('gone')).toBe(false)
  })
})

describe('clientKey', () => {
  it('keeps an IPv4 address, and unwraps one mapped into IPv6', () => {
    expect(clientKey('203.0.113.7')).toBe('203.0.113.7')
    expect(clientKey('::ffff:203.0.113.7')).toBe('203.0.113.7')
  })

  it('folds every address of an IPv6 /64 into one key', () => {
    expect(clientKey('2001:db8:1:2:aaaa::1')).toBe('2001:db8:1:2::/64')
    expect(clientKey('2001:db8:1:2:ffff:ffff:ffff:ffff')).toBe('2001:db8:1:2::/64')
    expect(clientKey('2001:db8::1')).toBe('2001:db8:0:0::/64')
    expect(clientKey('::1')).toBe('0:0:0:0::/64')
  })
})
