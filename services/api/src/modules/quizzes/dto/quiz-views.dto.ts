// The shapes domain/quiz-views.ts builds: what a quiz looks like to a visitor, a player and its owner.
import { ApiProperty, ApiSchema } from '@nestjs/swagger'
import type { Visibility } from '../domain/quiz.types.js'
import { TOPICS, type Topic } from '../domain/topics.js'
import { VISIBILITIES } from './quiz-input.dto.js'
import { RichTextDto } from './rich-text.dto.js'

@ApiSchema({
  name: 'QuizPreview',
  description: 'A quiz for anyone but its owner. The questions come only with an attempt, so a time limit covers reading them too.',
})
export class QuizPreviewDto {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string

  @ApiProperty({ type: String, example: 'European capitals' })
  title!: string

  @ApiProperty({ type: String })
  description!: string

  @ApiProperty({ type: 'integer', nullable: true, description: '`null` is no limit.', example: 300 })
  timeLimitSeconds!: number | null

  @ApiProperty({ enum: TOPICS, enumName: 'Topic' })
  topic!: Topic

  @ApiProperty({ type: 'integer', minimum: 0 })
  questionCount!: number

  @ApiProperty({ type: 'integer', minimum: 0, description: 'Questions with several correct options.' })
  multipleCount!: number

  @ApiProperty({ type: String, format: 'uuid', nullable: true, description: 'The image of the first question that has one (`GET /images/{id}`); `null` when none has.' })
  coverImageId!: string | null
}

@ApiSchema({ name: 'PlayOption' })
export class PlayOptionDto {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string

  @ApiProperty({ type: String })
  text!: string
}

@ApiSchema({ name: 'PlayQuestion' })
export class PlayQuestionDto {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string

  @ApiProperty({ type: String, description: 'The plain text of `content`: paragraphs joined by "\\n".' })
  text!: string

  @ApiProperty({ type: () => RichTextDto, description: 'A question stored as plain text comes back as one paragraph per line.' })
  content!: RichTextDto

  @ApiProperty({ type: String, format: 'uuid', nullable: true, description: 'Shown above the answers: `GET /images/{id}`.' })
  imageId!: string | null

  @ApiProperty({ type: Boolean, description: 'More than one correct option: the player gets checkboxes.' })
  multiple!: boolean

  @ApiProperty({ type: () => PlayOptionDto, isArray: true })
  options!: PlayOptionDto[]
}

@ApiSchema({ name: 'PlayQuiz', description: 'What a player sees once an attempt started: no correct flags.' })
export class PlayQuizDto {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string

  @ApiProperty({ type: String })
  title!: string

  @ApiProperty({ type: String })
  description!: string

  @ApiProperty({ type: 'integer', nullable: true, description: '`null` is no limit.' })
  timeLimitSeconds!: number | null

  @ApiProperty({ enum: TOPICS, enumName: 'Topic' })
  topic!: Topic

  @ApiProperty({ type: () => PlayQuestionDto, isArray: true })
  questions!: PlayQuestionDto[]
}

@ApiSchema({ name: 'OwnerOption' })
export class OwnerOptionDto extends PlayOptionDto {
  @ApiProperty({ type: Boolean })
  correct!: boolean
}

@ApiSchema({ name: 'OwnerQuestion' })
export class OwnerQuestionDto {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string

  @ApiProperty({ type: String, description: 'The plain text of `content`: paragraphs joined by "\\n".' })
  text!: string

  @ApiProperty({ type: () => RichTextDto })
  content!: RichTextDto

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  imageId!: string | null

  @ApiProperty({ type: Boolean, description: 'More than one correct option.' })
  multiple!: boolean

  @ApiProperty({ type: () => OwnerOptionDto, isArray: true })
  options!: OwnerOptionDto[]
}

@ApiSchema({
  name: 'OwnerQuiz',
  description: "`QuizPreview` and what only the owner sees: `GET /quizzes/{id}` with the owner's token, and every write's answer.",
})
export class OwnerQuizDto extends QuizPreviewDto {
  @ApiProperty({ enum: VISIBILITIES, enumName: 'Visibility' })
  visibility!: Visibility

  @ApiProperty({ type: String, pattern: '^\\d{6}$', nullable: true, description: "A private quiz's PIN; `null` for a public one.", example: '482913' })
  pin!: string | null

  @ApiProperty({ type: () => OwnerQuestionDto, isArray: true })
  questions!: OwnerQuestionDto[]
}
