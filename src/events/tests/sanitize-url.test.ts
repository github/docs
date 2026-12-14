import { describe, expect, test } from 'vitest'
import { sanitizeSameOriginUrl, sanitizeUrlSearch } from '@/events/components/sanitize-url'

const ORIGIN = 'https://docs.github.com'
// Split so secret scanning does not flag this fake fixture.
const TOKEN = ['ghp_', '1234567890abcdefghij1234567890abcdef'].join('')

describe('sanitizeUrlSearch', () => {
  test('redacts search overlay, search page, and landing filter text', () => {
    expect(sanitizeUrlSearch(`?search-overlay-input=${TOKEN}&search-overlay-open=true`)).toBe(
      '?search-overlay-input=%5BTOKEN%5D&search-overlay-open=true',
    )
    expect(sanitizeUrlSearch(`?query=mail+user%40example.com`)).toBe('?query=mail+%5BEMAIL%5D')
    expect(sanitizeUrlSearch(`?articles-filter=${TOKEN}&articles-page=2`)).toBe(
      '?articles-filter=%5BTOKEN%5D&articles-page=2',
    )
  })

  test('redacts every repeated value and keeps param order', () => {
    expect(sanitizeUrlSearch(`?query=${TOKEN}&debug=1&query=ok&query=${TOKEN}`)).toBe(
      '?query=%5BTOKEN%5D&debug=1&query=ok&query=%5BTOKEN%5D',
    )
  })

  test('replaces Ask AI questions with REDACTED', () => {
    const search = '?search-overlay-input=rotate+my+key&search-overlay-ask-ai=true'
    expect(sanitizeUrlSearch(search)).toBe(
      '?search-overlay-input=REDACTED&search-overlay-ask-ai=true',
    )
    expect(sanitizeUrlSearch('?search-overlay-input=rotate+my+key', true)).toBe(
      '?search-overlay-input=REDACTED',
    )
    expect(sanitizeUrlSearch('?search-overlay-input=rotate+my+key')).toBe(
      '?search-overlay-input=rotate+my+key',
    )
  })

  test('returns the search unchanged when there is nothing to redact', () => {
    for (const search of ['', '?', '?query=git+commit', `?other=${TOKEN}`, '?a=%20b&query=x']) {
      expect(sanitizeUrlSearch(search)).toBe(search)
    }
  })
})

describe('sanitizeSameOriginUrl', () => {
  test('redacts search text in docs URLs and keeps the rest', () => {
    expect(sanitizeSameOriginUrl(`${ORIGIN}/en/search?query=${TOKEN}&page=2#results`, ORIGIN)).toBe(
      `${ORIGIN}/en/search?query=%5BTOKEN%5D&page=2#results`,
    )
  })

  test('leaves other sites and empty values alone', () => {
    const external = `https://example.com/?query=${TOKEN}`
    expect(sanitizeSameOriginUrl(external, ORIGIN)).toBe(external)
    expect(sanitizeSameOriginUrl('', ORIGIN)).toBe('')
  })

  test('returns an empty string for values that are not URLs', () => {
    expect(sanitizeSameOriginUrl('not a url', ORIGIN)).toBe('')
  })

  test('returns docs URLs unchanged when there is nothing to redact', () => {
    const url = `${ORIGIN}/en/search?query=git%20commit`
    expect(sanitizeSameOriginUrl(url, ORIGIN)).toBe(url)
  })
})
