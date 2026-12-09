import fs from 'fs'

import { describe, expect, test } from 'vitest'

import { liquid } from '@/content-render/index'
import { renderTitle } from '@/dev-toc/render-title'

describe('dev TOC titles', () => {
  test('escape quotes and ampersands in text and title attributes', async () => {
    const renderedFullTitle = await renderTitle('Changing the "used by" data & more')
    const html = await liquid.parseAndRender(fs.readFileSync('src/dev-toc/layout.html', 'utf8'), {
      allVersions: { fpt: { versionTitle: 'Free' } },
      currentVersion: 'fpt',
      currentEnglishTree: { childPages: [{ page: {}, renderedFullTitle }] },
    })

    const escaped = 'Changing the &quot;used by&quot; data &amp; more'
    expect(html).toContain(`<summary>${escaped}</summary>`)
    expect(html).toContain(`<li title="${escaped}"`)
    expect(html).not.toContain('"used by"')
  })
})
