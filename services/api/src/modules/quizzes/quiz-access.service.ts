import { Inject, Injectable } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { DataSource, type EntityManager, type Repository } from 'typeorm'
import type { User } from '../auth/session/session-user.js'
import { loadQuiz } from './domain/quiz-store.js'
import { canOpen, toPlayQuiz } from './domain/quiz-views.js'
import type { FullQuiz } from './domain/quiz.types.js'
import type { PlayQuizDto } from './dto/quiz-views.dto.js'
import { requireOwner } from './domain/require-owner.js'
import { Quiz } from './entities/quiz.entity.js'

/** What another module may do with a quiz: QuizzesModule's export, and the only way into it from outside. */
@Injectable()
export class QuizAccess {
  constructor(
    @Inject(DataSource) private readonly dataSource: DataSource,
    @InjectRepository(Quiz) private readonly quizzes: Repository<Quiz>,
  ) {}

  /** With its questions and options in order. `manager` is the caller's transaction, when it reads inside one. */
  find(quizId: string, manager: EntityManager = this.dataSource.manager): Promise<FullQuiz | undefined> {
    return loadQuiz(manager, quizId)
  }

  /** Public, the caller's own, or opened by a join token for its current PIN; to anyone else it does not exist. */
  playerMayOpen(quiz: FullQuiz, userId: string | undefined, joinToken: unknown): boolean {
    return canOpen(quiz, userId, joinToken)
  }

  /** The quiz as a player sees it: no correct flags. */
  playerView(quiz: FullQuiz): PlayQuizDto {
    return toPlayQuiz(quiz)
  }

  /** 404 QUIZ_NOT_FOUND, or 403 NOT_OWNER. */
  assertOwner(user: User, quizId: string): Promise<void> {
    return requireOwner(this.quizzes, user, quizId)
  }
}
