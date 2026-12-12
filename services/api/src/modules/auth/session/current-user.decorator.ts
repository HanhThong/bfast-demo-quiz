import { createParamDecorator, type ExecutionContext } from '@nestjs/common'
import type { SessionRequest, User } from './session-user.js'

export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): User | undefined => context.switchToHttp().getRequest<SessionRequest>().user,
)
