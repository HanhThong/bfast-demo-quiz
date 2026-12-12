import type { Repository } from 'typeorm'
import { fail } from '../../../common/errors/api-error.js'
import { isUuid } from '../../../database/postgres.js'
import type { User } from '../../auth/session/session-user.js'
import type { Quiz } from '../entities/quiz.entity.js'

export async function requireOwner(quizzes: Pick<Repository<Quiz>, 'findOne'>, user: User, quizId: string): Promise<void> {
  const quiz = isUuid(quizId) ? await quizzes.findOne({ select: { ownerId: true }, where: { id: quizId } }) : null
  if (!quiz) fail(404, 'QUIZ_NOT_FOUND')
  if (quiz.ownerId !== user.id) fail(403, 'NOT_OWNER')
}
