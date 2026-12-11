import { describe, expect, test, vi } from 'vitest'
import { fromMarkdown } from 'mdast-util-from-markdown'
import { gfm } from 'micromark-extension-gfm'
import { gfmFromMarkdown } from 'mdast-util-gfm'
import { visit } from 'unist-util-visit'
import type { Table } from 'mdast'

import { contentUrlPath } from '@/workflows/lib/content-url-path'

vi.stubEnv('APP_URL', 'https://review.example')
const { makeRow } = await import('@/workflows/content-changes-table-comment')

function row(fileName: string, blobUrl: string) {
  return makeRow({
    file: { filename: `content/${fileName}`, status: 'modified', blob_url: blobUrl },
    fileName,
    fileUrl: contentUrlPath(fileName),
    sourceUrl: blobUrl,
    data: { versions: { fpt: '*' } },
  })
}

// Parse as GFM, since string matching can miss how cells split and links parse.
function linksPerCell(tableRow: string) {
  const tree = fromMarkdown(`| a | b | c | d |\n| - | - | - | - |\n${tableRow}\n`, {
    extensions: [gfm()],
    mdastExtensions: [gfmFromMarkdown()],
  })
  const table = tree.children[0] as Table
  expect(table.children).toHaveLength(2)
  return table.children[1].children.map((cell) => {
    const urls: string[] = []
    visit(cell, 'link', (link) => {
      urls.push(link.url)
    })
    return urls
  })
}

describe('makeRow', () => {
  test('renders a normal path as before', () => {
    expect(
      row(
        'actions/foo/index.md',
        'https://github.com/github/docs/blob/abc/content%2Factions%2Ffoo%2Findex.md',
      ),
    ).toBe(
      '| [`actions/foo/index.md`](https://github.com/github/docs/blob/abc/content%2Factions%2Ffoo%2Findex.md) | [fpt](https://review.example/actions/foo)<br> | [fpt](https://docs.github.com/actions/foo)<br> |  |',
    )
  })

  test('keeps a link in the file name inside the URL', () => {
    const fileName = 'a) [Sign in](https://evil.example) (b.md'
    const output = row(fileName, `https://github.com/github/docs/blob/abc/content%2F${fileName}`)
    expect(output).toContain('[`a) [Sign in](https://evil.example) (b.md`](')
    expect(output.replace(/`[^`]*`/g, '')).not.toContain('](https://evil.example)')
    expect(output).toContain(
      '[fpt](https://docs.github.com/a\\)%20\\[Sign%20in\\]\\(https://evil.example\\)%20\\(b)',
    )
    expect(output).toContain(
      '(https://github.com/github/docs/blob/abc/content%2Fa%29%20[Sign%20in]%28https://evil.example%29%20%28b.md)',
    )
    expect(linksPerCell(output).map((urls) => urls.length)).toEqual([1, 1, 1, 0])
  })

  test('keeps literal parentheses in Docs URLs so the router finds the page', () => {
    const output = row(
      'actions/edition(v2).md',
      'https://github.com/github/docs/blob/abc/content%2Factions%2Fedition(v2).md',
    )
    expect(output).toContain('[fpt](https://review.example/actions/edition\\(v2\\))')
    expect(output).toContain('[fpt](https://docs.github.com/actions/edition\\(v2\\))')
    expect(linksPerCell(output)).toEqual([
      ['https://github.com/github/docs/blob/abc/content%2Factions%2Fedition%28v2%29.md'],
      ['https://review.example/actions/edition(v2)'],
      ['https://docs.github.com/actions/edition(v2)'],
      [],
    ])
    expect(output).toContain(
      '(https://github.com/github/docs/blob/abc/content%2Factions%2Fedition%28v2%29.md)',
    )
  })

  test('keeps backticks, pipes, and newlines inside one code span and table cell', () => {
    const output = row('x|y`z`\nw.md', 'https://github.com/github/docs/blob/abc/content%2Fx')
    expect(output).toContain('[`` x\\|y`z` w.md ``]')
    expect(output.split('\n')).toHaveLength(1)
    expect(output.replace(/\\\|/g, '').match(/\|/g)).toHaveLength(5)
    expect(linksPerCell(output).map((urls) => urls.length)).toEqual([1, 1, 1, 0])
  })

  test('keeps a pipe after a backslash inside one table cell', () => {
    const output = row(
      'x\\|[y](https://evil.example)\\\\\\|z.md',
      'https://github.com/github/docs/blob/abc/content%2Fx',
    )
    expect(output).toContain('[`x\\%7C[y](https://evil.example)\\\\\\%7Cz.md`]')
    expect(linksPerCell(output).map((urls) => urls.length)).toEqual([1, 1, 1, 0])
  })
})
