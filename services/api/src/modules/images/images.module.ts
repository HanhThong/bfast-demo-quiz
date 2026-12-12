import { Module, RequestMethod, type MiddlewareConsumer, type NestModule } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { Image } from './entities/image.entity.js'
import { GetImageController } from './get-image/get-image.controller.js'
import { GetImageHandler } from './get-image/get-image.handler.js'
import { ImageOwnership } from './image-ownership.service.js'
import { imageBody } from './upload-image/image-body.middleware.js'
import { UploadImageController } from './upload-image/upload-image.controller.js'
import { UploadImageHandler } from './upload-image/upload-image.handler.js'

@Module({
  imports: [TypeOrmModule.forFeature([Image])],
  controllers: [UploadImageController, GetImageController],
  providers: [UploadImageHandler, GetImageHandler, ImageOwnership],
  exports: [ImageOwnership],
})
export class ImagesModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(imageBody).forRoutes({ path: 'images', method: RequestMethod.POST })
  }
}
