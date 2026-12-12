// Replaces Nest's body parser, whose defaults are not the API's rules. An error here has to answer in the
// `{ code }` shape itself: Nest's exception filters never see a middleware registered with app.use.
import express, { type NextFunction, type Request, type RequestHandler, type Response } from 'express'

/** One byte more is 400 VALIDATION. */
export const MAX_JSON_BYTES = 1024 * 1024

const hasBody = (request: Request): boolean =>
  request.headers['transfer-encoding'] !== undefined || Number(request.headers['content-length'] ?? 0) > 0

const readText = express.text({ type: () => true, limit: MAX_JSON_BYTES })

/**
 * An empty body is no body: PUT /quizzes/:id/pin is often sent with one. `readsOwnBody` names the requests whose
 * body a module's own middleware reads (an upload): this one runs first, so it has to leave them alone.
 */
export function jsonBody(readsOwnBody: (request: Request) => boolean): RequestHandler {
  return (request: Request, response: Response, next: NextFunction) => {
    if (readsOwnBody(request) || !hasBody(request)) return next()
    if (!request.is('application/json')) return void response.status(400).json({ code: 'VALIDATION' })
    readText(request, response, (error?: unknown) => {
      if (error !== undefined) return void response.status(400).json({ code: 'VALIDATION' })
      const text = typeof request.body === 'string' ? request.body.trim() : ''
      if (text === '') {
        request.body = undefined
        return next()
      }
      try {
        request.body = JSON.parse(text) as unknown
      } catch {
        return void response.status(400).json({ code: 'VALIDATION' })
      }
      next()
    })
  }
}
