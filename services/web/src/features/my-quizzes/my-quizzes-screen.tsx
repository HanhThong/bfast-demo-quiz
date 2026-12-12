import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { readFailure } from '@/app/failure.ts'
import type { Failure } from '@/app/failure.ts'
import { formatClock, useAppDispatch, useFailureText } from '@/app/hooks.ts'
import { screenOpened } from '@/app/screens.ts'
import { FormError } from '@/shared/ui/field-error.tsx'
import { CopyIcon, GlobeIcon, LockIcon, PlusIcon, QuizIcon } from '@/shared/ui/icons.tsx'
import { Popup } from '@/shared/ui/popup.tsx'
import { useChangePinMutation, useDeleteQuizMutation, useGetMyQuizzesQuery, useSetVisibilityMutation } from './my-quizzes-api.ts'
import type { MyQuiz } from './my-quizzes-types.ts'
import './my-quizzes.css'

/** Everything, the summary included, comes from `GET /quizzes/mine`. */
export function MyQuizzesScreen() {
  const { t } = useTranslation()
  const dispatch = useAppDispatch()
  const errorText = useFailureText()
  const { data, error, isLoading } = useGetMyQuizzesQuery(undefined, { refetchOnMountOrArgChange: true })
  const titleId = useId()
  const empty = data !== undefined && data.length === 0
  const openNewQuiz = () => dispatch(screenOpened({ name: 'editor', quizId: null }))

  return (
    <section className="dashboard" aria-labelledby={titleId}>
      <header className="dashboard-head">
        <div className="dashboard-title">
          <h1 id={titleId}>{t('myQuizzes.title')}</h1>
          <p className="muted">{t('myQuizzes.subtitle')}</p>
        </div>
        {/* With no quiz yet, the empty state has the one "Create quiz". */}
        {!empty && (
          <button className="button primary" type="button" onClick={openNewQuiz}>
            <PlusIcon />
            {t('myQuizzes.create')}
          </button>
        )}
      </header>
      {isLoading && <p className="card muted">{t('common.loading')}</p>}
      {error !== undefined && <FormError>{errorText(readFailure(error))}</FormError>}
      {empty && (
        <div className="card empty-state">
          <span className="empty-icon">
            <QuizIcon />
          </span>
          <p className="empty-title">{t('myQuizzes.empty')}</p>
          <p className="muted">{t('myQuizzes.emptyHint')}</p>
          <button className="button primary" type="button" onClick={openNewQuiz}>
            <PlusIcon />
            {t('myQuizzes.create')}
          </button>
        </div>
      )}
      {data !== undefined && data.length > 0 && (
        <>
          <Summary quizzes={data} />
          <ul className="my-quiz-list" aria-labelledby={titleId}>
            {data.map((quiz) => (
              <MyQuizRow key={quiz.id} quiz={quiz} />
            ))}
          </ul>
        </>
      )}
    </section>
  )
}

function Summary({ quizzes }: { quizzes: MyQuiz[] }) {
  const { t, i18n } = useTranslation()
  const format = new Intl.NumberFormat(i18n.resolvedLanguage)
  const totalOf = (count: (quiz: MyQuiz) => number) => quizzes.reduce((total, quiz) => total + count(quiz), 0)
  const tiles = [
    { label: t('myQuizzes.statQuizzes'), value: quizzes.length },
    { label: t('myQuizzes.statPrivate'), value: totalOf((quiz) => (quiz.visibility === 'private' ? 1 : 0)) },
    { label: t('myQuizzes.statSubmissions'), value: totalOf((quiz) => quiz.submittedCount) },
    { label: t('myQuizzes.statQuestions'), value: totalOf((quiz) => quiz.questionCount) },
  ]
  return (
    <dl className="stat-tiles" aria-label={t('myQuizzes.summary')}>
      {tiles.map((tile) => (
        <div key={tile.label} className="card stat-tile">
          <dt className="stat-label">{tile.label}</dt>
          <dd className="stat-value">{format.format(tile.value)}</dd>
        </div>
      ))}
    </dl>
  )
}

