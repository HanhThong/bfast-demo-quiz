import { Injectable } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import type { Repository } from 'typeorm'
import { fail } from '../../../common/errors/api-error.js'
import { bodyObject, stringField } from '../../../common/http/body-fields.js'
import { isValidName } from '../../../common/validation/name.js'
import { isUniqueViolation } from '../../../database/postgres.js'
import { hashPassword } from '../crypto/password.js'
import type { SessionDto } from '../dto/session.dto.js'
import { User } from '../entities/user.entity.js'
import { signSession } from '../session/session-token.js'
import { userByEmail } from '../users/user-by-email.js'
import { isValidEmail, passwordProblem } from './account-rules.js'

@Injectable()
export class RegisterHandler {
  constructor(@InjectRepository(User) private readonly users: Repository<User>) {}

  async handle(raw: unknown): Promise<SessionDto> {
    const body = bodyObject(raw)
    const email = stringField(body, 'email').trim()
    const password = stringField(body, 'password')
    const displayName = stringField(body, 'displayName').trim()

    if (!isValidEmail(email)) fail(400, 'INVALID_EMAIL')
    const problem = passwordProblem(password)
    if (problem) fail(400, problem)
    if (!isValidName(displayName)) fail(400, 'INVALID_DISPLAY_NAME')

    if (await userByEmail(this.users, email)) fail(409, 'EMAIL_TAKEN')

    const passwordHash = await hashPassword(password)
    try {
      const { id } = await this.users.save({ email, passwordHash, displayName })
      return { token: signSession(id), user: { id, email, displayName } }
    } catch (error) {
      if (isUniqueViolation(error, 'users_email_lower_key')) fail(409, 'EMAIL_TAKEN')
      throw error
    }
  }
}
