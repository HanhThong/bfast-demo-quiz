import { Controller, Get, Inject, Query } from '@nestjs/common'
import { ApiOkResponse, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger'
import { ApiErrorResponse } from '../../../common/errors/api-error.dto.js'
import { ApiPageQueries } from '../../../common/openapi/paging.js'
import { TOPICS } from '../domain/topics.js'
import { PublicQuizPageDto } from './list-public-quizzes.dto.js'
import { ListPublicQuizzesHandler } from './list-public-quizzes.handler.js'
import { DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE } from './list-query.js'

@ApiTags('Quizzes')
@Controller('quizzes')
export class ListPublicQuizzesController {
  constructor(@Inject(ListPublicQuizzesHandler) private readonly handler: ListPublicQuizzesHandler) {}

  @Get()
  @ApiOperation({ summary: 'List one page of public quizzes, newest first.' })
  @ApiQuery({ name: 'topic', required: false, enum: TOPICS, enumName: 'Topic', description: 'Absent or empty is every topic.' })
  @ApiPageQueries(MAX_PAGE_SIZE, DEFAULT_PAGE_SIZE)
  @ApiOkResponse({ type: PublicQuizPageDto, description: 'Public quizzes only, newest first.' })
  @ApiErrorResponse(400, '`VALIDATION` for a page or page size that is not a whole number in range, or an unknown topic.')
  listPublic(@Query() query: Record<string, unknown>) {
    return this.handler.handle(query)
  }
}
