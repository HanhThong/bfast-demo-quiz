import { ApiProperty, ApiSchema } from '@nestjs/swagger'

@ApiSchema({ name: 'RegisterBody' })
export class RegisterBodyDto {
  @ApiProperty({ type: String, format: 'email', maxLength: 254, description: 'Unique, case-insensitive; not an address, or over 254 characters, is `400 INVALID_EMAIL`.', example: 'lena@example.com' })
  email!: string

  @ApiProperty({ type: String, format: 'password', minLength: 8, description: 'At least 8 characters, with a letter and a digit.', example: 'password123' })
  password!: string

  @ApiProperty({ type: String, minLength: 2, maxLength: 32, description: 'Trimmed: 2–32 characters.', example: 'Lena' })
  displayName!: string
}
