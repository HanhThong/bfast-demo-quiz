import { ApiProperty, ApiSchema } from '@nestjs/swagger'

@ApiSchema({ name: 'JoinByPinBody' })
export class JoinByPinBodyDto {
  @ApiProperty({
    type: String,
    pattern: '^\\s*\\d{6}\\s*$',
    description: "A private quiz's 6-digit PIN; spaces around it are ignored.",
    example: '482913',
  })
  pin!: string
}

@ApiSchema({ name: 'JoinedQuiz' })
export class JoinedQuizDto {
  @ApiProperty({ type: String, format: 'uuid' })
  quizId!: string

  @ApiProperty({
    type: String,
    description:
      'Opens that quiz for 2 hours, while its PIN stays the one it was given for: send it as `X-Join-Token` to `GET /quizzes/{id}` ' +
      'and as `joinToken` to `POST /quizzes/{id}/attempts`.',
  })
  joinToken!: string
}
