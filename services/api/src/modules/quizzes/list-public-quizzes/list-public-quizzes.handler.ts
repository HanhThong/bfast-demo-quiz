import { Injectable } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository, type SelectQueryBuilder } from 'typeorm'
import { TOPICS, type Topic } from '../domain/topics.js'
import { Question } from '../entities/question.entity.js'
import { Quiz } from '../entities/quiz.entity.js'
import type { PublicQuizPageDto } from './list-public-quizzes.dto.js'
import { parseListQuery } from './list-query.js'

@Injectable()
export class ListPublicQuizzesHandler {
  constructor(@InjectRepository(Quiz) private readonly quizzes: Repository<Quiz>) {}

  async handle(query: Record<string, unknown>): Promise<PublicQuizPageDto> {
    const { page, pageSize, topic } = parseListQuery(query)
    const wherePublic = (builder: SelectQueryBuilder<Quiz>, withTopic: boolean) => {
      builder.where('quiz.visibility = :visibility', { visibility: 'public' })
      if (withTopic && topic !== undefined) builder.andWhere('quiz.topic = :topic', { topic })
      return builder
    }
    const rows = await wherePublic(this.quizzes.createQueryBuilder('quiz'), true)
      .innerJoin('quiz.owner', 'owner')
      .select('quiz.id', 'id')
      .addSelect('quiz.title', 'title')
      .addSelect('quiz.description', 'description')
      .addSelect('quiz.timeLimitSeconds', 'timeLimitSeconds')
      .addSelect('quiz.topic', 'topic')
      .addSelect('owner.displayName', 'ownerName')
      .addSelect((count) => count.select('count(*)::int').from(Question, 'question').where('question.quizId = quiz.id'), 'questionCount')
      // The card's preview on the home screen: the image of the first question that has one.
      .addSelect(
        (first) =>
          first
            .select('question.imageId')
            .from(Question, 'question')
            .where('question.quizId = quiz.id AND question.imageId IS NOT NULL')
            .orderBy('question.position', 'ASC')
            .limit(1),
        'coverImageId',
      )
      .orderBy('quiz.createdAt', 'DESC')
      .addOrderBy('quiz.id')
      .offset((page - 1) * pageSize)
      .limit(pageSize)
      .getRawMany<{
        id: string
        title: string
        description: string
        timeLimitSeconds: number | null
        topic: Topic
        ownerName: string
        questionCount: number
        coverImageId: string | null
      }>()
    // Every public quiz by topic, whatever the filter: the counts beside the topics stay put while one is picked.
    const counted = await wherePublic(this.quizzes.createQueryBuilder('quiz'), false)
      .select('quiz.topic', 'topic')
      .addSelect('count(*)::int', 'count')
      .groupBy('quiz.topic')
      .getRawMany<{ topic: Topic; count: number }>()
    const counts = new Map(counted.map((row) => [row.topic, row.count]))
    const total = topic === undefined ? counted.reduce((sum, row) => sum + row.count, 0) : (counts.get(topic) ?? 0)
    return {
      items: rows.map((row) => ({
        id: row.id,
        title: row.title,
        description: row.description,
        questionCount: row.questionCount,
        timeLimitSeconds: row.timeLimitSeconds,
        topic: row.topic,
        ownerName: row.ownerName,
        coverImageId: row.coverImageId,
      })),
      total,
      page,
      pageSize,
      topics: TOPICS.map((each) => ({ topic: each, count: counts.get(each) ?? 0 })),
    }
  }
}
