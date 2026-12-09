import { EventEmitter } from 'node:events'
import type { NextFunction, Response } from 'express'
import { afterEach, describe, expect, test, vi } from 'vitest'

import statsd from '@/observability/lib/statsd'
import abort from '@/frame/middleware/abort'
import type { ExtendedRequest } from '@/types'

vi.mock('@/observability/lib/statsd', () => ({
  default: { increment: vi.fn() },
}))

describe('abort middleware', () => {
  afterEach(() => {
    vi.clearAllMocks()
  })

  test('tags the category for a matched page and never tags the path', () => {
    const next = runAbort({
      path: '/en/actions/get-started',
      pagePath: '/en/actions/get-started',
      context: { page: {}, currentCategory: 'get-started' },
    })

    expect(statsd.increment).toHaveBeenCalledWith('middleware.abort', 1, ['product:get-started'])
    expect(next).toHaveBeenLastCalledWith(expect.objectContaining({ statusCode: 499 }))
  })

  test('sends no tags when no page matched', () => {
    runAbort({
      path: '/en/not-a-real-page-123',
      pagePath: '/en/not-a-real-page-123',
      context: { currentCategory: 'not-a-real-page-123' },
    })

    expect(statsd.increment).toHaveBeenCalledWith('middleware.abort', 1, [])
  })
})

function runAbort(fields: Record<string, unknown>) {
  const req = Object.assign(new EventEmitter(), fields)
  const next = vi.fn() as NextFunction

  abort(req as unknown as ExtendedRequest, {} as Response, next)
  req.emit('aborted')

  return next
}
