import { Controller, Get, Inject, UseGuards } from '@nestjs/common'
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger'
import { ApiErrorResponse } from '../../../common/errors/api-error.dto.js'
import { SessionAuth } from '../../../common/openapi/security.js'
import { CurrentUser } from '../../auth/session/current-user.decorator.js'
import type { User } from '../../auth/session/session-user.js'
import { RequireSessionGuard } from '../../auth/session/session.guard.js'
import { MyQuizDto } from './list-my-quizzes.dto.js'
import { ListMyQuizzesHandler } from './list-my-quizzes.handler.js'

@ApiTags('Quizzes')
@Controller('quizzes')
export class ListMyQuizzesController {
  constructor(@Inject(ListMyQuizzesHandler) private readonly handler: ListMyQuizzesHandler) {}

  @Get('mine')
  @UseGuards(RequireSessionGuard)
  @SessionAuth()
  @ApiOperation({ summary: "List the signed-in user's quizzes, newest first." })
  @ApiOkResponse({ type: MyQuizDto, isArray: true, description: 'Newest first.' })
  @ApiErrorResponse(401, '`UNAUTHENTICATED`: no valid session.')
  listMine(@CurrentUser() user: User) {
    return this.handler.handle(user)
  }
}
