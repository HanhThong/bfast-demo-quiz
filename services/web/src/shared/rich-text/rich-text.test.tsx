import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { RichText } from './rich-text.tsx'

describe('drawing formatted text (ST-2.7)', () => {
  it('a <p> per paragraph; bold, italic and underline as <strong>, <em>, <u>; a class per size', () => {
    const { container } = render(
      <RichText
        value={{
          paragraphs: [
            { runs: [{ text: 'Plain ' }, { text: 'bold', bold: true }, { text: ' ' }, { text: 'tilted', italic: true }, { text: ' ' }, { text: 'lined', underline: true }] },
            { runs: [] },
            { runs: [{ text: 'tiny', size: 'small' }, { text: 'big', size: 'large', bold: true }, { text: 'huge', size: 'xlarge' }] },
          ],
        }}
      />,
    )
    const paragraphs = container.querySelectorAll('p')
    expect(paragraphs).toHaveLength(3)
    expect(paragraphs[0]!.textContent).toBe('Plain bold tilted lined')
    expect(container.querySelector('strong')?.textContent).toBe('bold')
    expect(container.querySelector('em')?.textContent).toBe('tilted')
    expect(container.querySelector('u')?.textContent).toBe('lined')
    expect(paragraphs[1]!.querySelector('br')).not.toBeNull()
    expect(container.querySelector('.text-small')?.textContent).toBe('tiny')
    expect(container.querySelector('.text-large strong')?.textContent).toBe('big')
    expect(container.querySelector('.text-xlarge')?.textContent).toBe('huge')
  })

  it('text that looks like HTML is shown as the characters it is', () => {
    const text = '<b>not bold</b><img src=x onerror=alert(1)><script>alert(2)</script>'
    const { container } = render(<RichText value={{ paragraphs: [{ runs: [{ text }] }] }} />)
    expect(container.textContent).toBe(text)
    expect(container.querySelector('b, img, script, strong')).toBeNull()
  })
})
