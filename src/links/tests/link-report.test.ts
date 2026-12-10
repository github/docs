import { describe, expect, test } from 'vitest'
import {
  type BrokenLink,
  type GroupedBrokenLinks,
  groupBrokenLinks,
  groupExternalLinksByDomain,
  generateInternalLinkReport,
  generateExternalLinkReport,
  reportToMarkdown,
  generatePRComment,
  generateSampleReports,
  classifyFixStrategy,
  mergeInternalLinkReports,
  mergeVersionedLinkFlaws,
  describeVersions,
  inlineCode,
  isLinkCheckerComment,
} from '../lib/link-report'
import { extractLinksFromMarkdown } from '@/links/lib/extract-links'

describe('groupBrokenLinks', () => {
  test('groups links by target href', () => {
    const links: BrokenLink[] = [
      { href: '/path/a', file: 'content/one.md', lines: [10] },
      { href: '/path/b', file: 'content/two.md', lines: [20] },
      { href: '/path/a', file: 'content/three.md', lines: [30] },
    ]

    const groups = groupBrokenLinks(links)

    expect(groups).toHaveLength(2)
    const groupA = groups.find((g) => g.target === '/path/a')
    expect(groupA?.occurrences).toHaveLength(2)
  })

  test('sorts occurrences by file path', () => {
    const links: BrokenLink[] = [
      { href: '/path/a', file: 'content/z-file.md', lines: [1] },
      { href: '/path/a', file: 'content/a-file.md', lines: [1] },
      { href: '/path/a', file: 'content/m-file.md', lines: [1] },
    ]

    const groups = groupBrokenLinks(links)

    expect(groups[0].occurrences[0].file).toBe('content/a-file.md')
    expect(groups[0].occurrences[1].file).toBe('content/m-file.md')
    expect(groups[0].occurrences[2].file).toBe('content/z-file.md')
  })

  test('marks redirect links as warnings', () => {
    const links: BrokenLink[] = [
      {
        href: '/old/path',
        file: 'content/one.md',
        lines: [10],
        isRedirect: true,
        redirectTarget: '/new/path',
      },
    ]

    const groups = groupBrokenLinks(links)

    expect(groups[0].isWarning).toBe(true)
    expect(groups[0].suggestion).toContain('/new/path')
  })

  test('sorts errors before warnings', () => {
    const links: BrokenLink[] = [
      { href: '/warning', file: 'a.md', lines: [1], isRedirect: true },
      { href: '/error', file: 'b.md', lines: [1] },
    ]

    const groups = groupBrokenLinks(links)

    expect(groups[0].target).toBe('/error')
    expect(groups[1].target).toBe('/warning')
  })

  test('creates suggestion from redirects map', () => {
    const links: BrokenLink[] = [{ href: '/old', file: 'a.md', lines: [1], isRedirect: true }]
    const redirects = { '/old': '/new' }

    const groups = groupBrokenLinks(links, redirects)

    expect(groups[0].suggestion).toContain('/new')
  })
})

describe('groupExternalLinksByDomain', () => {
  test('groups links by domain', () => {
    const links: BrokenLink[] = [
      { href: 'https://example.com/page1', file: 'a.md', lines: [1] },
      { href: 'https://example.com/page2', file: 'b.md', lines: [2] },
      { href: 'https://other.org/page', file: 'c.md', lines: [3] },
    ]

    const groups = groupExternalLinksByDomain(links)

    expect(groups).toHaveLength(2)
    const exampleGroup = groups.find((g) => g.target === 'example.com')
    expect(exampleGroup?.occurrences).toHaveLength(2)
  })

  test('sorts by occurrence count (most first)', () => {
    const links: BrokenLink[] = [
      { href: 'https://few.com/a', file: 'a.md', lines: [1] },
      { href: 'https://many.com/a', file: 'b.md', lines: [1] },
      { href: 'https://many.com/b', file: 'c.md', lines: [1] },
      { href: 'https://many.com/c', file: 'd.md', lines: [1] },
    ]

    const groups = groupExternalLinksByDomain(links)

    expect(groups[0].target).toBe('many.com')
    expect(groups[0].occurrences).toHaveLength(3)
  })

  test('handles invalid URLs', () => {
    const links: BrokenLink[] = [
      { href: 'not-a-valid-url', file: 'a.md', lines: [1] },
      { href: 'also-invalid', file: 'b.md', lines: [2] },
    ]

    const groups = groupExternalLinksByDomain(links)

    expect(groups).toHaveLength(1)
    expect(groups[0].target).toBe('invalid-urls')
    expect(groups[0].occurrences).toHaveLength(2)
  })
})

describe('generateInternalLinkReport', () => {
  test('generates correct title and counts', () => {
    const links: BrokenLink[] = [
      { href: '/broken', file: 'a.md', lines: [1] },
      { href: '/redirect', file: 'b.md', lines: [2], isRedirect: true },
    ]

    const report = generateInternalLinkReport(links)

    expect(report.title).toBe('Internal Link Check: 1 broken, 1 redirects')
    expect(report.uniqueTargets).toBe(2)
    expect(report.totalOccurrences).toBe(2)
  })

  test('generates correct summary for mixed issues', () => {
    const links: BrokenLink[] = [
      { href: '/broken1', file: 'a.md', lines: [1] },
      { href: '/broken2', file: 'b.md', lines: [2] },
      { href: '/redirect', file: 'c.md', lines: [3], isRedirect: true },
    ]

    const report = generateInternalLinkReport(links)

    expect(report.summary).toContain('2** broken link')
    expect(report.summary).toContain('1** redirect')
  })

  test('includes action URL when provided', () => {
    const report = generateInternalLinkReport([], { actionUrl: 'https://example.com/run/123' })

    expect(report.actionUrl).toBe('https://example.com/run/123')
  })

  test('handles empty links', () => {
    const report = generateInternalLinkReport([])

    expect(report.groups).toHaveLength(0)
    expect(report.summary).toContain('valid')
  })

  test('labels the title with version and language when supplied', () => {
    // Concatenated version reports need labelled titles so sections stay identifiable.
    const report = generateInternalLinkReport([{ href: '/broken', file: 'a.md', lines: [1] }], {
      version: 'enterprise-server@3.21',
      language: 'en',
    })

    expect(report.title).toBe(
      'Internal Link Check (enterprise-server@3.21 en): 1 broken, 0 redirects',
    )
  })

  test('omits the label when no version or language is supplied', () => {
    const report = generateInternalLinkReport([])

    expect(report.title).toBe('Internal Link Check: 0 broken, 0 redirects')
  })
})

