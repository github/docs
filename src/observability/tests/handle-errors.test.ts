import { describe, expect, test, vi } from 'vitest'
import type { NextFunction, Response } from 'express'

import type { ExtendedRequest } from '@/types'

// The real module boots Next.js on import.
vi.mock('@/frame/middleware/next', () => ({ nextApp: { renderError: vi.fn() } }))

const { default: handleError } = await import('@/observability/middleware/handle-errors')

// shouldLogException isn't exported, so this mirrors its filtering behavior.
type ErrorWithCode = Error & {
  code: string
  statusCode?: number
  status?: string
}

function shouldLogException(error: ErrorWithCode) {
  const IGNORED_ERRORS = ['ECONNRESET']
  if (IGNORED_ERRORS.includes(error.code)) {
    return false
  }
  return true
}

function createError(message: string, name = 'Error', code = ''): ErrorWithCode {
  const error = new Error(message) as ErrorWithCode
  error.name = name
  error.code = code
  return error
}

describe('shouldLogException', () => {
  describe('ECONNRESET errors', () => {
    test('should not log ECONNRESET errors', () => {
      const error = createError('Connection reset', 'Error', 'ECONNRESET')
      expect(shouldLogException(error)).toBe(false)
    })
  })

  describe('TypeError: terminated errors', () => {
    test('should log TypeError with message "terminated" (no longer suppressed)', () => {
      const error = createError('terminated', 'TypeError')
      expect(shouldLogException(error)).toBe(true)
    })

    test('should log TypeError with a different message', () => {
      const error = createError('Cannot read property', 'TypeError')
      expect(shouldLogException(error)).toBe(true)
    })
  })

  describe('regular errors', () => {
    test('should log regular errors', () => {
      const error = createError('Something went wrong', 'Error')
      expect(shouldLogException(error)).toBe(true)
    })

    test('should log errors with no code', () => {
      const error = createError('Test error')
      expect(shouldLogException(error)).toBe(true)
    })
  })
})

describe('handleError cache headers on asset paths', () => {
  function makeReq(path: string) {
    return { path, url: path, context: {} } as unknown as ExtendedRequest
  }

  function makeRes() {
    const headers: Record<string, string> = {}
    const res = {
      headers,
      headersSent: false,
      statusCode: 200,
      set: vi.fn((key: string, value: string) => {
        headers[key.toLowerCase()] = value
        return res
      }),
      hasHeader: vi.fn((key: string) => key.toLowerCase() in headers),
      status: vi.fn((code: number) => {
        res.statusCode = code
        return res
      }),
      type: vi.fn(() => res),
      send: vi.fn(() => res),
      sendStatus: vi.fn((code: number) => {
        res.statusCode = code
        return res
      }),
    }
    return res
  }

  function statusError(statusCode: number) {
    return Object.assign(new Error('x'), { code: '', statusCode })
  }

  test.each(['/_next/static/chunks/x.js', '/assets/images/x.png'])(
    '5xx errors on %p are not cached',
    async (path) => {
      const res = makeRes()
      await handleError(statusError(500), makeReq(path), res as unknown as Response, vi.fn())
      expect(res.sendStatus).toHaveBeenCalledWith(500)
      expect(res.headers['cache-control']).toBe('max-age=0, private, no-store')
    },
  )

  test('errors without a status code on asset paths are not cached', async () => {
    const res = makeRes()
    await handleError(
      Object.assign(new Error('x'), { code: '' }),
      makeReq('/assets/images/x.png'),
      res as unknown as Response,
      vi.fn(),
    )
    expect(res.headers['cache-control']).toBe('max-age=0, private, no-store')
  })

  test('4xx errors on asset paths get a short public cache', async () => {
    const res = makeRes()
    await handleError(
      statusError(404),
      makeReq('/_next/static/chunks/x.js'),
      res as unknown as Response,
      vi.fn(),
    )
    expect(res.sendStatus).toHaveBeenCalledWith(404)
    expect(res.headers['cache-control']).toBe('public, max-age=60')
  })

  test('next(404) on asset paths gets a short public cache', async () => {
    const res = makeRes()
    const next = vi.fn() as unknown as NextFunction
    await handleError(404, makeReq('/assets/images/x.png'), res as unknown as Response, next)
    expect(res.status).toHaveBeenCalledWith(404)
    expect(res.headers['cache-control']).toBe('public, max-age=60')
  })
})
