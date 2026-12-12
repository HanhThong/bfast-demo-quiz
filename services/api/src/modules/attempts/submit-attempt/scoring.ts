/** All or nothing: no partial credit for a question with several correct options. */
export function isAnswerCorrect(chosen: readonly string[], correct: readonly string[]): boolean {
  const picked = new Set(chosen)
  return picked.size > 0 && picked.size === correct.length && correct.every((id) => picked.has(id))
}

/** Never the correct options: a player who saw them could start another attempt and score full marks. */
export type ScoredQuestion = { questionId: string; correct: boolean; chosenOptionIds: string[] }

export function scoreAttempt(
  questions: readonly { id: string; correctOptionIds: string[] }[],
  answers: ReadonlyMap<string, string[]>,
): { score: number; total: number; questions: ScoredQuestion[] } {
  const scored = questions.map((question) => {
    const chosen = answers.get(question.id) ?? []
    return {
      questionId: question.id,
      correct: isAnswerCorrect(chosen, question.correctOptionIds),
      chosenOptionIds: chosen,
    }
  })
  return { score: scored.filter((q) => q.correct).length, total: questions.length, questions: scored }
}
