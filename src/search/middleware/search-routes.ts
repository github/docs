// API /search routes. The /search page uses general-search-middleware.ts instead.
import express, { Request, Response } from 'express'

import FailBot from '@/observability/lib/failbot'
import { toError } from '@/observability/lib/to-error'
import catchMiddlewareError from '@/observability/middleware/catch-middleware-error'
import { generalSearchRoute } from '@/search/lib/routes/general-search-route'
import { aiSearchAutocompleteRoute } from '@/search/lib/routes/ai-search-autocomplete-route'
import { combinedSearchRoute } from '@/search/lib/routes/combined-search-route'
import { createLogger } from '@/observability/logger'

const logger = createLogger(import.meta.url)
const router = express.Router()

router.get('/legacy', (req: Request, res: Response) => {
  res.status(410).send('Use /api/search/v1 instead.')
})

router.get('/v1', catchMiddlewareError(generalSearchRoute))

router.get('/ai-search-autocomplete/v1', catchMiddlewareError(aiSearchAutocompleteRoute))

// Combined search avoids a second frontend request for autocomplete suggestions.
router.get('/combined-search/v1', catchMiddlewareError(combinedSearchRoute))

export async function handleGetSearchResultsError(
  req: Request,
  res: Response,
  error: unknown,
  options: unknown,
) {
  const errorMessage = error instanceof Error ? error.message : String(error)
  const isDevelopment = process.env.NODE_ENV === 'development'
  // Skip writing a JSON 500 after any response has already started.
  if (!res.headersSent) {
    // Elasticsearch errors can include internal hosts and ports, so only show them locally.
    res.status(500).json({ error: isDevelopment ? errorMessage : 'Internal server error' })
  } else {
    logger.warn('Response headers already sent; unable to send error response.', {
      url: req.url,
      message: errorMessage,
    })
  }

  if (isDevelopment) {
    logger.error('Error calling getSearchResults', { options, error })
    return
  }
  // Report after responding, since Failbot delivery can take about 30 seconds.
  try {
    const extra: Record<string, unknown> =
      options && typeof options === 'object' && !Array.isArray(options)
        ? Object.fromEntries(
            Object.entries(options as Record<string, unknown>).map(([k, v]) => [
              k,
              v && typeof v === 'object' ? JSON.stringify(v) : v,
            ]),
          )
        : { options: typeof options === 'object' ? JSON.stringify(options) : options }
    extra.url = req.url
    const errorForReport = error instanceof Error ? error : new Error(errorMessage)
    const reports = FailBot.report(errorForReport, extra)
    if (reports) await Promise.all(reports)
  } catch (reportError) {
    // Building the report can throw, such as JSON.stringify on circular options.
    logger.warn('Failed to report search error to Failbot', {
      path: req.path,
      error: toError(reportError),
    })
  }
}

router.get('/', (req: Request, res: Response) => {
  res.safeRedirect(307, req.originalUrl.replace('/search', '/search/v1'))
})

router.get('/ai-search-autocomplete', (req: Request, res: Response) => {
  res.safeRedirect(
    307,
    req.originalUrl.replace('/search/ai-search-autocomplete', '/search/ai-search-autocomplete/v1'),
  )
})

router.get('/combined-search', (req: Request, res: Response) => {
  res.safeRedirect(
    307,
    req.originalUrl.replace('/search/combined-search', '/search/combined-search/v1'),
  )
})

export default router
