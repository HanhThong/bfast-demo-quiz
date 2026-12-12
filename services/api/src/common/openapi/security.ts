import { applyDecorators } from '@nestjs/common'
import { ApiBearerAuth, ApiSecurity } from '@nestjs/swagger'

/** The names openapi.ts gives the security schemes, and the routes refer to. */
export const SESSION_SCHEME = 'session'
export const JOIN_TOKEN_SCHEME = 'join-token'

/** A route behind RequireSessionGuard. */
export const SessionAuth = () => ApiBearerAuth(SESSION_SCHEME)

/** A route behind SessionGuard: the empty requirement is what makes the session optional. */
export const OptionalSessionAuth = () => applyDecorators(ApiBearerAuth(SESSION_SCHEME), ApiSecurity({}))
