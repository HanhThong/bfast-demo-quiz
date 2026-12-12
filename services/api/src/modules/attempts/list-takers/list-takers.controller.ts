import { Controller, Get, Inject, Param, Query, UseGuards } from '@nestjs/common'
import { ApiOkResponse, ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger'
import { ApiErrorResponse } from '../../../common/errors/api-error.dto.js'
import { ApiPageQueries } from '../../../common/openapi/paging.js'
import { SessionAuth } from '../../../common/openapi/security.js'
import { CurrentUser } from '../../auth/session/current-user.decorator.js'
import type { User } from '../../auth/session/session-user.js'
import { RequireSessionGuard } from '../../auth/session/session.guard.js'
import { TakersPageDto } from './list-takers.dto.js'
import { DEFAULT_TAKERS_PAGE_SIZE, ListTakersHandler, MAX_TAKERS_PAGE_SIZE } from './list-takers.handler.js'

@ApiTags('Attempts')
@Controller()
export class ListTakersController {
  constructor(@Inject(ListTakersHandler) private readonly handler: ListTakersHandler) {}

  @Get('quizzes/:id/attempts')
  @UseGuards(RequireSessionGuard)
  @SessionAuth()
  @ApiOperation({ summary: "List one page of a quiz's takers, newest submission first." })
  @ApiPageQueries(MAX_TAKERS_PAGE_SIZE, DEFAULT_TAKERS_PAGE_SIZE)
  @ApiParam({ name: 'id', schema: { type: 'string', format: 'uuid' }, description: "The quiz's id." })
  @ApiOkResponse({ type: TakersPageDto, description: 'Submitted attempts only, newest submission first.' })
  @ApiErrorResponse(400, '`VALIDATION` for a page or page size out of range.')
  @ApiErrorResponse(401, '`UNAUTHENTICATED`: no valid session.')
  @ApiErrorResponse(403, '`NOT_OWNER`: the quiz belongs to someone else.')
  @ApiErrorResponse(404, '`QUIZ_NOT_FOUND`.')
  list(@Param('id') quizId: string, @CurrentUser() user: User, @Query() query: Record<string, unknown>) {
    return this.handler.handle(user, quizId, query)
  }
}
