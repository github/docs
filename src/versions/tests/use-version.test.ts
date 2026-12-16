import { beforeEach, describe, expect, test, vi } from 'vitest'

const router = vi.hoisted(() => ({
  pathname: '/',
  query: {} as Record<string, string | string[]>,
}))

vi.mock('next/router', () => ({ useRouter: () => router }))

const { DEFAULT_VERSION, useVersion } = await import('@/versions/components/useVersion')

describe('useVersion', () => {
  beforeEach(() => {
    router.pathname = '/'
    router.query = {}
  })

  test('reads versionId from a versioned route', () => {
    router.pathname = '/[versionId]/[productId]'
    router.query = { versionId: 'enterprise-server@3.16', productId: 'admin' }
    expect(useVersion()).toEqual({
      currentVersion: 'enterprise-server@3.16',
      isEnterprise: true,
      isEnterpriseCloud: false,
      isEnterpriseServer: true,
    })
  })

  test('falls back to the default version without a versionId', () => {
    router.pathname = '/[versionId]/[productId]'
    router.query = { productId: 'admin' }
    expect(useVersion().currentVersion).toBe(DEFAULT_VERSION)
  })

  test.each(['/', '/search'])('ignores a versionId query string value on %s', (pathname) => {
    router.pathname = pathname
    router.query = { versionId: 'enterprise-server@3.16' }
    expect(useVersion().currentVersion).toBe(DEFAULT_VERSION)

    router.query = { versionId: 'bogus' }
    expect(useVersion().currentVersion).toBe(DEFAULT_VERSION)
  })

  test('ignores a repeated versionId query string value', () => {
    router.query = { versionId: ['enterprise-server@3.16', 'enterprise-cloud@latest'] }
    expect(useVersion().currentVersion).toBe(DEFAULT_VERSION)

    router.pathname = '/[versionId]/[productId]'
    expect(useVersion().currentVersion).toBe(DEFAULT_VERSION)
  })
})
