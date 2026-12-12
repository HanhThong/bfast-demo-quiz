// A fixed list, so the home page can group quizzes by it and the web can name each one in the reader's language.
export const TOPICS = ['general', 'math', 'science', 'geography', 'history', 'languages'] as const
export type Topic = (typeof TOPICS)[number]

export const DEFAULT_TOPIC: Topic = 'general'

export const isTopic = (value: unknown): value is Topic => typeof value === 'string' && (TOPICS as readonly string[]).includes(value)
