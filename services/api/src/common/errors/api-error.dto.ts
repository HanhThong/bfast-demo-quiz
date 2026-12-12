import { ApiProperty, ApiPropertyOptional, ApiResponse, ApiSchema, type ApiResponseOptions } from '@nestjs/swagger'

@ApiSchema({ name: 'ApiError', description: 'Every error the API sends.' })
export class ApiErrorDto {
  @ApiProperty({ type: String, description: 'What went wrong; the web translates `errors.<code>`.', example: 'QUIZ_NOT_FOUND' })
  code!: string

  @ApiPropertyOptional({ type: 'integer', minimum: 1, description: 'The 1-based question number, on the per-question validation errors.' })
  question?: number
}

/** `description` names the codes this status answers on the route. */
export const ApiErrorResponse = (status: number, description: string, options: Pick<ApiResponseOptions, 'headers'> = {}) =>
  ApiResponse({ status, description, type: ApiErrorDto, ...options })

export const RETRY_AFTER_HEADER = {
  'Retry-After': { description: 'Seconds until the lock lifts.', schema: { type: 'integer', minimum: 1 } },
}

export const NGINX_RATE_LIMIT =
  "`TOO_MANY_REQUESTS`, with no `Retry-After`: nginx's own answer past its per-client rate limit, before the API sees the request."
