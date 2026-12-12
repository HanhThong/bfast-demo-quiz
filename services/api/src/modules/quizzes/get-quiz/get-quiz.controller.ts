import { Controller, Get, Headers, Inject, Param, UseGuards } from '@nestjs/common'
import { ApiExtraModels, ApiHeader, ApiOkResponse, ApiOperation, ApiParam, ApiSecurity, ApiTags, getSchemaPath } from '@nestjs/swagger'
import { ApiErrorResponse } from '../../../common/errors/api-error.dto.js'
import { JOIN_TOKEN_SCHEME, OptionalSessionAuth } from '../../../common/openapi/security.js'
import { CurrentUser } from '../../auth/session/current-user.decorator.js'
import type { User } from '../../auth/session/session-user.js'
import { SessionGuard } from '../../auth/session/session.guard.js'
import { OwnerQuizDto, QuizPreviewDto } from '../dto/quiz-views.dto.js'
import { GetQuizHandler } from './get-quiz.handler.js'

@ApiTags('Quizzes')
@Controller('quizzes')
export class GetQuizController {
  constructor(@Inject(GetQuizHandler) private readonly handler: GetQuizHandler) {}

  @Get(':id')
  @UseGuards(SessionGuard)
  @OptionalSessionAuth()
  @ApiSecurity(JOIN_TOKEN_SCHEME)
  @ApiOperation({
    summary: 'Read a quiz: its preview, or the whole quiz for its owner.',
    description: 'The session is optional: without one the answer is the preview, and an invalid one is `401 UNAUTHENTICATED`.',
  })
  @ApiHeader({
    name: 'X-Join-Token',
    required: false,
    description: 'The join token from `POST /quizzes/join`, for a private quiz. A header, not the query: a query string is logged.',
  })
  @ApiParam({ name: 'id', schema: { type: 'string', format: 'uuid' }, description: "The quiz's id." })
  @ApiExtraModels(QuizPreviewDto, OwnerQuizDto)
  @ApiOkResponse({
    description: '`QuizPreview`, or `OwnerQuiz` for its owner.',
    schema: { oneOf: [{ $ref: getSchemaPath(QuizPreviewDto) }, { $ref: getSchemaPath(OwnerQuizDto) }] },
  })
  @ApiErrorResponse(401, '`UNAUTHENTICATED`: a session token was sent and is not valid.')
  @ApiErrorResponse(
    404,
    '`QUIZ_NOT_FOUND`: also for a private quiz without a valid join token for it, and for one given for a PIN since changed.',
  )
  // A header, not the query: a query string lands in every access log on the way.
  get(@Param('id') id: string, @CurrentUser() user: User | undefined, @Headers('x-join-token') joinToken: string | undefined) {
    return this.handler.handle(id, user, joinToken)
  }
}
