import { describe, expect, test, vi, beforeEach, afterEach } from 'vitest'
import type { Request, Response } from 'express'

import FailBot from '@/observability/lib/failbot'
import { handleGetSearchResultsError } from '@/search/middleware/search-routes'

const logger = vi.hoisted(() => ({
  error: vi.fn(),
  warn: vi.fn(),
  info: vi.fn(),
  debug: vi.fn(),
}))

vi.mock('@/observability/logger', () => ({
  createLogger: () => logger,
}))

vi.mock('@/observability/lib/failbot', () => ({
  default: { report: vi.fn() },
}))

const ES_ERROR_MESSAGE = 'connect ECONNREFUSED 10.0.0.1:9200 - Local: 10.0.0.2:51234'

function fakeRequest(): Request {
  return { url: '/v1?query=git', path: '/v1' } as unknown as Request
}

function fakeResponse({ headersSent = false } = {}) {
  const res = {
    headersSent,
    status: vi.fn(),
    json: vi.fn(),
  }
  res.status.mockReturnValue(res)
  res.json.mockReturnValue(res)
  return res
}

describe('handleGetSearchResultsError', () => {
  beforeEach(() => {
    vi.mocked(FailBot.report).mockReset()
    logger.error.mockReset()
    logger.warn.mockReset()
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  test('sends a generic error body outside development', async () => {
    vi.stubEnv('NODE_ENV', 'production')
    vi.mocked(FailBot.report).mockReturnValue([Promise.resolve()])
    const res = fakeResponse()

    await handleGetSearchResultsError(
      fakeRequest(),
      res as unknown as Response,
      new Error(ES_ERROR_MESSAGE),
      { indexName: 'github-docs-dotcom-en' },
    )

    expect(res.status).toHaveBeenCalledWith(500)
    expect(res.json).toHaveBeenCalledWith({ error: 'Internal server error' })
    expect(JSON.stringify(res.json.mock.calls)).not.toContain('10.0.0.1')
    const [reportedError, extra] = vi.mocked(FailBot.report).mock.calls[0]
    expect(reportedError.message).toBe(ES_ERROR_MESSAGE)
    expect(extra).toMatchObject({ indexName: 'github-docs-dotcom-en', url: '/v1?query=git' })
  })

  test('sends the error message in development without reporting', async () => {
    vi.stubEnv('NODE_ENV', 'development')
    const res = fakeResponse()

    await handleGetSearchResultsError(
      fakeRequest(),
      res as unknown as Response,
      new Error(ES_ERROR_MESSAGE),
      {},
    )

    expect(res.json).toHaveBeenCalledWith({ error: ES_ERROR_MESSAGE })
    expect(FailBot.report).not.toHaveBeenCalled()
    expect(logger.error).toHaveBeenCalled()
  })

  test('responds before the Failbot report finishes', async () => {
    vi.stubEnv('NODE_ENV', 'production')
    let finishReport: () => void = () => {}
    const pendingReport = new Promise<void>((resolve) => {
      finishReport = resolve
    })
    vi.mocked(FailBot.report).mockReturnValue([pendingReport])
    const res = fakeResponse()

    const handled = handleGetSearchResultsError(
      fakeRequest(),
      res as unknown as Response,
      new Error(ES_ERROR_MESSAGE),
      {},
    )

    expect(res.status).toHaveBeenCalledWith(500)
    expect(res.json).toHaveBeenCalledTimes(1)
    finishReport()
    await handled
  })

  test('logs a warning instead of throwing when options are circular', async () => {
    vi.stubEnv('NODE_ENV', 'production')
    const circular: Record<string, unknown> = {}
    circular.self = circular
    const res = fakeResponse()

    await expect(
      handleGetSearchResultsError(
        fakeRequest(),
        res as unknown as Response,
        new Error(ES_ERROR_MESSAGE),
        { query: circular },
      ),
    ).resolves.toBeUndefined()

    expect(res.json).toHaveBeenCalledWith({ error: 'Internal server error' })
    expect(FailBot.report).not.toHaveBeenCalled()
    const [message, context] = logger.warn.mock.calls[0]
    expect(message).toBe('Failed to report search error to Failbot')
    expect(context).toMatchObject({ path: '/v1' })
    expect(JSON.stringify(context)).not.toContain('query=')
  })

  test('logs a warning instead of throwing when report throws synchronously', async () => {
    vi.stubEnv('NODE_ENV', 'production')
    vi.mocked(FailBot.report).mockImplementation(() => {
      throw new Error('Invalid Haystack URL')
    })
    const res = fakeResponse()

    await expect(
      handleGetSearchResultsError(
        fakeRequest(),
        res as unknown as Response,
        new Error(ES_ERROR_MESSAGE),
        {},
      ),
    ).resolves.toBeUndefined()

    expect(res.json).toHaveBeenCalledWith({ error: 'Internal server error' })
    expect(logger.warn).toHaveBeenCalledWith(
      'Failed to report search error to Failbot',
      expect.objectContaining({ path: '/v1' }),
    )
  })

  test('skips the JSON body and still reports when headers were already sent', async () => {
    vi.stubEnv('NODE_ENV', 'production')
    vi.mocked(FailBot.report).mockReturnValue([Promise.resolve()])
    const res = fakeResponse({ headersSent: true })

    await handleGetSearchResultsError(
      fakeRequest(),
      res as unknown as Response,
      new Error(ES_ERROR_MESSAGE),
      {},
    )

    expect(res.json).not.toHaveBeenCalled()
    expect(logger.warn).toHaveBeenCalledWith(
      'Response headers already sent; unable to send error response.',
      expect.any(Object),
    )
    expect(FailBot.report).toHaveBeenCalledTimes(1)
  })
})
