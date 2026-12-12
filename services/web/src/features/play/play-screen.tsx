import { useEffect, useId, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import { readFailure } from '@/app/failure.ts'
import { formatClock, useAppDispatch, useAppSelector, useFailureText, useNow } from '@/app/hooks.ts'
import type { ErrorCode } from '@/app/i18n/index.ts'
import { screenClosed } from '@/app/screens.ts'
import { selectSignedIn } from '@/app/session-slice.ts'
import { QuestionImage } from '@/shared/rich-text/question-image.tsx'
import { contentOf } from '@/shared/rich-text/rich-text-model.ts'
import { RichText } from '@/shared/rich-text/rich-text.tsx'
import { FieldError, FormError } from '@/shared/ui/field-error.tsx'
import { BackIcon, ChecklistIcon, ChevronRightIcon, ClockIcon, QuizIcon } from '@/shared/ui/icons.tsx'
import { useGetPlayQuizQuery } from './play-api.ts'
import { checkPlayerName, secondsLeft } from './play-rules.ts'
import { answerToggled, countUnanswered, selectPlay, startAttempt, submitAttempt } from './play-slice.ts'
import type { Attempt, QuizPreview } from './play-types.ts'
import './play.css'

type PlayScreenProps = { quizId: string; joinToken: string | null }

/** AC-3.4.1, AC-3.4.2 */
export function PlayScreen({ quizId, joinToken }: PlayScreenProps) {
  const dispatch = useAppDispatch()
  const signedIn = useAppSelector(selectSignedIn)
  const { status, attempt, failure } = useAppSelector(selectPlay)
  const errorText = useFailureText()
  const { t } = useTranslation()

  // Signed in: no name to ask for. The thunk's own condition keeps StrictMode's second run from
  // opening a second attempt.
  const autoStart = signedIn && attempt === null && failure === null
  useEffect(() => {
    if (autoStart) void dispatch(startAttempt({ quizId, joinToken }))
  }, [autoStart, dispatch, quizId, joinToken])

  if (attempt !== null) return <Questions attempt={attempt} />

  return (
    <div className="stack">
      <BackButton />
      {signedIn ? (
        <section className="card">
          {failure !== null ? <FormError>{errorText(failure)}</FormError> : <p className="muted">{t('play.starting')}</p>}
        </section>
      ) : (
        <GuestStart quizId={quizId} joinToken={joinToken} starting={status === 'starting'} />
      )}
    </div>
  )
}

function BackButton() {
  const { t } = useTranslation()
  const dispatch = useAppDispatch()
  return (
    <button className="button ghost back" type="button" onClick={() => dispatch(screenClosed())}>
      <BackIcon />
      {t('common.back')}
    </button>
  )
}

function GuestStart({ quizId, joinToken, starting }: PlayScreenProps & { starting: boolean }) {
  const { t } = useTranslation()
  const dispatch = useAppDispatch()
  const errorText = useFailureText()
  const { failure } = useAppSelector(selectPlay)
  const { data: quiz, error: quizError, isLoading } = useGetPlayQuizQuery({ quizId, joinToken })
  const [name, setName] = useState('')
  const [nameError, setNameError] = useState<ErrorCode | null>(null)
  const inputId = useId()
  const hintId = useId()
  const errorId = useId()

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const found = checkPlayerName(name)
    setNameError(found)
    if (found === null) void dispatch(startAttempt({ quizId, joinToken, name }))
  }

  // A name the API refused belongs under the field, like the form's own check.
  const fieldFailure = failure?.code === 'INVALID_NAME' || failure?.code === 'NAME_REQUIRED' ? failure : null
  const shownNameError = nameError ?? fieldFailure

  return (
    <section className="card play-start" data-topic={quiz?.topic}>
      {quiz !== undefined && <PlayCover quiz={quiz} />}
      <div className="play-start-body">
        {isLoading && <p className="muted">{t('common.loading')}</p>}
        {quizError !== undefined && <FormError>{errorText(readFailure(quizError))}</FormError>}
        {quiz !== undefined && (
          <>
            <header className="quiz-head">
              <h1>{quiz.title}</h1>
              {quiz.description !== '' && <p>{quiz.description}</p>}
            </header>
            <QuizFacts quiz={quiz} />
            <HowItWorks quiz={quiz} />
          </>
        )}
      </div>
      {quizError === undefined && (
        <form className="form play-form" noValidate onSubmit={submit}>
          <div className="field">
            <label htmlFor={inputId}>{t('play.nameLabel')}</label>
            <input
              id={inputId}
              type="text"
              autoComplete="name"
              value={name}
              aria-invalid={shownNameError !== null ? true : undefined}
              aria-describedby={shownNameError !== null ? `${hintId} ${errorId}` : hintId}
              onChange={(event) => {
                setName(event.target.value)
                setNameError(null)
              }}
            />
            <p className="hint" id={hintId}>
              {t('play.nameHint')}
            </p>
            {shownNameError !== null && <FieldError id={errorId}>{errorText(shownNameError)}</FieldError>}
          </div>
          {failure !== null && fieldFailure === null && <FormError>{errorText(failure)}</FormError>}
          <button className="button primary play-start-button" type="submit" disabled={starting}>
            {t('play.start')}
            <ChevronRightIcon />
          </button>
        </form>
      )}
    </section>
  )
}

