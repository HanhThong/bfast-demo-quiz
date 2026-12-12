import { Inject, Injectable } from '@nestjs/common'
import { DataSource } from 'typeorm'
import { fail } from '../../../common/errors/api-error.js'
import type { User } from '../../auth/session/session-user.js'
import { loadQuiz } from '../domain/quiz-store.js'
import { canOpen, toOwnerQuiz, toQuizPreview } from '../domain/quiz-views.js'
import type { OwnerQuizDto, QuizPreviewDto } from '../dto/quiz-views.dto.js'

@Injectable()
export class GetQuizHandler {
  constructor(@Inject(DataSource) private readonly dataSource: DataSource) {}

  async handle(id: string, user: User | undefined, joinToken: unknown): Promise<OwnerQuizDto | QuizPreviewDto> {
    const quiz = await loadQuiz(this.dataSource.manager, id)
    if (!quiz || !canOpen(quiz, user?.id, joinToken)) return fail(404, 'QUIZ_NOT_FOUND')
    return quiz.ownerId === user?.id ? toOwnerQuiz(quiz) : toQuizPreview(quiz)
  }
}
