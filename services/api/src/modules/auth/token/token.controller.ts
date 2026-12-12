import { Body, Controller, Header, HttpCode, Inject, Ip, Post, Res } from '@nestjs/common'
import { ApiBody, ApiConsumes, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger'
import type { Response } from 'express'
import { fail } from '../../../common/errors/api-error.js'
import { ApiErrorResponse, NGINX_RATE_LIMIT, RETRY_AFTER_HEADER } from '../../../common/errors/api-error.dto.js'
import { bodyObject, stringField } from '../../../common/http/body-fields.js'
import { SESSION_TTL_SECONDS } from '../../../config/config.js'
import { SignInHandler } from '../sign-in/sign-in.handler.js'
import { TokenDto, TokenRequestDto } from './token.dto.js'

@ApiTags('Auth')
@Controller('auth')
export class TokenController {
  constructor(@Inject(SignInHandler) private readonly signIn: SignInHandler) {}

  @Post('token')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: "Sign in as an OAuth2 client: the password grant (RFC 6749 §4.3).",
    description:
      "What Swagger UI's **Authorize** dialog calls. `POST /auth/login` in OAuth2's shape: a form-encoded request and a " +
      'token answer, with the same accounts, limits and error codes. Client credentials and `scope`, if sent, are ignored.',
  })
  @ApiConsumes('application/x-www-form-urlencoded')
  @ApiBody({ type: TokenRequestDto })
  @ApiOkResponse({ type: TokenDto, description: 'Signed in.' })
  @ApiErrorResponse(400, '`VALIDATION` for a body that is not form-encoded, or a `grant_type` other than `password`.')
  @ApiErrorResponse(401, '`INVALID_CREDENTIALS`: the same status and body for an unknown email and a wrong password.')
  @ApiErrorResponse(429, `\`SIGN_IN_LOCKED\`, with \`Retry-After\`, on the same count as \`POST /auth/login\`. Or ${NGINX_RATE_LIMIT}`, {
    headers: RETRY_AFTER_HEADER,
  })
  async token(@Ip() client: string, @Body() body: unknown, @Res({ passthrough: true }) response: Response): Promise<TokenDto> {
    const fields = bodyObject(body)
    if (stringField(fields, 'grant_type') !== 'password') return fail(400, 'VALIDATION')
    const answer = await this.signIn.handle(client, { email: stringField(fields, 'username'), password: stringField(fields, 'password') })
    if ('locked' in answer) {
      response.setHeader('Retry-After', String(answer.retryAfter))
      return fail(429, 'SIGN_IN_LOCKED')
    }
    return { access_token: answer.token, token_type: 'Bearer', expires_in: SESSION_TTL_SECONDS }
  }
}
