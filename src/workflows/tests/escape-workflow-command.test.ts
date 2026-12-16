import { describe, expect, test } from 'vitest'

import { escapeData, escapeProperty } from '@/workflows/lib/escape-workflow-command'

describe('escapeData', () => {
  test('escapes percent signs, carriage returns, and newlines', () => {
    expect(escapeData('100%\r\nnext line')).toBe('100%25%0D%0Anext line')
  })

  test('escapes percent signs first so existing escapes stay literal', () => {
    expect(escapeData('%0A')).toBe('%250A')
  })

  test('leaves colons and commas alone', () => {
    expect(escapeData('Detail: one, two')).toBe('Detail: one, two')
  })
})

describe('escapeProperty', () => {
  test('escapes colons and commas as well as data characters', () => {
    expect(escapeProperty('content/a,title=x:y%\n.md')).toBe('content/a%2Ctitle=x%3Ay%25%0A.md')
  })

  test('leaves ordinary paths unchanged', () => {
    expect(escapeProperty('content/actions/index.md')).toBe('content/actions/index.md')
  })
})
