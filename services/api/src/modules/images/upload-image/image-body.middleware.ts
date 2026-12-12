// Reads POST /images itself, in place of the JSON body parser: ImagesModule applies it to that route only. An
// error here has to answer in the `{ code }` shape itself: a middleware runs before Nest's exception filters
// can see it.
import express, { type NextFunction, type Request, type RequestHandler, type Response } from 'express'
import { verifySession } from '../../auth/session/session-token.js'

/** One byte more is 413 IMAGE_TOO_LARGE. */
export const MAX_IMAGE_BYTES = 2 * 1024 * 1024

export const isImageUpload = (request: Request): boolean => request.method === 'POST' && request.path === '/images'

const readImage = express.raw({ type: () => true, limit: MAX_IMAGE_BYTES })

const statusOf = (error: unknown): number => (error as { status?: number }).status ?? 400

// Only the signature: whether the user still exists is the route guard's to say, once the body is read.
const signedIn = (request: Request): boolean => {
  const match = /^Bearer\s+(\S+)$/i.exec(request.headers.authorization?.trim() ?? '')
  return match !== null && verifySession(match[1]!) !== undefined
}

/**
 * Reads the body whatever the Content-Type says: a type we do not accept is IMAGE_INVALID from the handler.
 * Too large, and then no session, are answered before any of the body is read, so nobody makes the API hold
 * 2 MB for them.
 */
export const imageBody: RequestHandler = (request: Request, response: Response, next: NextFunction) => {
  // Exactly the request jsonBody leaves alone, however loosely Nest matches the route ("/images/").
  if (!isImageUpload(request)) return next()
  if (Number(request.headers['content-length']) > MAX_IMAGE_BYTES) return void response.status(413).json({ code: 'IMAGE_TOO_LARGE' })
  if (!signedIn(request)) return void response.status(401).json({ code: 'UNAUTHENTICATED' })
  readImage(request, response, (error?: unknown) => {
    if (error === undefined) return next()
    if (statusOf(error) === 413) return void response.status(413).json({ code: 'IMAGE_TOO_LARGE' })
    response.status(400).json({ code: 'IMAGE_INVALID' })
  })
}
