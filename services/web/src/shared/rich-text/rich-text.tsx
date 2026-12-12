import type { ReactNode } from 'react'

import type { RichText as RichTextContent, Run } from '@/shared/types.ts'
import './rich-text.css'

/** Never `dangerouslySetInnerHTML`: text that looks like HTML is shown as the characters it is. */
export function RichText({ value, id, className }: { value: RichTextContent; id?: string; className?: string }) {
  return (
    <div id={id} className={className === undefined ? 'rich-text' : `rich-text ${className}`}>
      {value.paragraphs.map((paragraph, index) => (
        // A paragraph has no identity but its place: the text is read-only here.
        <p key={index}>{paragraph.runs.length === 0 ? <br /> : paragraph.runs.map((run, at) => <RunText key={at} run={run} />)}</p>
      ))}
    </div>
  )
}

function RunText({ run }: { run: Run }) {
  let node: ReactNode = run.text
  if (run.bold) node = <strong>{node}</strong>
  if (run.italic) node = <em>{node}</em>
  if (run.underline) node = <u>{node}</u>
  if (run.size !== undefined) node = <span className={`text-${run.size}`}>{node}</span>
  return node
}
