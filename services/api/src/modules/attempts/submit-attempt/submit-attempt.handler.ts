import { Inject, Injectable } from '@nestjs/common'
import { DataSource } from 'typeorm'
import { ApiError, fail } from '../../../common/errors/api-error.js'
import { isUuid } from '../../../database/postgres.js'
import { QuizAccess } from '../../quizzes/quiz-access.service.js'
import { AttemptAnswer } from '../entities/attempt-answer.entity.js'
import { Attempt } from '../entities/attempt.entity.js'
import { GRACE_MS, parseAnswers } from './parse-answers.js'
import { scoreAttempt } from './scoring.js'
import type { ResultDto } from './submit-attempt.dto.js'

@Injectable()
export class SubmitAttemptHandler {
  constructor(
    @Inject(DataSource) private readonly dataSource: DataSource,
    @Inject(QuizAccess) private readonly quizAccess: QuizAccess,
  ) {}

  async handle(attemptId: string, body: unknown, now: Date): Promise<ResultDto> {
    const answers = parseAnswers(body)
    if (!isUuid(attemptId)) return fail(404, 'ATTEMPT_NOT_FOUND')

    // TIME_UP is thrown after the transaction commits: thrown inside, it would roll back the write that closes a late attempt.
    let late: ApiError | undefined
    const result = await this.dataSource.transaction(async (tx) => {
      const attempt = await tx.findOne(Attempt, { where: { id: attemptId }, lock: { mode: 'pessimistic_write' } })
      if (!attempt) return fail(404, 'ATTEMPT_NOT_FOUND')
      if (attempt.submittedAt) return fail(409, 'ALREADY_SUBMITTED')

      if (attempt.deadline && now.getTime() > attempt.deadline.getTime() + GRACE_MS) {
        await tx.update(Attempt, attemptId, { submittedAt: now, score: 0, timedOut: true })
        late = new ApiError(409, 'TIME_UP')
        return undefined
      }

      // On this transaction's connection: reading through the pool would hold a second connection per submit.
      const quiz = await this.quizAccess.find(attempt.quizId, tx)
      if (!quiz) return fail(404, 'ATTEMPT_NOT_FOUND')
      const chosen = new Map<string, string[]>()
      for (const answer of answers) {
        const question = quiz.questions.find((q) => q.id === answer.questionId)
        if (!question) return fail(400, 'VALIDATION')
        const known = new Set(question.options.map((option) => option.id))
        if (!answer.optionIds.every((id) => known.has(id))) return fail(400, 'VALIDATION')
        chosen.set(question.id, [...new Set([...(chosen.get(question.id) ?? []), ...answer.optionIds])])
      }

      const scored = scoreAttempt(
        quiz.questions.map((question) => ({
          id: question.id,
          correctOptionIds: question.options.filter((option) => option.correct).map((option) => option.id),
        })),
        chosen,
      )
      const chosenRows = [...chosen].flatMap(([questionId, optionIds]) => optionIds.map((optionId) => ({ attemptId, questionId, optionId })))
      if (chosenRows.length > 0) await tx.insert(AttemptAnswer, chosenRows)
      const timedOut = attempt.deadline !== null && now.getTime() > attempt.deadline.getTime()
      await tx.update(Attempt, attemptId, { submittedAt: now, score: scored.score, total: scored.total, timedOut })
      return { attemptId, name: attempt.name, score: scored.score, total: scored.total, timedOut, questions: scored.questions }
    })
    if (late) throw late
    // Undefined only on the late path, which threw above.
    return result!
  }
}
