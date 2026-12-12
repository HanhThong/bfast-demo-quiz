import { isIPv4 } from 'node:net'

/**
 * At most `max` failed tries per client in any `windowMs`. A try is counted when it starts, before its
 * answer is known, so tries sent all at once cannot slip past the limit together. A try that succeeds
 * hands back only its own count: clearing the earlier failures would let one known-good answer reset the
 * count between guesses.
 */
export class FailureLimit {
  /** Start times of each client's tries still in the window, oldest first. */
  private readonly clients = new Map<string, number[]>()
  private lastSweep: number

  constructor(
    private readonly max: number,
    private readonly windowMs: number,
    private readonly now: () => number = Date.now,
  ) {
    this.lastSweep = now()
  }

  /** 0 when the try may go ahead, and is then counted; otherwise the seconds to wait (Retry-After). */
  begin(client: string): number {
    const now = this.now()
    this.sweep(now)
    const tries = this.recent(client, now)
    if (tries.length >= this.max) return Math.max(1, Math.ceil((tries[0]! + this.windowMs - now) / 1000))
    tries.push(now)
    this.clients.set(client, tries)
    return 0
  }

  succeeded(client: string): void {
    const tries = this.clients.get(client)
    if (!tries) return
    tries.pop()
    if (tries.length === 0) this.clients.delete(client)
  }

  private recent(client: string, now: number): number[] {
    return (this.clients.get(client) ?? []).filter((at) => at > now - this.windowMs)
  }

  // Without it a client that never comes back would stay in the map for good.
  private sweep(now: number): void {
    if (now - this.lastSweep < this.windowMs) return
    this.lastSweep = now
    for (const [client, tries] of this.clients) {
      if (tries.every((at) => at <= now - this.windowMs)) this.clients.delete(client)
    }
  }
}

/**
 * One key per IPv4 address, and per /64 for IPv6: a single IPv6 host is usually handed a whole /64, so
 * keying on the full address would give it as many tries as it has addresses.
 */
export function clientKey(address: string): string {
  const mapped = address.startsWith('::ffff:') ? address.slice('::ffff:'.length) : address
  if (isIPv4(mapped) || !mapped.includes(':')) return mapped
  const [head = '', tail = ''] = mapped.split('::')
  const headGroups = head === '' ? [] : head.split(':')
  const tailGroups = tail === '' ? [] : tail.split(':')
  const groups = mapped.includes('::')
    ? [...headGroups, ...Array<string>(Math.max(0, 8 - headGroups.length - tailGroups.length)).fill('0'), ...tailGroups]
    : headGroups
  return `${groups
    .slice(0, 4)
    .map((group) => (Number.parseInt(group, 16) || 0).toString(16))
    .join(':')}::/64`
}
