import { ApiProperty, ApiSchema } from '@nestjs/swagger'
import { MAX_PAGE } from '../../../common/http/paging.js'
import { MAX_TAKERS_PAGE_SIZE } from './list-takers.handler.js'

@ApiSchema({ name: 'Taker' })
export class TakerDto {
  @ApiProperty({ type: String, format: 'uuid' })
  attemptId!: string

  @ApiProperty({ type: String })
  name!: string

  @ApiProperty({ type: Boolean })
  isGuest!: boolean

  @ApiProperty({ type: 'integer', minimum: 0 })
  score!: number

  @ApiProperty({ type: 'integer', minimum: 0 })
  total!: number

  @ApiProperty({ type: String, format: 'date-time' })
  submittedAt!: string

  @ApiProperty({ type: 'integer', minimum: 0 })
  durationSeconds!: number
}

@ApiSchema({ name: 'TakersPage', description: 'One page of takers, newest submission first.' })
export class TakersPageDto {
  @ApiProperty({ type: () => TakerDto, isArray: true })
  items!: TakerDto[]

  @ApiProperty({ type: 'integer', minimum: 0 })
  total!: number

  @ApiProperty({ type: 'integer', minimum: 1, maximum: MAX_PAGE })
  page!: number

  @ApiProperty({ type: 'integer', minimum: 1, maximum: MAX_TAKERS_PAGE_SIZE })
  pageSize!: number
}
