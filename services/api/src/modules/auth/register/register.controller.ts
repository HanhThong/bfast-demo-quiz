import { Body, Controller, Inject, Post } from '@nestjs/common'
import { ApiBody, ApiCreatedResponse, ApiOperation, ApiTags } from '@nestjs/swagger'
import { ApiErrorResponse, NGINX_RATE_LIMIT } from '../../../common/errors/api-error.dto.js'
import { SessionDto } from '../dto/session.dto.js'
import { RegisterHandler } from './register.handler.js'
import { RegisterBodyDto } from './register.dto.js'

@ApiTags('Auth')
@Controller('auth')
export class RegisterController {
  constructor(@Inject(RegisterHandler) private readonly handler: RegisterHandler) {}

  @Post('register')
  @ApiOperation({ summary: 'Create an account and sign in.' })
  @ApiBody({ type: RegisterBodyDto })
  @ApiCreatedResponse({ type: SessionDto, description: 'The account, signed in.' })
  @ApiErrorResponse(
    400,
    '`INVALID_EMAIL`; `PASSWORD_TOO_SHORT` (fewer than 8 characters); `PASSWORD_NEEDS_DIGIT`; `PASSWORD_NEEDS_LETTER`; ' +
      '`INVALID_DISPLAY_NAME` (trimmed length not 2–32); `VALIDATION` for a malformed body.',
  )
  @ApiErrorResponse(409, '`EMAIL_TAKEN`: the email is taken, case-insensitive.')
  @ApiErrorResponse(429, NGINX_RATE_LIMIT)
  register(@Body() body: unknown): Promise<SessionDto> {
    return this.handler.handle(body)
  }
}