function PlayCover({ quiz }: { quiz: QuizPreview }) {
  const { t } = useTranslation()
  const imageId = quiz.coverImageId
  return (
    <div className="play-cover">
      {imageId !== null ? (
        // The title is right below: the picture adds nothing a screen reader needs.
        <img className="play-cover-image" src={`/api/images/${encodeURIComponent(imageId)}`} alt="" />
      ) : (
        <span className="play-cover-art" aria-hidden="true">
          <QuizIcon size={56} />
        </span>
      )}
      <span className="play-topic">{t(`topics.${quiz.topic}`)}</span>
      {quiz.timeLimitSeconds !== null && (
        <span className="play-cover-chip" aria-hidden="true">
          <ClockIcon size={14} />
          {formatClock(quiz.timeLimitSeconds)}
        </span>
      )}
    </div>
  )
}

function QuizFacts({ quiz }: { quiz: QuizPreview }) {
  const { t } = useTranslation()
  const total = quiz.questionCount
  const multiple = quiz.multipleCount
  return (
    <ul className="play-facts">
      <Fact icon={<QuizIcon size={20} />} label={t('play.factQuestions')} value={String(total)} />
      <Fact
        icon={<ClockIcon size={20} />}
        label={t('play.factTime')}
        value={quiz.timeLimitSeconds !== null ? formatClock(quiz.timeLimitSeconds) : t('play.factNone')}
      />
      <Fact icon={<ChecklistIcon size={20} />} label={t('play.factMultiple')} value={multiple > 0 ? t('play.factOf', { count: multiple, total }) : t('play.factNone')} />
    </ul>
  )
}

function Fact({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  return (
    <li className="play-fact">
      <span className="play-fact-icon" aria-hidden="true">
        {icon}
      </span>
      <span className="play-fact-label">{label}</span>
      <span className="play-fact-value">{value}</span>
    </li>
  )
}

function HowItWorks({ quiz }: { quiz: QuizPreview }) {
  const { t } = useTranslation()
  const titleId = useId()
  const steps = [
    t('play.howName'),
    quiz.timeLimitSeconds !== null ? t('play.howAnswerTimed', { time: formatClock(quiz.timeLimitSeconds) }) : t('play.howAnswer'),
    t('play.howSubmit'),
  ]
  return (
    <section className="play-how" aria-labelledby={titleId}>
      <h2 id={titleId}>{t('play.howTitle')}</h2>
      <ol className="play-steps">
        {steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
    </section>
  )
}

function Questions({ attempt }: { attempt: Attempt }) {
  const { t } = useTranslation()
  const dispatch = useAppDispatch()
  const errorText = useFailureText()
  const { answers, status, failure } = useAppSelector(selectPlay)
  const unanswered = countUnanswered(attempt, answers)
  const unansweredId = useId()
  const { quiz } = attempt

  return (
    <form
      className="stack"
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        void dispatch(submitAttempt({ timedOut: false }))
      }}
    >
      <section className="card quiz-head">
        <h1>{quiz.title}</h1>
        {quiz.description !== '' && <p>{quiz.description}</p>}
        <p className="muted">{t('play.playingAs', { name: attempt.name })}</p>
        {attempt.deadline !== null && <Countdown deadline={attempt.deadline} active={status === 'playing'} />}
      </section>
      {quiz.questions.map((question, index) => {
        const chosen = answers[question.id] ?? []
        const hintId = `${question.id}-hint`
        const numberId = `${question.id}-number`
        const textId = `${question.id}-text`
        // Named "Question N <its text>" (the e2e suite's question()): the legend holds the number, the
        // formatted text is paragraphs, which a legend cannot hold.
        return (
          <fieldset key={question.id} className="card question" aria-labelledby={`${numberId} ${textId}`} aria-describedby={question.multiple ? hintId : undefined}>
            <legend>
              <span className="question-number" id={numberId}>
                {t('play.question', { number: index + 1 })}
              </span>
            </legend>
            <RichText id={textId} className="question-text" value={contentOf(question)} />
            {question.imageId !== null && question.imageId !== undefined && <QuestionImage imageId={question.imageId} number={index + 1} />}
            {question.multiple && (
              <p className="hint" id={hintId}>
                {t('play.multipleHint')}
              </p>
            )}
            <div className="options">
              {question.options.map((option) => (
                <label key={option.id} className="option">
                  <input
                    type={question.multiple ? 'checkbox' : 'radio'}
                    name={question.id}
                    value={option.id}
                    checked={chosen.includes(option.id)}
                    disabled={status !== 'playing'}
                    onChange={() => dispatch(answerToggled({ questionId: question.id, optionId: option.id, multiple: question.multiple }))}
                  />
                  <span>{option.text}</span>
                </label>
              ))}
            </div>
          </fieldset>
        )
      })}
      <div className="card submit-bar">
        {failure !== null && <FormError>{errorText(failure)}</FormError>}
        {unanswered > 0 && (
          <p className="muted" id={unansweredId}>
            {t('play.unanswered', { count: unanswered })}
          </p>
        )}
        <button className="button primary" type="submit" disabled={unanswered > 0 || status !== 'playing'} aria-describedby={unanswered > 0 ? unansweredId : undefined}>
          {status === 'submitting' ? t('play.submitting') : t('play.submit')}
        </button>
      </div>
    </form>
  )
}

/** AC-3.3.1.1. The server decides what counts as late (5 s past the deadline), not this clock. */
function Countdown({ deadline, active }: { deadline: string; active: boolean }) {
  const { t } = useTranslation()
  const dispatch = useAppDispatch()
  const now = useNow(250, active)
  const left = secondsLeft(deadline, now)

  useEffect(() => {
    if (active && left === 0) void dispatch(submitAttempt({ timedOut: true }))
  }, [active, left, dispatch])

  return (
    <p className={left <= 10 ? 'countdown urgent' : 'countdown'}>
      <ClockIcon />
      <span>{t('play.timeLeft')}</span>
      <span role="timer" aria-label={t('play.timeLeft')}>
        {formatClock(left)}
      </span>
    </p>
  )
}
