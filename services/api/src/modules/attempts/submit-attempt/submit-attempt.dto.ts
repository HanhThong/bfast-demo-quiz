import { ApiProperty, ApiSchema } from '@nestjs/swagger'

@ApiSchema({ name: 'Answer' })
export class AnswerDto {
  @ApiProperty({ type: String, format: 'uuid' })
  questionId!: string

  @ApiProperty({ type: String, format: 'uuid', isArray: true })
  optionIds!: string[]
}

@ApiSchema({ name: 'SubmitAttemptBody' })
export class SubmitAttemptBodyDto {
  @ApiProperty({ type: () => AnswerDto, isArray: true, description: 'An unanswered question scores 0.' })
  answers!: AnswerDto[]
}

@ApiSchema({ name: 'QuestionResult' })
export class QuestionResultDto {
  @ApiProperty({ type: String, format: 'uuid' })
  questionId!: string

  @ApiProperty({ type: Boolean, description: 'The chosen options are exactly the correct ones, order ignored: no partial credit.' })
  correct!: boolean

  @ApiProperty({ type: String, format: 'uuid', isArray: true })
  chosenOptionIds!: string[]
}

@ApiSchema({
  name: 'Result',
  description: 'Never the correct options: a player who saw them could start another attempt and score full marks.',
})
export class ResultDto {
  @ApiProperty({ type: String, format: 'uuid' })
  attemptId!: string

  @ApiProperty({ type: String })
  name!: string

  @ApiProperty({ type: 'integer', minimum: 0 })
  score!: number

  @ApiProperty({ type: 'integer', minimum: 0 })
  total!: number

  @ApiProperty({ type: Boolean })
  timedOut!: boolean

  @ApiProperty({ type: () => QuestionResultDto, isArray: true })
  questions!: QuestionResultDto[]
}
