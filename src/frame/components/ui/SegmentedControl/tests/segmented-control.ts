import { createElement } from 'react'
import { describe, expect, test } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { load } from 'cheerio'

import { SegmentedControl } from '@/frame/components/ui/SegmentedControl'

const LABEL = 'Example language selector for List artifacts for a repository'

function render(selected: string, className?: string) {
  const html = renderToStaticMarkup(
    createElement(SegmentedControl, {
      'aria-label': LABEL,
      className,
      children: ['cURL', 'JavaScript', 'GitHub CLI'].map((label) =>
        createElement(SegmentedControl.Button, {
          key: label,
          selected: label === selected,
          children: label,
        }),
      ),
    }),
  )
  return load(html)
}

describe('SegmentedControl', () => {
  test('renders a labelled list of type=button buttons', () => {
    const $ = render('cURL')
    expect($('ul').attr('aria-label')).toBe(LABEL)
    expect($('ul > li > button').length).toBe(3)
    $('button').each((i, el) => {
      expect($(el).attr('type')).toBe('button')
    })
    expect(
      $('button')
        .map((i, el) => $(el).text())
        .get(),
    ).toEqual(['cURL', 'JavaScript', 'GitHub CLI'])
  })

  test('marks only the selected button as current', () => {
    const $ = render('JavaScript')
    expect(
      $('button')
        .map((i, el) => $(el).attr('aria-current'))
        .get(),
    ).toEqual(['false', 'true', 'false'])
    expect($('li[data-selected]').text()).toBe('JavaScript')
    expect($('li[data-selected]').length).toBe(1)
  })

  test('merges the caller class onto the list', () => {
    const $ = render('cURL', 'mb-2')
    expect($('ul').hasClass('mb-2')).toBe(true)
    expect($('ul').attr('class')).not.toBe('mb-2')
  })
})