describe('createRedirectSuggestion', () => {
  const linkTo = (href: string, redirectTarget: string): BrokenLink[] => [
    { href, file: 'a.md', lines: [1], isRedirect: true, redirectTarget },
  ]

  test('does not tell authors to hardcode a version', () => {
    // Updating to the new path would bake 3.21 into content and break on the next release.
    const report = generateInternalLinkReport(
      linkTo('/admin/all-releases', '/enterprise-server@3.21/admin/all-releases'),
    )

    const suggestion = report.groups[0].suggestion
    expect(suggestion).toContain('Leave the link versionless')
    expect(suggestion).not.toContain('Consider updating to the new path')
  })

  test('still suggests updating a genuine rename', () => {
    const report = generateInternalLinkReport(linkTo('/old-name', '/new-name'))

    expect(report.groups[0].suggestion).toContain('Consider updating to the new path')
  })

  test('treats a version-only change as version resolution, not a rename', () => {
    const report = generateInternalLinkReport(
      linkTo('/billing/set-up', '/enterprise-cloud@latest/billing/set-up'),
    )

    expect(report.groups[0].suggestion).toContain('Leave the link versionless')
  })

  test('treats a same-version path change as a rename', () => {
    const report = generateInternalLinkReport(
      linkTo('/enterprise-server@3.21/old', '/enterprise-server@3.21/new'),
    )

    expect(report.groups[0].suggestion).toContain('Consider updating to the new path')
  })
})

describe('generateExternalLinkReport', () => {
  test('generates correct title with domain count', () => {
    const links: BrokenLink[] = [
      { href: 'https://a.com/page', file: 'a.md', lines: [1] },
      { href: 'https://b.org/page', file: 'b.md', lines: [2] },
    ]

    const report = generateExternalLinkReport(links)

    expect(report.title).toContain('2 domains')
    expect(report.uniqueTargets).toBe(2)
  })

  test('includes self-referential groups when provided', () => {
    const report = generateExternalLinkReport([], {
      selfReferentialLinks: [{ href: 'https://docs.github.com/en', file: 'a.md', lines: [1] }],
    })

    expect(report.selfReferentialGroups).toHaveLength(1)
    expect(report.selfReferentialGroups?.[0].target).toBe('https://docs.github.com/en')
  })
})

describe('reportToMarkdown', () => {
  test('includes header with title and summary', () => {
    const report = generateInternalLinkReport([{ href: '/broken', file: 'a.md', lines: [1] }])

    const markdown = reportToMarkdown(report)

    expect(markdown).toContain('# Internal Link Check')
    expect(markdown).toContain('broken link')
  })

  test('includes action URL when provided', () => {
    const report = generateInternalLinkReport([{ href: '/broken', file: 'a.md', lines: [1] }], {
      actionUrl: 'https://github.com/org/repo/actions/runs/123',
    })

    const markdown = reportToMarkdown(report)

    expect(markdown).toContain('[View Details]')
    expect(markdown).toContain('actions/runs/123')
  })

  test('includes table of contents for large external reports', () => {
    const links: BrokenLink[] = Array.from({ length: 10 }, (_, i) => ({
      href: `https://example${i}.com/path`,
      file: `content/${i}.md`,
      lines: [i],
    }))

    const report = generateExternalLinkReport(links)
    const markdown = reportToMarkdown(report, true)

    expect(markdown).toContain('Quick Navigation')
  })

  test('internal reports navigate by fix strategy instead of a per-link table of contents', () => {
    const links: BrokenLink[] = Array.from({ length: 10 }, (_, i) => ({
      href: `/path/${i}`,
      file: `content/${i}.md`,
      lines: [i],
    }))

    const report = generateInternalLinkReport(links)
    const markdown = reportToMarkdown(report)

    expect(markdown).not.toContain('Quick Navigation')
    expect(markdown).toContain('## Start here')
  })

  test('formats groups with file tables', () => {
    const links: BrokenLink[] = [
      { href: '/broken', file: 'content/actions/index.md', lines: [42, 55] },
    ]

    const report = generateInternalLinkReport(links)
    const markdown = reportToMarkdown(report)

    expect(markdown).toContain('| File | Line(s) |')
    expect(markdown).toContain('`content/actions/index.md`')
    expect(markdown).toContain('42, 55')
  })

  test('shows no issues message for empty report', () => {
    const report = generateInternalLinkReport([])
    const markdown = reportToMarkdown(report)

    expect(markdown).toContain('No issues found')
  })

  test('external reports still render a broken links section', () => {
    const links: BrokenLink[] = [
      { href: 'https://broken.example/page', file: 'a.md', lines: [1] },
      { href: 'https://other.example/page', file: 'b.md', lines: [2] },
    ]

    const report = generateExternalLinkReport(links)
    const markdown = reportToMarkdown(report, true)

    expect(markdown).toContain('## ❌ Broken Links')
    expect(markdown).toContain('broken.example')
  })

  test('external domain sections list each broken URL with its own status', () => {
    const links: BrokenLink[] = [
      {
        href: 'https://example.com/a',
        file: 'content/x.md',
        lines: [10],
        statusCode: 404,
        errorMessage: 'HTTP 404',
      },
      {
        href: 'https://example.com/b',
        file: 'content/y.md',
        lines: [20],
        errorMessage: 'Request timed out or failed',
      },
      { href: 'https://example.com/c|d', file: 'content/x.md', lines: [30], statusCode: 500 },
    ]

    const markdown = reportToMarkdown(generateExternalLinkReport(links), true)

    expect(markdown).toContain('**Found in 2 files:**')
    expect(markdown).toContain('| File | Line(s) | URL | Status |')
    expect(markdown).toContain('| `content/x.md` | 10 | `https://example.com/a` | HTTP 404 |')
    expect(markdown).toContain(
      '| `content/y.md` | 20 | `https://example.com/b` | Request timed out or failed |',
    )
    expect(markdown).toContain('| `content/x.md` | 30 | `https://example.com/c\\|d` | HTTP 500 |')
    expect(markdown).not.toContain('**Status:**')
  })

  test('includes potential internal links section with no broken links', () => {
    const report = generateExternalLinkReport([], {
      selfReferentialLinks: [{ href: 'https://docs.github.com/en', file: 'a.md', lines: [1] }],
    })
    const markdown = reportToMarkdown(report, true)

    expect(markdown).toContain('Potential Internal Links')
    expect(markdown).not.toContain('No issues found')
  })

  test('shows unique file count for potential internal links', () => {
    const report = generateExternalLinkReport([], {
      selfReferentialLinks: [
        { href: 'https://docs.github.com/en', file: 'a.md', lines: [1] },
        { href: 'https://docs.github.com/en', file: 'a.md', lines: [2] },
      ],
    })
    const markdown = reportToMarkdown(report, true)

    expect(markdown).toContain('Found in 1 file')
  })
})

