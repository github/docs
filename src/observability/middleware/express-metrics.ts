import type { Request, Response, NextFunction } from 'express'
import statsd from '@/observability/lib/statsd'

const STAT = 'node.express.router'
const SANITIZE_RE = /[|,]/g
// Clients can send any of Node's HTTP methods, so bucket the rest to keep the tag small.
// The Express.js Datadog dashboard filters on propfind, so it keeps its own value.
const KNOWN_METHODS = new Set([
  'get',
  'head',
  'post',
  'put',
  'patch',
  'delete',
  'options',
  'propfind',
])

// Replaces the deprecated `connect-datadog` package.
// Emits the same metric names so existing Datadog dashboards keep working.
export default function expressMetrics(req: Request, res: Response, next: NextFunction) {
  const start = performance.now()
  let emitted = false
  const emit = () => {
    if (emitted) return
    emitted = true
    const method = req.method.toLowerCase()
    const methodTag = KNOWN_METHODS.has(method) ? method : 'other'
    const tags = [`method:${methodTag}`, `response_code:${res.statusCode}`]
    const route = req.route?.path
      ? (req.baseUrl + String(req.route.path)).replace(SANITIZE_RE, '-')
      : ''
    if (route) tags.push(`route:${route}`)
    statsd.histogram(`${STAT}.response_time`, performance.now() - start, 1, tags)
    statsd.increment(`${STAT}.response_code.${res.statusCode}`, 1, tags)
    statsd.increment(`${STAT}.response_code.all`, 1, tags)
  }
  res.once('finish', emit)
  res.once('close', emit)
  next()
}
