import { Injectable } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { Attempt } from '../../attempts/entities/attempt.entity.js'
import type { User } from '../../auth/session/session-user.js'
import type { Topic } from '../domain/topics.js'
import { Question } from '../entities/question.entity.js'
import { Quiz, type Visibility } from '../entities/quiz.entity.js'
import type { MyQuizDto } from './list-my-quizzes.dto.js'

@Injectable()
export class ListMyQuizzesHandler {
  constructor(@InjectRepository(Quiz) private readonly quizzes: Repository<Quiz>) {}

  async handle(user: User): Promise<MyQuizDto[]> {
    const rows = await this.quizzes
      .createQueryBuilder('quiz')
      .select('quiz.id', 'id')
      .addSelect('quiz.title', 'title')
      .addSelect('quiz.visibility', 'visibility')
      .addSelect('quiz.pin', 'pin')
      .addSelect('quiz.timeLimitSeconds', 'timeLimitSeconds')
      .addSelect('quiz.topic', 'topic')
      .addSelect('quiz.updatedAt', 'updatedAt')
      .addSelect((count) => count.select('count(*)::int').from(Question, 'question').where('question.quizId = quiz.id'), 'questionCount')
      // Attempt is read straight from its entity: AttemptsModule imports QuizzesModule, so a provider of its
      // would be an import cycle, and the count belongs in this one query.
      .addSelect(
        (count) =>
          count.select('count(*)::int').from(Attempt, 'attempt').where('attempt.quizId = quiz.id AND attempt.submittedAt IS NOT NULL'),
        'submittedCount',
      )
      .where('quiz.ownerId = :ownerId', { ownerId: user.id })
      .orderBy('quiz.createdAt', 'DESC')
      .addOrderBy('quiz.id')
      .getRawMany<{
        id: string
        title: string
        visibility: Visibility
        pin: string | null
        timeLimitSeconds: number | null
        topic: Topic
        updatedAt: Date
        questionCount: number
        submittedCount: number
      }>()
    return rows.map((row) => ({
      id: row.id,
      title: row.title,
      visibility: row.visibility,
      pin: row.pin,
      questionCount: row.questionCount,
      timeLimitSeconds: row.timeLimitSeconds,
      topic: row.topic,
      submittedCount: row.submittedCount,
      updatedAt: row.updatedAt.toISOString(),
    }))
  }
}
