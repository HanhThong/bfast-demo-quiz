import { useId, useState } from 'react'
import type { FormEvent } from 'react'
import { useTranslation } from 'react-i18next'

import { readFailure } from '@/app/failure.ts'
import type { Failure } from '@/app/failure.ts'
import { useAppDispatch, useFailureText } from '@/app/hooks.ts'
import { screenClosed } from '@/app/screens.ts'
import { RichTextEditor } from '@/shared/rich-text/rich-text-editor.tsx'
import { TOPICS } from '@/shared/types.ts'
import type { Topic } from '@/shared/types.ts'
import { FieldError, FormError } from '@/shared/ui/field-error.tsx'
import { BackIcon, PlusIcon, TrashIcon } from '@/shared/ui/icons.tsx'
import {
  MAX_DESCRIPTION_LENGTH,
  MAX_OPTION_LENGTH,
  MAX_OPTIONS,
  MAX_QUESTIONS,
  MAX_TITLE_LENGTH,
  MIN_OPTIONS,
  blankDraft,
  blankOption,
  blankQuestion,
  checkDraft,
  draftFromQuiz,
  quizInputOf,
} from './editor-rules.ts'
import type { Draft, DraftErrors, DraftOption, DraftQuestion } from './editor-rules.ts'
import { useCreateQuizMutation, useGetOwnerQuizQuery, useUpdateQuizMutation } from './quiz-editor-api.ts'
import { QuestionImageField } from './question-image-field.tsx'
import './quiz-editor.css'

/** quizId null: "Create quiz". */
export function QuizEditorScreen({ quizId }: { quizId: string | null }) {
  const { t } = useTranslation()
  const errorText = useFailureText()
  const { data, error, isLoading } = useGetOwnerQuizQuery(quizId ?? '', { skip: quizId === null, refetchOnMountOrArgChange: true })

  if (quizId === null) return <QuizEditor quizId={null} initial={blankDraft()} />
  if (isLoading) return <p className="card muted">{t('common.loading')}</p>
  if (error !== undefined || data === undefined) return <FormError>{errorText(readFailure(error))}</FormError>
  return <QuizEditor key={quizId} quizId={quizId} initial={draftFromQuiz(data)} />
}

