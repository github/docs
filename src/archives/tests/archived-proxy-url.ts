import type { NextFunction, Response } from 'express'
import { describe, expect, test, vi } from 'vitest'

import { getArchivedProxyUrl } from '@/archives/lib/archived-proxy-url'
import archivedEnterpriseVersions, {
  getArchivedPageProxyUrl,
} from '@/archives/middleware/archived-enterprise-versions'
import { fetchWithRetry } from '@/frame/lib/fetch-utils'
import getRemoteJSON from '@/frame/lib/get-remote-json'
import type { ExtendedRequest } from '@/types'

vi.mock('@/frame/lib/fetch-utils', () => ({
  fetchWithRetry: vi.fn(),
  readBodyWithTimeout: vi.fn(),
}))
vi.mock('@/frame/lib/get-remote-json', () => ({ default: vi.fn() }))

describe('getArchivedProxyUrl', () => {
  test('builds a URL inside the docs-ghes repository', () => {
    expect(getArchivedProxyUrl('/en/enterprise-server@3.5/admin/index.html', '3.5')).toBe(
      'https://github.github.com/docs-ghes-3.5/en/enterprise-server@3.5/admin/index.html',
    )
    expect(getArchivedProxyUrl('/', '2.10')).toBe('https://github.github.com/docs-ghes-2.10/')
  })

  test('rejects literal and percent-encoded dot segments', () => {
    expect(getArchivedProxyUrl('/en/../x/index.html', '3.5')).toBeNull()
    expect(getArchivedProxyUrl('/en/%2e%2e/%2e%2e/x/index.html', '3.5')).toBeNull()
    expect(getArchivedProxyUrl('/en/%2E./.%2e/x/index.html', '3.5')).toBeNull()
    expect(getArchivedProxyUrl('/en/%2e/x/index.html', '3.5')).toBeNull()
  })

  test('rejects encoded slashes and backslashes', () => {
    expect(getArchivedProxyUrl('/en/..%2fx/index.html', '3.5')).toBeNull()
    expect(getArchivedProxyUrl('/en/..%5Cx/index.html', '3.5')).toBeNull()
    expect(getArchivedProxyUrl('/en/..\\x/index.html', '3.5')).toBeNull()
  })

  test('rejects paths that leave the repository prefix', () => {
    expect(getArchivedProxyUrl('-other/index.html', '2.1')).toBeNull()
    expect(getArchivedProxyUrl('', '2.10')).toBeNull()
  })
})

describe('getArchivedPageProxyUrl', () => {
  test('maps 3.x pages to index.html', () => {
    expect(getArchivedPageProxyUrl('/en/enterprise-server@3.5/admin/overview', '3.5')).toBe(
      'https://github.github.com/docs-ghes-3.5/en/enterprise-server@3.5/admin/overview/index.html',
    )
  })

  test('maps 2.13 through 2.17 pages to index.html', () => {
    expect(
      getArchivedPageProxyUrl('/en/enterprise/2.15/user/articles/about-branches', '2.15'),
    ).toBe(
      'https://github.github.com/docs-ghes-2.15/en/enterprise/2.15/user/articles/about-branches/index.html',
    )
  })

  test('maps 2.12 and earlier pages without the version prefix', () => {
    expect(getArchivedPageProxyUrl('/enterprise/2.10/admin/guides', '2.10')).toBe(
      'https://github.github.com/docs-ghes-2.10/admin/guides',
    )
    expect(getArchivedPageProxyUrl('/enterprise/2.10', '2.10')).toBe(
      'https://github.github.com/docs-ghes-2.10/',
    )
  })

  test('maps developer pages without the version prefix', () => {
    expect(getArchivedPageProxyUrl('/enterprise/2.16/developer/v3/repos', '2.16')).toBe(
      'https://github.github.com/docs-ghes-2.16/developer/v3/repos',
    )
  })

  test('rejects encoded dot segments for every release layout', () => {
    expect(
      getArchivedPageProxyUrl('/en/enterprise-server@3.5/%2e%2e/%2e%2e/%2e%2e/x', '3.5'),
    ).toBeNull()
    expect(getArchivedPageProxyUrl('/en/enterprise/2.15/%2e%2e/%2e%2e/%2e%2e/x', '2.15')).toBeNull()
    expect(getArchivedPageProxyUrl('/enterprise/2.10/%2e%2e/x/index.html', '2.10')).toBeNull()
    expect(getArchivedPageProxyUrl('/enterprise/2.16/developer/%2e%2e/%2e%2e/x', '2.16')).toBeNull()
  })
})

describe('archivedEnterpriseVersions rejected paths', () => {
  test.each([
    '/en/enterprise-server@3.5/%2e%2e/%2e%2e/%2e%2e/x',
    '/es/ja/enterprise-server@3.17/%2e%2e/%2e%2e/%2e%2e/x',
    '/en/enterprise-server@2.20/%2e%2e/%2e%2e/%2e%2e/x',
    '/enterprise/2.20/%2e%2e/%2e%2e/x',
    '/en/enterprise/2.15/%2e%2e/%2e%2e/%2e%2e/x',
    '/enterprise/2.10/%2e%2e/x/index.html',
    '/en/enterprise/2.10/%2e%2e/x/index.html',
    '/enterprise/2.16/developer/%2e%2e/%2e%2e/x',
  ])('%s returns a default-cached 404 without upstream requests', async (path) => {
    const headers: Record<string, string> = {}
    const req = {
      path,
      url: path,
      baseUrl: '',
      get: () => undefined,
      context: { userLanguage: 'en' },
    } as unknown as ExtendedRequest
    const res = {
      statusCode: 200,
      body: undefined as unknown,
      set(name: string, value: string) {
        headers[name.toLowerCase()] = value
        return this
      },
      hasHeader(name: string) {
        return name.toLowerCase() in headers
      },
      status(code: number) {
        this.statusCode = code
        return this
      },
      type() {
        return this
      },
      send(body: unknown) {
        this.body = body
        return this
      },
      safeRedirect: vi.fn(),
    }
    const next = vi.fn() as unknown as NextFunction

    await archivedEnterpriseVersions(req, res as unknown as Response, next)

    expect(res.statusCode).toBe(404)
    expect(res.body).toBe('Page not found')
    expect(headers['surrogate-control']).toContain('max-age=600')
    expect(headers['surrogate-control']).not.toContain('immutable')
    expect(next).not.toHaveBeenCalled()
    expect(res.safeRedirect).not.toHaveBeenCalled()
    expect(fetchWithRetry).not.toHaveBeenCalled()
    expect(getRemoteJSON).not.toHaveBeenCalled()
  })
})
