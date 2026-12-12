import { Body, Controller, Inject, Post, UseGuards } from '@nestjs/common'
import { ApiBody, ApiCreatedResponse, ApiOperation, ApiTags } from '@nestjs/swagger'
import { ApiErrorResponse } from '../../../common/errors/api-error.dto.js'
import { SessionAuth } from '../../../common/openapi/security.js'
import { CurrentUser } from '../../auth/session/current-user.decorator.js'
import type { User } from '../../auth/session/session-user.js'
import { RequireSessionGuard } from '../../auth/session/session.guard.js'
import { QuizBodyShapePipe } from '../domain/quiz-body-shape.pipe.js'
import { QUIZ_INPUT_ERRORS, QuizInputDto } from '../dto/quiz-input.dto.js'
import { OwnerQuizDto } from '../dto/quiz-views.dto.js'
import { CreateQuizHandler } from './create-quiz.handler.js'

@ApiTags('Quizzes')
@Controller('quizzes')
export class CreateQuizController {
  constructor(@Inject(CreateQuizHandler) private readonly handler: CreateQuizHandler) {}

  @Post()
  @UseGuards(RequireSessionGuard)
  @SessionAuth()
  @ApiOperation({ summary: 'Create a quiz.' })
  @ApiBody({ type: QuizInputDto })
  @ApiCreatedResponse({ type: OwnerQuizDto, description: 'The quiz as its owner sees it; a private quiz gets a PIN.' })
  @ApiErrorResponse(400, QUIZ_INPUT_ERRORS)
  @ApiErrorResponse(401, '`UNAUTHENTICATED`: no valid session.')
  create(@CurrentUser() user: User, @Body(QuizBodyShapePipe) body: unknown) {
    return this.handler.handle(user, body)
  }
}
