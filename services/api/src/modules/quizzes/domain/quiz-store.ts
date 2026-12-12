import type { EntityManager } from 'typeorm'
import { isUniqueViolation, isUuid } from '../../../database/postgres.js'
import { Question } from '../entities/question.entity.js'
import { Quiz } from '../entities/quiz.entity.js'
import { generatePin } from './pin.js'
import type { FullQuiz, QuizFields } from './quiz.types.js'

export async function loadQuiz(manager: EntityManager, id: string): Promise<FullQuiz | undefined> {
  if (!isUuid(id)) return undefined
  const quiz = await manager.findOne(Quiz, {
    where: { id },
    relations: { questions: { options: true } },
    order: { questions: { position: 'ASC', options: { position: 'ASC' } } },
  })
  if (!quiz) return undefined
  return {
    id: quiz.id,
    ownerId: quiz.ownerId,
    title: quiz.title,
    description: quiz.description,
    visibility: quiz.visibility,
    pin: quiz.pin,
    timeLimitSeconds: quiz.timeLimitSeconds,
    topic: quiz.topic,
    questions: (quiz.questions ?? []).map((question) => ({
      id: question.id,
      text: question.text,
      content: question.content,
      imageId: question.imageId,
      options: (question.options ?? []).map((option) => ({ id: option.id, text: option.text, correct: option.correct })),
    })),
  }
}

export async function writeQuestions(manager: EntityManager, quizId: string, questions: QuizFields['questions']): Promise<void> {
  if (questions.length === 0) return
  await manager.save(
    Question,
    questions.map((question, position) => ({
      quizId,
      position,
      text: question.text,
      content: question.content,
      imageId: question.imageId,
      options: question.options.map((option, optionPosition) => ({
        position: optionPosition,
        text: option.text,
        correct: option.correct,
      })),
    })),
  )
}

/**
 * A collision with another quiz's PIN hits the unique index and is retried; the nested transaction is a
 * savepoint, so the surrounding one stays usable.
 */
export async function assignPin(manager: EntityManager, quizId: string, previous?: string | null): Promise<string> {
  for (let attempt = 0; attempt < 50; attempt++) {
    const pin = generatePin()
    if (pin === previous) continue
    try {
      await manager.transaction((savepoint) => savepoint.update(Quiz, quizId, { pin }))
      return pin
    } catch (error) {
      if (!isUniqueViolation(error, 'quizzes_pin_key')) throw error
    }
  }
  throw new Error('could not find a free PIN')
}
