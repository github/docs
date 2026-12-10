import { describe, expect, test } from 'vitest'

import { get, getDOM } from '@/tests/helpers/e2etest'

const homeLink = '[data-testid="desktop-header"] a[aria-label="Github Home"]'

describe('versionId query string', () => {
  test.each([
    '/en?versionId=bogus',
    '/en?versionId=a&versionId=b',
    '/en/search?versionId=bogus',
    '/en/search?versionId=a&versionId=b',
  ])('unversioned route ignores it: %s', async (url) => {
    const res = await get(url, { followRedirects: false })
    expect(res.statusCode).toBe(200)
  })

  test('unversioned route renders the default version', async () => {
    const $ = await getDOM('/en?versionId=enterprise-cloud@latest')
    expect($(homeLink).attr('href')).toBe('/en')
  })

  test('versioned route keeps the version from the path', async () => {
    const $ = await getDOM(
      '/en/enterprise-cloud@latest/get-started/start-your-journey/what-is-github?versionId=free-pro-team@latest',
    )
    expect($.res.statusCode).toBe(200)
    expect($(homeLink).attr('href')).toBe('/en/enterprise-cloud@latest')
  })
})