describe('generatePRComment', () => {
  test('returns empty string for no broken links', () => {
    const comment = generatePRComment([])

    expect(comment).toBe('')
  })

  test('includes broken link section for errors', () => {
    const links: BrokenLink[] = [{ href: '/broken', file: 'a.md', lines: [10] }]

    const comment = generatePRComment(links)

    expect(comment).toContain('Broken Link')
    expect(comment).toContain('`/broken`')
    expect(comment).toContain('`a.md`')
    expect(comment).toContain('line 10')
  })

  test('includes redirect section for warnings', () => {
    const links: BrokenLink[] = [
      { href: '/old', file: 'a.md', lines: [1], isRedirect: true, redirectTarget: '/new' },
    ]

    const comment = generatePRComment(links)

    // Redirects get a compact summary with an info icon.
    expect(comment).toContain('redirect')
    expect(comment).toContain('ℹ️')
  })

  test('limits occurrences to 3 per group', () => {
    const links: BrokenLink[] = Array.from({ length: 5 }, (_, i) => ({
      href: '/broken',
      file: `file${i}.md`,
      lines: [i],
    }))

    const comment = generatePRComment(links)

    expect(comment).toContain('file0.md')
    expect(comment).toContain('file1.md')
    expect(comment).toContain('file2.md')
    expect(comment).not.toContain('file3.md')
    expect(comment).toContain('and 2 more')
  })

  test('includes hidden marker for comment updates', () => {
    const links: BrokenLink[] = [{ href: '/broken', file: 'a.md', lines: [1] }]

    const comment = generatePRComment(links)

    expect(comment).toContain('<!-- link-checker-pr-comment -->')
  })

  test('includes action URL when provided', () => {
    const links: BrokenLink[] = [{ href: '/broken', file: 'a.md', lines: [1] }]

    const comment = generatePRComment(links, { actionUrl: 'https://example.com/run' })

    expect(comment).toContain('[View full details]')
    expect(comment).toContain('https://example.com/run')
  })

  test('renders a cross-page anchor section with versions', () => {
    const comment = generatePRComment([], {
      brokenAnchors: [
        {
          href: '/actions/foo#gone',
          file: 'content/actions/bar.md',
          lines: [12],
          versions: ['enterprise-server@3.17', 'free-pro-team@latest'],
        },
      ],
    })

    expect(comment).toContain('broken cross-page anchor')
    expect(comment).toContain('`/actions/foo#gone`')
    expect(comment).toContain('content/actions/bar.md')
    expect(comment).toContain('line 12')
    expect(comment).toContain('enterprise-server@3.17')
    expect(comment).toContain('<!-- link-checker-pr-comment -->')
  })

  test('returns a comment when only anchors are broken', () => {
    const comment = generatePRComment([], {
      brokenAnchors: [
        { href: '/a#x', file: 'content/a.md', lines: [1], versions: ['free-pro-team@latest'] },
      ],
    })

    expect(comment).not.toBe('')
    expect(comment).toContain('⚓')
  })

  test('limits anchor occurrences to 10', () => {
    const brokenAnchors = Array.from({ length: 13 }, (_, i) => ({
      href: `/a#x${i}`,
      file: `content/file${i}.md`,
      lines: [i],
      versions: ['free-pro-team@latest'],
    }))

    const comment = generatePRComment([], { brokenAnchors })

    expect(comment).toContain('file0.md')
    expect(comment).toContain('file9.md')
    expect(comment).not.toContain('file10.md')
    expect(comment).toContain('and 3 more')
  })

  test('anchor wording tracks the blocking mode', () => {
    // FAIL_ON_ANCHOR_FLAW controls whether anchor text says advisory or failing.
    const brokenAnchors = [
      { href: '/a#x', file: 'content/a.md', lines: [1], versions: ['free-pro-team@latest'] },
    ]

    const advisory = generatePRComment([], { brokenAnchors })
    expect(advisory).toContain('Not blocking yet')
    expect(advisory).not.toContain('This check is failing')

    const blocking = generatePRComment([], { brokenAnchors, anchorsBlocking: true })
    expect(blocking).toContain('This check is failing')
    expect(blocking).not.toContain('Not blocking yet')
  })
})

describe('generateSampleReports', () => {
  test('generates valid sample reports', () => {
    const samples = generateSampleReports()

    expect(samples.internal.report.groups.length).toBeGreaterThan(0)
    expect(samples.internal.markdown).toContain('Internal Link Check')
    expect(samples.internal.markdown).toContain('/old/broken/path')

    expect(samples.external.report.groups.length).toBeGreaterThan(0)
    expect(samples.external.markdown).toContain('External Link Check')
    expect(samples.external.markdown).toContain('example.com')

    expect(samples.prComment).toContain('Link Check Results')
    expect(samples.prComment).toContain('link-checker-pr-comment')
  })
})

describe('classifyFixStrategy', () => {
  const group = (over: Partial<Parameters<typeof classifyFixStrategy>[0]>) =>
    ({ target: '/x', occurrences: [], isWarning: false, ...over }) as Parameters<
      typeof classifyFixStrategy
    >[0]

  test('a redirect with a known destination is codemod work', () => {
    expect(
      classifyFixStrategy(
        group({
          isWarning: true,
          occurrences: [
            { href: '/old', file: 'a.md', lines: [1], isRedirect: true, redirectTarget: '/new' },
          ],
        }),
      ),
    ).toBe('codemod')
  })

  test('a redirect with no resolved destination is not codemod work', () => {
    expect(
      classifyFixStrategy(
        group({ isWarning: true, occurrences: [{ href: '/old', file: 'a.md', lines: [1] }] }),
      ),
    ).toBe('decide')
  })

  test('a link carrying a fragment is an anchor problem', () => {
    expect(
      classifyFixStrategy(
        group({
          target: '/page#gone',
          occurrences: [{ href: '/page#gone', file: 'a.md', lines: [1] }],
        }),
      ),
    ).toBe('anchor')
  })

  test('a plain broken link needs a human', () => {
    expect(
      classifyFixStrategy(group({ occurrences: [{ href: '/x', file: 'a.md', lines: [1] }] })),
    ).toBe('decide')
  })
})

