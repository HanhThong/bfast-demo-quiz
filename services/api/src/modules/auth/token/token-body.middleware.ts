// Reads POST /auth/token in place of the JSON body parser, since OAuth2 sends a token request form-encoded:
// AuthModule applies it to that route only. An error here has to answer in the `{ code }` shape itself: a
// middleware runs before Nest's exception filters can see it.
import express, { type NextFunction, type Request, type RequestHandler, type Response } from 'express'

export const isTokenRequest = (request: Request): boolean => request.method === 'POST' && request.path === '/auth/token'

const readForm = express.urlencoded({ extended: false, type: () => true, limit: 16 * 1024, parameterLimit: 20 })

export const tokenBody: RequestHandler = (request: Request, response: Response, next: NextFunction) => {
  // Exactly the request jsonBody leaves alone, however loosely Nest matches the route.
  if (!isTokenRequest(request)) return next()
  if (!request.is('application/x-www-form-urlencoded')) return void response.status(400).json({ code: 'VALIDATION' })
  readForm(request, response, (error?: unknown) => {
    if (error === undefined) return next()
    response.status(400).json({ code: 'VALIDATION' })
  })
}
