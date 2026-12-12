import { useId, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { useTranslation } from 'react-i18next'

import { readFailure } from '@/app/failure.ts'
import type { Failure } from '@/app/failure.ts'
import { formatClock, useAppDispatch, useFailureText } from '@/app/hooks.ts'
import { screenOpened } from '@/app/screens.ts'
import type { Topic } from '@/shared/types.ts'
import { FieldError, FormError } from '@/shared/ui/field-error.tsx'
import { ChevronRightIcon, ClockIcon, KeyIcon, QuizIcon } from '@/shared/ui/icons.tsx'
import { Pager } from '@/shared/ui/pager.tsx'
import { isPinComplete, useJoinByPinMutation, useListPublicQuizzesQuery } from './home-api.ts'
import type { QuizSummary } from './home-types.ts'
import './home.css'

const PIN_LENGTH = 6

export function HomeScreen() {
  return (
    <div className="stack home">
      <PinForm />
      <PublicQuizzes />
    </div>
  )
}

function PinForm() {
  const { t } = useTranslation()
  const dispatch = useAppDispatch()
  const errorText = useFailureText()
  const [join, { isLoading }] = useJoinByPinMutation()
  const [pin, setPin] = useState('')
  const [failure, setFailure] = useState<Failure | null>(null)
  const titleId = useId()
  const inputId = useId()
  const hintId = useId()
  const errorId = useId()

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!isPinComplete(pin)) return
    setFailure(null)
    try {
      const { quizId, joinToken } = await join(pin).unwrap()
      dispatch(screenOpened({ name: 'play', quizId, joinToken }))
    } catch (error) {
      setFailure(readFailure(error))
    }
  }

  return (
    <section className="card join-banner" aria-labelledby={titleId}>
      <div className="join-intro">
        <span className="join-icon" aria-hidden="true">
          <KeyIcon />
        </span>
        <div>
          <h2 id={titleId}>{t('home.pinTitle')}</h2>
          <p className="muted join-hint" id={hintId}>
            {t('home.pinHint')}
          </p>
        </div>
      </div>
      <form className="pin-form" noValidate onSubmit={(event) => void submit(event)}>
        <label className="visually-hidden" htmlFor={inputId}>
          {t('home.pinLabel')}
        </label>
        <div className="pin-group">
          <input
            id={inputId}
            className="pin-input"
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete="off"
            spellCheck={false}
            placeholder={t('home.pinPlaceholder')}
            value={pin}
            aria-invalid={failure !== null ? true : undefined}
            aria-describedby={failure !== null ? `${hintId} ${errorId}` : hintId}
            onChange={(event) => {
              setPin(event.target.value.replace(/\D/g, '').slice(0, PIN_LENGTH))
              setFailure(null)
            }}
          />
          <button className="button primary join-button" type="submit" disabled={!isPinComplete(pin) || isLoading}>
            {t('home.join')}
            <ChevronRightIcon />
          </button>
        </div>
        {failure !== null && <FieldError id={errorId}>{errorText(failure)}</FieldError>}
      </form>
    </section>
  )
}

