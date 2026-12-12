import { Body, Controller, HttpCode, Inject, Param, Post } from '@nestjs/common'
import { ApiBody, ApiOkResponse, ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger'
import { ApiErrorResponse } from '../../../common/errors/api-error.dto.js'
import { ResultDto, SubmitAttemptBodyDto } from './submit-attempt.dto.js'
import { SubmitAttemptHandler } from './submit-attempt.handler.js'

@ApiTags('Attempts')
@Controller()
export class SubmitAttemptController {
  constructor(@Inject(SubmitAttemptHandler) private readonly handler: SubmitAttemptHandler) {}

  @Post('attempts/:id/submit')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Submit the answers of an attempt and get its score.',
    description: 'No session: the attempt id is the capability.',
  })
  @ApiParam({ name: 'id', schema: { type: 'string', format: 'uuid' }, description: "The attempt's id, from `POST /quizzes/{id}/attempts`." })
  @ApiBody({ type: SubmitAttemptBodyDto })
  @ApiOkResponse({ type: ResultDto, description: 'Scored: 1 per question whose chosen options are exactly the correct ones.' })
  @ApiErrorResponse(400, '`VALIDATION` for a malformed body, or a question or option that is not in the quiz.')
  @ApiErrorResponse(404, '`ATTEMPT_NOT_FOUND`.')
  @ApiErrorResponse(
    409,
    '`ALREADY_SUBMITTED`; `TIME_UP` when it arrives more than 5 s after the deadline (the attempt is then closed with score 0).',
  )
  submit(@Param('id') attemptId: string, @Body() body: unknown) {
    return this.handler.handle(attemptId, body, new Date())
  }
}
