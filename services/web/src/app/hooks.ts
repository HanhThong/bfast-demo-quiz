import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useDispatch, useSelector } from 'react-redux'

import type { Failure } from '@/app/failure.ts'
import { isKnownErrorCode } from '@/app/i18n/index.ts'
import type { AppDispatch, RootState } from '@/app/store.ts'

// Use these throughout the app instead of plain useDispatch/useSelector.
export const useAppDispatch = useDispatch.withTypes<AppDispatch>()
export const useAppSelector = useSelector.withTypes<RootState>()

/** A code the catalogue does not know shows the generic message, never the code or a raw key (AC-4.2.2). */
export function useFailureText(): (failure: Failure | string | null | undefined) => string {
  const { t } = useTranslation()
  return (failure) => {
    if (failure === null || failure === undefined) return ''
    const { code, question } = typeof failure === 'string' ? { code: failure, question: undefined } : failure
    if (code === null || !isKnownErrorCode(code)) return t('common.genericError')
    return t(`errors.${code}`, { question: question ?? '' })
  }
}

export function useNow(intervalMs: number, active = true): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!active) return
    const timer = window.setInterval(() => setNow(Date.now()), intervalMs)
    return () => window.clearInterval(timer)
  }, [intervalMs, active])
  return now
}

export function formatClock(totalSeconds: number): string {
  const seconds = Math.max(0, Math.floor(totalSeconds))
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}
