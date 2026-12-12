import { Body, Controller, Inject, Param, Put, UseGuards } from '@nestjs/common'
import { ApiBody, ApiOkResponse, ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger'
import { ApiErrorResponse } from '../../../common/errors/api-error.dto.js'
import { SessionAuth } from '../../../common/openapi/security.js'
import { CurrentUser } from '../../auth/session/current-user.decorator.js'
import type { User } from '../../auth/session/session-user.js'
import { RequireSessionGuard } from '../../auth/session/session.guard.js'
import { QuizBodyShapePipe } from '../domain/quiz-body-shape.pipe.js'
import { QUIZ_INPUT_ERRORS, QuizChangesDto } from '../dto/quiz-input.dto.js'
import { OwnerQuizDto } from '../dto/quiz-views.dto.js'
import { UpdateQuizHandler } from './update-quiz.handler.js'

@ApiTags('Quizzes')
@Controller('quizzes')
export class UpdateQuizController {
  constructor(@Inject(UpdateQuizHandler) private readonly handler: UpdateQuizHandler) {}

  @Put(':id')
  @UseGuards(RequireSessionGuard)
  @SessionAuth()
  @ApiOperation({ summary: 'Change a quiz: the fields sent replace the stored ones.' })
  @ApiParam({ name: 'id', schema: { type: 'string', format: 'uuid' }, description: "The quiz's id." })
  @ApiBody({ type: QuizChangesDto })
  @ApiOkResponse({ type: OwnerQuizDto, description: 'The quiz as its owner sees it.' })
  @ApiErrorResponse(400, QUIZ_INPUT_ERRORS)
  @ApiErrorResponse(401, '`UNAUTHENTICATED`: no valid session.')
  @ApiErrorResponse(403, '`NOT_OWNER`: the quiz belongs to someone else.')
  @ApiErrorResponse(404, '`QUIZ_NOT_FOUND`.')
  update(@Param('id') id: string, @CurrentUser() user: User, @Body(QuizBodyShapePipe) body: unknown) {
    return this.handler.handle(user, id, body)
  }
}
