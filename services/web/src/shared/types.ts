// The shapes of docs/api.md that several features share. Change a shape there first.

export type User = { id: string; email: string; displayName: string }
export type Session = { token: string; user: User }

export type Visibility = 'public' | 'private'

/** In the order the home page offers them. A quiz that names none is `general`. */
export const TOPICS = ['general', 'math', 'science', 'geography', 'history', 'languages'] as const
export type Topic = (typeof TOPICS)[number]

/**
 * Safe by construction: only these keys exist, and the web renders them as React elements, never as
 * HTML (docs/api.md "Formatted questions and images").
 */
export type TextSize = 'small' | 'large' | 'xlarge'
export type Run = { text: string; bold?: true; italic?: true; underline?: true; size?: TextSize }
/** An empty `runs` is an empty line. */
export type Paragraph = { runs: Run[] }
export type RichText = { paragraphs: Paragraph[] }
