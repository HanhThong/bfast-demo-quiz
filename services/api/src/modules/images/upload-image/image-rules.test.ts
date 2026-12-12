import { describe, expect, it } from 'vitest'
import { declaredImageType, matchesImageType } from './image-rules.js'

const bytesOf = (...parts: (string | number[])[]): Uint8Array =>
  new Uint8Array(parts.flatMap((part) => (typeof part === 'string' ? [...part].map((char) => char.charCodeAt(0)) : part)))

const PNG = bytesOf([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 'rest')
const JPEG = bytesOf([0xff, 0xd8, 0xff, 0xe0], 'rest')
const GIF87 = bytesOf('GIF87a', 'rest')
const GIF89 = bytesOf('GIF89a', 'rest')
const WEBP = bytesOf('RIFF', [0x10, 0, 0, 0], 'WEBPVP8 ')

describe('declaredImageType', () => {
  it('accepts the four image types, ignoring case and parameters', () => {
    expect(declaredImageType('image/png')).toBe('image/png')
    expect(declaredImageType('IMAGE/JPEG; charset=binary')).toBe('image/jpeg')
    expect(declaredImageType('image/webp')).toBe('image/webp')
    expect(declaredImageType('image/gif')).toBe('image/gif')
  })

  it('refuses anything else, SVG included', () => {
    for (const header of [undefined, '', 'image/svg+xml', 'text/plain', 'application/octet-stream', 'image/jpg', 'image/png2']) {
      expect(declaredImageType(header)).toBeUndefined()
    }
  })
})

describe('matchesImageType', () => {
  it('recognises each format by its magic number', () => {
    expect(matchesImageType(PNG, 'image/png')).toBe(true)
    expect(matchesImageType(JPEG, 'image/jpeg')).toBe(true)
    expect(matchesImageType(GIF87, 'image/gif')).toBe(true)
    expect(matchesImageType(GIF89, 'image/gif')).toBe(true)
    expect(matchesImageType(WEBP, 'image/webp')).toBe(true)
  })

  it('refuses bytes that are not the type named', () => {
    expect(matchesImageType(bytesOf('just some text'), 'image/png')).toBe(false)
    expect(matchesImageType(PNG, 'image/jpeg')).toBe(false)
    expect(matchesImageType(JPEG, 'image/png')).toBe(false)
    expect(matchesImageType(bytesOf('GIF88a'), 'image/gif')).toBe(false)
    expect(matchesImageType(bytesOf('RIFF', [0, 0, 0, 0], 'WAVE'), 'image/webp')).toBe(false)
    expect(matchesImageType(bytesOf('<svg xmlns="http://www.w3.org/2000/svg"/>'), 'image/png')).toBe(false)
    expect(matchesImageType(new Uint8Array(), 'image/png')).toBe(false)
    expect(matchesImageType(PNG.subarray(0, 7), 'image/png')).toBe(false)
  })
})
