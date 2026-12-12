import { ApiProperty, ApiSchema } from '@nestjs/swagger'

@ApiSchema({ name: 'TokenRequest' })
export class TokenRequestDto {
  @ApiProperty({ type: String, enum: ['password'], description: 'Any other grant is `400 VALIDATION`.' })
  grant_type!: 'password'

  @ApiProperty({ type: String, format: 'email', description: "The account's email.", example: 'teacher@example.com' })
  username!: string

  @ApiProperty({ type: String, format: 'password', example: 'password123' })
  password!: string
}

@ApiSchema({ name: 'Token' })
export class TokenDto {
  @ApiProperty({ type: String, description: 'The session token, the same as `POST /auth/login` answers.' })
  access_token!: string

  @ApiProperty({ type: String, enum: ['Bearer'] })
  token_type!: 'Bearer'

  @ApiProperty({ type: 'integer', description: 'Seconds until the token expires: 7 days.', example: 604800 })
  expires_in!: number
}
