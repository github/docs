import { describe, expect, test, vi } from 'vitest'

import getDataDirectory from '@/data-directory/lib/data-directory'
import { getFeatureVersionsObject } from '@/ghes-releases/scripts/version-utils'

vi.mock('@/data-directory/lib/data-directory', () => ({
  default: vi.fn(() => ({ 'example-feature': { versions: { fpt: '*' } } })),
}))

describe('getFeatureVersionsObject', () => {
  test('reads each feature directory once', () => {
    vi.stubEnv('ROOT', 'src/fixtures/fixtures')

    expect(getFeatureVersionsObject('example-feature')).toEqual({ fpt: '*' })
    expect(getFeatureVersionsObject('missing-feature')).toEqual({})
    expect(getDataDirectory).toHaveBeenCalledTimes(1)

    vi.stubEnv('ROOT', '')
    getFeatureVersionsObject('example-feature')
    expect(getDataDirectory).toHaveBeenCalledTimes(2)
    expect(getDataDirectory).toHaveBeenLastCalledWith('data/features')
    vi.unstubAllEnvs()
  })
})
