import { Catch, HttpException, Logger, NotFoundException, type ArgumentsHost, type ExceptionFilter } from '@nestjs/common'
import type { Response } from 'express'
import { ApiError } from './api-error.js'

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger('ApiExceptionFilter')

  catch(error: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>()
    if (error instanceof ApiError) {
      response.status(error.status).json(error.body())
    } else if (error instanceof NotFoundException) {
      // Nest's own 404: no route matches the path and method.
      response.status(404).json({ code: 'NOT_FOUND' })
    } else if (error instanceof HttpException && error.getStatus() < 500) {
      response.status(400).json({ code: 'VALIDATION' })
    } else {
      this.logger.error(error instanceof Error ? (error.stack ?? error.message) : String(error))
      response.status(500).json({ code: 'INTERNAL' })
    }
  }
}
