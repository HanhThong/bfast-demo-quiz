// An unknown formatting key or value in a question's content is 400 VALIDATION, never quietly dropped.
import { Injectable, type PipeTransform } from '@nestjs/common'
import { fail } from '../../../common/errors/api-error.js'
import { hasValidQuestionShapes } from './rich-text.js'

@Injectable()
export class QuizBodyShapePipe implements PipeTransform<unknown, unknown> {
  transform(body: unknown): unknown {
    return hasValidQuestionShapes(body) ? body : fail(400, 'VALIDATION')
  }
}
