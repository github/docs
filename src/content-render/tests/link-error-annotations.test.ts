import { afterEach, describe, expect, test, vi } from 'vitest'

import type { Context, Page } from '@/types'

describe('link error annotations', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllEnvs()
    vi.resetModules()
  })

  test('escapes the file property so a comma cannot add properties', async () => {
    vi.stubEnv('LOG_ERROR_ANNOTATIONS', 'true')
    vi.resetModules()
    const { renderContent } = await import('@/content-render/index')
    const { TitleFromAutotitleError } = await import('@/content-render/unified/rewrite-local-links')
    const fs = await import('fs')

    const template = `# Title

[AUTOTITLE](/missing/page)`
    vi.spyOn(fs.default, 'readFileSync').mockReturnValue(template)
    vi.spyOn(fs.default, 'existsSync').mockReturnValue(true)
    const write = vi.spyOn(process.stdout, 'write').mockImplementation(() => true)

    const context = {
      currentLanguage: 'en',
      currentVersion: 'free-pro-team@latest',
      pages: {} as Record<string, Page>,
      redirects: {} as Record<string, string>,
      page: { fullPath: '/fake/a,title=Forged.md' } as unknown as Context['page'],
    } as Context

    await expect(renderContent(template, context)).rejects.toBeInstanceOf(TitleFromAutotitleError)

    const annotations = write.mock.calls
      .map((call) => String(call[0]))
      .filter((output) => output.startsWith('::error'))
    expect(annotations).toHaveLength(1)
    expect(annotations[0]).toMatch(
      /^::error file=\/fake\/a%2Ctitle=Forged\.md,line=3,title=Link Resolution Error::/,
    )
    expect(annotations[0].trimEnd()).not.toContain('\n')
  }, 60_000)
})
