import { Body, Controller, Inject, Param, Post, UseGuards } from '@nestjs/common'
import { ApiBody, ApiCreatedResponse, ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger'
import { ApiErrorResponse, NGINX_RATE_LIMIT } from '../../../common/errors/api-error.dto.js'
import { OptionalSessionAuth } from '../../../common/openapi/security.js'
import { CurrentUser } from '../../auth/session/current-user.decorator.js'
import type { User } from '../../auth/session/session-user.js'
import { SessionGuard } from '../../auth/session/session.guard.js'
import { AttemptDto, StartAttemptBodyDto } from './start-attempt.dto.js'
import { StartAttemptHandler } from './start-attempt.handler.js'

@ApiTags('Attempts')
@Controller()
export class StartAttemptController {
  constructor(@Inject(StartAttemptHandler) private readonly handler: StartAttemptHandler) {}

  @Post('quizzes/:id/attempts')
  @UseGuards(SessionGuard)
  @OptionalSessionAuth()
  @ApiOperation({
    summary: 'Start an attempt at a quiz, signed in or as a guest.',
    description:
      'The session is optional. Signed in, `name` is ignored and the attempt is the user\'s (`isGuest: false`, their display name); ' +
      'a guest plays under `name`, trimmed. An invalid session is `401 UNAUTHENTICATED`.',
  })
  @ApiParam({ name: 'id', schema: { type: 'string', format: 'uuid' }, description: "The quiz's id." })
  @ApiBody({ type: StartAttemptBodyDto, required: false })
  @ApiCreatedResponse({ type: AttemptDto, description: 'Started: `deadline` is now plus the time limit, or `null`.' })
  @ApiErrorResponse(
    400,
    '`NAME_REQUIRED` (a guest, with `name` missing or blank); `INVALID_NAME` (a guest, trimmed length not 2–32); ' +
      '`VALIDATION` for a malformed body.',
  )
  @ApiErrorResponse(401, '`UNAUTHENTICATED`: a session token was sent and is not valid.')
  @ApiErrorResponse(
    404,
    '`QUIZ_NOT_FOUND`: also for a private quiz without a valid join token for it, and for one given for a PIN since changed.',
  )
  @ApiErrorResponse(429, NGINX_RATE_LIMIT)
  start(@Param('id') quizId: string, @CurrentUser() user: User | undefined, @Body() body: unknown) {
    return this.handler.handle(quizId, user, body, new Date())
  }
}
