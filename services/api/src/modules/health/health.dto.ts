import { ApiProperty, ApiSchema } from '@nestjs/swagger'

@ApiSchema({ name: 'Health' })
export class HealthDto {
  @ApiProperty({ enum: ['ok'] })
  status!: 'ok'
}
