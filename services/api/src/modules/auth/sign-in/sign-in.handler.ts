import { Inject, Injectable } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import type { Repository } from 'typeorm'
import { fail } from '../../../common/errors/api-error.js'
import { bodyObject, stringField } from '../../../common/http/body-fields.js'
import { clientKey, type FailureLimit } from '../../../common/limits/failure-limit.js'
import { DUMMY_HASH, hashPassword, needsRehash, verifyPassword } from '../crypto/password.js'
import type { SessionDto } from '../dto/session.dto.js'
import { User } from '../entities/user.entity.js'
import { signSession } from '../session/session-token.js'
import { userByEmail } from '../users/user-by-email.js'
import { SIGN_IN_ACCOUNT_LIMIT, SIGN_IN_CLIENT_LIMIT } from './sign-in-limits.js'

export type SignInAnswer = SessionDto | { locked: true; retryAfter: number }

@Injectable()
export class SignInHandler {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    @Inject(SIGN_IN_ACCOUNT_LIMIT) private readonly accountLimit: FailureLimit,
    @Inject(SIGN_IN_CLIENT_LIMIT) private readonly clientLimit: FailureLimit,
  ) {}

  async handle(address: string, raw: unknown): Promise<SignInAnswer> {
    const body = bodyObject(raw)
    const email = stringField(body, 'email').trim()
    const password = stringField(body, 'password')

    const client = clientKey(address)
    const account = `${client} ${email.toLowerCase()}`
    const accountWait = this.accountLimit.begin(account)
    if (accountWait > 0) return { locked: true, retryAfter: accountWait }
    const clientWait = this.clientLimit.begin(client)
    if (clientWait > 0) {
      // This try never runs, so it must not count against the account either.
      this.accountLimit.succeeded(account)
      return { locked: true, retryAfter: clientWait }
    }
    const user = await userByEmail(this.users, email)
    // An unknown email still costs one scrypt, so the timing does not tell whether the account exists.
    const ok = await verifyPassword(password, user?.passwordHash ?? DUMMY_HASH)
    if (!user || !ok) return fail(401, 'INVALID_CREDENTIALS')
    this.accountLimit.succeeded(account)
    this.clientLimit.succeeded(client)
    if (needsRehash(user.passwordHash)) await this.users.update(user.id, { passwordHash: await hashPassword(password) })
    return { token: signSession(user.id), user: { id: user.id, email: user.email, displayName: user.displayName } }
  }
}