describe('internal report grouped by fix strategy', () => {
  const links: BrokenLink[] = [
    {
      href: '/old-actions',
      file: 'actions/foo.md',
      lines: [1],
      isRedirect: true,
      redirectTarget: '/new-actions',
    },
    {
      href: '/old-admin',
      file: 'admin/bar.md',
      lines: [2],
      isRedirect: true,
      redirectTarget: '/new-admin',
    },
    { href: '/page#renamed', file: 'actions/baz.md', lines: [3] },
    { href: '/nowhere', file: 'issues/qux.md', lines: [4] },
  ]

  const markdown = reportToMarkdown(generateInternalLinkReport(links))

  test('leads with a summary of the buckets', () => {
    expect(markdown).toContain('## Start here')
    expect(markdown).toContain('1. Run the codemod')
    expect(markdown).toContain('2. Fix stale anchors')
    expect(markdown).toContain('3. Pick a destination')
  })

  test('gives a runnable command scoped to the affected docsets', () => {
    expect(markdown).toContain(
      'npm run update-internal-links -- content/actions --keep-stale-fragments --dont-set-autotitle',
    )
    expect(markdown).toContain(
      'npm run update-internal-links -- content/admin --keep-stale-fragments --dont-set-autotitle',
    )
    // content/issues appears only in the manual bucket, so it is not a codemod target.
    expect(markdown).not.toContain('npm run update-internal-links -- content/issues ')
  })

  test('collapses codemod work into one table instead of a section per link', () => {
    expect(markdown).toContain('| `/old-actions` | `/new-actions` | 1 |')
    expect(markdown).not.toContain('### ⚠️ `/old-actions`')
  })

  test('keeps per-file detail for the links a human has to judge', () => {
    expect(markdown).toContain('### ❌ `/nowhere`')
    expect(markdown).toContain('`issues/qux.md`')
  })
})

describe('codemod command scoping', () => {
  const redirectLink = (docset: string): BrokenLink => ({
    href: `/old-${docset}`,
    file: `${docset}/page.md`,
    lines: [1],
    isRedirect: true,
    redirectTarget: `/new-${docset}`,
  })

  test('paths are rooted at content, since the checker reports content-relative files', () => {
    const markdown = reportToMarkdown(generateInternalLinkReport([redirectLink('actions')]))

    expect(markdown).toContain('npm run update-internal-links -- content/actions ')
    expect(markdown).not.toContain('npm run update-internal-links -- actions ')
  })

  test('falls back to a single pass when too many docsets are affected', () => {
    const docsets = Array.from({ length: 12 }, (_, i) => `docset-${i}`)
    const markdown = reportToMarkdown(generateInternalLinkReport(docsets.map(redirectLink)))

    expect(markdown).toContain(
      'npm run update-internal-links -- content --keep-stale-fragments --dont-set-autotitle',
    )
    expect(markdown).toContain('That covers 12 docsets in one pass.')
    expect(markdown).toContain('`content/docset-0`')
  })

  test('includes data/reusables when a link has no source line in the page', () => {
    const markdown = reportToMarkdown(
      generateInternalLinkReport([{ ...redirectLink('actions'), lines: [0] }]),
    )

    expect(markdown).toContain('npm run update-internal-links -- content/actions ')
    expect(markdown).toContain('npm run update-internal-links -- data/reusables ')
  })

  test('leaves out data/reusables when every link has a source line', () => {
    const markdown = reportToMarkdown(generateInternalLinkReport([redirectLink('actions')]))

    expect(markdown).not.toContain('data/reusables')
  })

  test('single pass covers data/reusables when a link has no source line', () => {
    const docsets = Array.from({ length: 12 }, (_, i) => `docset-${i}`)
    const links = docsets.map(redirectLink)
    links[0] = { ...links[0], lines: [0] }
    const markdown = reportToMarkdown(generateInternalLinkReport(links))

    expect(markdown).toContain(
      'npm run update-internal-links -- content data/reusables --keep-stale-fragments --dont-set-autotitle',
    )
  })
})

describe('mergeInternalLinkReports', () => {
  const reportFor = (version: string, links: BrokenLink[]) => ({
    version,
    report: generateInternalLinkReport(links, { version }),
  })

  const shared: BrokenLink = {
    href: '/old',
    file: 'actions/a.md',
    lines: [1],
    isRedirect: true,
    redirectTarget: '/new',
  }

  test('a link broken in every version becomes one group, not one per version', () => {
    const merged = mergeInternalLinkReports([
      reportFor('fpt', [shared]),
      reportFor('ghes', [shared]),
    ])

    expect(merged.groups).toHaveLength(1)
    expect(merged.groups[0].occurrences).toHaveLength(1)
    expect(merged.groups[0].occurrences[0].versions).toEqual(['fpt', 'ghes'])
  })

  test('keeps links that only break in one version', () => {
    const merged = mergeInternalLinkReports([
      reportFor('fpt', [shared]),
      reportFor('ghes', [shared, { href: '/ghes-only', file: 'admin/b.md', lines: [2] }]),
    ])

    expect(merged.groups).toHaveLength(2)
    const ghesOnly = merged.groups.find((g) => g.target === '/ghes-only')
    expect(ghesOnly?.occurrences[0].versions).toEqual(['ghes'])
  })

  test('unions line numbers for the same link in the same file', () => {
    const merged = mergeInternalLinkReports([
      reportFor('fpt', [{ ...shared, lines: [3, 1] }]),
      reportFor('ghes', [{ ...shared, lines: [2] }]),
    ])

    expect(merged.groups[0].occurrences[0].lines).toEqual([1, 2, 3])
  })

  test('a link that redirects in any version keeps its destination', () => {
    const merged = mergeInternalLinkReports([
      reportFor('fpt', [{ href: '/old', file: 'actions/a.md', lines: [1] }]),
      reportFor('ghes', [shared]),
    ])

    expect(merged.groups[0].isWarning).toBe(true)
    expect(merged.groups[0].occurrences[0].redirectTarget).toBe('/new')
  })

  test('records every version checked', () => {
    const merged = mergeInternalLinkReports([
      reportFor('fpt', [shared]),
      reportFor('ghes', [shared]),
    ])

    expect(merged.versionsChecked).toEqual(['fpt', 'ghes'])
    expect(merged.summary).toContain('Checked 2 versions')
  })

  test('flags version-specific links in the rendered report', () => {
    const merged = mergeInternalLinkReports([
      reportFor('fpt', [shared]),
      reportFor('ghes', [shared, { href: '/ghes-only', file: 'admin/b.md', lines: [2] }]),
    ])
    const markdown = reportToMarkdown(merged)

    expect(markdown).toContain('**Only in:** ghes')
    // Shared links that break everywhere omit per-group version labels to reduce noise.
    expect(markdown).not.toContain('**Only in:** fpt, ghes')
  })
})

