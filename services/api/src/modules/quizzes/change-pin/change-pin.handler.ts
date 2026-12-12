import { Inject, Injectable } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { DataSource, Repository } from 'typeorm'
import { fail } from '../../../common/errors/api-error.js'
import type { User } from '../../auth/session/session-user.js'
import { assignPin } from '../domain/quiz-store.js'
import { requireOwner } from '../domain/require-owner.js'
import { Quiz } from '../entities/quiz.entity.js'
import type { NewPinDto } from './change-pin.dto.js'

@Injectable()
export class ChangePinHandler {
  constructor(
    @Inject(DataSource) private readonly dataSource: DataSource,
    @InjectRepository(Quiz) private readonly quizzes: Repository<Quiz>,
  ) {}

  /** Writing the PIN bumps updated_at. */
  async handle(user: User, id: string): Promise<NewPinDto> {
    await requireOwner(this.quizzes, user, id)
    const pin = await this.dataSource.transaction(async (tx) => {
      const quiz = await tx.findOne(Quiz, { select: { visibility: true, pin: true }, where: { id }, lock: { mode: 'pessimistic_write' } })
      if (!quiz) return fail(404, 'QUIZ_NOT_FOUND')
      if (quiz.visibility !== 'private') return fail(409, 'QUIZ_NOT_PRIVATE')
      return assignPin(tx, id, quiz.pin)
    })
    return { pin }
  }
}
