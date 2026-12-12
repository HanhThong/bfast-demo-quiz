import { useTranslation } from 'react-i18next'

import { BackIcon, ChevronRightIcon } from '@/shared/ui/icons.tsx'
import { pageNumbers } from '@/shared/ui/page-numbers.ts'
import './pager.css'

export function Pager({ page, count, onTurn }: { page: number; count: number; onTurn: (page: number) => void }) {
  const { t } = useTranslation()
  return (
    <nav className="pager" aria-label={t('home.pages')}>
      <button className="button ghost pager-step" type="button" disabled={page <= 1} onClick={() => onTurn(page - 1)}>
        <BackIcon />
        {t('home.previous')}
      </button>
      <ol className="pager-pages">
        {pageNumbers(page, count).map((each, index) =>
          each === null ? (
            <li key={`gap-${index}`} className="pager-gap" aria-hidden="true">
              …
            </li>
          ) : (
            <li key={each}>
              <button
                className="pager-page"
                type="button"
                aria-label={t('home.pageNumber', { page: each })}
                aria-current={each === page ? 'page' : undefined}
                onClick={() => onTurn(each)}
              >
                {each}
              </button>
            </li>
          ),
        )}
      </ol>
      <button className="button ghost pager-step" type="button" disabled={page >= count} onClick={() => onTurn(page + 1)}>
        {t('home.next')}
        <ChevronRightIcon />
      </button>
    </nav>
  )
}