describe('describeVersions', () => {
  test('says nothing when the link breaks in every version checked', () => {
    expect(describeVersions(['fpt', 'ghes'], ['fpt', 'ghes'])).toBeUndefined()
  })

  test('says nothing when only one version was checked', () => {
    expect(describeVersions(['fpt'], ['fpt'])).toBeUndefined()
  })

  test('names the versions when a link is version-specific', () => {
    expect(describeVersions(['ghes'], ['fpt', 'ghes'])).toBe('ghes')
  })

  test('says nothing without version data, as on a single-version report', () => {
    expect(describeVersions(undefined, ['fpt', 'ghes'])).toBeUndefined()
    expect(describeVersions(['fpt'], undefined)).toBeUndefined()
  })
})

describe('codemod table truncation', () => {
  const links: BrokenLink[] = [
    // /old-0 appears in five files, so it must survive truncation.
    ...Array.from({ length: 5 }, (_, f) => ({
      href: '/old-0',
      file: `actions/busy-${f}.md`,
      lines: [1],
      isRedirect: true,
      redirectTarget: '/new-0',
    })),
    ...Array.from({ length: 59 }, (_, i) => ({
      href: `/old-${i + 1}`,
      file: `actions/page-${i + 1}.md`,
      lines: [1],
      isRedirect: true,
      redirectTarget: `/new-${i + 1}`,
    })),
  ]

  const markdown = reportToMarkdown(generateInternalLinkReport(links))

  test('caps the reference table so the report fits in an issue body', () => {
    expect(markdown).toContain('And 20 more.')
  })

  test('keeps the most-used links, dropping only the tail', () => {
    expect(markdown).toContain('| `/old-0` | `/new-0` | 5 |')
  })

  test('still counts every link in the heading, not just the listed ones', () => {
    expect(markdown).toContain('## 1. Run the codemod (60 links')
  })

  test('says nothing about truncation when everything fits', () => {
    const few = reportToMarkdown(generateInternalLinkReport(links.slice(0, 3)))
    expect(few).not.toContain('more. The codemod fixes every one of them')
  })
})

describe('version-only redirects', () => {
  const versionOnly: BrokenLink[] = [
    {
      href: '/admin/overview',
      file: 'actions/a.md',
      lines: [1],
      isRedirect: true,
      redirectTarget: '/enterprise-cloud@latest/admin/overview',
    },
  ]

  const renamed: BrokenLink[] = [
    {
      href: '/old-path',
      file: 'actions/b.md',
      lines: [2],
      isRedirect: true,
      redirectTarget: '/new-path',
    },
  ]

  test('a redirect that only adds a version is not codemod work', () => {
    const [group] = generateInternalLinkReport(versionOnly).groups
    expect(classifyFixStrategy(group)).toBe('versionless')
  })

  test('a redirect to a different path is still codemod work', () => {
    const [group] = generateInternalLinkReport(renamed).groups
    expect(classifyFixStrategy(group)).toBe('codemod')
  })

  test('version-only links are excluded from the codemod count and command', () => {
    const markdown = reportToMarkdown(generateInternalLinkReport([...versionOnly, ...renamed]))

    expect(markdown).toContain('## 1. Run the codemod (1 link, 1 occurrence)')
    expect(markdown).toContain('## 4. Version-only redirects (1 link, 1 occurrence)')
    // The codemod does not touch these, so it must not claim to fix them.
    expect(markdown).not.toContain(
      '| `/admin/overview` | `/enterprise-cloud@latest/admin/overview` | 1 |',
    )
  })

  test('tells writers to leave them versionless rather than hardcode a version', () => {
    const markdown = reportToMarkdown(generateInternalLinkReport(versionOnly))

    expect(markdown).toContain('Usually no action.')
    expect(markdown).toContain('ifversion')
    expect(markdown).not.toContain('## 1. Run the codemod')
  })
})

describe('section caps', () => {
  test('caps stale anchors, keeping the busiest ones and counting the rest', () => {
    const anchors: BrokenLink[] = [
      // /page-0#gone appears in four files, so it must survive the cut.
      ...Array.from({ length: 4 }, (_, f) => ({
        href: '/page-0#gone',
        file: `actions/busy-${f}.md`,
        lines: [1],
      })),
      ...Array.from({ length: 39 }, (_, i) => ({
        href: `/page-${i + 1}#gone`,
        file: `actions/page-${i + 1}.md`,
        lines: [1],
      })),
    ]

    const markdown = reportToMarkdown(generateInternalLinkReport(anchors))

    expect(markdown).toContain('## 2. Stale anchors (40 links, 43 occurrences)')
    expect(markdown).toContain('/page-0#gone')
    expect(markdown).toContain('And 15 more, listed in the report attached to the workflow run.')
  })

  test('caps version-only redirects, which need no action at all', () => {
    const versionOnly: BrokenLink[] = Array.from({ length: 30 }, (_, i) => ({
      href: `/admin/page-${i}`,
      file: `actions/page-${i}.md`,
      lines: [1],
      isRedirect: true,
      redirectTarget: `/enterprise-cloud@latest/admin/page-${i}`,
    }))

    const markdown = reportToMarkdown(generateInternalLinkReport(versionOnly))

    expect(markdown).toContain('## 4. Version-only redirects (30 links, 30 occurrences)')
    expect(markdown).toContain('And 5 more in the same state.')
  })

  test('says nothing about truncation when every section fits', () => {
    const markdown = reportToMarkdown(
      generateInternalLinkReport([{ href: '/page#gone', file: 'actions/a.md', lines: [1] }]),
    )

    expect(markdown).toContain('## 2. Stale anchors (1 link, 1 occurrence)')
    expect(markdown).not.toContain('more, listed in the report attached')
  })
})

