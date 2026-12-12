import { Injectable } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import type { Repository } from 'typeorm'
import { fail } from '../../../common/errors/api-error.js'
import type { User } from '../../auth/session/session-user.js'
import { Image } from '../entities/image.entity.js'
import { declaredImageType, matchesImageType } from './image-rules.js'
import type { UploadedImageDto } from './upload-image.dto.js'

export const MAX_IMAGES_PER_USER = 300

@Injectable()
export class UploadImageHandler {
  constructor(@InjectRepository(Image) private readonly images: Repository<Image>) {}

  async handle(user: User, contentType: string | undefined, bytes: unknown): Promise<UploadedImageDto> {
    const type = declaredImageType(contentType)
    if (!type || !Buffer.isBuffer(bytes) || !matchesImageType(bytes, type)) return fail(400, 'IMAGE_INVALID')
    // An image no question shows is kept a day, since the editor uploads it before the quiz is saved; after that
    // it is left over from a change of mind, and would only count against the quota.
    await this.images
      .createQueryBuilder()
      .delete()
      .from(Image)
      .where('owner_id = :owner', { owner: user.id })
      .andWhere(`created_at < now() - interval '1 day'`)
      .andWhere('NOT EXISTS (SELECT 1 FROM questions WHERE questions.image_id = images.id)')
      .execute()
    if ((await this.images.countBy({ ownerId: user.id })) >= MAX_IMAGES_PER_USER) return fail(409, 'IMAGE_QUOTA')
    const { id } = await this.images.save({ ownerId: user.id, contentType: type, bytes })
    return { id }
  }
}
