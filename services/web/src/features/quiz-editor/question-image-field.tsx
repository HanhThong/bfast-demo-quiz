import { useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { readFailure } from '@/app/failure.ts'
import type { Failure } from '@/app/failure.ts'
import { useFailureText } from '@/app/hooks.ts'
import { QuestionImage } from '@/shared/rich-text/question-image.tsx'
import { FieldError } from '@/shared/ui/field-error.tsx'
import { ImageIcon, TrashIcon } from '@/shared/ui/icons.tsx'
import { IMAGE_ACCEPT, checkImageFile } from './image-rules.ts'
import { useUploadImageMutation } from './quiz-editor-api.ts'

type QuestionImageFieldProps = {
  number: number
  imageId: string | null
  onChange: (imageId: string | null) => void
  onUploading: (pending: boolean) => void
}

/** ST-2.7: on an error the question keeps the image it had. */
export function QuestionImageField({ number, imageId, onChange, onUploading }: QuestionImageFieldProps) {
  const { t } = useTranslation()
  const errorText = useFailureText()
  const [upload, { isLoading }] = useUploadImageMutation()
  const [failure, setFailure] = useState<Failure | null>(null)
  const input = useRef<HTMLInputElement>(null)
  const id = useId()
  const errorId = `${id}-error`
  const statusId = `${id}-status`

  const choose = () => input.current?.click()

  const send = async (file: File) => {
    const refused = checkImageFile(file)
    if (refused !== null) {
      setFailure({ code: refused })
      return
    }
    setFailure(null)
    onUploading(true)
    try {
      const { id: uploaded } = await upload(file).unwrap()
      onChange(uploaded)
    } catch (error) {
      setFailure(readFailure(error))
    } finally {
      onUploading(false)
    }
  }

  const describedBy = [isLoading ? statusId : null, failure !== null ? errorId : null].filter((each) => each !== null).join(' ') || undefined

  return (
    <div className="image-field">
      <input
        ref={input}
        className="visually-hidden"
        type="file"
        accept={IMAGE_ACCEPT}
        tabIndex={-1}
        aria-hidden="true"
        onChange={(event) => {
          const file = event.target.files?.[0]
          // Cleared, so choosing the same file again is a change too.
          event.target.value = ''
          if (file !== undefined) void send(file)
        }}
      />
      {imageId !== null && (
        <figure className="image-preview">
          <QuestionImage imageId={imageId} number={number} />
        </figure>
      )}
      <div className="image-actions">
        {imageId === null ? (
          <button className="button ghost small" type="button" disabled={isLoading} aria-describedby={describedBy} onClick={choose}>
            <ImageIcon />
            {t('editor.addImage')}
          </button>
        ) : (
          <>
            <button className="button ghost small" type="button" disabled={isLoading} aria-describedby={describedBy} onClick={choose}>
              <ImageIcon />
              {t('editor.changeImage')}
            </button>
            <button className="button ghost small danger" type="button" disabled={isLoading} onClick={() => onChange(null)}>
              <TrashIcon />
              {t('editor.removeImage')}
            </button>
          </>
        )}
        {isLoading ? (
          <span className="muted image-status" id={statusId} role="status">
            {t('editor.uploadingImage')}
          </span>
        ) : (
          imageId === null && <span className="hint image-status">{t('editor.imageHint')}</span>
        )}
      </div>
      {failure !== null && <FieldError id={errorId}>{errorText(failure)}</FieldError>}
    </div>
  )
}
