import { Controller, Delete, HttpCode, Inject, Param, UseGuards } from '@nestjs/common'
import { ApiNoContentResponse, ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger'
import { ApiErrorResponse } from '../../../common/errors/api-error.dto.js'
import { SessionAuth } from '../../../common/openapi/security.js'
import { CurrentUser } from '../../auth/session/current-user.decorator.js'
import type { User } from '../../auth/session/session-user.js'
import { RequireSessionGuard } from '../../auth/session/session.guard.js'
import { DeleteQuizHandler } from './delete-quiz.handler.js'

@ApiTags('Quizzes')
@Controller('quizzes')
export class DeleteQuizController {
  constructor(@Inject(DeleteQuizHandler) private readonly handler: DeleteQuizHandler) {}

  @Delete(':id')
  @HttpCode(204)
  @UseGuards(RequireSessionGuard)
  @SessionAuth()
  @ApiOperation({ summary: 'Delete a quiz, with its questions and attempts.' })
  @ApiParam({ name: 'id', schema: { type: 'string', format: 'uuid' }, description: "The quiz's id." })
  @ApiNoContentResponse({ description: 'Deleted: questions, options and attempts go with it, and the PIN is free again.' })
  @ApiErrorResponse(401, '`UNAUTHENTICATED`: no valid session.')
  @ApiErrorResponse(403, '`NOT_OWNER`: the quiz belongs to someone else.')
  @ApiErrorResponse(404, '`QUIZ_NOT_FOUND`.')
  remove(@Param('id') id: string, @CurrentUser() user: User): Promise<void> {
    return this.handler.handle(user, id)
  }
}
