import type { Provider } from '@nestjs/common'
import { FailureLimit } from '../../../common/limits/failure-limit.js'

/** The brake on guessing a private quiz's PIN, per client. */
export const PIN_LIMIT = Symbol('PIN_LIMIT')

/** Built with the app, so each app (and each unit test's) starts with nobody locked out. */
export const pinLimit: Provider = { provide: PIN_LIMIT, useFactory: () => new FailureLimit(5, 60_000) }
