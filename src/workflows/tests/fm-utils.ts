import { describe, expect, test } from 'vitest'

import { hasFrontmatterChange } from '@/workflows/fm-utils'

const base = `---
title: Understanding the search syntax
intro: 'You can construct queries that match specific numbers and words.'
---

Body text.
`

describe('hasFrontmatterChange', () => {
  test('ignores body-only and formatting-only changes', () => {
    expect(hasFrontmatterChange(base, base.replace('Body text.', 'New body text.'))).toBe(false)
    expect(hasFrontmatterChange(base, base.replace(/'/g, '"'))).toBe(false)
  })

  test('detects changed frontmatter values', () => {
    expect(hasFrontmatterChange(base, base.replace('syntax', 'syntax guide'))).toBe(true)
  })

  test('detects broken or invalid frontmatter', () => {
    expect(hasFrontmatterChange(base, `content/search.md${base}`)).toBe(true)
    expect(hasFrontmatterChange(base, base.replace('intro:', 'intro: [:'))).toBe(true)
  })

  test('rejects JavaScript frontmatter without evaluating it', () => {
    const head = '---js\n{ title: (globalThis.frontmatterEvaluated = true) }\n---\n'
    expect(hasFrontmatterChange(base, head)).toBe(true)
    expect('frontmatterEvaluated' in globalThis).toBe(false)
  })
})
