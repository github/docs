import fs from 'fs/promises'
import os from 'os'
import path from 'path'

import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

import createTree from '@/frame/lib/create-tree'
import { setCategoryApplicableVersions } from '@/frame/lib/page-data'
import type { Page, UnversionedTree } from '@/types'

const logger = vi.hoisted(() => ({ error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() }))
vi.mock('@/observability/logger', () => ({ createLogger: () => logger }))

const contentDir = 'src/fixtures/fixtures/content'

function flattenPages(tree: UnversionedTree): Page[] {
  return [tree.page, ...tree.childPages.flatMap(flattenPages)]
}

function stubTree(relativePath: string, versions: string[], childPages: UnversionedTree[] = []) {
  const page = {
    relativePath,
    languageCode: 'en',
    title: relativePath,
    applicableVersions: versions,
    permalinks: [],
  } as unknown as Page
  return { page, children: [], childPages } as UnversionedTree
}

describe('createTree', () => {
  test('reuses every unchanged page from the previous tree', async () => {
    const first = (await createTree(contentDir)) as UnversionedTree
    const second = (await createTree(contentDir, undefined, first)) as UnversionedTree

    const firstPages = flattenPages(first)
    const secondPages = flattenPages(second)
    expect(firstPages.length).toBeGreaterThan(1)
    expect(secondPages.length).toBe(firstPages.length)
    const notReused = secondPages.filter((page, i) => page !== firstPages[i])
    expect(notReused.map((page) => page.relativePath)).toEqual([])
  })

  test('revisits a declared child that an earlier build skipped', async () => {
    const first = (await createTree(contentDir)) as UnversionedTree
    const declared = [...first.children]
    const skipped = declared[1]
    // Missing early-access content leaves this shape: declared children kept, rendered list filtered.
    first.page.children = declared.filter((child) => child !== skipped)
    first.childPages.splice(1, 1)

    const second = (await createTree(contentDir, undefined, first)) as UnversionedTree

    expect(second.page).toBe(first.page)
    expect(second.children).toEqual(declared)
    expect(second.page.children).toEqual(declared)
    expect(second.childPages.length).toBe(declared.length)
    const previousPages = new Set(first.childPages.map((tree) => tree.page))
    const reused = second.childPages.filter((tree) => previousPages.has(tree.page))
    expect(reused.length).toBe(declared.length - 1)
  })

  test('warns once for missing early-access content across rebuilds', async () => {
    const missingPath = 'content/early-access/does-not-exist'
    logger.warn.mockClear()

    expect(await createTree(missingPath)).toBeUndefined()
    expect(await createTree(missingPath)).toBeUndefined()

    expect(logger.warn).toHaveBeenCalledTimes(1)
  })

  test('stores the file mtime on the page', async () => {
    const tree = (await createTree(contentDir)) as UnversionedTree
    const { mtimeMs } = await fs.stat(tree.page.fullPath)
    expect(tree.page.mtime).toBe(mtimeMs)
  })
})

describe('createTree children cycles', () => {
  let tempContentDir: string

  async function writeIndex(dir: string, children: string[]) {
    const childLines = children.map((child) => `  - ${child}\n`).join('')
    await fs.mkdir(path.join(tempContentDir, dir), { recursive: true })
    await fs.writeFile(
      path.join(tempContentDir, dir, 'index.md'),
      `---\ntitle: ${dir || 'Home'}\nversions:\n  fpt: '*'\nchildren:\n${childLines}---\n`,
    )
  }

  beforeEach(async () => {
    tempContentDir = await fs.mkdtemp(path.join(os.tmpdir(), 'create-tree-'))
  })

  afterEach(async () => {
    await fs.rm(tempContentDir, { recursive: true, force: true })
  })

  test('builds a subtree that appears under two branches', async () => {
    await writeIndex('', ['/first', '/second'])
    await writeIndex('first', ['/content/shared'])
    await writeIndex('second', ['/content/shared'])
    await writeIndex('shared', ['/leaf'])
    await fs.writeFile(
      path.join(tempContentDir, 'shared', 'leaf.md'),
      "---\ntitle: Leaf\nversions:\n  fpt: '*'\n---\n",
    )

    const tree = (await createTree(tempContentDir)) as UnversionedTree

    const relativePaths = flattenPages(tree).map((page) => page.relativePath)
    expect(relativePaths.filter((p) => p === 'shared/leaf.md')).toHaveLength(2)
  })

  test('throws when two index pages list each other as children', async () => {
    await writeIndex('', ['/first'])
    await writeIndex('first', ['/content/second'])
    await writeIndex('second', ['/content/first'])

    await expect(createTree(tempContentDir)).rejects.toThrow(
      "Cycle in 'children' frontmatter: first/index.md appears among its own descendants (first/index.md -> second/index.md -> first/index.md)",
    )
  })
})

