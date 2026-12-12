import { ApiProperty, ApiSchema } from '@nestjs/swagger'

@ApiSchema({ name: 'NewPin' })
export class NewPinDto {
  @ApiProperty({ type: String, pattern: '^\\d{6}$', description: 'The new PIN; the old one stops working.', example: '482913' })
  pin!: string
}
