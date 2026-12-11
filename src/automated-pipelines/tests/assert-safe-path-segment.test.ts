import { describe, expect, test } from 'vitest'

import { assertSafePathSegment } from '@/automated-pipelines/lib/assert-safe-path-segment'

describe('assertSafePathSegment', () => {
  test('accepts REST and webhook names', () => {
    for (const name of ['actions', 'code-scanning', 'branch_protection_rule', 'oidc', 'ghes2']) {
      expect(() => assertSafePathSegment(name, 'category')).not.toThrow()
    }
  })

  test('rejects names that could change the file path', () => {
    for (const name of ['../x', 'a/b', 'a\\b', '..', '.', '', 'name.json', 'two words']) {
      expect(() => assertSafePathSegment(name, 'REST category')).toThrow(
        `Invalid REST category: '${name}'`,
      )
    }
  })

  test('rejects missing names', () => {
    expect(() => assertSafePathSegment(undefined as unknown as string, 'category')).toThrow(
      "Invalid category: 'undefined'",
    )
  })
})
