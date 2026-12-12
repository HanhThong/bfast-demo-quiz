import { Inject, Injectable } from '@nestjs/common'
import { DataSource } from 'typeorm'
import type { User } from '../../auth/session/session-user.js'
import { ImageOwnership } from '../../images/image-ownership.service.js'
import { validateNewQuiz } from '../domain/quiz-input.js'
import { assignPin, loadQuiz, writeQuestions } from '../domain/quiz-store.js'
import { toOwnerQuiz } from '../domain/quiz-views.js'
import type { OwnerQuizDto } from '../dto/quiz-views.dto.js'
import { Quiz } from '../entities/quiz.entity.js'

@Injectable()
export class CreateQuizHandler {
  constructor(
    @Inject(DataSource) private readonly dataSource: DataSource,
    @Inject(ImageOwnership) private readonly imageOwnership: ImageOwnership,
  ) {}

  async handle(user: User, body: unknown): Promise<OwnerQuizDto> {
    const quiz = validateNewQuiz(body)
    await this.imageOwnership.assertOwnImages(user.id, quiz.questions)
    const id = await this.dataSource.transaction(async (tx) => {
      const { id: quizId } = await tx.save(Quiz, {
        ownerId: user.id,
        title: quiz.title,
        description: quiz.description,
        visibility: quiz.visibility,
        timeLimitSeconds: quiz.timeLimitSeconds,
        topic: quiz.topic,
      })
      await writeQuestions(tx, quizId, quiz.questions)
      if (quiz.visibility === 'private') await assignPin(tx, quizId)
      return quizId
    })
    const saved = await loadQuiz(this.dataSource.manager, id)
    return toOwnerQuiz(saved!)
  }
}
