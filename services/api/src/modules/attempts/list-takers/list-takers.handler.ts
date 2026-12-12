import { Inject, Injectable } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { IsNull, Not, Repository } from 'typeorm'
import { MAX_PAGE, wholeNumber, type PageQuery } from '../../../common/http/paging.js'
import type { User } from '../../auth/session/session-user.js'
import { QuizAccess } from '../../quizzes/quiz-access.service.js'
import { Attempt } from '../entities/attempt.entity.js'
import type { TakersPageDto } from './list-takers.dto.js'

export const DEFAULT_TAKERS_PAGE_SIZE = 50
export const MAX_TAKERS_PAGE_SIZE = 100

export function parsePageQuery(query: Record<string, unknown>): PageQuery {
  return {
    page: wholeNumber(query.page, 1, MAX_PAGE) ?? 1,
    pageSize: wholeNumber(query.pageSize, 1, MAX_TAKERS_PAGE_SIZE) ?? DEFAULT_TAKERS_PAGE_SIZE,
  }
}

@Injectable()
export class ListTakersHandler {
  constructor(
    @InjectRepository(Attempt) private readonly attempts: Repository<Attempt>,
    @Inject(QuizAccess) private readonly quizAccess: QuizAccess,
  ) {}

  async handle(user: User, quizId: string, query: Record<string, unknown>): Promise<TakersPageDto> {
    const { page, pageSize } = parsePageQuery(query)
    await this.quizAccess.assertOwner(user, quizId)
    const [attempts, total] = await this.attempts.findAndCount({
      select: { id: true, name: true, isGuest: true, score: true, total: true, startedAt: true, submittedAt: true },
      where: { quizId, submittedAt: Not(IsNull()) },
      order: { submittedAt: 'DESC', id: 'ASC' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    })
    const items = attempts.map((attempt) => {
      const submittedAt = attempt.submittedAt!
      return {
        attemptId: attempt.id,
        name: attempt.name,
        isGuest: attempt.isGuest,
        score: attempt.score!,
        total: attempt.total!,
        submittedAt: submittedAt.toISOString(),
        durationSeconds: Math.max(0, Math.round((submittedAt.getTime() - attempt.startedAt.getTime()) / 1000)),
      }
    })
    return { items, total, page, pageSize }
  }
}
