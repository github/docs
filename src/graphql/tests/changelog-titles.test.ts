import { createElement } from 'react'
import { describe, expect, test, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { load } from 'cheerio'

import { Changelog } from '@/graphql/components/Changelog'

vi.mock('next/router', () => ({
  useRouter: () => ({ locale: 'en', query: {} }),
}))

// The real module pulls in @primer/react CSS, which Node cannot import.
vi.mock('@/frame/components/ui/RenderedHTML/RenderedHTML', () => ({
  RenderedHTML: () => null,
}))

function renderPreviewTitle(title: string) {
  const html = renderToStaticMarkup(
    createElement(Changelog, {
      changelogItems: [
        {
          date: '2021-01-01',
          schemaChanges: [],
          previewChanges: [{ title, changes: ['<p>Field added</p>'] }],
          upcomingChanges: [],
        },
      ],
    }),
  )
  const $ = load(html)
  return $('p').first()
}

describe('Changelog change titles', () => {
  test('shows only the text of a Markdown link', () => {
    const p = renderPreviewTitle(
      'The [Checks preview](/graphql/overview/schema-previews#checks-preview) includes these changes:',
    )
    expect(p.text()).toBe('The Checks preview includes these changes:')
    expect(p.find('a')).toHaveLength(0)
  })

  test('leaves titles without links unchanged', () => {
    const p = renderPreviewTitle('The GitHub Packages preview includes these changes:')
    expect(p.text()).toBe('The GitHub Packages preview includes these changes:')
  })

  test('keeps HTML in link text as text', () => {
    const p = renderPreviewTitle(
      'The [<img src=x onerror=alert(1)>](/graphql) includes these changes:',
    )
    expect(p.find('img')).toHaveLength(0)
    expect(p.text()).toBe('The <img src=x onerror=alert(1)> includes these changes:')
  })
})
