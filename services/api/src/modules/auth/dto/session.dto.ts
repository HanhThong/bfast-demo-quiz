import { ApiProperty, ApiSchema } from '@nestjs/swagger'

@ApiSchema({ name: 'User' })
export class UserDto {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string

  @ApiProperty({ type: String, format: 'email', example: 'teacher@example.com' })
  email!: string

  @ApiProperty({ type: String, example: 'Ms. Carter' })
  displayName!: string
}

@ApiSchema({ name: 'Session' })
export class SessionDto {
  @ApiProperty({ type: String, description: 'A JWT (HS256) valid for 7 days: send it as `Authorization: Bearer <token>`.' })
  token!: string

  @ApiProperty({ type: () => UserDto })
  user!: UserDto
}
