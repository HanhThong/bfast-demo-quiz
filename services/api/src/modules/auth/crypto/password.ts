import { randomBytes, scrypt as scryptCallback, timingSafeEqual, type ScryptOptions } from 'node:crypto'
import { promisify } from 'node:util'

const scrypt = promisify(scryptCallback) as (password: string, salt: Buffer, length: number, options: ScryptOptions) => Promise<Buffer>
const KEY_LENGTH = 64

type Cost = { N: number; r: number; p: number }

/**
 * One of OWASP's equivalent scrypt settings: as strong as N=2^17, p=1, in a quarter of the memory (32 MiB per
 * hash), which matters with four hashes running at once on libuv's thread pool. A hash names its own cost, so
 * raising it later leaves every stored password readable.
 */
export const COST: Cost = { N: 2 ** 15, r: 8, p: 3 }
/** What `scrypt$<salt>$<key>` hashes, written before the cost was stored, were made with. */
const LEGACY_COST: Cost = { N: 2 ** 14, r: 8, p: 1 }

// Node refuses more than 32 MiB unless told, and scrypt needs a little over 128 * N * r bytes: allow twice that.
const maxMemoryFor = (cost: Cost): number => 256 * cost.N * cost.r

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16)
  const key = await scrypt(password, salt, KEY_LENGTH, { ...COST, maxmem: maxMemoryFor(COST) })
  return ['scrypt', `${COST.N}:${COST.r}:${COST.p}`, salt.toString('hex'), key.toString('hex')].join('$')
}

function readHash(stored: string): { cost: Cost; salt: Buffer; key: Buffer } | undefined {
  const parts = stored.split('$')
  if (parts[0] !== 'scrypt') return undefined
  if (parts.length === 3) return { cost: LEGACY_COST, salt: Buffer.from(parts[1]!, 'hex'), key: Buffer.from(parts[2]!, 'hex') }
  if (parts.length !== 4) return undefined
  const [N, r, p] = parts[1]!.split(':').map(Number)
  if (!N || !r || !p || N > 2 ** 20 || r > 32 || p > 16) return undefined
  return { cost: { N, r, p }, salt: Buffer.from(parts[2]!, 'hex'), key: Buffer.from(parts[3]!, 'hex') }
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const hash = readHash(stored)
  if (!hash || hash.salt.length === 0 || hash.key.length === 0) return false
  const actual = await scrypt(password, hash.salt, hash.key.length, { ...hash.cost, maxmem: maxMemoryFor(hash.cost) })
  return actual.length === hash.key.length && timingSafeEqual(actual, hash.key)
}

/** True for a hash made at a lower cost than today's: the next sign-in should store a new one. */
export function needsRehash(stored: string): boolean {
  const hash = readHash(stored)
  return hash === undefined || hash.cost.N !== COST.N || hash.cost.r !== COST.r || hash.cost.p !== COST.p
}

/** Hashed once, so a login with an unknown email costs what a wrong password does. */
export const DUMMY_HASH = await hashPassword('not-a-real-password-1')
