import { randomBytes } from 'node:crypto'
import { Logger } from '@nestjs/common'

export const PORT = Number(process.env.PORT ?? 3000)
export const DATABASE_URL = process.env.DATABASE_URL ?? 'postgres://quiz:quiz@localhost:5432/quiz'

export const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60
export const JOIN_TTL = '2h'

const MIN_SECRET_LENGTH = 32
let secret: string | undefined

/**
 * Never hard-coded. Without JWT_SECRET the API makes a random secret, which is safe but signs everyone out
 * on every restart. Read on first use, so a migration command that never signs anything never warns.
 */
export function jwtSecret(): string {
  secret ??= readJwtSecret(process.env.JWT_SECRET)
  return secret
}

function readJwtSecret(fromEnvironment: string | undefined): string {
  if (fromEnvironment !== undefined && fromEnvironment !== '') {
    if (fromEnvironment.length < MIN_SECRET_LENGTH) {
      throw new Error(`JWT_SECRET must be at least ${MIN_SECRET_LENGTH} characters`)
    }
    return fromEnvironment
  }
  new Logger('Config').warn('JWT_SECRET is not set: using a random secret, so sessions end when the API restarts')
  return randomBytes(48).toString('base64url')
}
