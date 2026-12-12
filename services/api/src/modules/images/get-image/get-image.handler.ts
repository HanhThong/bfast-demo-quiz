import { Injectable } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import type { Repository } from 'typeorm'
import { fail } from '../../../common/errors/api-error.js'
import { isUuid } from '../../../database/postgres.js'
import { Image } from '../entities/image.entity.js'

@Injectable()
export class GetImageHandler {
  constructor(@InjectRepository(Image) private readonly images: Repository<Image>) {}

  async handle(id: string): Promise<{ contentType: string; bytes: Buffer }> {
    const image = isUuid(id) ? await this.images.findOne({ select: { contentType: true, bytes: true }, where: { id } }) : null
    if (!image) return fail(404, 'IMAGE_NOT_FOUND')
    return { contentType: image.contentType, bytes: image.bytes }
  }
}