function QuizEditor({ quizId, initial }: { quizId: string | null; initial: Draft }) {
  const { t } = useTranslation()
  const dispatch = useAppDispatch()
  const errorText = useFailureText()
  const [createQuiz, creating] = useCreateQuizMutation()
  const [updateQuiz, updating] = useUpdateQuizMutation()
  const [draft, setDraft] = useState<Draft>(initial)
  const [errors, setErrors] = useState<DraftErrors | null>(null)
  const [failure, setFailure] = useState<Failure | null>(null)
  // The questions whose image is still uploading, by key: saving waits for them.
  const [uploading, setUploading] = useState<ReadonlySet<string>>(new Set())
  const titleId = useId()
  const fieldId = useId()
  const saving = creating.isLoading || updating.isLoading

  // By key and from the latest draft: an upload ends after the text may have changed.
  const updateQuestion = (key: string, update: (question: DraftQuestion) => DraftQuestion) =>
    setDraft((current) => ({ ...current, questions: current.questions.map((each) => (each.key === key ? update(each) : each)) }))
  const setUploadingOf = (key: string, pending: boolean) =>
    setUploading((current) => {
      const next = new Set(current)
      if (pending) next.add(key)
      else next.delete(key)
      return next
    })

  const save = async (event: FormEvent) => {
    event.preventDefault()
    const found = checkDraft(draft)
    setErrors(found)
    setFailure(null)
    if (found !== null) return
    try {
      const body = quizInputOf(draft)
      if (quizId === null) await createQuiz(body).unwrap()
      else await updateQuiz({ quizId, changes: body }).unwrap()
      dispatch(screenClosed())
    } catch (error) {
      setFailure(readFailure(error))
    }
  }

  return (
    <form className="stack editor" noValidate onSubmit={(event) => void save(event)} aria-labelledby={titleId}>
      <div className="editor-head">
        <button className="button ghost back" type="button" onClick={() => dispatch(screenClosed())}>
          <BackIcon />
          {t('common.back')}
        </button>
        <h1 id={titleId}>{quizId === null ? t('editor.createTitle') : t('editor.editTitle')}</h1>
      </div>
      <section className="card editor-details">
        <div className="field">
          <label htmlFor={`${fieldId}-title`}>{t('editor.title')}</label>
          <input
            id={`${fieldId}-title`}
            type="text"
            maxLength={MAX_TITLE_LENGTH}
            value={draft.title}
            aria-invalid={errors?.title !== undefined ? true : undefined}
            aria-describedby={errors?.title !== undefined ? `${fieldId}-title-error` : undefined}
            onChange={(event) => {
              const value = event.target.value
              setDraft((current) => ({ ...current, title: value }))
            }}
          />
          {errors?.title !== undefined && <FieldError id={`${fieldId}-title-error`}>{errorText(errors.title)}</FieldError>}
        </div>
        <div className="field">
          <label htmlFor={`${fieldId}-description`}>{t('editor.description')}</label>
          <textarea id={`${fieldId}-description`} rows={2} maxLength={MAX_DESCRIPTION_LENGTH} value={draft.description} onChange={(event) => {
              const value = event.target.value
              setDraft((current) => ({ ...current, description: value }))
            }} />
        </div>
        <div className="details-row">
          <div className="field">
            <label htmlFor={`${fieldId}-topic`}>{t('editor.topic')}</label>
            <select
              id={`${fieldId}-topic`}
              value={draft.topic}
              onChange={(event) => {
                const value = event.target.value as Topic
                setDraft((current) => ({ ...current, topic: value }))
              }}
            >
              {TOPICS.map((topic) => (
                <option key={topic} value={topic}>
                  {t(`topics.${topic}`)}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor={`${fieldId}-time`}>{t('editor.timeLimit')}</label>
            <input
              id={`${fieldId}-time`}
              className="short-input"
              type="text"
              inputMode="numeric"
              value={draft.timeLimit}
              aria-invalid={errors?.timeLimit !== undefined ? true : undefined}
              aria-describedby={errors?.timeLimit !== undefined ? `${fieldId}-time-hint ${fieldId}-time-error` : `${fieldId}-time-hint`}
              onChange={(event) => {
                const value = event.target.value
                setDraft((current) => ({ ...current, timeLimit: value }))
              }}
            />
            <p className="hint" id={`${fieldId}-time-hint`}>
              {t('editor.timeLimitHint')}
            </p>
            {errors?.timeLimit !== undefined && <FieldError id={`${fieldId}-time-error`}>{errorText(errors.timeLimit)}</FieldError>}
          </div>
        </div>
      </section>

      <div className="questions-head">
        <h2>{t('editor.questions')}</h2>
        <span className="count-badge">{t('home.questionCount', { count: draft.questions.length })}</span>
      </div>
      {errors?.questions !== undefined && <FormError>{errorText(errors.questions)}</FormError>}
      {draft.questions.map((question, index) => (
        <QuestionEditor
          key={question.key}
          number={index + 1}
          question={question}
          error={errors?.byQuestion[index]}
          onUpdate={(update) => updateQuestion(question.key, update)}
          onUploading={(pending) => setUploadingOf(question.key, pending)}
          onRemove={() => setDraft((current) => ({ ...current, questions: current.questions.filter((each) => each.key !== question.key) }))}
        />
      ))}
      <button className="button add-question" type="button" disabled={draft.questions.length >= MAX_QUESTIONS} onClick={() => setDraft((current) => ({ ...current, questions: [...current.questions, blankQuestion()] }))}>
        <PlusIcon />
        {t('editor.addQuestion')}
      </button>

      <div className="card submit-bar editor-save">
        {failure !== null && <FormError>{errorText(failure)}</FormError>}
        <div className="editor-save-row">
          <span className="muted">{t('home.questionCount', { count: draft.questions.length })}</span>
          <button className="button primary" type="submit" disabled={saving || uploading.size > 0}>
            {saving ? t('editor.saving') : t('editor.save')}
          </button>
        </div>
      </div>
    </form>
  )
}

type QuestionEditorProps = {
  number: number
  question: DraftQuestion
  error: DraftErrors['byQuestion'][number] | undefined
  onUpdate: (update: (question: DraftQuestion) => DraftQuestion) => void
  onUploading: (pending: boolean) => void
  onRemove: () => void
}

/** A fieldset named "Question N", so the e2e suite reaches "Answer 1" of a given question through that group. */
function QuestionEditor({ number, question, error, onUpdate, onUploading, onRemove }: QuestionEditorProps) {
  const { t } = useTranslation()
  const errorText = useFailureText()
  const id = useId()
  const errorId = `${id}-error`
  const labelId = `${id}-text-label`
  const correctCount = question.options.filter((option) => option.correct).length
  const setOptions = (update: (options: DraftOption[]) => DraftOption[]) => onUpdate((current) => ({ ...current, options: update(current.options) }))
  const setOption = (key: string, changes: Partial<DraftOption>) => setOptions((options) => options.map((each) => (each.key === key ? { ...each, ...changes } : each)))

  return (
    <fieldset className="card question-editor" aria-describedby={error !== undefined ? errorId : undefined}>
      <legend>{t('editor.question', { number })}</legend>
      <button
        className="icon-button ghost-icon danger remove-question"
        type="button"
        aria-label={t('editor.removeQuestion', { number })}
        title={t('editor.removeQuestion', { number })}
        onClick={onRemove}
      >
        <TrashIcon />
      </button>
      <div className="field">
        {/* The editable is no form control: the label names it through aria-labelledby. The legend above
            already says which question this is, so the label is for assistive technology only. */}
        <label id={labelId} className="visually-hidden">
          {t('editor.questionText')}
        </label>
        <RichTextEditor
          id={`${id}-text`}
          labelledBy={labelId}
          toolbarLabel={t('editor.formatting', { number })}
          initial={question.content}
          invalid={error === 'QUESTION_TEXT_REQUIRED' || error === 'QUESTION_TOO_LONG'}
          onChange={(content) => onUpdate((current) => ({ ...current, content }))}
        />
      </div>
      <QuestionImageField
        number={number}
        imageId={question.imageId}
        onChange={(imageId) => onUpdate((current) => ({ ...current, imageId }))}
        onUploading={onUploading}
      />
      <p className="hint option-hint">{t('editor.correctHint')}</p>
      <ul className="option-editors">
        {question.options.map((option, index) => (
          <li key={option.key} className="option-editor">
            <label className="correct-toggle" title={t('editor.optionCorrect', { number: index + 1 })}>
              <input type="checkbox" checked={option.correct} onChange={(event) => setOption(option.key, { correct: event.target.checked })} />
              <span className="visually-hidden">{t('editor.optionCorrect', { number: index + 1 })}</span>
            </label>
            <label className="visually-hidden" htmlFor={`${id}-option-${option.key}`}>
              {t('editor.option', { number: index + 1 })}
            </label>
            <input
              id={`${id}-option-${option.key}`}
              type="text"
              placeholder={t('editor.option', { number: index + 1 })}
              maxLength={MAX_OPTION_LENGTH}
              value={option.text}
              onChange={(event) => setOption(option.key, { text: event.target.value })}
            />
            <button
              className="icon-button ghost-icon danger"
              type="button"
              aria-label={t('editor.removeOption', { number: index + 1 })}
              disabled={question.options.length <= MIN_OPTIONS}
              onClick={() => setOptions((options) => options.filter((each) => each.key !== option.key))}
            >
              <TrashIcon />
            </button>
          </li>
        ))}
      </ul>
      {correctCount > 1 && <p className="hint">{t('editor.multipleNote')}</p>}
      {error !== undefined && <FieldError id={errorId}>{errorText({ code: error, question: number })}</FieldError>}
      <div className="row-actions">
        <button
          className="button ghost small add-option"
          type="button"
          disabled={question.options.length >= MAX_OPTIONS}
          onClick={() => setOptions((options) => [...options, blankOption()])}
        >
          <PlusIcon />
          {t('editor.addOption')}
        </button>
      </div>
    </fieldset>
  )
}
