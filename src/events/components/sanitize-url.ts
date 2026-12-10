import { sanitizeSearchQuery } from '@/search/lib/sanitize-search-query'

// The search page, the search overlay, and landing page filters keep typed text in these params.
const SEARCH_TEXT_PARAMS = new Set(['query', 'search-overlay-input', 'articles-filter'])

// Ask AI questions are fully redacted in analytics, matching the Ask AI search event.
export function sanitizeUrlSearch(search: string, isAskAI = false): string {
  const params = new URLSearchParams(search)
  const redactInput = isAskAI || params.getAll('search-overlay-ask-ai').includes('true')
  let changed = false
  const entries = [...params].map(([key, value]) => {
    if (!SEARCH_TEXT_PARAMS.has(key)) return [key, value]
    const sanitized =
      redactInput && key === 'search-overlay-input' && value
        ? 'REDACTED'
        : sanitizeSearchQuery(value)
    if (sanitized !== value) changed = true
    return [key, sanitized]
  })
  return changed ? `?${new URLSearchParams(entries)}` : search
}

// Only docs URLs put search text in these params.
export function sanitizeSameOriginUrl(url: string, origin: string, isAskAI = false): string {
  let parsed: URL
  try {
    parsed = new URL(url)
  } catch {
    // The event schema rejects values that are not URLs.
    return ''
  }
  if (parsed.origin !== origin) return url
  const search = sanitizeUrlSearch(parsed.search, isAskAI)
  if (search === parsed.search) return url
  parsed.search = search
  return parsed.href
}
