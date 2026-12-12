import { ApiProperty, ApiSchema } from '@nestjs/swagger'
import { MAX_PAGE } from '../../../common/http/paging.js'
import { TOPICS, type Topic } from '../domain/topics.js'
import { MAX_PAGE_SIZE } from './list-query.js'

@ApiSchema({ name: 'QuizSummary' })
export class QuizSummaryDto {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string

  @ApiProperty({ type: String, example: 'European capitals' })
  title!: string

  @ApiProperty({ type: String })
  description!: string

  @ApiProperty({ type: 'integer', minimum: 0 })
  questionCount!: number

  @ApiProperty({ type: 'integer', nullable: true, description: '`null` is no limit.' })
  timeLimitSeconds!: number | null

  @ApiProperty({ enum: TOPICS, enumName: 'Topic' })
  topic!: Topic

  @ApiProperty({ type: String, description: "The owner's display name.", example: 'Ms. Carter' })
  ownerName!: string

  @ApiProperty({
    type: String,
    format: 'uuid',
    nullable: true,
    description: "The image of the first question that has one: the card's preview on the home screen (`GET /images/{id}`); `null` when no question has an image.",
  })
  coverImageId!: string | null
}

@ApiSchema({ name: 'TopicCount' })
export class TopicCountDto {
  @ApiProperty({ enum: TOPICS, enumName: 'Topic' })
  topic!: Topic

  @ApiProperty({ type: 'integer', minimum: 0 })
  count!: number
}

@ApiSchema({ name: 'PublicQuizPage', description: "One page of public quizzes, and what the home page's pages and topic filter need." })
export class PublicQuizPageDto {
  @ApiProperty({ type: () => QuizSummaryDto, isArray: true, description: 'Newest first; empty for a page past the last.' })
  items!: QuizSummaryDto[]

  @ApiProperty({ type: 'integer', minimum: 0, description: 'Public quizzes of the topic asked for, or of every topic.' })
  total!: number

  @ApiProperty({ type: 'integer', minimum: 1, maximum: MAX_PAGE })
  page!: number

  @ApiProperty({ type: 'integer', minimum: 1, maximum: MAX_PAGE_SIZE })
  pageSize!: number

  @ApiProperty({
    type: () => TopicCountDto,
    isArray: true,
    description: 'Every topic, in the order of `Topic`, counted over every public quiz whatever the filter.',
  })
  topics!: TopicCountDto[]
}
