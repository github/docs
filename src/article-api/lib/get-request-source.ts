import type { Request } from 'express'

// Any client can set these headers, so only listed values become Datadog tags.
// Each new tag value creates a new custom metric series.
// src/links/components/LinkPreviewPopover.tsx sends X-Request-Source: hovercards.
const KNOWN_REQUEST_SOURCES = new Set(['hovercards'])
const KNOWN_REFERER_HOSTS = new Set(['docs.github.com', 'github.com', 'www.google.com'])

export function getRequestSource(req: Pick<Request, 'get'>): string {
  const requestSource = req.get('X-Request-Source')
  if (requestSource && KNOWN_REQUEST_SOURCES.has(requestSource)) return requestSource

  const referer = req.get('Referer')
  if (!referer) return 'external'
  try {
    const host = new URL(referer).hostname
    if (KNOWN_REFERER_HOSTS.has(host)) return `external-${host}`
  } catch {}
  return 'external-other'
}