describe('setCategoryApplicableVersions', () => {
  test('narrows a category to the versions of its children', () => {
    const category = stubTree(
      'rest/credentials/index.md',
      ['free-pro-team@latest', 'enterprise-cloud@latest', 'enterprise-server@3.20'],
      [
        stubTree('rest/credentials/article.md', [
          'free-pro-team@latest',
          'enterprise-cloud@latest',
        ]),
      ],
    )
    const root = stubTree('index.md', ['free-pro-team@latest'], [category])

    setCategoryApplicableVersions(root)

    expect(category.page.applicableVersions).toEqual([
      'free-pro-team@latest',
      'enterprise-cloud@latest',
    ])
    expect(category.page.permalinks.map((permalink) => permalink.pageVersion)).toEqual([
      'free-pro-team@latest',
      'enterprise-cloud@latest',
    ])
  })

  test('carries a leaf version change up through an already narrowed tree', () => {
    const allVersions = ['free-pro-team@latest', 'enterprise-cloud@latest']
    const article = stubTree('rest/credentials/article.md', ['free-pro-team@latest'])
    const category = stubTree('rest/credentials/index.md', allVersions, [article])
    const product = stubTree('rest/index.md', allVersions, [category])
    const root = stubTree('index.md', allVersions, [product])
    setCategoryApplicableVersions(root)
    expect(product.page.applicableVersions).toEqual(['free-pro-team@latest'])

    article.page.applicableVersions = allVersions
    setCategoryApplicableVersions(root)

    expect(category.page.applicableVersions).toEqual(allVersions)
    expect(product.page.applicableVersions).toEqual(allVersions)
  })

  test('ignores the versions of cross-product children', () => {
    const ownVersions = ['free-pro-team@latest', 'enterprise-cloud@latest']
    const crossProductChild = stubTree('rest/pulls/pulls.md', [
      ...ownVersions,
      'enterprise-server@3.20',
    ])
    crossProductChild.crossProductChild = true
    const landing = stubTree('pull-requests/stacked/index.md', ownVersions, [
      stubTree('pull-requests/stacked/article.md', ownVersions),
      crossProductChild,
    ])
    const root = stubTree('index.md', ownVersions, [landing])

    setCategoryApplicableVersions(root)

    expect(landing.page.applicableVersions).toEqual(ownVersions)
  })

  test('keeps original versions when every child is cross-product', () => {
    const crossProductChild = stubTree('copilot/article.md', [
      'free-pro-team@latest',
      'enterprise-server@3.20',
    ])
    crossProductChild.crossProductChild = true
    const landing = stubTree('landing/index.md', ['free-pro-team@latest'], [crossProductChild])
    const root = stubTree('index.md', ['free-pro-team@latest'], [landing])

    setCategoryApplicableVersions(root)

    expect(landing.page.applicableVersions).toEqual(['free-pro-team@latest'])
  })

  test('skips a category without a childPages array, as in translated trees', () => {
    const leafCategory = stubTree('rest/empty/index.md', ['free-pro-team@latest'])
    delete (leafCategory as Partial<UnversionedTree>).childPages
    const root = stubTree('index.md', ['free-pro-team@latest'], [leafCategory])

    expect(() => setCategoryApplicableVersions(root)).not.toThrow()
    expect(leafCategory.page.applicableVersions).toEqual(['free-pro-team@latest'])
  })
})
