import { describe, expect, test, vi } from 'vitest'

import { getDOM } from '@/tests/helpers/e2etest'

describe('featuredLinks', () => {
  vi.setConfig({ testTimeout: 60 * 1000 })

  test('Enterprise get-started landing renders', async () => {
    const $ = await getDOM('/en/enterprise-server@latest/get-started')
    expect($('h1').text()).toMatch(/Getting started/)
  })
})

describe('homepage', () => {
  vi.setConfig({ testTimeout: 60 * 1000 })

  test('renders the hero search entry that opens the overlay', async () => {
    const $ = await getDOM('/en')
    const $search = $('[data-testid=homepage-search]')
    expect($search).toHaveLength(1)
  })

  test('renders the "All docs" product grid with links', async () => {
    const $ = await getDOM('/en')
    const $grid = $('[data-testid=product]')
    expect($grid).toHaveLength(1)
    expect($grid.find('h3').length).toBeGreaterThan(0)
    expect($grid.find('a').length).toBeGreaterThan(0)
  })
})
