import { fail } from '../../../common/errors/api-error.js'
import { isObject } from '../../../common/http/body-fields.js'

/** How long after the deadline a submission is still scored (as timed out): time for it to reach the API. */
export const GRACE_MS = 5_000

/** Shape only: whether each question and option belongs to the quiz is the handler's check. */
export function parseAnswers(body: unknown): { questionId: string; optionIds: string[] }[] {
  if (!isObject(body) || !Array.isArray(body.answers)) return fail(400, 'VALIDATION')
  return body.answers.map((answer) => {
    if (
      !isObject(answer) ||
      typeof answer.questionId !== 'string' ||
      !Array.isArray(answer.optionIds) ||
      !answer.optionIds.every((id) => typeof id === 'string')
    ) {
      return fail(400, 'VALIDATION')
    }
    return { questionId: answer.questionId, optionIds: answer.optionIds as string[] }
  })
}
