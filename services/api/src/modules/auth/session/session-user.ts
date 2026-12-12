import type { Request } from 'express'

export type User = { id: string; email: string; displayName: string }

export type SessionRequest = Request & { user?: User }
