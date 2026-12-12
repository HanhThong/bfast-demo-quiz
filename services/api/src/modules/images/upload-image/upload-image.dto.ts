import { ApiProperty, ApiSchema } from '@nestjs/swagger'

@ApiSchema({ name: 'UploadedImage' })
export class UploadedImageDto {
  @ApiProperty({ type: String, format: 'uuid', description: "The image's id: a question's `imageId`, and `GET /images/{id}`." })
  id!: string
}
