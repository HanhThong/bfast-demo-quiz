import type { CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'

import { useAppDispatch, useAppSelector } from '@/app/hooks.ts'
import { screensReset } from '@/app/screens.ts'
import { QuestionImage } from '@/shared/rich-text/question-image.tsx'
import { contentOf } from '@/shared/rich-text/rich-text-model.ts'
import { RichText } from '@/shared/rich-text/rich-text.tsx'
import { CheckIcon, ClockIcon, CrossIcon } from '@/shared/ui/icons.tsx'
import { selectResult } from './result-slice.ts'
import './result.css'

/** AC-3.1.4 */
export function ResultScreen() {
  const { t } = useTranslation()
  const dispatch = useAppDispatch()
  const { result, quiz, timedOut } = useAppSelector(selectResult)

  if (result === null || quiz === null) {
    return (
      <section className="card">
        <button className="button primary" type="button" onClick={() => dispatch(screensReset())}>
          {t('result.home')}
        </button>
      </section>
    )
  }

  const textsOf = (questionId: string, optionIds: string[]) => {
    const options = quiz.questions.find((question) => question.id === questionId)?.options ?? []
    const texts = optionIds.map((id) => options.find((option) => option.id === id)?.text).filter((text): text is string => text !== undefined)
    return texts.length === 0 ? t('result.noAnswer') : texts.join(', ')
  }

  const right = result.questions.filter((each) => each.correct).length
  const percent = result.total === 0 ? 0 : Math.round((result.score / result.total) * 100)
  const verdict = percent === 100 ? t('result.perfect') : percent >= 50 ? t('result.good') : t('result.keepGoing')

  return (
    <div className="stack result-page">
      <section className="card result-head" aria-labelledby="result-title">
        <div className="score-ring" style={{ '--score': percent } as CSSProperties}>
          <p className="score" data-testid="score">
            {t('result.score', { score: result.score, total: result.total })}
          </p>
          <span className="score-percent" aria-hidden="true">
            {percent}%
          </span>
        </div>
        <div className="result-summary">
          <h1 id="result-title">{t('result.title')}</h1>
          <p className="quiz-title-line">{quiz.title}</p>
          <p className="result-verdict">{verdict}</p>
          <p className="result-player">
            <span className="muted">{t('result.player')}: </span>
            <strong className="player-name">{result.name}</strong>
          </p>
          <div className="result-tally">
            {/* Green only when there is something to be glad of: "0 correct" is no cause to celebrate. */}
            <span className={right > 0 ? 'tally right' : 'tally'}>
              <CheckIcon size={14} />
              {t('result.rightCount', { count: right })}
            </span>
            <span className="tally wrong">
              <CrossIcon size={14} />
              {t('result.wrongCount', { count: result.total - right })}
            </span>
            {timedOut && (
              <span className="badge warning">
                <ClockIcon size={14} />
                <span>{t('result.timedOut')}</span>
              </span>
            )}
          </div>
          {/* The list below says it in words. */}
          <div className="result-dots" aria-hidden="true">
            {quiz.questions.map((question) => (
              <span
                key={question.id}
                className={result.questions.find((each) => each.questionId === question.id)?.correct ? 'dot right' : 'dot wrong'}
              />
            ))}
          </div>
        </div>
      </section>
      <ol className="result-list">
        {quiz.questions.map((question, index) => {
          const marked = result.questions.find((each) => each.questionId === question.id)
          const correct = marked?.correct ?? false
          return (
            <li key={question.id} className={correct ? 'card result-item right' : 'card result-item wrong'}>
              <div className="result-item-head">
                <span className="result-icon" aria-hidden="true">
                  {correct ? <CheckIcon /> : <CrossIcon />}
                </span>
                <span className="question-number">{t('result.question', { number: index + 1 })}</span>
                <p className={correct ? 'mark right' : 'mark wrong'}>{correct ? t('result.correct') : t('result.wrong')}</p>
              </div>
              <RichText className="question-text" value={contentOf(question)} />
              {question.imageId !== null && question.imageId !== undefined && <QuestionImage imageId={question.imageId} number={index + 1} />}
              <div className="result-answers">
                <p className={correct ? 'answer-line yours right' : 'answer-line yours wrong'}>
                  {t('result.yourAnswers', { answers: textsOf(question.id, marked?.chosenOptionIds ?? []) })}
                </p>
              </div>
            </li>
          )
        })}
      </ol>
      <button className="button primary result-home" type="button" onClick={() => dispatch(screensReset())}>
        {t('result.home')}
      </button>
    </div>
  )
}
