import { describe, expect, test } from 'vitest'
import type { Response } from 'express'

import { getMainContext } from '@/frame/components/context/MainContext'
import type { ExtendedRequest } from '@/types'

const UI_NAMESPACES = [
  'alerts',
  'header',
  'search',
  'old_search',
  'survey',
  'toc',
  'meta',
  'scroll_button',
  'pages',
  'picker',
  'footer',
  'contribution_cta',
  'support',
  'rest',
  'cookbook_landing',
  'code_tabs',
]

function createRequest(
  cookies: Record<string, string>,
  {
    hostname = 'docs.github.com',
    protocol = 'https',
    xHost,
  }: { hostname?: string; protocol?: string; xHost?: string } = {},
): ExtendedRequest {
  return {
    cookies,
    protocol,
    hostname,
    originalUrl: '/en/get-started/foo/bar',
    get: (name: string) => (name.toLowerCase() === 'x-host' ? xHost : undefined),
    context: {
      site: { data: { ui: Object.fromEntries(UI_NAMESPACES.map((ns) => [ns, {}])) } },
      page: { documentType: 'article', title: 'Bar', permalinks: [] },
      sidebarTree: { title: 'Get started', href: '/en/get-started', childPages: [] },
      enterpriseServerReleases: { releasesWithOldestDeprecationDate: [], releaseCandidate: null },
      enterpriseServerVersions: [],
      allVersions: {},
      currentVersion: 'free-pro-team@latest',
      currentPathWithoutLanguage: '/get-started/foo/bar',
      nonEnterpriseDefaultVersion: 'free-pro-team@latest',
    },
  } as unknown as ExtendedRequest
}

const res = { statusCode: 200 } as Response

describe('getMainContext', () => {
  // Page HTML and _next/data are publicly CDN-cached without varying on Cookie.
  test('does not depend on per-user sidebar cookies', async () => {
    const withCookies = await getMainContext(
      createRequest({
        sidebar_expanded: JSON.stringify({ '/en/get-started': false }),
        sidebar_collapsed: 'true',
      }),
      res,
    )
    const withoutCookies = await getMainContext(createRequest({}), res)

    expect(withCookies).not.toHaveProperty('sidebarExpanded')
    expect(withCookies).not.toHaveProperty('sidebarCollapsed')
    expect(withCookies).toEqual(withoutCookies)
  })

  test('builds fullUrl from the X-Host header instead of the origin hostname', async () => {
    const context = await getMainContext(
      createRequest({}, { hostname: 'docs-internal.github.com', xHost: 'docs.github.com' }),
      res,
    )

    expect(context.fullUrl).toBe('https://docs.github.com/en/get-started/foo/bar')
    expect(context.xHost).toBe('docs.github.com')
  })

  test('keeps the port from X-Host', async () => {
    const context = await getMainContext(
      createRequest({}, { hostname: 'localhost', xHost: 'localhost:4000' }),
      res,
    )

    expect(context.fullUrl).toBe('https://localhost:4000/en/get-started/foo/bar')
  })

  test('falls back to the request hostname without X-Host', async () => {
    const context = await getMainContext(
      createRequest({}, { hostname: 'localhost', protocol: 'http' }),
      res,
    )

    expect(context.fullUrl).toBe('http://localhost/en/get-started/foo/bar')
    expect(context.xHost).toBe('')
  })

  test.each(['', 'bad host'])(
    'uses docs.github.com when the request hostname %j does not parse',
    async (hostname) => {
      const context = await getMainContext(createRequest({}, { hostname }), res)

      expect(context.fullUrl).toBe('https://docs.github.com/en/get-started/foo/bar')
    },
  )

  test.each([
    'docs.github.com/evil',
    'evil.example"><script>alert(1)</script>',
    'user@docs.github.com',
    'docs.github.com:99999',
    'docs.github.com, evil.example',
  ])('ignores invalid X-Host %j', async (xHost) => {
    const context = await getMainContext(createRequest({}, { hostname: 'localhost', xHost }), res)

    expect(context.fullUrl).toBe('https://localhost/en/get-started/foo/bar')
    expect(context.xHost).toBe('')
    expect(() => new URL(context.fullUrl)).not.toThrow()
  })
})
