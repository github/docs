import { describe, expect, test } from 'vitest'

import {
  contentUrlPath,
  escapeDocsUrlPath,
  escapeMarkdownUrl,
} from '@/workflows/lib/content-url-path'

describe('contentUrlPath', () => {
  test('maps the homepage to the root path', () => {
    expect(contentUrlPath('index.md')).toBe('')
  })

  test('drops index.md from category paths', () => {
    expect(contentUrlPath('actions/index.md')).toBe('actions')
  })

  test('drops the .md extension from article paths', () => {
    expect(contentUrlPath('actions/foo.md')).toBe('actions/foo')
  })

  test('keeps file names that end in index', () => {
    expect(contentUrlPath('foo/reindex.md')).toBe('foo/reindex')
  })
})

describe('escapeDocsUrlPath', () => {
  test('leaves normal paths unchanged', () => {
    expect(escapeDocsUrlPath('actions/reference/security/securely-using-pull_request_target')).toBe(
      'actions/reference/security/securely-using-pull_request_target',
    )
  })

  test('keeps parentheses literal for the Docs router but escapes them for Markdown', () => {
    expect(escapeDocsUrlPath('actions/edition(v2)')).toBe('actions/edition\\(v2\\)')
  })

  test('escapes or encodes characters that would end a Markdown link or split a table cell', () => {
    expect(escapeDocsUrlPath('a) [Sign in](https://evil.example) (b')).toBe(
      'a\\)%20\\[Sign%20in\\]\\(https://evil.example\\)%20\\(b',
    )
    expect(escapeDocsUrlPath('x|y <z>\\`\n\u0000')).toBe('x%7Cy%20%3Cz%3E\\\\\\`%0A%00')
  })
})

describe('escapeMarkdownUrl', () => {
  test('leaves an encoded blob URL unchanged', () => {
    const url = 'https://github.com/github/docs/blob/abc123/content%2Factions%2Findex.md'
    expect(escapeMarkdownUrl(url)).toBe(url)
  })

  test('encodes parentheses, angle brackets, pipes, and whitespace', () => {
    expect(
      escapeMarkdownUrl('https://github.com/blob/sha/content%2Fa) [x](y) (b <c>|d\te.md'),
    ).toBe('https://github.com/blob/sha/content%2Fa%29%20[x]%28y%29%20%28b%20%3Cc%3E%7Cd%09e.md')
  })
})
