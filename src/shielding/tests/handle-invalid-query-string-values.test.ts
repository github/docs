import type { NextFunction, Response } from 'express'
import { afterEach, describe, expect, test, vi } from 'vitest'

import statsd from '@/observability/lib/statsd'
import handleInvalidQuerystringValues from '@/shielding/middleware/handle-invalid-query-string-values'
import type { ExtendedRequest } from '@/types'

vi.mock('@/observability/lib/statsd', () => ({
  default: { increment: vi.fn() },
}))

describe('handleInvalidQuerystringValues metric tags', () => {
  afterEach(() => {
    vi.clearAllMocks()
  })

  test('tags redirects with the key but not the URL or path', () => {
    const res = buildResponse()
    const req = {
      method: 'GET',
      path: '/en/some-random-path-123',
      url: '/en/some-random-path-123?tool=random-123',
      query: { tool: 'random-123' },
    } as unknown as ExtendedRequest

    handleInvalidQuerystringValues(req, res as unknown as Response, vi.fn() as NextFunction)

    expect(res.redirect).toEqual({ status: 302, url: '/en/some-random-path-123' })
    expect(statsd.increment).toHaveBeenCalledWith(
      'middleware.handle_invalid_querystring_values',
      1,
      ['response:302', 'key:tool'],
    )
  })

  test('tags rejected nested values with the response only', () => {
    const res = buildResponse()
    const req = {
      method: 'GET',
      path: '/en/some-random-path-123',
      query: { 'random-key-123': { nested: '1' } },
    } as unknown as ExtendedRequest

    handleInvalidQuerystringValues(req, res as unknown as Response, vi.fn() as NextFunction)

    expect(res.statusCode).toBe(400)
    expect(statsd.increment).toHaveBeenCalledWith(
      'middleware.handle_invalid_querystring_values',
      1,
      ['response:400'],
    )
  })
})

function buildResponse() {
  const res = {
    statusCode: 200,
    redirect: undefined as { status: number; url: string } | undefined,
    hasHeader: vi.fn(() => false),
    set: () => res,
    status(code: number) {
      res.statusCode = code
      return res
    },
    type: () => res,
    send: () => res,
    safeRedirect(status: number, url: string) {
      res.redirect = { status, url }
    },
  }

  return res
}
