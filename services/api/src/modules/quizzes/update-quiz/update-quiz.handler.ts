import { Inject, Injectable } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { DataSource, Repository } from 'typeorm'
import { fail } from '../../../common/errors/api-error.js'
import type { User } from '../../auth/session/session-user.js'
import { ImageOwnership } from '../../images/image-ownership.service.js'
import { validateQuizChanges } from '../domain/quiz-input.js'
import { assignPin, loadQuiz, writeQuestions } from '../domain/quiz-store.js'
import { toOwnerQuiz } from '../domain/quiz-views.js'
import type { OwnerQuizDto } from '../dto/quiz-views.dto.js'
import { requireOwner } from '../domain/require-owner.js'
import { Question } from '../entities/question.entity.js'
import { Quiz } from '../entities/quiz.entity.js'

@Injectable()
export class UpdateQuizHandler {
  constructor(
    @Inject(DataSource) private readonly dataSource: DataSource,
    @InjectRepository(Quiz) private readonly quizzes: Repository<Quiz>,
    @Inject(ImageOwnership) private readonly imageOwnership: ImageOwnership,
  ) {}

  async handle(user: User, id: string, body: unknown): Promise<OwnerQuizDto> {
    await requireOwner(this.quizzes, user, id)
    const changes = validateQuizChanges(body ?? {})
    if (changes.questions) await this.imageOwnership.assertOwnImages(user.id, changes.questions)
    await this.dataSource.transaction(async (tx) => {
      const before = await tx.findOne(Quiz, { select: { visibility: true, pin: true }, where: { id }, lock: { mode: 'pessimistic_write' } })
      if (!before) return fail(404, 'QUIZ_NOT_FOUND')

      await tx.update(Quiz, id, {
        ...(changes.title !== undefined && { title: changes.title }),
        ...(changes.description !== undefined && { description: changes.description }),
        ...(changes.visibility !== undefined && { visibility: changes.visibility }),
        ...(changes.timeLimitSeconds !== undefined && { timeLimitSeconds: changes.timeLimitSeconds }),
        ...(changes.topic !== undefined && { topic: changes.topic }),
        // Saving bumps updated_at even when only the questions changed.
        updatedAt: () => 'now()',
      })
      const visibility = changes.visibility ?? before.visibility
      if (visibility === 'public' && before.pin !== null) {
        await tx.update(Quiz, id, { pin: null })
      } else if (visibility === 'private' && before.pin === null) {
        await assignPin(tx, id)
      }
      if (changes.questions) {
        // Their options, and any answers that chose them, go with them (ON DELETE CASCADE).
        await tx.delete(Question, { quizId: id })
        await writeQuestions(tx, id, changes.questions)
      }
    })
    const saved = await loadQuiz(this.dataSource.manager, id)
    if (!saved) return fail(404, 'QUIZ_NOT_FOUND')
    return toOwnerQuiz(saved)
  }
}
