import type { ErrorCode } from '@/app/i18n/index.ts'

// The API checks again, on the bytes rather than the type the browser names.

export const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'] as const
export const MAX_IMAGE_BYTES = 2 * 1024 * 1024

export const IMAGE_ACCEPT = IMAGE_TYPES.join(',')

export function checkImageFile(file: { type: string; size: number }): ErrorCode | null {
  if (!(IMAGE_TYPES as readonly string[]).includes(file.type)) return 'IMAGE_INVALID'
  if (file.size > MAX_IMAGE_BYTES) return 'IMAGE_TOO_LARGE'
  return null
}
