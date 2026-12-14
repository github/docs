import { createElement } from 'react'
import { describe, expect, test } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { load } from 'cheerio'

import { Spinner } from '@/frame/components/ui/Spinner'
import type { SpinnerProps } from '@/frame/components/ui/Spinner'

function render(props: SpinnerProps = {}) {
  return load(renderToStaticMarkup(createElement(Spinner, props)))
}

describe('Spinner', () => {
  test('renders one hidden, unfocusable svg with no text', () => {
    const $ = render()
    const svg = $('svg')
    expect(svg.length).toBe(1)
    expect(svg.attr('aria-hidden')).toBe('true')
    expect(svg.attr('focusable')).toBe('false')
    expect(svg.text()).toBe('')
  })

  test('has no role or accessible name', () => {
    const svg = render()('svg')
    expect(svg.attr('role')).toBeUndefined()
    expect(svg.attr('aria-label')).toBeUndefined()
    expect(svg.attr('aria-labelledby')).toBeUndefined()
  })

  test('defaults to medium and follows the size prop', () => {
    expect(render()('svg').attr('data-size')).toBe('medium')
    expect(render({ size: 'small' })('svg').attr('data-size')).toBe('small')
    expect(render({ size: 'large' })('svg').attr('data-size')).toBe('large')
  })

  test('merges className with the module class', () => {
    const classes = (render({ className: 'custom' })('svg').attr('class') ?? '').split(' ')
    expect(classes).toContain('custom')
    expect(classes.length).toBe(2)
  })
})
