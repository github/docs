import { describe, expect, test } from 'vitest'

import { getRequestSource } from '@/article-api/lib/get-request-source'

describe('getRequestSource', () => {
  test.each<[string, Record<string, string>, string]>([
    ['hovercards header', { 'X-Request-Source': 'hovercards' }, 'hovercards'],
    ['no headers', {}, 'external'],
    ['unknown header without Referer', { 'X-Request-Source': 'random-123' }, 'external'],
    ['GitHub Referer', { Referer: 'https://github.com/github/docs' }, 'external-github.com'],
    ['Docs Referer', { Referer: 'https://docs.github.com/en' }, 'external-docs.github.com'],
    ['Google Referer', { Referer: 'https://www.google.com/' }, 'external-www.google.com'],
    ['unlisted Referer', { Referer: 'https://random-123.example/' }, 'external-other'],
    ['invalid Referer', { Referer: 'not a url' }, 'external-other'],
    [
      'unknown header with unlisted Referer',
      { 'X-Request-Source': 'random-123', Referer: 'https://random-123.example/' },
      'external-other',
    ],
  ])('%s', (_name, headers, expected) => {
    expect(getRequestSource({ get: (name: string) => headers[name] } as never)).toBe(expected)
  })
})