function MyQuizRow({ quiz }: { quiz: MyQuiz }) {
  const { t } = useTranslation()
  const dispatch = useAppDispatch()
  const errorText = useFailureText()
  const [setVisibility, updating] = useSetVisibilityMutation()
  const [changePin, changingPin] = useChangePinMutation()
  const [confirming, setConfirming] = useState(false)
  const [copied, setCopied] = useState(false)
  const [failure, setFailure] = useState<Failure | null>(null)
  const titleId = useId()
  const isPrivate = quiz.visibility === 'private'

  const runAction = async (action: () => Promise<unknown>) => {
    setFailure(null)
    setCopied(false)
    try {
      await action()
    } catch (error) {
      setFailure(readFailure(error))
    }
  }

  const copyPin = async () => {
    if (quiz.pin === null) return
    try {
      await navigator.clipboard.writeText(quiz.pin)
      setCopied(true)
    } catch {
      setFailure({ code: null })
    }
  }

  return (
    <li className="card my-quiz" aria-labelledby={titleId}>
      <div className="my-quiz-head">
        <h2 id={titleId} className="my-quiz-title">
          {quiz.title}
        </h2>
        <span className={isPrivate ? 'badge private' : 'badge public'}>
          {isPrivate ? <LockIcon /> : <GlobeIcon size={14} />}
          {isPrivate ? t('myQuizzes.private') : t('myQuizzes.public')}
        </span>
      </div>
      <p className="muted my-quiz-meta">
        {t('home.questionCount', { count: quiz.questionCount })}
        {quiz.timeLimitSeconds !== null && <> · {t('home.timeLimit', { time: formatClock(quiz.timeLimitSeconds) })}</>}
        {' · '}
        {t('myQuizzes.submittedCount', { count: quiz.submittedCount })}
      </p>

      {isPrivate && quiz.pin !== null && (
        <div className="pin-box">
          <span className="pin-label">
            <span className="muted">{t('myQuizzes.pin')}:</span>
            <strong className="pin" data-testid="quiz-pin">
              {quiz.pin}
            </strong>
          </span>
          <span className="pin-actions">
            <button className="button secondary small" type="button" onClick={() => void copyPin()}>
              <CopyIcon />
              {t('myQuizzes.copy')}
            </button>
            <button className="button secondary small" type="button" disabled={changingPin.isLoading} onClick={() => void runAction(() => changePin(quiz.id).unwrap())}>
              {t('myQuizzes.changePin')}
            </button>
          </span>
          {copied && (
            <span className="muted pin-copied" role="status">
              {t('myQuizzes.copied')}
            </span>
          )}
        </div>
      )}

      <label className="toggle">
        <input
          type="checkbox"
          checked={isPrivate}
          disabled={updating.isLoading}
          onChange={(event) => void runAction(() => setVisibility({ quizId: quiz.id, visibility: event.target.checked ? 'private' : 'public' }).unwrap())}
        />
        <span>{t('myQuizzes.private')}</span>
      </label>
      {failure !== null && <FormError>{errorText(failure)}</FormError>}

      <div className="row-actions my-quiz-actions">
        <button className="button secondary" type="button" onClick={() => dispatch(screenOpened({ name: 'takers', quizId: quiz.id, title: quiz.title }))}>
          {t('myQuizzes.takers')}
        </button>
        <button className="button secondary" type="button" onClick={() => dispatch(screenOpened({ name: 'editor', quizId: quiz.id }))}>
          {t('myQuizzes.edit')}
        </button>
        <button className="button ghost danger" type="button" onClick={() => setConfirming(true)}>
          {t('myQuizzes.delete')}
        </button>
      </div>
      {confirming && <DeleteConfirmation quiz={quiz} onClose={() => setConfirming(false)} />}
    </li>
  )
}

/** AC-2.5.2: deleting takes the quiz's questions and every attempt with it, so it is asked first. */
function DeleteConfirmation({ quiz, onClose }: { quiz: MyQuiz; onClose: () => void }) {
  const { t } = useTranslation()
  const errorText = useFailureText()
  const [deleteQuiz, { isLoading }] = useDeleteQuizMutation()
  const [failure, setFailure] = useState<Failure | null>(null)
  const textId = useId()

  const confirm = async () => {
    try {
      await deleteQuiz(quiz.id).unwrap()
      onClose()
    } catch (error) {
      setFailure(readFailure(error))
    }
  }

  return (
    <Popup title={t('myQuizzes.deleteTitle')} onClose={onClose} role="alertdialog" describedBy={textId}>
      <p id={textId}>{t('myQuizzes.deleteText', { title: quiz.title })}</p>
      {failure !== null && <FormError>{errorText(failure)}</FormError>}
      <div className="row-actions end">
        <button className="button secondary" type="button" onClick={onClose} data-autofocus>
          {t('common.cancel')}
        </button>
        <button className="button danger-fill" type="button" disabled={isLoading} onClick={() => void confirm()}>
          {t('myQuizzes.confirmDelete')}
        </button>
      </div>
    </Popup>
  )
}
