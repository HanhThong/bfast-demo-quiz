import { Controller, Inject, Param, Put, UseGuards } from '@nestjs/common'
import { ApiOkResponse, ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger'
import { ApiErrorResponse } from '../../../common/errors/api-error.dto.js'
import { SessionAuth } from '../../../common/openapi/security.js'
import { CurrentUser } from '../../auth/session/current-user.decorator.js'
import type { User } from '../../auth/session/session-user.js'
import { RequireSessionGuard } from '../../auth/session/session.guard.js'
import { NewPinDto } from './change-pin.dto.js'
import { ChangePinHandler } from './change-pin.handler.js'

@ApiTags('Quizzes')
@Controller('quizzes')
export class ChangePinController {
  constructor(@Inject(ChangePinHandler) private readonly handler: ChangePinHandler) {}

  @Put(':id/pin')
  @UseGuards(RequireSessionGuard)
  @SessionAuth()
  @ApiOperation({ summary: "Give a private quiz a new PIN; the old one stops working." })
  @ApiParam({ name: 'id', schema: { type: 'string', format: 'uuid' }, description: "The quiz's id." })
  @ApiOkResponse({ type: NewPinDto, description: 'The new PIN.' })
  @ApiErrorResponse(401, '`UNAUTHENTICATED`: no valid session.')
  @ApiErrorResponse(403, '`NOT_OWNER`: the quiz belongs to someone else.')
  @ApiErrorResponse(404, '`QUIZ_NOT_FOUND`.')
  @ApiErrorResponse(409, '`QUIZ_NOT_PRIVATE`: a public quiz has no PIN.')
  regeneratePin(@Param('id') id: string, @CurrentUser() user: User) {
    return this.handler.handle(user, id)
  }
}
