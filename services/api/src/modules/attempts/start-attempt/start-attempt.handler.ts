import { Inject, Injectable } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { fail } from '../../../common/errors/api-error.js'
import { bodyObject } from '../../../common/http/body-fields.js'
import { isValidName } from '../../../common/validation/name.js'
import type { User } from '../../auth/session/session-user.js'
import { QuizAccess } from '../../quizzes/quiz-access.service.js'
import { Attempt } from '../entities/attempt.entity.js'
import type { AttemptDto } from './start-attempt.dto.js'

@Injectable()
export class StartAttemptHandler {
  constructor(
    @Inject(QuizAccess) private readonly quizAccess: QuizAccess,
    @InjectRepository(Attempt) private readonly attempts: Repository<Attempt>,
  ) {}

  /** A guest plays under the name they typed; a signed-in player under their account's name. */
  async handle(quizId: string, user: User | undefined, raw: unknown, now: Date): Promise<AttemptDto> {
    const body = bodyObject(raw)
    const quiz = await this.quizAccess.find(quizId)
    if (!quiz || !this.quizAccess.playerMayOpen(quiz, user?.id, body.joinToken)) return fail(404, 'QUIZ_NOT_FOUND')

    let name: string
    if (user) {
      name = user.displayName
    } else {
      const typed = body.name
      if (typed === undefined || typed === null || (typeof typed === 'string' && typed.trim() === '')) fail(400, 'NAME_REQUIRED')
      if (typeof typed !== 'string') return fail(400, 'VALIDATION')
      if (!isValidName(typed)) fail(400, 'INVALID_NAME')
      name = typed.trim()
    }

    const deadline = quiz.timeLimitSeconds === null ? null : new Date(now.getTime() + quiz.timeLimitSeconds * 1000)
    const attempt = await this.attempts.save({
      quizId: quiz.id,
      userId: user?.id ?? null,
      name,
      isGuest: !user,
      startedAt: now,
      deadline,
      total: quiz.questions.length,
    })
    return {
      attemptId: attempt.id,
      name,
      isGuest: !user,
      deadline: deadline?.toISOString() ?? null,
      quiz: this.quizAccess.playerView(quiz),
    }
  }
}
