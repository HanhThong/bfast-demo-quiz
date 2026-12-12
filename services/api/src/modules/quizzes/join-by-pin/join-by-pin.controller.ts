import { Body, Controller, HttpCode, Inject, Ip, Post, Res } from '@nestjs/common'
import { ApiBody, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger'
import type { Response } from 'express'
import { fail } from '../../../common/errors/api-error.js'
import { ApiErrorResponse, NGINX_RATE_LIMIT, RETRY_AFTER_HEADER } from '../../../common/errors/api-error.dto.js'
import { JoinByPinBodyDto, JoinedQuizDto } from './join-by-pin.dto.js'
import { JoinByPinHandler } from './join-by-pin.handler.js'

@ApiTags('Quizzes')
@Controller('quizzes')
export class JoinByPinController {
  constructor(@Inject(JoinByPinHandler) private readonly handler: JoinByPinHandler) {}

  @Post('join')
  @HttpCode(200)
  @ApiOperation({ summary: "Trade a private quiz's PIN for a join token." })
  @ApiBody({ type: JoinByPinBodyDto })
  @ApiOkResponse({ type: JoinedQuizDto, description: 'The token opens that quiz for 2 hours, while its PIN stays the one it was given for.' })
  @ApiErrorResponse(400, '`VALIDATION` for a body that is not JSON.')
  @ApiErrorResponse(404, '`PIN_INVALID`, with no other field, for anything that is not the PIN of a private quiz, malformed included.')
  @ApiErrorResponse(
    429,
    '`PIN_LOCKED`, with `Retry-After`, once 5 PINs from one client were wrong within a minute, until the oldest of them is a ' +
      'minute old. A try counts from the moment it arrives, so tries sent at once cannot all pass, and a right PIN does not clear ' +
      `the count. An IPv6 client counts per /64. Or ${NGINX_RATE_LIMIT}`,
    { headers: RETRY_AFTER_HEADER },
  )
  async join(@Ip() client: string, @Body() body: unknown, @Res({ passthrough: true }) response: Response): Promise<JoinedQuizDto> {
    const answer = await this.handler.handle(client, body)
    if ('locked' in answer) {
      response.setHeader('Retry-After', String(answer.retryAfter))
      return fail(429, 'PIN_LOCKED')
    }
    return answer
  }
}
