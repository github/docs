import { describe, expect, test } from 'vitest'

import { renderContent } from '@/content-render/index'
import PageClass from '@/frame/lib/page'
import type { Context, Page } from '@/types'

function fakePage(relativePath: string, rawTitle: string): Page {
  return Object.assign(Object.create(PageClass.prototype), {
    relativePath,
    fullPath: `/fake/content/${relativePath}`,
    rawTitle,
    languageCode: 'en',
  }) as Page
}

function contextWithPages(pages: Record<string, Page>): Context {
  return {
    currentLanguage: 'en',
    currentVersion: 'free-pro-team@latest',
    pages,
    redirects: {},
  }
}

describe('AUTOTITLE links in page titles', () => {
  test('resolve a title that links to another page', async () => {
    const context = contextWithPages({
      '/en/get-started/outer': fakePage(
        'get-started/outer.md',
        'About [AUTOTITLE](/get-started/inner)',
      ),
      '/en/get-started/inner': fakePage('get-started/inner.md', 'Inner page'),
    })

    const html = await renderContent('[AUTOTITLE](/get-started/outer)', context)

    expect(html).toContain('About Inner page')
  })

  test('resolve a long chain of titles without a loop', async () => {
    const chainLength = 15
    const pages: Record<string, Page> = {}
    for (let i = 0; i < chainLength; i++) {
      const rawTitle = i === chainLength - 1 ? 'End' : `[AUTOTITLE](/get-started/step-${i + 1})`
      pages[`/en/get-started/step-${i}`] = fakePage(`get-started/step-${i}.md`, rawTitle)
    }

    const html = await renderContent('[AUTOTITLE](/get-started/step-0)', contextWithPages(pages))

    expect(html).toContain('>End</a>')
  })

  test('resolve the same title twice in sibling links', async () => {
    const context = contextWithPages({
      '/en/get-started/outer': fakePage(
        'get-started/outer.md',
        '[AUTOTITLE](/get-started/inner) and [AUTOTITLE](/get-started/inner)',
      ),
      '/en/get-started/inner': fakePage('get-started/inner.md', 'Inner page'),
    })

    const html = await renderContent('[AUTOTITLE](/get-started/outer)', context)

    expect(html).toContain('Inner page and Inner page')
  })

  test('throw instead of recursing forever when a title links to itself', async () => {
    const context = contextWithPages({
      '/en/get-started/loop': fakePage(
        'get-started/loop.md',
        'Loop [AUTOTITLE](/get-started/loop)',
      ),
    })

    await expect(renderContent('[AUTOTITLE](/get-started/loop)', context)).rejects.toThrow(
      "AUTOTITLE link to '/en/get-started/loop' loops back to get-started/loop.md through page titles (get-started/loop.md -> get-started/loop.md)",
    )
  })

  test('throw when two titles link to each other', async () => {
    const context = contextWithPages({
      '/en/get-started/first': fakePage('get-started/first.md', '[AUTOTITLE](/get-started/second)'),
      '/en/get-started/second': fakePage(
        'get-started/second.md',
        '[AUTOTITLE](/get-started/first)',
      ),
    })

    await expect(renderContent('[AUTOTITLE](/get-started/first)', context)).rejects.toThrow(
      '(get-started/first.md -> get-started/second.md -> get-started/first.md)',
    )
  })
})
