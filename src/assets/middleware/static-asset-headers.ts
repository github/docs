import path from 'path'

import type { Response } from 'express'

// express.static serves assets before Helmet runs, so assets get no CSP by default.
// Opening an asset directly, such as an SVG, then runs in a sandbox without scripts.
// CSP on an image response does not apply when a page renders it with <img>.
const CONTENT_SECURITY_POLICY = "default-src 'none'; style-src 'unsafe-inline'; sandbox"

// Chrome blocks its PDF viewer in sandboxed documents, so PDFs only get nosniff.
const NO_CSP_EXTENSIONS = new Set(['.pdf'])

export default function setStaticAssetHeaders(res: Response, filePath: string) {
  res.setHeader('X-Content-Type-Options', 'nosniff')
  if (!NO_CSP_EXTENSIONS.has(path.extname(filePath).toLowerCase())) {
    res.setHeader('Content-Security-Policy', CONTENT_SECURITY_POLICY)
  }
}
