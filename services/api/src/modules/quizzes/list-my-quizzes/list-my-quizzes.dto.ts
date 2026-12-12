import { ApiProperty, ApiSchema } from '@nestjs/swagger'
import type { Visibility } from '../domain/quiz.types.js'
import { TOPICS, type Topic } from '../domain/topics.js'
import { VISIBILITIES } from '../dto/quiz-input.dto.js'

@ApiSchema({ name: 'MyQuiz' })
export class MyQuizDto {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string

  @ApiProperty({ type: String })
  title!: string

  @ApiProperty({ enum: VISIBILITIES, enumName: 'Visibility' })
  visibility!: Visibility

  @ApiProperty({ type: String, pattern: '^\\d{6}$', nullable: true, description: "A private quiz's PIN; `null` for a public one.", example: '482913' })
  pin!: string | null

  @ApiProperty({ type: 'integer', minimum: 0 })
  questionCount!: number

  @ApiProperty({ type: 'integer', nullable: true, description: '`null` is no limit.' })
  timeLimitSeconds!: number | null

  @ApiProperty({ enum: TOPICS, enumName: 'Topic' })
  topic!: Topic

  @ApiProperty({ type: 'integer', minimum: 0, description: 'Attempts submitted so far.' })
  submittedCount!: number

  @ApiProperty({ type: String, format: 'date-time' })
  updatedAt!: string
}
