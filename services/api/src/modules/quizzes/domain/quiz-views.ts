import { joinTokenAllows } from './join-token.js'
import type { OwnerQuizDto, PlayQuizDto, QuizPreviewDto } from '../dto/quiz-views.dto.js'
import type { FullQuiz } from './quiz.types.js'

/** To anyone else a private quiz does not exist. */
export const canOpen = (quiz: FullQuiz, userId: string | undefined, joinToken: unknown): boolean =>
  quiz.visibility === 'public' || quiz.ownerId === userId || joinTokenAllows(joinToken, quiz.id, quiz.pin)

const isMultiple = (question: FullQuiz['questions'][number]): boolean => question.options.filter((option) => option.correct).length > 1

/**
 * What a quiz shows before an attempt starts. The questions come only with the attempt, so a time limit
 * covers reading them too.
 */
export function toQuizPreview(quiz: FullQuiz): QuizPreviewDto {
  return {
    id: quiz.id,
    title: quiz.title,
    description: quiz.description,
    timeLimitSeconds: quiz.timeLimitSeconds,
    topic: quiz.topic,
    questionCount: quiz.questions.length,
    multipleCount: quiz.questions.filter(isMultiple).length,
    coverImageId: quiz.questions.find((question) => question.imageId !== null)?.imageId ?? null,
  }
}

/** No correct flags, only whether a question takes several answers. */
export function toPlayQuiz(quiz: FullQuiz): PlayQuizDto {
  return {
    id: quiz.id,
    title: quiz.title,
    description: quiz.description,
    timeLimitSeconds: quiz.timeLimitSeconds,
    topic: quiz.topic,
    questions: quiz.questions.map((question) => ({
      id: question.id,
      text: question.text,
      content: question.content,
      imageId: question.imageId,
      multiple: isMultiple(question),
      options: question.options.map((option) => ({ id: option.id, text: option.text })),
    })),
  }
}

export function toOwnerQuiz(quiz: FullQuiz): OwnerQuizDto {
  return {
    ...toQuizPreview(quiz),
    visibility: quiz.visibility,
    pin: quiz.pin,
    questions: quiz.questions.map((question) => ({
      id: question.id,
      text: question.text,
      content: question.content,
      imageId: question.imageId,
      multiple: isMultiple(question),
      options: question.options.map((option) => ({ id: option.id, text: option.text, correct: option.correct })),
    })),
  }
}
