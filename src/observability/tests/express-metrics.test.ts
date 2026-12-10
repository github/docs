import { EventEmitter } from 'node:events'
import type { NextFunction, Request, Response } from 'express'
import { afterEach, describe, expect, test, vi } from 'vitest'

import statsd from '@/observability/lib/statsd'
import expressMetrics from '@/observability/middleware/express-metrics'

vi.mock('@/observability/lib/statsd', () => ({
  default: { histogram: vi.fn(), increment: vi.fn() },
}))

describe('expressMetrics', () => {
  afterEach(() => {
    vi.clearAllMocks()
  })

  test.each([
    ['GET', 'method:get'],
    ['HEAD', 'method:head'],
    ['POST', 'method:post'],
    ['OPTIONS', 'method:options'],
    ['PROPFIND', 'method:propfind'],
    ['TRACE', 'method:other'],
    ['MKCALENDAR', 'method:other'],
  ])('tags %s requests with %s', (method, expected) => {
    const res = Object.assign(new EventEmitter(), { statusCode: 200 })
    const req = { method, baseUrl: '' } as unknown as Request

    expressMetrics(req, res as unknown as Response, vi.fn() as NextFunction)
    res.emit('finish')

    expect(statsd.increment).toHaveBeenCalledWith('node.express.router.response_code.all', 1, [
      expected,
      'response_code:200',
    ])
  })
})
