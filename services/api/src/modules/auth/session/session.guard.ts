import { Inject, Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common'
import { DataSource } from 'typeorm'
import { fail } from '../../../common/errors/api-error.js'
import { isUuid } from '../../../database/postgres.js'
import { User as UserEntity } from '../entities/user.entity.js'
import { verifySession } from './session-token.js'
import type { SessionRequest, User } from './session-user.js'

/** A token that is present but invalid, or names a user who no longer exists, is always 401. */
export async function readSession(dataSource: DataSource, header: string | undefined): Promise<User | undefined> {
  if (header === undefined || header.trim() === '') return undefined
  const match = /^Bearer\s+(\S+)$/i.exec(header.trim())
  const userId = match ? verifySession(match[1]!) : undefined
  if (!userId || !isUuid(userId)) return fail(401, 'UNAUTHENTICATED')
  const found = await dataSource.getRepository(UserEntity).findOneBy({ id: userId })
  if (!found) return fail(401, 'UNAUTHENTICATED')
  return { id: found.id, email: found.email, displayName: found.displayName }
}

// The guards read the user through the DataSource, not an injected repository: Nest builds a guard in the module
// of the controller it guards, and the DataSource is the one provider every module sees.

/** A route anyone may call, but a bad session is still 401. */
@Injectable()
export class SessionGuard implements CanActivate {
  constructor(@Inject(DataSource) private readonly dataSource: DataSource) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<SessionRequest>()
    request.user = await readSession(this.dataSource, request.headers.authorization)
    return true
  }
}

@Injectable()
export class RequireSessionGuard extends SessionGuard {
  constructor(@Inject(DataSource) dataSource: DataSource) {
    super(dataSource)
  }

  override async canActivate(context: ExecutionContext): Promise<boolean> {
    await super.canActivate(context)
    if (!context.switchToHttp().getRequest<SessionRequest>().user) fail(401, 'UNAUTHENTICATED')
    return true
  }
}
