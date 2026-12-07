import { createElement, Fragment } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, test } from 'vitest'

import { renderHitTitle } from '@/search/components/results/highlighted-title'

function render(highlight: string) {
  return renderToStaticMarkup(createElement(Fragment, null, renderHitTitle('unused', highlight)))
}

function renderRaw(title: string) {
  return renderToStaticMarkup(createElement(Fragment, null, renderHitTitle(title)))
}

describe('renderHitTitle', () => {
  test('renders a highlight without marks as text', () => {
    expect(render('Changing the "used by" data & more')).toBe(
      'Changing the &quot;used by&quot; data &amp; more',
    )
  })

  test('renders Elasticsearch <mark> highlights as elements', () => {
    expect(render('About <mark>GitHub</mark> <mark>Actions</mark>')).toBe(
      'About <mark>GitHub</mark> <mark>Actions</mark>',
    )
  })

  test('escapes markup in a highlight instead of rendering it', () => {
    const title =
      '<script src="data:text/javascript,alert(1)"></script><img src=x onerror=alert(1)>'
    const html = render(title)
    expect(html).not.toContain('<script')
    expect(html).not.toContain('<img')
    expect(html).toBe(
      '&lt;script src=&quot;data:text/javascript,alert(1)&quot;&gt;&lt;/script&gt;&lt;img src=x onerror=alert(1)&gt;',
    )
  })

  test('escapes markup inside a mark', () => {
    expect(render('Use <mark><script>alert(1)</script></mark>')).toBe(
      'Use <mark>&lt;script&gt;alert(1)&lt;/script&gt;</mark>',
    )
  })

  test('renders an unhighlighted title as text, including literal <mark>', () => {
    expect(renderRaw('Use <mark>x</mark> & <script>alert(1)</script>')).toBe(
      'Use &lt;mark&gt;x&lt;/mark&gt; &amp; &lt;script&gt;alert(1)&lt;/script&gt;',
    )
  })

  test('falls back to the title when the highlight is empty', () => {
    expect(
      renderToStaticMarkup(createElement(Fragment, null, renderHitTitle('<mark>x</mark>', ''))),
    ).toBe('&lt;mark&gt;x&lt;/mark&gt;')
  })

  test('renders a title with literal mark tags as text, even with a highlight', () => {
    const title = 'Use <mark>x</mark> in GitHub'
    const highlight = 'Use <mark>x</mark> in <mark>GitHub</mark>'
    expect(
      renderToStaticMarkup(createElement(Fragment, null, renderHitTitle(title, highlight))),
    ).toBe('Use &lt;mark&gt;x&lt;/mark&gt; in GitHub')
  })
})
