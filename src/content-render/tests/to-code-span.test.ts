import { describe, expect, test } from 'vitest'
import { fromMarkdown } from 'mdast-util-from-markdown'
import type { InlineCode, Paragraph } from 'mdast'

import { toCodeSpan } from '@/content-render/lib/to-code-span'

function parseCodeSpan(markdown: string): string {
  const paragraph = fromMarkdown(markdown).children[0] as Paragraph
  return (paragraph.children[0] as InlineCode).value
}

describe('toCodeSpan', () => {
  test('uses single backticks for plain values', () => {
    expect(toCodeSpan('pull_request')).toBe('`pull_request`')
  })

  test.each(['pull_request', 'before`after', '``double', '`edge`', ' padded ', '; ', ' '])(
    'round trips %j through Markdown',
    (value) => {
      expect(parseCodeSpan(toCodeSpan(value))).toBe(value)
    },
  )
})
