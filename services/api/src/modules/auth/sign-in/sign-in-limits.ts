import type { Provider } from '@nestjs/common'
import { FailureLimit } from '../../../common/limits/failure-limit.js'

/**
 * The brakes on guessing a password: per client and account, so nobody can lock someone else out from another
 * address, and per client more loosely, against one address trying many accounts.
 */
export const SIGN_IN_ACCOUNT_LIMIT = Symbol('SIGN_IN_ACCOUNT_LIMIT')
export const SIGN_IN_CLIENT_LIMIT = Symbol('SIGN_IN_CLIENT_LIMIT')

/** Built with the app, so each app (and each unit test's) starts with nobody locked out. */
export const signInLimits: Provider[] = [
  { provide: SIGN_IN_ACCOUNT_LIMIT, useFactory: () => new FailureLimit(10, 10 * 60_000) },
  { provide: SIGN_IN_CLIENT_LIMIT, useFactory: () => new FailureLimit(100, 10 * 60_000) },
]