describe('version-only classification across versions', () => {
  test('a link that is version-only in one version and renamed in another is codemod work', () => {
    // Classifying only the first merged redirect target would hide the later rename.
    const mixed: BrokenLink[] = [
      {
        href: '/admin/overview',
        file: 'actions/a.md',
        lines: [1],
        isRedirect: true,
        redirectTarget: '/enterprise-cloud@latest/admin/overview',
      },
      {
        href: '/admin/overview',
        file: 'actions/b.md',
        lines: [1],
        isRedirect: true,
        redirectTarget: '/admin/renamed-overview',
      },
    ]

    const [group] = generateInternalLinkReport(mixed).groups
    expect(group.occurrences).toHaveLength(2)
    expect(classifyFixStrategy(group)).toBe('codemod')
  })

  test('differing version prefixes for the same path stay versionless', () => {
    const perVersion: BrokenLink[] = [
      {
        href: '/admin/overview',
        file: 'actions/a.md',
        lines: [1],
        isRedirect: true,
        redirectTarget: '/enterprise-cloud@latest/admin/overview',
      },
      {
        href: '/admin/overview',
        file: 'actions/b.md',
        lines: [1],
        isRedirect: true,
        redirectTarget: '/enterprise-server@3.22/admin/overview',
      },
    ]

    const [group] = generateInternalLinkReport(perVersion).groups
    expect(classifyFixStrategy(group)).toBe('versionless')
  })
})

describe('per-link file list cap', () => {
  test('caps the file table under one link and counts the rest', () => {
    // One popular link could otherwise fill the whole issue body.
    const many: BrokenLink[] = Array.from({ length: 30 }, (_, i) => ({
      href: '/page#gone',
      file: `actions/page-${i}.md`,
      lines: [1],
    }))

    const markdown = reportToMarkdown(generateInternalLinkReport(many))

    expect(markdown).toContain('**Found in 30 files:**')
    expect(markdown).toContain('And 10 more files, listed in the report attached')
    expect(markdown).not.toContain('actions/page-29.md')
  })

  test('says nothing when every file fits', () => {
    const few: BrokenLink[] = [{ href: '/page#gone', file: 'actions/a.md', lines: [1] }]
    const markdown = reportToMarkdown(generateInternalLinkReport(few))

    expect(markdown).toContain('actions/a.md')
    expect(markdown).not.toContain('more files, listed in the report attached')
  })
})

describe('versions checked when some come back clean', () => {
  const report = (href: string) =>
    generateInternalLinkReport([{ href, file: 'actions/a.md', lines: [1] }])

  test('a caller-supplied version list wins over what was found on disk', () => {
    // Clean versions upload no report, so counting report files undercounts the matrix.
    const merged = mergeInternalLinkReports(
      [
        { version: 'free-pro-team@latest en', report: report('/a#gone') },
        { version: 'enterprise-cloud@latest en', report: report('/b#gone') },
      ],
      { versionsChecked: ['free-pro-team@latest en', 'enterprise-cloud@latest en', 'ghes en'] },
    )

    expect(merged.versionsChecked).toHaveLength(3)
    expect(merged.summary).toContain('Checked 3 versions')
    // Two of three checked versions merit a version-specific label.
    expect(reportToMarkdown(merged)).toContain('**Only in:**')
  })

  test('falls back to the reports on disk when no list is given', () => {
    const merged = mergeInternalLinkReports([
      { version: 'free-pro-team@latest en', report: report('/a#gone') },
      { version: 'enterprise-cloud@latest en', report: report('/b#gone') },
    ])

    expect(merged.versionsChecked).toEqual([
      'free-pro-team@latest en',
      'enterprise-cloud@latest en',
    ])
  })
})

describe('redirects the codemod cannot resolve', () => {
  const occurrence = (extra: Partial<BrokenLink> = {}): BrokenLink => ({
    href: '/admin/old',
    file: 'admin/foo.md',
    lines: [3],
    isRedirect: true,
    redirectTarget: '/enterprise-server@3.21/admin/other',
    ...extra,
  })

  test('classifies a version-only redirect as manual work, not codemod work', () => {
    const group: GroupedBrokenLinks = {
      target: '/admin/old',
      occurrences: [occurrence({ requiresVersionContext: true })],
      isWarning: true,
    }
    expect(classifyFixStrategy(group)).toBe('decide')
  })

  test('still classifies a plain rename redirect as codemod work', () => {
    const group: GroupedBrokenLinks = {
      target: '/admin/old',
      occurrences: [occurrence()],
      isWarning: true,
    }
    expect(classifyFixStrategy(group)).toBe('codemod')
  })

  test('one unresolvable occurrence sends the whole merged group to a human', () => {
    const group: GroupedBrokenLinks = {
      target: '/admin/old',
      occurrences: [occurrence(), occurrence({ requiresVersionContext: true })],
      isWarning: true,
    }
    expect(classifyFixStrategy(group)).toBe('decide')
  })
})

describe('rename advice and inherited version prefixes', () => {
  const suggestionFor = (href: string, redirectTarget: string): string | undefined =>
    groupBrokenLinks([
      { href, file: 'admin/a.md', lines: [1], isRedirect: true, redirectTarget },
    ])[0].suggestion

  test('strips the inherited version from a versionless rename', () => {
    const s = suggestionFor('/admin/old', '/enterprise-server@3.21/admin/new')
    expect(s).toContain('`/admin/new`')
    expect(s).not.toContain('`/enterprise-server@3.21/admin/new`')
    expect(s).toContain('enterprise-server@3.21')
  })

  test('keeps the target verbatim when the link already named a version', () => {
    const s = suggestionFor(
      '/enterprise-server@3.21/admin/old',
      '/enterprise-cloud@latest/admin/new',
    )
    expect(s).toContain('`/enterprise-cloud@latest/admin/new`')
  })

  test('keeps the target verbatim when the redirect carries no version', () => {
    const s = suggestionFor('/admin/old', '/admin/new')
    expect(s).toContain('`/admin/new`')
  })

  test('still treats a pure version prefix as version-only', () => {
    const s = suggestionFor('/admin/same', '/enterprise-server@3.21/admin/same')
    expect(s).toContain('Leave the link versionless')
  })
})

