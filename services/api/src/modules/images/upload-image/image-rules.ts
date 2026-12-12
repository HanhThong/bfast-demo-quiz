import { IMAGE_TYPES, type ImageType } from '../entities/image.entity.js'

export function declaredImageType(header: string | undefined): ImageType | undefined {
  const type = header?.split(';')[0]?.trim().toLowerCase()
  return (IMAGE_TYPES as readonly (string | undefined)[]).includes(type) ? (type as ImageType) : undefined
}

const startsWith = (bytes: Uint8Array, signature: readonly number[], offset = 0): boolean =>
  bytes.length >= offset + signature.length && signature.every((byte, i) => bytes[offset + i] === byte)

const asciiCodes = (text: string): number[] => [...text].map((char) => char.charCodeAt(0))

/** The Content-Type header is not trusted: the magic number is. */
export function matchesImageType(bytes: Uint8Array, type: ImageType): boolean {
  switch (type) {
    case 'image/png':
      return startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
    case 'image/jpeg':
      return startsWith(bytes, [0xff, 0xd8, 0xff])
    case 'image/gif':
      return startsWith(bytes, asciiCodes('GIF87a')) || startsWith(bytes, asciiCodes('GIF89a'))
    case 'image/webp':
      return startsWith(bytes, asciiCodes('RIFF')) && startsWith(bytes, asciiCodes('WEBP'), 8)
  }
}
