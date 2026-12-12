import { ApiProperty, ApiSchema } from '@nestjs/swagger'

@ApiSchema({ name: 'SignInBody' })
export class SignInBodyDto {
  @ApiProperty({ type: String, format: 'email', example: 'teacher@example.com' })
  email!: string

  @ApiProperty({ type: String, format: 'password', example: 'password123' })
  password!: string
}
