import { Inject, Injectable, Logger } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { fail } from '../../../common/errors/api-error.js'
import { isObject } from '../../../common/http/body-fields.js'
import { clientKey, type FailureLimit } from '../../../common/limits/failure-limit.js'
import { signJoinToken } from '../domain/join-token.js'
import { normalizePin } from '../domain/pin.js'
import { Quiz } from '../entities/quiz.entity.js'
import type { JoinedQuizDto } from './join-by-pin.dto.js'
import { PIN_LIMIT } from './pin-limit.js'

/** `retryAfter` is in seconds. */
export type JoinAnswer = JoinedQuizDto | { locked: true; retryAfter: number }

@Injectable()
export class JoinByPinHandler {
  private readonly logger = new Logger(JoinByPinHandler.name)

  constructor(
    @InjectRepository(Quiz) private readonly quizzes: Repository<Quiz>,
    @Inject(PIN_LIMIT) private readonly pinLimit: FailureLimit,
  ) {}

  async handle(address: string, body: unknown): Promise<JoinAnswer> {
    const client = clientKey(address)
    const wait = this.pinLimit.begin(client)
    if (wait > 0) return { locked: true, retryAfter: wait }
    const pin = normalizePin(isObject(body) ? body.pin : undefined)
    const quiz = pin ? await this.quizzes.findOne({ select: { id: true }, where: { pin, visibility: 'private' } }) : null
    if (!pin || !quiz) {
      this.logger.log(`wrong PIN from ${client}`)
      return fail(404, 'PIN_INVALID')
    }
    this.pinLimit.succeeded(client)
    return { quizId: quiz.id, joinToken: signJoinToken(quiz.id, pin) }
  }
}
