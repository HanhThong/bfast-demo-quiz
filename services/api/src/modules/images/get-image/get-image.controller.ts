import { Controller, Get, Inject, Param, Res } from '@nestjs/common'
import { ApiExtraModels, ApiOkResponse, ApiOperation, ApiParam, ApiProduces, ApiResponse, ApiTags, getSchemaPath } from '@nestjs/swagger'
import type { Response } from 'express'
import { ApiErrorDto } from '../../../common/errors/api-error.dto.js'
import { IMAGE_TYPES } from '../entities/image.entity.js'
import { GetImageHandler } from './get-image.handler.js'

const headerSchema = (value: string) => ({ schema: { type: 'string', example: value } })

@ApiTags('Images')
@Controller('images')
export class GetImageController {
  constructor(@Inject(GetImageHandler) private readonly handler: GetImageHandler) {}

  @Get(':id')
  @ApiOperation({ summary: "Read an image's bytes.", description: 'No session: the id is the capability.' })
  @ApiParam({ name: 'id', schema: { type: 'string', format: 'uuid' }, description: "The image's id." })
  @ApiProduces(...IMAGE_TYPES)
  @ApiOkResponse({
    description: 'The bytes, with their `Content-Type`.',
    schema: { type: 'string', format: 'binary' },
    headers: {
      'Cache-Control': headerSchema('public, max-age=31536000, immutable'),
      'X-Content-Type-Options': headerSchema('nosniff'),
      'Content-Security-Policy': headerSchema("default-src 'none'"),
    },
  })
  @ApiExtraModels(ApiErrorDto)
  // Its content named outright: ApiProduces would otherwise list the error under the image types.
  @ApiResponse({
    status: 404,
    description: '`IMAGE_NOT_FOUND`.',
    content: { 'application/json': { schema: { $ref: getSchemaPath(ApiErrorDto) } } },
  })
  async get(@Param('id') id: string, @Res() response: Response): Promise<void> {
    const image = await this.handler.handle(id)
    response
      .set({
        'Content-Type': image.contentType,
        'Cache-Control': 'public, max-age=31536000, immutable',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'none'",
      })
      .send(image.bytes)
  }
}
