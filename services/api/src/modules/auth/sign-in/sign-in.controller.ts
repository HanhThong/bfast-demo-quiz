import { Body, Controller, HttpCode, Inject, Ip, Post, Res } from '@nestjs/common'
import { ApiBody, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger'
import type { Response } from 'express'
import { fail } from '../../../common/errors/api-error.js'
import { ApiErrorResponse, NGINX_RATE_LIMIT, RETRY_AFTER_HEADER } from '../../../common/errors/api-error.dto.js'
import { SessionDto } from '../dto/session.dto.js'
import { SignInBodyDto } from './sign-in.dto.js'
import { SignInHandler } from './sign-in.handler.js'

@ApiTags('Auth')
@Controller('auth')
export class SignInController {
  constructor(@Inject(SignInHandler) private readonly handler: SignInHandler) {}

  @Post('login')
  @HttpCode(200)
  @ApiOperation({ summary: 'Sign in with an email and a password.' })
  @ApiBody({ type: SignInBodyDto })
  @ApiOkResponse({ type: SessionDto, description: 'Signed in.' })
  @ApiErrorResponse(400, '`VALIDATION` for a malformed body.')
  @ApiErrorResponse(401, '`INVALID_CREDENTIALS`: the same status and body for an unknown email and a wrong password.')
  @ApiErrorResponse(
    429,
    '`SIGN_IN_LOCKED`, with `Retry-After`, once 10 sign-ins to one email from one client failed within 10 minutes, or 100 to any ' +
      'email, until the oldest of them is 10 minutes old. A right password does not clear the count, and another client is never ' +
      `locked out by them. Or ${NGINX_RATE_LIMIT}`,
    { headers: RETRY_AFTER_HEADER },
  )
  async login(@Ip() client: string, @Body() body: unknown, @Res({ passthrough: true }) response: Response): Promise<SessionDto> {
    const answer = await this.handler.handle(client, body)
    if ('locked' in answer) {
      response.setHeader('Retry-After', String(answer.retryAfter))
      return fail(429, 'SIGN_IN_LOCKED')
    }
    return answer
  }
}
