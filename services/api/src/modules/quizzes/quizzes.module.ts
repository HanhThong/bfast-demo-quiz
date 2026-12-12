import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { ImagesModule } from '../images/images.module.js'
import { ChangePinController } from './change-pin/change-pin.controller.js'
import { ChangePinHandler } from './change-pin/change-pin.handler.js'
import { CreateQuizController } from './create-quiz/create-quiz.controller.js'
import { CreateQuizHandler } from './create-quiz/create-quiz.handler.js'
import { DeleteQuizController } from './delete-quiz/delete-quiz.controller.js'
import { DeleteQuizHandler } from './delete-quiz/delete-quiz.handler.js'
import { Quiz } from './entities/quiz.entity.js'
import { GetQuizController } from './get-quiz/get-quiz.controller.js'
import { GetQuizHandler } from './get-quiz/get-quiz.handler.js'
import { JoinByPinController } from './join-by-pin/join-by-pin.controller.js'
import { JoinByPinHandler } from './join-by-pin/join-by-pin.handler.js'
import { pinLimit } from './join-by-pin/pin-limit.js'
import { ListMyQuizzesController } from './list-my-quizzes/list-my-quizzes.controller.js'
import { ListMyQuizzesHandler } from './list-my-quizzes/list-my-quizzes.handler.js'
import { ListPublicQuizzesController } from './list-public-quizzes/list-public-quizzes.controller.js'
import { ListPublicQuizzesHandler } from './list-public-quizzes/list-public-quizzes.handler.js'
import { QuizAccess } from './quiz-access.service.js'
import { UpdateQuizController } from './update-quiz/update-quiz.controller.js'
import { UpdateQuizHandler } from './update-quiz/update-quiz.handler.js'

@Module({
  imports: [TypeOrmModule.forFeature([Quiz]), ImagesModule],
  // Order matters: GET `mine` has to be registered before GET `:id`, or `:id` would take it.
  controllers: [
    ListPublicQuizzesController,
    ListMyQuizzesController,
    CreateQuizController,
    JoinByPinController,
    GetQuizController,
    UpdateQuizController,
    DeleteQuizController,
    ChangePinController,
  ],
  providers: [
    ListPublicQuizzesHandler,
    ListMyQuizzesHandler,
    CreateQuizHandler,
    JoinByPinHandler,
    GetQuizHandler,
    UpdateQuizHandler,
    DeleteQuizHandler,
    ChangePinHandler,
    QuizAccess,
    pinLimit,
  ],
  exports: [QuizAccess],
})
export class QuizzesModule {}
