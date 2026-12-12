import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { readFailure } from '@/app/failure.ts'
import { formatClock, useAppDispatch, useFailureText } from '@/app/hooks.ts'
import { currentLanguage } from '@/app/i18n/index.ts'
import { screenClosed } from '@/app/screens.ts'
import { FormError } from '@/shared/ui/field-error.tsx'
import { BackIcon } from '@/shared/ui/icons.tsx'
import { Pager } from '@/shared/ui/pager.tsx'
import { useGetTakersQuery } from './takers-api.ts'
import './takers.css'

/** ST-2.6 */
export function TakersScreen({ quizId, title }: { quizId: string; title: string }) {
  const { t, i18n } = useTranslation()
  const dispatch = useAppDispatch()
  const errorText = useFailureText()
  const [page, setPage] = useState(1)
  const { data, error, isLoading } = useGetTakersQuery({ quizId, page }, { refetchOnMountOrArgChange: true })
  const titleId = useId()
  const dateFormat = new Intl.DateTimeFormat(currentLanguage(i18n.resolvedLanguage), { dateStyle: 'short', timeStyle: 'medium' })
  // The API sends them newest first; sorted again so the table never depends on it.
  const takers = data === undefined ? undefined : [...data.items].sort((a, b) => Date.parse(b.submittedAt) - Date.parse(a.submittedAt))
  const pageCount = data === undefined ? 0 : Math.ceil(data.total / data.pageSize)

  return (
    <div className="stack">
      <button className="button ghost back" type="button" onClick={() => dispatch(screenClosed())}>
        <BackIcon />
        {t('common.back')}
      </button>
      <section className="card" aria-labelledby={titleId}>
        <h1 id={titleId}>{t('takers.title')}</h1>
        <p className="quiz-title-line">{title}</p>
        {isLoading && <p className="muted">{t('common.loading')}</p>}
        {error !== undefined && <FormError>{errorText(readFailure(error))}</FormError>}
        {takers !== undefined && takers.length === 0 && <p className="muted">{t('takers.empty')}</p>}
        {takers !== undefined && takers.length > 0 && (
          <div className="table-wrap">
            <table aria-labelledby={titleId}>
              <thead>
                <tr>
                  <th scope="col">{t('takers.name')}</th>
                  <th scope="col">{t('takers.kind')}</th>
                  <th scope="col">{t('takers.score')}</th>
                  <th scope="col">{t('takers.submittedAt')}</th>
                  <th scope="col">{t('takers.duration')}</th>
                </tr>
              </thead>
              <tbody>
                {takers.map((taker) => (
                  <tr key={taker.attemptId}>
                    <td>{taker.name}</td>
                    <td>{taker.isGuest ? t('takers.guest') : t('takers.account')}</td>
                    <td>{t('result.score', { score: taker.score, total: taker.total })}</td>
                    <td>
                      <time dateTime={taker.submittedAt}>{dateFormat.format(new Date(taker.submittedAt))}</time>
                    </td>
                    <td>{formatClock(taker.durationSeconds)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {pageCount > 1 && <Pager page={page} count={pageCount} onTurn={setPage} />}
      </section>
    </div>
  )
}