/** ST-3.1, ST-3.5 */
function PublicQuizzes() {
  const { t } = useTranslation()
  const dispatch = useAppDispatch()
  const [topic, setTopic] = useState<Topic | null>(null)
  const [page, setPage] = useState(1)
  const { data, isLoading, isFetching, isError } = useListPublicQuizzesQuery({ page, topic })
  const titleId = useId()
  const topicsId = useId()
  const top = useRef<HTMLElement>(null)

  const open = (quizId: string) => {
    dispatch(screenOpened({ name: 'play', quizId, joinToken: null }))
  }
  const pick = (next: Topic | null) => {
    setTopic(next)
    setPage(1)
  }
  const turnTo = (next: number) => {
    setPage(next)
    // jsdom has no scrollIntoView; a browser always does.
    top.current?.scrollIntoView?.({ block: 'start', behavior: 'smooth' })
  }

  const all = data?.topics.reduce((sum, each) => sum + each.count, 0) ?? 0
  const pageCount = data === undefined ? 0 : Math.ceil(data.total / data.pageSize)
  const from = data === undefined || data.items.length === 0 ? 0 : (data.page - 1) * data.pageSize + 1
  const to = data === undefined ? 0 : from + data.items.length - 1

  return (
    <section className="public-quizzes" aria-labelledby={titleId} ref={top}>
      <div className="public-head">
        <h1 id={titleId}>{t('home.publicTitle')}</h1>
        {data !== undefined && data.total > 0 && <p className="muted public-range">{t('home.showing', { from, to, total: data.total })}</p>}
      </div>
      {data !== undefined && all > 0 && (
        <div className="topic-filter" role="group" aria-labelledby={topicsId}>
          <span className="visually-hidden" id={topicsId}>
            {t('home.topics')}
          </span>
          <TopicChip label={t('home.allTopics')} count={all} pressed={topic === null} onPress={() => pick(null)} />
          {data.topics
            .filter((each) => each.count > 0 || each.topic === topic)
            .map((each) => (
              <TopicChip
                key={each.topic}
                topic={each.topic}
                label={t(`topics.${each.topic}`)}
                count={each.count}
                pressed={topic === each.topic}
                onPress={() => pick(each.topic)}
              />
            ))}
        </div>
      )}
      {isLoading && <p className="muted">{t('common.loading')}</p>}
      {isError && <FormError>{t('common.genericError')}</FormError>}
      {data !== undefined && data.items.length === 0 && <p className="muted empty-list">{topic === null ? t('home.empty') : t('home.emptyTopic')}</p>}
      {data !== undefined && data.items.length > 0 && (
        <ul className="quiz-list" aria-labelledby={titleId} aria-busy={isFetching || undefined}>
          {data.items.map((quiz) => (
            <QuizCard key={quiz.id} quiz={quiz} onOpen={() => open(quiz.id)} />
          ))}
        </ul>
      )}
      {pageCount > 1 && <Pager page={page} count={pageCount} onTurn={turnTo} />}
    </section>
  )
}

function TopicChip({ topic, label, count, pressed, onPress }: { topic?: Topic; label: string; count: number; pressed: boolean; onPress: () => void }) {
  return (
    <button className="topic-chip" type="button" data-topic={topic} aria-pressed={pressed} onClick={onPress}>
      {label}
      <span className="topic-count">{count}</span>
    </button>
  )
}

/** The title is the button; it reaches over the whole card. */
function QuizCard({ quiz, onOpen }: { quiz: QuizSummary; onOpen: () => void }) {
  const { t } = useTranslation()
  return (
    <li className="quiz-card" data-topic={quiz.topic}>
      <div className="quiz-cover">
        {quiz.coverImageId !== null ? (
          <img
            className="quiz-cover-image"
            src={`/api/images/${encodeURIComponent(quiz.coverImageId)}`}
            alt={t('home.preview', { title: quiz.title })}
            loading="lazy"
          />
        ) : (
          <span className="quiz-cover-art" aria-hidden="true">
            <QuizIcon size={48} />
          </span>
        )}
        <span className="quiz-topic">{t(`topics.${quiz.topic}`)}</span>
        {quiz.timeLimitSeconds !== null && (
          <span className="quiz-cover-chip" aria-hidden="true">
            <ClockIcon size={14} />
            {formatClock(quiz.timeLimitSeconds)}
          </span>
        )}
      </div>
      <div className="quiz-card-body">
        <button className="quiz-title" type="button" onClick={onOpen}>
          {quiz.title}
        </button>
        {quiz.description !== '' && <p className="quiz-description">{quiz.description}</p>}
        <p className="muted quiz-meta">
          {t('home.questionCount', { count: quiz.questionCount })}
          {quiz.timeLimitSeconds !== null && <> · {t('home.timeLimit', { time: formatClock(quiz.timeLimitSeconds) })}</>}
          {' · '}
          {t('home.by', { name: quiz.ownerName })}
        </p>
      </div>
    </li>
  )
}
