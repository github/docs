import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

import { validateJson } from '@/tests/lib/validate-json-schema'
import {
  formatErrors,
  getValidationErrorHash,
  MAX_VALIDATION_ERRORS,
} from '@/events/lib/middleware-errors'
import { schemas } from '../lib/schema'

function pageEventWithExtraProperties(names: string[]) {
  const body: Record<string, unknown> = { type: 'page', context: {} }
  for (const name of names) body[name] = true
  return body
}

function extraPropertyNames(count: number) {
  return Array.from({ length: count }, (_, i) => `extra_${i}`)
}

describe('formatErrors', () => {
  test('should produce objects that match the validation spec', () => {
    const { errors } = validateJson({ type: 'string' }, 0)
    const formattedErrors = formatErrors(errors || [], '')
    for (const formatted of formattedErrors) {
      const { isValid, errors: validationErrors } = validateJson(schemas.validation, formatted)
      if (!isValid) {
        throw new Error(validationErrors?.map((e) => e.message).join(' -- '))
      }
    }
  })

  test('caps the number of formatted errors', () => {
    const body = pageEventWithExtraProperties(extraPropertyNames(50))
    const { errors } = validateJson(schemas.page, body)
    expect(errors!.length).toBeGreaterThan(50)

    const formattedErrors = formatErrors(errors!, body)
    expect(formattedErrors).toHaveLength(MAX_VALIDATION_ERRORS)
    for (const formatted of formattedErrors) {
      expect(formatted.raw).toBe(JSON.stringify(body))
    }
  })
})

describe('getValidationErrorHash', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-09T12:00:01Z'))
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  test('returns the same key for the same errors', () => {
    const body = pageEventWithExtraProperties(['extra_a'])
    const { errors: first } = validateJson(schemas.page, body)
    const { errors: second } = validateJson(schemas.page, body)
    expect(getValidationErrorHash(first!)).toBe(getValidationErrorHash(second!))
  })

  test('returns different keys for different errors', () => {
    const { errors: first } = validateJson(schemas.page, pageEventWithExtraProperties(['extra_a']))
    const { errors: second } = validateJson(schemas.page, pageEventWithExtraProperties(['extra_b']))
    expect(getValidationErrorHash(first!)).not.toBe(getValidationErrorHash(second!))
  })

  test('uses only the first MAX_VALIDATION_ERRORS errors', () => {
    const names = extraPropertyNames(30)
    const { errors: first } = validateJson(schemas.page, pageEventWithExtraProperties(names))
    const { errors: other } = validateJson(
      schemas.page,
      pageEventWithExtraProperties(names.map((name) => `${name}_other`)),
    )
    const second = [
      ...first!.slice(0, MAX_VALIDATION_ERRORS),
      ...other!.slice(MAX_VALIDATION_ERRORS),
    ]
    expect(second).toHaveLength(first!.length)
    expect(JSON.stringify(second.slice(MAX_VALIDATION_ERRORS))).not.toBe(
      JSON.stringify(first!.slice(MAX_VALIDATION_ERRORS)),
    )

    expect(getValidationErrorHash(second)).toBe(getValidationErrorHash(first!))
  })

  test('returns a window and SHA-256 digest for long property names and many errors', () => {
    const longName = validateJson(schemas.page, pageEventWithExtraProperties(['x'.repeat(100_000)]))
    const many = validateJson(schemas.page, pageEventWithExtraProperties(extraPropertyNames(1000)))
    const expectedWindow = Math.floor(new Date('2026-12-09T12:00:01Z').getTime() / 10000)
    const keyPattern = new RegExp(`^${expectedWindow}:[0-9a-f]{64}$`)

    expect(getValidationErrorHash(longName.errors!)).toMatch(keyPattern)
    expect(getValidationErrorHash(many.errors!)).toMatch(keyPattern)
  })
})
