// The path only, never the query string a client may fill with a token. /health is left out: compose polls it every two seconds.
import { Logger } from '@nestjs/common'
import type { NextFunction, Request, RequestHandler, Response } from 'express'

const logger = new Logger('HTTP')

export const requestLogger: RequestHandler = (request: Request, response: Response, next: NextFunction) => {
  if (request.path === '/health') return next()
  const started = performance.now()
  response.on('finish', () => {
    const ms = Math.round(performance.now() - started)
    logger.log(`${request.method} ${request.path} ${response.statusCode} ${ms}ms`)
  })
  next()
}
