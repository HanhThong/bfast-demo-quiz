import { useTranslation } from 'react-i18next'

import './question-image.css'

export function QuestionImage({ imageId, number }: { imageId: string; number: number }) {
  const { t } = useTranslation()
  return <img className="question-image" src={`/api/images/${encodeURIComponent(imageId)}`} alt={t('common.questionImage', { number })} />
}
