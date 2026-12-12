import { Body, Controller, Headers, Inject, Post, UseGuards } from '@nestjs/common'
import { ApiBody, ApiConsumes, ApiCreatedResponse, ApiOperation, ApiTags } from '@nestjs/swagger'
import { ApiErrorResponse } from '../../../common/errors/api-error.dto.js'
import { SessionAuth } from '../../../common/openapi/security.js'
import { CurrentUser } from '../../auth/session/current-user.decorator.js'
import type { User } from '../../auth/session/session-user.js'
import { RequireSessionGuard } from '../../auth/session/session.guard.js'
import { IMAGE_TYPES } from '../entities/image.entity.js'
import { MAX_IMAGE_BYTES } from './image-body.middleware.js'
import { UploadedImageDto } from './upload-image.dto.js'
import { MAX_IMAGES_PER_USER, UploadImageHandler } from './upload-image.handler.js'

@ApiTags('Images')
@Controller('images')
export class UploadImageController {
  constructor(@Inject(UploadImageHandler) private readonly handler: UploadImageHandler) {}

  @Post()
  @UseGuards(RequireSessionGuard)
  @SessionAuth()
  @ApiOperation({
    summary: "Upload an image for a question.",
    description:
      'The body is the image\'s bytes: PNG, JPEG, WebP or GIF, at most 2 MB, and the bytes must be that format (the magic number ' +
      'is checked, the header is not trusted). SVG is refused: it can carry script. Before counting against the quota, the ' +
      "user's images that no question has used for a day are deleted: the editor uploads one before the quiz is saved.",
  })
  @ApiConsumes(...IMAGE_TYPES)
  @ApiBody({ schema: { type: 'string', format: 'binary', maxLength: MAX_IMAGE_BYTES } })
  @ApiCreatedResponse({ type: UploadedImageDto, description: 'Stored.' })
  @ApiErrorResponse(400, '`IMAGE_INVALID`: another type, or bytes that are not the type named.')
  @ApiErrorResponse(401, '`UNAUTHENTICATED`: no valid session, answered before any of the body is read.')
  @ApiErrorResponse(409, `\`IMAGE_QUOTA\`: past ${MAX_IMAGES_PER_USER} images.`)
  @ApiErrorResponse(413, '`IMAGE_TOO_LARGE`: over 2 MB.')
  upload(@CurrentUser() user: User, @Headers('content-type') contentType: string | undefined, @Body() bytes: unknown) {
    return this.handler.handle(user, contentType, bytes)
  }
}
