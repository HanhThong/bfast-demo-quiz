import { Injectable } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { In, type Repository } from 'typeorm'
import { fail } from '../../common/errors/api-error.js'
import { isUuid } from '../../database/postgres.js'
import { Image } from './entities/image.entity.js'

/** ImagesModule's export: lets a quiz's questions show only images its owner uploaded. */
@Injectable()
export class ImageOwnership {
  constructor(@InjectRepository(Image) private readonly images: Pick<Repository<Image>, 'find'>) {}

  /**
   * 400 IMAGE_NOT_FOUND names the first question whose image is not the owner's; an id that is not a UUID is
   * as unknown as one that names nothing. Postgres answers uuids in lower case, whatever case was sent.
   */
  async assertOwnImages(ownerId: string, questions: readonly { imageId: string | null }[]): Promise<void> {
    const wanted = [...new Set(questions.map((question) => question.imageId).filter(isUuid))]
    const owned = new Set<string>()
    if (wanted.length > 0) {
      const found = await this.images.find({ select: { id: true }, where: { ownerId, id: In(wanted) } })
      for (const image of found) owned.add(image.id)
    }
    for (const [index, { imageId }] of questions.entries()) {
      if (imageId !== null && !(isUuid(imageId) && owned.has(imageId.toLowerCase()))) fail(400, 'IMAGE_NOT_FOUND', index + 1)
    }
  }
}
