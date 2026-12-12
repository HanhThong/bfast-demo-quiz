import { ApiProperty, ApiPropertyOptional, ApiSchema, PartialType } from '@nestjs/swagger'
import type { Visibility } from '../domain/quiz.types.js'
import { MAX_DESCRIPTION_LENGTH, MAX_OPTION_LENGTH, MAX_QUESTIONS, MAX_TITLE_LENGTH } from '../domain/quiz-input.js'
import { MAX_PARAGRAPHS, MAX_TEXT_LENGTH } from '../domain/rich-text.js'
import { TOPICS, type Topic } from '../domain/topics.js'
import { RichTextDto } from './rich-text.dto.js'

export const VISIBILITIES: readonly Visibility[] = ['public', 'private']

@ApiSchema({ name: 'OptionInput' })
export class OptionInputDto {
  @ApiProperty({
    type: String,
    minLength: 1,
    maxLength: MAX_OPTION_LENGTH,
    description: 'Trimmed; blank is `400 VALIDATION {question}`, longer is `400 OPTION_TOO_LONG {question}`.',
    example: 'Paris',
  })
  text!: string

  @ApiPropertyOptional({ type: Boolean, default: false, example: true })
  correct?: boolean
}

@ApiSchema({
  name: 'QuestionInput',
  description:
    'Either `text` (plain) or `content` (formatted); with both, `content` wins and `text` is ignored. ' +
    `The plain text (runs joined, paragraphs joined by "\\n", trimmed) must not be empty (\`400 QUESTION_TEXT_REQUIRED {question}\`), ` +
    `and a question has at most ${MAX_PARAGRAPHS} paragraphs and ${MAX_TEXT_LENGTH} characters of text (\`400 QUESTION_TOO_LONG {question}\`).`,
})
export class QuestionInputDto {
  @ApiPropertyOptional({ type: String, maxLength: MAX_TEXT_LENGTH, description: 'Plain text; one paragraph per line.', example: 'What is the capital of France?' })
  text?: string

  @ApiPropertyOptional({ type: () => RichTextDto })
  content?: RichTextDto

  @ApiPropertyOptional({
    type: String,
    format: 'uuid',
    nullable: true,
    description:
      'An image the same user uploaded (`POST /images`), shown above the answers; an unknown id or someone else\'s image is ' +
      '`400 IMAGE_NOT_FOUND {question}`. `null` or absent means no image.',
  })
  imageId?: string | null

  @ApiProperty({ type: () => OptionInputDto, isArray: true, minItems: 2, maxItems: 6, description: 'Another count is `400 OPTIONS_COUNT {question}`; none correct is `400 NO_CORRECT_OPTION {question}`.' })
  options!: OptionInputDto[]
}

@ApiSchema({ name: 'QuizInput' })
export class QuizInputDto {
  @ApiProperty({ type: String, minLength: 1, maxLength: MAX_TITLE_LENGTH, description: 'Trimmed. Blank is `400 TITLE_REQUIRED`, longer `400 TITLE_TOO_LONG`.', example: 'European capitals' })
  title!: string

  @ApiPropertyOptional({ type: String, maxLength: MAX_DESCRIPTION_LENGTH, default: '', description: 'Trimmed. Longer is `400 DESCRIPTION_TOO_LONG`.' })
  description?: string

  @ApiPropertyOptional({ enum: VISIBILITIES, enumName: 'Visibility', default: 'public', description: 'A private quiz gets a PIN.' })
  visibility?: Visibility

  @ApiPropertyOptional({
    type: 'integer',
    minimum: 10,
    maximum: 3600,
    nullable: true,
    description: '`null` is no limit. Out of range is `400 INVALID_TIME_LIMIT`.',
    example: 300,
  })
  timeLimitSeconds?: number | null

  @ApiPropertyOptional({ enum: TOPICS, enumName: 'Topic', default: 'general', description: 'Anything else is `400 VALIDATION`.' })
  topic?: Topic

  @ApiProperty({
    type: () => QuestionInputDto,
    isArray: true,
    minItems: 1,
    maxItems: MAX_QUESTIONS,
    description: 'None is `400 QUIZ_EMPTY`, more is `400 TOO_MANY_QUESTIONS`.',
  })
  questions!: QuestionInputDto[]
}

@ApiSchema({
  name: 'QuizChanges',
  description: '`Partial<QuizInput>`: the fields sent replace the stored ones (`questions` replaces all questions).',
})
export class QuizChangesDto extends PartialType(QuizInputDto) {}

/** The 400s a quiz body answers, on POST /quizzes and PUT /quizzes/{id}. */
export const QUIZ_INPUT_ERRORS =
  '`VALIDATION` (a malformed body, an unknown `topic`, a blank answer with `question`, among others); `TITLE_REQUIRED`; `TITLE_TOO_LONG` (over 120 characters); ' +
  '`DESCRIPTION_TOO_LONG` (over 1000); `INVALID_TIME_LIMIT`; `QUIZ_EMPTY`; `TOO_MANY_QUESTIONS` (over 100); and with `question`: ' +
  '`OPTIONS_COUNT` (not 2–6), `NO_CORRECT_OPTION`, `OPTION_TOO_LONG` (an answer over 200), `QUESTION_TEXT_REQUIRED`, ' +
  '`QUESTION_TOO_LONG`, `IMAGE_NOT_FOUND`.'
