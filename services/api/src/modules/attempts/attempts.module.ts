import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { QuizzesModule } from '../quizzes/quizzes.module.js'
import { Attempt } from './entities/attempt.entity.js'
import { ListTakersController } from './list-takers/list-takers.controller.js'
import { ListTakersHandler } from './list-takers/list-takers.handler.js'
import { StartAttemptController } from './start-attempt/start-attempt.controller.js'
import { StartAttemptHandler } from './start-attempt/start-attempt.handler.js'
import { SubmitAttemptController } from './submit-attempt/submit-attempt.controller.js'
import { SubmitAttemptHandler } from './submit-attempt/submit-attempt.handler.js'

@Module({
  imports: [TypeOrmModule.forFeature([Attempt]), QuizzesModule],
  controllers: [StartAttemptController, ListTakersController, SubmitAttemptController],
  providers: [StartAttemptHandler, ListTakersHandler, SubmitAttemptHandler],
})
export class AttemptsModule {}