describe('merging redirect targets across versions', () => {
  const reportFor = (version: string, links: BrokenLink[]) => ({
    version,
    report: generateInternalLinkReport(links, { version }),
  })
  const occ = (redirectTarget: string, extra: Partial<BrokenLink> = {}): BrokenLink => ({
    href: '/old',
    file: 'actions/a.md',
    lines: [1],
    isRedirect: true,
    redirectTarget,
    ...extra,
  })
  const mergedOccurrence = (targets: string[], extra: Partial<BrokenLink> = {}) =>
    mergeInternalLinkReports(targets.map((t, i) => reportFor(`v${i}`, [occ(t, extra)]))).groups[0]
      .occurrences[0]

  test('treats targets that differ only by version prefix as the same destination', () => {
    const merged = mergedOccurrence(['/enterprise-server@3.22/new', '/enterprise-server@3.17/new'])
    expect(merged.hasConflictingRedirectTargets).toBeUndefined()
  })

  test('flags genuinely different destinations between versions', () => {
    const merged = mergedOccurrence(['/new-a', '/new-b'])
    expect(merged.hasConflictingRedirectTargets).toBe(true)
  })

  test('sends conflicting destinations to a human instead of the codemod', () => {
    const report = mergeInternalLinkReports([
      reportFor('v0', [occ('/new-a')]),
      reportFor('v1', [occ('/new-b')]),
    ])
    expect(classifyFixStrategy(report.groups[0])).toBe('decide')
  })

  test('still routes an agreed rename to the codemod', () => {
    const report = mergeInternalLinkReports([
      reportFor('v0', [occ('/enterprise-server@3.22/new')]),
      reportFor('v1', [occ('/enterprise-server@3.17/new')]),
    ])
    expect(classifyFixStrategy(report.groups[0])).toBe('codemod')
  })

  test('keeps requiresVersionContext when only a later version sets it', () => {
    const report = mergeInternalLinkReports([
      reportFor('v0', [occ('/new')]),
      reportFor('v1', [occ('/new', { requiresVersionContext: true })]),
    ])
    expect(report.groups[0].occurrences[0].requiresVersionContext).toBe(true)
    expect(classifyFixStrategy(report.groups[0])).toBe('decide')
  })
})

describe('mergeVersionedLinkFlaws', () => {
  const file = 'content/admin/page.md'

  test('reports a missing target even when an earlier version redirects', () => {
    const { brokenLinks, redirectLinks } = mergeVersionedLinkFlaws([
      {
        href: '/admin/old',
        file,
        lines: [4],
        isRedirect: true,
        redirectTarget: '/enterprise-cloud@latest/admin/new',
      },
      { href: '/admin/old', file, lines: [9] },
    ])
    expect(redirectLinks).toEqual([])
    expect(brokenLinks).toEqual([{ href: '/admin/old', file, lines: [4, 9] }])
  })

  test('keeps a missing target when a later version redirects', () => {
    const { brokenLinks, redirectLinks } = mergeVersionedLinkFlaws([
      { href: '/admin/old', file, lines: [9] },
      { href: '/admin/old', file, lines: [9], isRedirect: true, redirectTarget: '/admin/new' },
    ])
    expect(redirectLinks).toEqual([])
    expect(brokenLinks).toEqual([{ href: '/admin/old', file, lines: [9] }])
  })

  test('merges redirect occurrences and flags conflicting targets', () => {
    const { brokenLinks, redirectLinks } = mergeVersionedLinkFlaws([
      { href: '/old', file, lines: [7], isRedirect: true, redirectTarget: '/new' },
      {
        href: '/old',
        file,
        lines: [3, 7],
        isRedirect: true,
        redirectTarget: '/enterprise-server@3.15/other',
        requiresVersionContext: true,
      },
    ])
    expect(brokenLinks).toEqual([])
    expect(redirectLinks).toHaveLength(1)
    expect(redirectLinks[0]).toMatchObject({
      lines: [3, 7],
      redirectTarget: '/new',
      requiresVersionContext: true,
      hasConflictingRedirectTargets: true,
    })
  })

  test('keeps different hrefs and files separate', () => {
    const { brokenLinks } = mergeVersionedLinkFlaws([
      { href: '/a', file, lines: [1] },
      { href: '/b', file, lines: [2] },
      { href: '/a', file: 'content/other.md', lines: [1] },
    ])
    expect(brokenLinks.map((link) => `${link.file}${link.href}`)).toEqual([
      `${file}/a`,
      `${file}/b`,
      'content/other.md/a',
    ])
  })
})

