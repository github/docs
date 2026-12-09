import { describe, expect, test } from 'vitest'
import type { Request } from 'express'

import { MAX_QUERY_LENGTH } from '@/search/lib/ai-search-constants'
import { getSearchFromRequestParams } from '@/search/lib/search-request-params/get-search-from-request-params'

function fakeRequest(query: Record<string, string>): Request {
  return { query } as unknown as Request
}

// Inherited Object.prototype names must fail validation instead of reaching
// getElasticSearchIndex, which throws a non-validation error.
const PROTOTYPE_KEYS = ['constructor', 'toString', '__proto__', 'hasOwnProperty', 'valueOf']

describe('getSearchFromRequestParams', () => {
  test('accepts a valid version', () => {
    const { indexName, validationErrors } = getSearchFromRequestParams(
      fakeRequest({ query: 'git', version: 'free-pro-team' }),
      'generalSearch',
    )
    expect(validationErrors).toEqual([])
    expect(indexName).toContain('_fpt_en')
  })

  for (const type of ['generalSearch', 'aiSearchAutocomplete'] as const) {
    for (const version of PROTOTYPE_KEYS) {
      test(`rejects version '${version}' for ${type}`, () => {
        const { indexName, validationErrors } = getSearchFromRequestParams(
          fakeRequest({ query: 'git', version }),
          type,
        )
        expect(validationErrors.length).toBe(1)
        expect(validationErrors[0].field).toBe('version')
        expect(indexName).toBe('')
      })
    }
  }

  for (const language of PROTOTYPE_KEYS) {
    test(`rejects language '${language}' for generalSearch`, () => {
      const { indexName, validationErrors } = getSearchFromRequestParams(
        fakeRequest({ query: 'git', language }),
        'generalSearch',
      )
      expect(validationErrors.length).toBe(1)
      expect(validationErrors[0].key).toBe('language')
      expect(indexName).toBe('')
    })
  }

  for (const type of ['generalSearch', 'aiSearchAutocomplete'] as const) {
    test(`accepts a query of exactly MAX_QUERY_LENGTH for ${type}`, () => {
      const { indexName, validationErrors } = getSearchFromRequestParams(
        fakeRequest({ query: 'a'.repeat(MAX_QUERY_LENGTH) }),
        type,
      )
      expect(validationErrors).toEqual([])
      expect(indexName).not.toBe('')
    })

    test(`rejects a query over MAX_QUERY_LENGTH for ${type}`, () => {
      const { indexName, validationErrors } = getSearchFromRequestParams(
        fakeRequest({ query: 'a'.repeat(MAX_QUERY_LENGTH + 1) }),
        type,
      )
      expect(validationErrors).toEqual([
        {
          error: `Query exceeds maximum length of ${MAX_QUERY_LENGTH} characters`,
          key: 'query',
        },
      ])
      expect(indexName).toBe('')
    })

    test(`rejects a forced query over MAX_QUERY_LENGTH for ${type}`, () => {
      const longQuery = 'a'.repeat(MAX_QUERY_LENGTH + 1)
      const { indexName, validationErrors } = getSearchFromRequestParams(fakeRequest({}), type, {
        query: longQuery,
      })
      expect(validationErrors.length).toBe(1)
      expect(validationErrors[0].key).toBe('query')
      expect(indexName).toBe('')
    })
  }

  // Count UTF-16 code units like the search box maxLength, so each emoji counts as 2.
  test('counts multibyte characters by UTF-16 code units', () => {
    const atLimit = '🚀'.repeat(MAX_QUERY_LENGTH / 2)
    expect(
      getSearchFromRequestParams(fakeRequest({ query: atLimit }), 'generalSearch').validationErrors,
    ).toEqual([])
    const overLimit = getSearchFromRequestParams(
      fakeRequest({ query: `${atLimit}a` }),
      'generalSearch',
    )
    expect(overLimit.validationErrors.length).toBe(1)
    expect(overLimit.validationErrors[0].key).toBe('query')
  })

  test('accepts a forced empty query for aiSearchAutocomplete', () => {
    const { indexName, validationErrors } = getSearchFromRequestParams(
      fakeRequest({}),
      'aiSearchAutocomplete',
      { query: '' },
    )
    expect(validationErrors).toEqual([])
    expect(indexName).not.toBe('')
  })
})
