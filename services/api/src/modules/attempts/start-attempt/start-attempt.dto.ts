import { ApiProperty, ApiPropertyOptional, ApiSchema } from '@nestjs/swagger'
// A documentation reference only: AttemptsModule still reaches quizzes through QuizAccess.
import { PlayQuizDto } from '../../quizzes/dto/quiz-views.dto.js'

@ApiSchema({ name: 'StartAttemptBody' })
export class StartAttemptBodyDto {
  @ApiPropertyOptional({
    type: String,
    minLength: 2,
    maxLength: 32,
    description:
      "A guest's name, trimmed: missing or blank is `400 NAME_REQUIRED`, another length `400 INVALID_NAME`. Ignored when signed in.",
    example: 'Sam',
  })
  name?: string

  @ApiPropertyOptional({ type: String, description: 'The join token from `POST /quizzes/join`, for a private quiz.' })
  joinToken?: string
}

@ApiSchema({ name: 'Attempt' })
export class AttemptDto {
  @ApiProperty({ type: String, format: 'uuid', description: 'The capability to submit it.' })
  attemptId!: string

  @ApiProperty({ type: String, description: "A signed-in player's display name, or the guest's name.", example: 'Sam' })
  name!: string

  @ApiProperty({ type: Boolean })
  isGuest!: boolean

  @ApiProperty({ type: String, format: 'date-time', nullable: true, description: 'Now plus the time limit; `null` without one.' })
  deadline!: string | null

  @ApiProperty({ type: () => PlayQuizDto })
  quiz!: PlayQuizDto
}