describe('replacement targets in the JSON report', () => {
  const redirectOccurrence = (
    href: string,
    redirectTarget: string,
    extra: Partial<BrokenLink> = {},
  ): BrokenLink => ({
    href,
    file: 'actions/x.md',
    lines: [1],
    isRedirect: true,
    redirectTarget,
    ...extra,
  })
  const roundTrip = (links: BrokenLink[], redirects?: Record<string, string>) =>
    JSON.parse(
      JSON.stringify(
        generateInternalLinkReport(links, { version: 'enterprise-server@3.19', redirects }),
      ),
    ).groups as GroupedBrokenLinks[]

  test('drops the checked version prefix from a versionless rename', () => {
    const [group] = roundTrip(
      [redirectOccurrence('/actions/old', '/enterprise-server@3.19/actions/new')],
      {
        '/actions/old': '/actions/new',
        '/enterprise-server@3.19/actions/old': '/enterprise-server@3.19/actions/new',
      },
    )
    expect(group.fixStrategy).toBe('codemod')
    expect(group.replacementTarget).toBe('/actions/new')
  })

  test('drops the prefix when no redirects map is passed', () => {
    const [group] = roundTrip([
      redirectOccurrence('/actions/old', '/enterprise-server@3.19/actions/new'),
    ])
    expect(group.replacementTarget).toBe('/actions/new')
  })

  test('keeps the prefix when the link already names a version', () => {
    const [group] = roundTrip([
      redirectOccurrence(
        '/enterprise-server@3.19/actions/old',
        '/enterprise-server@3.19/actions/new',
      ),
    ])
    expect(group.fixStrategy).toBe('codemod')
    expect(group.replacementTarget).toBe('/enterprise-server@3.19/actions/new')
  })

  test('gives no replacement for a version-only redirect', () => {
    const [group] = roundTrip([
      redirectOccurrence('/admin/overview', '/enterprise-cloud@latest/admin/overview'),
    ])
    expect(group.fixStrategy).toBe('versionless')
    expect(group.replacementTarget).toBeUndefined()
  })

  test('gives no replacement for a redirect that needs version context', () => {
    const [group] = roundTrip([
      redirectOccurrence('/admin/foo', '/enterprise-server@3.19/admin/bar', {
        requiresVersionContext: true,
      }),
    ])
    expect(group.fixStrategy).toBe('decide')
    expect(group.replacementTarget).toBeUndefined()
  })

  test('gives no replacement for a broken link', () => {
    const [group] = roundTrip([{ href: '/missing', file: 'actions/x.md', lines: [1] }])
    expect(group.fixStrategy).toBe('decide')
    expect(group.replacementTarget).toBeUndefined()
  })

  test.each([
    ['/en/actions/old', '/actions/new'],
    ['/en/enterprise-server@3.19/actions/old', '/enterprise-server@3.19/actions/new'],
    ['/enterprise/3.19/actions/old', '/enterprise-server@3.19/actions/new'],
    ['/en/enterprise/3.19/actions/old', '/enterprise-server@3.19/actions/new'],
    ['/enterprise-server/actions/old', '/enterprise-server@latest/actions/new'],
    ['/enterprise-server@latest/actions/old', '/enterprise-server@latest/actions/new'],
    ['/en/enterprise-server@latest/actions/old', '/enterprise-server@latest/actions/new'],
    ['/enterprise/actions/old', '/enterprise-server@latest/actions/new'],
  ])('keeps the version intent of %s', (href, expected) => {
    const [group] = roundTrip([redirectOccurrence(href, '/enterprise-server@3.19/actions/new')])
    expect(group.fixStrategy).toBe('codemod')
    expect(group.replacementTarget).toBe(expected)
  })

  test('drops a locale prefix from the redirect target', () => {
    const [group] = roundTrip([redirectOccurrence('/actions/old', '/en/actions/new')])
    expect(group.replacementTarget).toBe('/actions/new')
  })
})

describe('inlineCode', () => {
  test('uses single backticks for plain text', () => {
    expect(inlineCode('/actions/old')).toBe('`/actions/old`')
  })

  test('uses a longer padded fence when the text contains backticks', () => {
    expect(inlineCode('/y`@github/docs-engineering')).toBe('`` /y`@github/docs-engineering ``')
    expect(inlineCode('a``b`')).toBe('``` a``b` ```')
  })
})

describe('backticks in link targets stay inside code spans', () => {
  const href = '/y`@github/docs-engineering'

  test('PR comment', () => {
    const comment = generatePRComment([{ href, file: 'a`b.md', lines: [1] }], {
      brokenAnchors: [{ href: `${href}#x`, file: 'c.md', lines: [2], versions: ['fpt'] }],
    })
    expect(comment).toContain('- `` /y`@github/docs-engineering ``\n  - `` a`b.md `` line 1')
    expect(comment).toContain('- `` /y`@github/docs-engineering#x ``')
  })

  test('internal report heading and table rows', () => {
    const markdown = reportToMarkdown(
      generateInternalLinkReport([{ href, file: 'actions/a|b.md', lines: [4] }]),
    )
    expect(markdown).toContain('### ❌ `` /y`@github/docs-engineering ``')
    expect(markdown).toContain('| `actions/a\\|b.md` | 4 |')
  })

  test('external report table rows keep pipe escaping', () => {
    const markdown = reportToMarkdown(
      generateExternalLinkReport([
        { href: 'https://example.com/a`|b', file: 'x.md', lines: [1], statusCode: 404 },
      ]),
      true,
    )
    expect(markdown).toContain('| `x.md` | 1 | `` https://example.com/a`\\|b `` | HTTP 404 |')
  })

  test('a URL wrapped inside parentheses stays on one table row', () => {
    const { externalLinks } = extractLinksFromMarkdown(
      'See [the docs](https://example.com/a_(b\nc)) for more.',
    )
    expect(externalLinks).toHaveLength(1)
    const markdown = reportToMarkdown(
      generateExternalLinkReport(
        externalLinks.map((link) => ({
          href: link.href,
          file: 'x.md',
          lines: [link.line],
          statusCode: 404,
        })),
      ),
      true,
    )
    expect(markdown).toContain('| `x.md` | 1 | `https://example.com/a_(b c)` | HTTP 404 |')
  })

  test('inlineCode replaces line breaks with spaces', () => {
    expect(inlineCode('/a(b\r\nc\nd\re)')).toBe('`/a(b c d e)`')
  })

  test('codemod table and redirect suggestion', () => {
    const markdown = reportToMarkdown(
      generateInternalLinkReport([
        { href, file: 'actions/a.md', lines: [1], isRedirect: true, redirectTarget: '/new`x' },
      ]),
    )
    expect(markdown).toContain('| `` /y`@github/docs-engineering `` | `` /new`x `` | 1 |')
    const [group] = groupBrokenLinks([
      { href: '/old', file: 'a.md', lines: [1], isRedirect: true, redirectTarget: '/new`x' },
    ])
    expect(group.suggestion).toContain('redirects to `` /new`x ``.')
  })
})

describe('isLinkCheckerComment', () => {
  const body = generatePRComment([{ href: '/broken', file: 'a.md', lines: [1] }])

  test('matches the bot comment with the marker', () => {
    expect(isLinkCheckerComment({ user: { login: 'github-actions[bot]' }, body })).toBe(true)
  })

  test('ignores marker comments from other users', () => {
    expect(isLinkCheckerComment({ user: { login: 'octocat' }, body })).toBe(false)
    expect(isLinkCheckerComment({ user: null, body })).toBe(false)
  })

  test('ignores bot comments that quote the marker before the end', () => {
    const quoted = `Review table\n\n\`<!-- link-checker-pr-comment -->\`\n\nMore text`
    expect(isLinkCheckerComment({ user: { login: 'github-actions[bot]' }, body: quoted })).toBe(
      false,
    )
    const midBody = `Review table\n<!-- link-checker-pr-comment -->\nMore text`
    expect(isLinkCheckerComment({ user: { login: 'github-actions[bot]' }, body: midBody })).toBe(
      false,
    )
  })

  test('ignores other bot comments', () => {
    expect(isLinkCheckerComment({ user: { login: 'github-actions[bot]' }, body: 'Hi' })).toBe(false)
  })
})
