import { describe, expect, it } from 'vitest'
import { toOwnerQuiz, toPlayQuiz, toQuizPreview } from './quiz-views.js'
import { type FullQuiz } from './quiz.types.js'
import { fromPlainText } from './rich-text.js'

const quiz: FullQuiz = {
  id: 'quiz',
  ownerId: 'owner',
  title: 'Maths',
  description: '',
  visibility: 'private',
  pin: '012345',
  timeLimitSeconds: 30,
  topic: 'math',
  questions: [
    { id: 'q1', text: '1 + 1?', content: fromPlainText('1 + 1?'), imageId: null, options: [{ id: 'a', text: '2', correct: true }, { id: 'b', text: '3', correct: false }] },
    { id: 'q2', text: 'Equal to 0.5?', content: fromPlainText('Equal to 0.5?'), imageId: 'image', options: [{ id: 'c', text: '1/2', correct: true }, { id: 'd', text: '2/4', correct: true }] },
  ],
}

describe('toPlayQuiz', () => {
  it('shows a player no correct flags, no visibility and no PIN', () => {
    const play = toPlayQuiz(quiz)
    expect(JSON.stringify(play)).not.toContain('correct')
    expect(play).not.toHaveProperty('pin')
    expect(play).not.toHaveProperty('visibility')
    expect(play.questions[0]!.options).toEqual([{ id: 'a', text: '2' }, { id: 'b', text: '3' }])
  })

  it('marks a question with several correct options as multiple', () => {
    expect(toPlayQuiz(quiz).questions.map((q) => q.multiple)).toEqual([false, true])
  })

  it('carries each question\'s text, content and image', () => {
    for (const view of [toPlayQuiz(quiz), toOwnerQuiz(quiz)]) {
      expect(view.questions.map(({ text, content, imageId }) => ({ text, content, imageId }))).toEqual([
        { text: '1 + 1?', content: { paragraphs: [{ runs: [{ text: '1 + 1?' }] }] }, imageId: null },
        { text: 'Equal to 0.5?', content: { paragraphs: [{ runs: [{ text: 'Equal to 0.5?' }] }] }, imageId: 'image' },
      ])
    }
  })
})

describe('toQuizPreview', () => {
  it('carries no questions, only what the start screen counts', () => {
    const preview = toQuizPreview(quiz)
    expect(preview).not.toHaveProperty('questions')
    expect(preview).not.toHaveProperty('pin')
    expect(preview).toMatchObject({ questionCount: 2, multipleCount: 1, coverImageId: 'image', timeLimitSeconds: 30 })
  })
})

describe('toOwnerQuiz', () => {
  it('shows the owner the PIN, the visibility and the correct flags', () => {
    const owner = toOwnerQuiz(quiz)
    expect(owner.pin).toBe('012345')
    expect(owner.visibility).toBe('private')
    expect(owner.questions[1]!.options.every((o) => o.correct)).toBe(true)
    expect(owner.questions[1]!.multiple).toBe(true)
  })
})
