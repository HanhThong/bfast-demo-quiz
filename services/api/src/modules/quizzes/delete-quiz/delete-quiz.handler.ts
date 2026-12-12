import { Injectable } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import type { User } from '../../auth/session/session-user.js'
import { requireOwner } from '../domain/require-owner.js'
import { Quiz } from '../entities/quiz.entity.js'

@Injectable()
export class DeleteQuizHandler {
  constructor(@InjectRepository(Quiz) private readonly quizzes: Repository<Quiz>) {}

  /** Questions, options, attempts and their answers go with it (ON DELETE CASCADE). */
  async handle(user: User, id: string): Promise<void> {
    await requireOwner(this.quizzes, user, id)
    await this.quizzes.delete({ id })
  }
}
