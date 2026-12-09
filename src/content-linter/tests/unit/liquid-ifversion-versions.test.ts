import { afterAll, beforeAll, describe, expect, test } from 'vitest'

import { runRule } from '../../lib/init-test'
import { liquidIfversionVersions } from '../../lib/linting-rules/liquid-ifversion-versions'
import { deprecated, supported } from '@/versions/lib/enterprise-server-releases'

describe(liquidIfversionVersions.names.join(' - '), () => {
  const envVarValueBefore: string | undefined = process.env.ROOT

  beforeAll(() => {
    process.env.ROOT = 'src/fixtures/fixtures'
  })

  afterAll(() => {
    process.env.ROOT = envVarValueBefore
  })

  const placeholderAllVersionsFm = [
    '---',
    'title: "Hello"',
    'versions: ',
    '  ghec: "*"',
    '  ghes: "*"',
    '  fpt: "*"',
    '---',
  ]

  test('ifversion naming all possible shortnames in body', async () => {
    const markdown = [
      ...placeholderAllVersionsFm,
      '{% ifversion ghes or ghec or fpt %}{% endif %}',
      '{% ifversion fpt %}{% elsif ghec or fpt or ghes %}{% endif %}',
    ].join('\n')

    const result = await runRule(liquidIfversionVersions, {
      strings: { markdown },
    })
    const errors = result.markdown
    // The elsif covers all versions, but the earlier fpt branch still renders for fpt.
    expect(errors.length).toBe(2)
    expect(errors.every((error) => error.ruleNames[0] === 'GHD022'))
  })

  const placeholderGhesOnlyFm = ['---', 'title: "Hello"', 'versions:', '  ghes: "*"', '---']

  test('elsif covering all page versions keeps a live earlier branch', async () => {
    const markdown = [
      ...placeholderGhesOnlyFm,
      `{% ifversion ghes = ${supported[1]} %}A{% elsif ghes %}B{% endif %}`,
    ].join('\n')

    const result = await runRule(liquidIfversionVersions, {
      strings: { markdown },
    })
    expect(result.markdown.length).toBe(0)
  })

  test('nested elsif covering all parent versions keeps a live earlier branch', async () => {
    const markdown = [
      ...placeholderAllVersionsFm,
      `{% ifversion ghes %}{% ifversion ghes < ${supported[0]} %}old{% elsif ghes %}new{% endif %}{% endif %}`,
    ].join('\n')

    const result = await runRule(liquidIfversionVersions, {
      strings: { markdown },
    })
    expect(result.markdown.length).toBe(0)
  })

  test('elsif feature covering all versions keeps a live earlier branch', async () => {
    // features/them-and-all.yml covers all versions.
    const markdown = [
      ...placeholderAllVersionsFm,
      '{% ifversion fpt %}A{% elsif them-and-all %}B{% endif %}',
    ].join('\n')

    const result = await runRule(liquidIfversionVersions, {
      strings: { markdown },
    })
    expect(result.markdown.length).toBe(0)
  })

  test('elsif feature with a retired ghes range and plain ghes keeps both branches', async () => {
    // features/cloud-and-retired-ghes.yml contains fpt: "*", ghec: "*", and ghes: "<3.0".
    const markdown = [
      ...placeholderAllVersionsFm,
      '{% ifversion fpt %}A{% elsif cloud-and-retired-ghes or ghes %}B{% endif %}',
    ].join('\n')

    const result = await runRule(liquidIfversionVersions, {
      strings: { markdown },
    })
    expect(result.markdown.length).toBe(0)
  })

  test.each([`ghes < ${supported.at(-1)}`, 'fpt'])(
    'elsif covering all page versions collapses after a dead ifversion %s',
    async (cond) => {
      const markdown = [
        ...placeholderGhesOnlyFm,
        `{% ifversion ${cond} %}x{% elsif ghes %}y{% endif %}`,
      ].join('\n')

      const result = await runRule(liquidIfversionVersions, {
        strings: { markdown },
      })
      const errors = result.markdown
      expect(errors.length).toBe(3)
      expect(
        errors.filter((error) => error.errorDetail?.includes('applies to all versions')).length,
      ).toBe(1)
    },
  )

  test('ifversion naming all possible shortnames in front matter', async () => {
    const markdown = [
      '---',
      "title: '{% ifversion ghes or ghec or fpt %}Always{% endif %}'",
      'versions: ',
      '  ghec: "*"',
      '  ghes: "*"',
      '  fpt: "*"',
      '---',
      'All is well',
    ].join('\n')

    const fmOptions = { markdownlintOptions: { frontMatter: null } }
    const result = await runRule(liquidIfversionVersions, {
      strings: { markdown },
      ...fmOptions,
    })
    const errors = result.markdown
    expect(errors.length).toBe(2)
    expect(errors[0].ruleNames[0]).toBe('GHD022')
  })

  test('ifversion all shortnames and an oldest ghes', async () => {
    const markdown = [
      ...placeholderAllVersionsFm,
      `{% ifversion ghec or fpt or ghes >=${supported.at(-1)} %}{% endif %}`,
    ].join('\n')

    const result = await runRule(liquidIfversionVersions, {
      strings: { markdown },
    })
    const errors = result.markdown
    expect(errors.length).toBe(2)
    expect(errors[0].ruleNames[0]).toBe('GHD022')
  })

  test('ifversion all shortnames and an almost oldest ghes', async () => {
    // The oldest ghes remains excluded, so the ifversion tag still changes content.
    const markdown = [
      ...placeholderAllVersionsFm,
      `{% ifversion ghec or fpt or ghes >${supported.at(-1)} %}{% endif %}`,
    ].join('\n')

    const result = await runRule(liquidIfversionVersions, {
      strings: { markdown },
    })
    const errors = result.markdown
    expect(errors.length).toBe(0)
  })

  test('ifversion using feature based version with all versions', async () => {
    // features/them-and-all.yml covers all versions.
    const markdown = [...placeholderAllVersionsFm, `{% ifversion them-and-all %}{% endif %}`].join(
      '\n',
    )
    const result = await runRule(liquidIfversionVersions, {
      strings: { markdown },
    })
    const errors = result.markdown
    expect(errors.length).toBe(2)
    expect(errors[0].ruleNames[0]).toBe('GHD022')
  })

  test('ifversion using feature based version extended with shortname all versions', async () => {
    // features/volvo.yml contains fpt: "*" and ghec: "*".
    const markdown = [...placeholderAllVersionsFm, `{% ifversion volvo or ghes %}{% endif %}`].join(
      '\n',
    )
    const result = await runRule(liquidIfversionVersions, {
      strings: { markdown },
    })
    const errors = result.markdown
    expect(errors.length).toBe(2)
    expect(errors[0].ruleNames[0]).toBe('GHD022')
    expect(errors[0].errorDetail).toContain('applies to all versions')
  })

  test('ifversion using feature with a ghes range extended with ghes', async () => {
    // features/cloud-and-older-ghes.yml contains fpt: "*", ghec: "*", and ghes: "<3.20". The
    // bounded range never covers every GHES release, so only the plain ghes completes it.
    const markdown = [
      ...placeholderAllVersionsFm,
      `{% ifversion cloud-and-older-ghes or ghes %}{% endif %}`,
    ].join('\n')
    const result = await runRule(liquidIfversionVersions, {
      strings: { markdown },
    })
    const errors = result.markdown
    expect(errors.length).toBe(2)
    expect(errors[0].errorDetail).toContain('applies to all versions')
  })

  test('ifversion using feature with a ghes range completed by a ghes range', async () => {
    // features/cloud-and-older-ghes.yml contains ghes: "<3.20", so ghes >= 3.20 completes GHES.
    const markdown = [
      ...placeholderAllVersionsFm,
      `{% ifversion cloud-and-older-ghes or ghes >= 3.20 %}{% endif %}`,
    ].join('\n')
    const result = await runRule(liquidIfversionVersions, {
      strings: { markdown },
    })
    const errors = result.markdown
    expect(errors.length).toBe(2)
    expect(errors[0].errorDetail).toContain('applies to all versions')
  })

  test('ifversion using feature with a ghes range and a ghes upper bound', async () => {
    // Together the ranges cover every known release, but releases after 99.0 are missing.
    const markdown = [
      ...placeholderAllVersionsFm,
      `{% ifversion cloud-and-older-ghes or ghes >= 3.20 and ghes < 99.0 %}{% endif %}`,
    ].join('\n')
    const result = await runRule(liquidIfversionVersions, {
      strings: { markdown },
    })
    const errors = result.markdown
    expect(
      errors.filter((error) => error.errorDetail?.includes('applies to all versions')),
    ).toEqual([])
  })

  test.each(['3.20 - 99.0', '^3.20'])(
    'ifversion using feature with a ghes range and implicit upper bound %s',
    async (range) => {
      // These ranges have no < but still exclude future releases, such as 100.0 or 4.0.
      const markdown = [
        ...placeholderAllVersionsFm,
        `{% ifversion cloud-and-older-ghes or ghes ${range} %}{% endif %}`,
      ].join('\n')
      const result = await runRule(liquidIfversionVersions, {
        strings: { markdown },
      })
      const errors = result.markdown
      expect(
        errors.filter((error) => error.errorDetail?.includes('applies to all versions')),
      ).toEqual([])
    },
  )

  test('ifversion using feature with a ghes upper bound does not cover all versions', async () => {
    // features/cloud-and-capped-ghes.yml contains fpt: "*", ghec: "*", and ghes: "<99.0". The
    // range covers every current release but excludes future ones, so it is not all versions.
    const markdown = [
      ...placeholderAllVersionsFm,
      `{% ifversion cloud-and-capped-ghes %}{% endif %}`,
    ].join('\n')
    const result = await runRule(liquidIfversionVersions, {
      strings: { markdown },
    })
    const errors = result.markdown
    expect(errors.length).toBe(0)
  })

  test('ifversion using feature with a deprecated ghes range keeps cloud content', async () => {
    // features/cloud-and-deprecated-ghes.yml contains fpt: "*", ghec: "*", and ghes: "<3.0".
    const markdown = [
      ...placeholderAllVersionsFm,
      `{% ifversion cloud-and-deprecated-ghes %}text{% endif %}`,
    ].join('\n')
    const result = await runRule(liquidIfversionVersions, {
      strings: { markdown },
    })
    const errors = result.markdown
    expect(errors.length).toBe(0)
  })

  test('ifversion using cloud feature or a deprecated ghes range keeps cloud content', async () => {
    // features/volvo.yml has no ghes, so the condition's ghes range is the only GHES term.
    const markdown = [
      ...placeholderAllVersionsFm,
      `{% ifversion volvo or ghes < ${supported.at(-1)} %}text{% endif %}`,
    ].join('\n')
    const result = await runRule(liquidIfversionVersions, {
      strings: { markdown },
    })
    const errors = result.markdown
    expect(errors.filter((error) => error.errorDetail?.includes('applies to no versions'))).toEqual(
      [],
    )
  })

  test('ifversion using feature with a deprecated ghes range on a ghes-only page', async () => {
    const markdown = [
      '---',
      'title: "Hello"',
      'versions:',
      '  ghes: "*"',
      '---',
      `{% ifversion cloud-and-deprecated-ghes %}text{% endif %}`,
    ].join('\n')
    const result = await runRule(liquidIfversionVersions, {
      strings: { markdown },
    })
    const errors = result.markdown
    expect(errors.length).toBe(2)
    expect(errors.every((error) => error.errorDetail?.includes('applies to no versions'))).toBe(
      true,
    )
  })

  test.each([
    ['a plan with a feature', ['  ghec: "*"', '  feature: ghes-only']],
    ['several features', ['  feature: [volvo, them-and-all]']],
    [
      'full plan names',
      ['  free-pro-team: "*"', '  enterprise-cloud: "*"', '  enterprise-server: "*"'],
    ],
  ])(
    'ifversion using feature with a deprecated ghes range keeps cloud content with %s in frontmatter',
    async (_, versionLines) => {
      const markdown = [
        '---',
        'title: "Hello"',
        'versions:',
        ...versionLines,
        '---',
        `{% ifversion cloud-and-deprecated-ghes %}text{% endif %}`,
      ].join('\n')
      const result = await runRule(liquidIfversionVersions, {
        strings: { markdown },
      })
      const errors = result.markdown
      expect(errors.length).toBe(0)
    },
  )

  test('ifversion using not negates only the next version', async () => {
    const markdown = [
      ...placeholderAllVersionsFm,
      `{% ifversion ghes or fpt or not ghec %}{% endif %}`,
      `{% ifversion not fpt or ghec %}{% endif %}`,
    ].join('\n')

    const result = await runRule(liquidIfversionVersions, {
      strings: { markdown },
    })
    const errors = result.markdown
    expect(errors.length).toBe(0)
  })

  test('ifversion using not that covers all versions', async () => {
    const markdown = [
      ...placeholderAllVersionsFm,
      `{% ifversion not ghec or ghec %}{% endif %}`,
    ].join('\n')

    const result = await runRule(liquidIfversionVersions, {
      strings: { markdown },
    })
    const errors = result.markdown
    expect(errors.length).toBe(2)
    expect(errors[0].errorDetail).toContain('applies to all versions')
  })

  test('ifversion using not drops products missing from frontmatter', async () => {
    const markdown = [
      '---',
      'title: "Hello"',
      'versions:',
      '  fpt: "*"',
      '  ghec: "*"',
      '---',
      `{% ifversion not fpt or ghec %}{% endif %}`,
    ].join('\n')

    const result = await runRule(liquidIfversionVersions, {
      strings: { markdown },
    })
    const errors = result.markdown
    expect(errors.length).toBe(1)
    expect(errors[0].fixInfo?.insertText).toBe('ifversion ghec')
  })

  test.each([
    `{% ifversion ghes != ${supported[2]} %}A{% endif %}`,
    `{% ifversion ghes != ${supported[2]} %}A{% else %}B{% endif %}`,
    `{% ifversion ghes != ${supported[2]} and ghes > ${supported.at(-1)} %}A{% else %}B{% endif %}`,
    `{% ifversion ghes != ${supported[2]} and ghes != ${supported[1]} %}A{% else %}B{% endif %}`,
  ])('ifversion using != keeps the content: %s', async (liquid) => {
    const markdown = [...placeholderAllVersionsFm, liquid].join('\n')
    const result = await runRule(liquidIfversionVersions, {
      strings: { markdown },
    })
    expect(result.markdown).toEqual([])
  })

  test('ifversion using != on a GHES-only page keeps the content', async () => {
    const markdown = [
      '---',
      'title: "Hello"',
      'versions:',
      '  ghes: "*"',
      '---',
      `{% ifversion ghes != ${supported[2]} %}A{% else %}B{% endif %}`,
    ].join('\n')
    const result = await runRule(liquidIfversionVersions, {
      strings: { markdown },
    })
    expect(result.markdown).toEqual([])
  })

  test('ifversion using != with a deprecated release applies to all versions', async () => {
    const markdown = [
      ...placeholderAllVersionsFm,
      `{% ifversion ghes != ${deprecated[0]} %}A{% endif %}`,
    ].join('\n')
    const result = await runRule(liquidIfversionVersions, {
      strings: { markdown },
    })
    const errors = result.markdown
    expect(errors.length).toBe(2)
    expect(errors[0].errorDetail).toContain('applies to all versions')
  })

  test.each([
    `{% ifversion ghes and ghes != ${supported[2]} %}A{% else %}B{% endif %}`,
    `{% ifversion ghes != ${supported[2]} and ghes %}A{% else %}B{% endif %}`,
  ])('ifversion using != with a ghes guard applies to no cloud versions: %s', async (liquid) => {
    const markdown = [
      '---',
      'title: "Hello"',
      'versions:',
      '  fpt: "*"',
      '  ghec: "*"',
      '---',
      liquid,
    ].join('\n')
    const result = await runRule(liquidIfversionVersions, {
      strings: { markdown },
    })
    const errors = result.markdown
    expect(errors[0].errorDetail).toContain('applies to no versions')
    expect(errors.some((error) => error.errorDetail.includes('applies to all versions'))).toBe(true)
  })

  test.each([
    `{% ifversion ghes and ghes != ${deprecated[0]} %}A{% else %}B{% endif %}`,
    `{% ifversion ghes != ${deprecated[0]} and ghes %}A{% else %}B{% endif %}`,
  ])('ifversion using != with a ghes guard keeps the else content: %s', async (liquid) => {
    const markdown = [...placeholderAllVersionsFm, liquid].join('\n')
    const result = await runRule(liquidIfversionVersions, {
      strings: { markdown },
    })
    expect(result.markdown).toEqual([])
  })

  test('ifversion using != keeps the ghes guard when removing a product', async () => {
    const markdown = [
      '---',
      'title: "Hello"',
      'versions:',
      '  fpt: "*"',
      '  ghes: "*"',
      '---',
      `{% ifversion ghes and ghes != ${supported[0]} or ghec %}A{% endif %}`,
    ].join('\n')
    const result = await runRule(liquidIfversionVersions, {
      strings: { markdown },
    })
    const errors = result.markdown
    expect(errors.length).toBe(1)
    expect(errors[0].fixInfo?.insertText).toBe(`ifversion ghes and ghes != ${supported[0]}`)
  })

  test('ifversion using != keeps a deprecated lower bound so fpt and ghec stay excluded', async () => {
    const markdown = [
      ...placeholderAllVersionsFm,
      `{% ifversion ghes != ${supported[0]} and ghes > ${deprecated[0]} %}A{% endif %}`,
    ].join('\n')
    const result = await runRule(liquidIfversionVersions, {
      strings: { markdown },
    })
    const errors = result.markdown
    expect(errors.map((error) => error.fixInfo?.insertText)).not.toContain(
      `ifversion ghes != ${supported[0]}`,
    )
    expect(errors).toEqual([])
  })

  test('ifversion using != keeps a deprecated lower bound when removing a product', async () => {
    const markdown = [
      '---',
      'title: "Hello"',
      'versions:',
      '  fpt: "*"',
      '  ghes: "*"',
      '---',
      `{% ifversion ghes != ${supported[0]} and ghes > ${deprecated[0]} or ghec %}A{% endif %}`,
    ].join('\n')
    const result = await runRule(liquidIfversionVersions, {
      strings: { markdown },
    })
    const errors = result.markdown
    expect(errors.length).toBe(1)
    expect(errors[0].fixInfo?.insertText).toBe(
      `ifversion ghes != ${supported[0]} and ghes > ${deprecated[0]}`,
    )
  })

  test('does not crash with nested if blocks inside ifversion', async () => {
    const markdown = [
      ...placeholderAllVersionsFm,
      '{% ifversion ghec %}',
      '  {% if "foo" %}',
      '    {% if "bar" %}nested{% endif %}',
      '  {% endif %}',
      '{% endif %}',
    ].join('\n')

    const result = await runRule(liquidIfversionVersions, {
      strings: { markdown },
    })
    const errors = result.markdown
    expect(errors.length).toBe(0)
  })

  test('does not crash with nested if blocks at top level', async () => {
    const markdown = [
      ...placeholderAllVersionsFm,
      '{% if "foo" %}',
      '  {% if "bar" %}...{% endif %}',
      '{% endif %}',
    ].join('\n')

    const result = await runRule(liquidIfversionVersions, {
      strings: { markdown },
    })
    const errors = result.markdown
    expect(errors.length).toBe(0)
  })

  test('does not crash with ifversion nested inside if blocks', async () => {
    const markdown = [
      ...placeholderAllVersionsFm,
      '{% if "foo" %}',
      '  {% ifversion ghec %}',
      '  {% endif %}',
      '{% endif %}',
    ].join('\n')

    const result = await runRule(liquidIfversionVersions, {
      strings: { markdown },
    })
    const errors = result.markdown
    expect(errors.length).toBe(0)
  })

  test('does not crash with mixed if/ifversion nesting and else branches', async () => {
    const markdown = [
      ...placeholderAllVersionsFm,
      '{% if "foo" %}',
      '  {% ifversion ghec %}',
      '    {% if "bar" %}nested{% endif %}',
      '  {% else %}',
      '    text',
      '  {% endif %}',
      '{% else %}',
      '  top-level else',
      '{% endif %}',
    ].join('\n')

    const result = await runRule(liquidIfversionVersions, {
      strings: { markdown },
    })
    const errors = result.markdown
    expect(errors.length).toBe(0)
  })

  test('does not crash with else and elsif inside unless blocks', async () => {
    const markdown = [
      ...placeholderAllVersionsFm,
      '{% unless "foo" %}A{% else %}B{% endunless %}',
      '{% unless "foo" %}A{% elsif "bar" %}B{% else %}C{% endunless %}',
    ].join('\n')

    const result = await runRule(liquidIfversionVersions, {
      strings: { markdown },
    })
    const errors = result.markdown
    expect(errors.length).toBe(0)
  })

  test('ignores for and unless else tags inside an ifversion chain', async () => {
    const markdown = [
      ...placeholderAllVersionsFm,
      '{% ifversion ghes or ghec or fpt %}',
      '{% for i in list %}{{ i }}{% else %}none{% endfor %}',
      '{% unless "foo" %}A{% else %}B{% endunless %}',
      '{% endif %}',
    ].join('\n')

    const result = await runRule(liquidIfversionVersions, {
      strings: { markdown },
    })
    const errors = result.markdown
    expect(errors.map((error) => error.lineNumber)).toEqual([8, 11])
    expect(errors.some((error) => error.errorDetail?.includes('`else`'))).toBe(false)
  })

  test('checks ifversion chains nested inside for and unless blocks', async () => {
    const markdown = [
      ...placeholderAllVersionsFm,
      '{% for i in list %}',
      '{% unless "foo" %}',
      '{% ifversion ghes or ghec or fpt %}a{% else %}b{% endif %}',
      '{% else %}none{% endunless %}',
      '{% else %}none{% endfor %}',
    ].join('\n')

    const result = await runRule(liquidIfversionVersions, {
      strings: { markdown },
    })
    const errors = result.markdown
    expect(errors.length).toBe(3)
    expect(errors.every((error) => error.lineNumber === 10)).toBe(true)
  })

  test.each([
    ['a stray else', 'A{% else %}B'],
    ['a stray elsif', 'A{% elsif fpt %}B'],
    ['an extra endif', '{% ifversion fpt %}A{% endif %}{% endif %}'],
    ['an else inside a comment block', '{% comment %}{% else %}{% endcomment %}'],
  ])('skips %s', async (_, line) => {
    const markdown = [...placeholderAllVersionsFm, line].join('\n')

    const result = await runRule(liquidIfversionVersions, {
      strings: { markdown },
    })
    expect(result.markdown.length).toBe(0)
  })

  test('checks ifversion chains after an extra endif', async () => {
    const markdown = [
      ...placeholderAllVersionsFm,
      '{% ifversion fpt %}A{% endif %}{% endif %}',
      '{% ifversion ghes or ghec or fpt %}B{% endif %}',
    ].join('\n')

    const result = await runRule(liquidIfversionVersions, {
      strings: { markdown },
    })
    const errors = result.markdown
    expect(errors.length).toBe(2)
    expect(errors.every((error) => error.lineNumber === 9)).toBe(true)
  })

  describe('keeps GHES ranges when removing products not in frontmatter', () => {
    const oldest = supported.at(-1)
    const newest = supported[0]
    const cases = [
      {
        fm: ['  ghes: "*"'],
        cond: `ghes > ${oldest} or fpt`,
        expected: `ghes > ${oldest}`,
      },
      {
        fm: ['  ghes: "*"'],
        cond: `fpt or ghes < ${newest}`,
        expected: `ghes < ${newest}`,
      },
      {
        fm: ['  ghes: "*"'],
        cond: `ghes > ${oldest} and ghes < ${newest} or fpt`,
        expected: `ghes > ${oldest} and ghes < ${newest}`,
      },
      {
        fm: ['  ghes: "*"'],
        cond: `ghes > 3.10 and ghes < ${newest} or fpt`,
        expected: `ghes < ${newest}`,
      },
      {
        fm: ['  ghes: "*"'],
        cond: `ghes >3.10 and ghes <${newest} or fpt`,
        expected: `ghes < ${newest}`,
      },
      {
        fm: ['  ghes: "*"'],
        cond: `fpt or ghes <${newest}`,
        expected: `ghes < ${newest}`,
      },
      {
        fm: ['  ghes: "*"'],
        cond: `ghes >=${supported.at(-2)} or ghec`,
        expected: `ghes >= ${supported.at(-2)}`,
      },
      {
        fm: ['  fpt: "*"', '  ghes: "*"'],
        cond: `ghes > ${oldest} or ghec`,
        expected: `ghes > ${oldest}`,
      },
      {
        fm: ['  fpt: "*"', '  ghec: "*"'],
        cond: `ghes > ${oldest} or fpt`,
        expected: 'fpt',
      },
    ]
    for (const { fm, cond, expected } of cases) {
      test(`${cond} with ${fm.map((line) => line.trim().split(':')[0]).join(', ')}`, async () => {
        const toMarkdown = (condition: string) =>
          [
            '---',
            'title: "Hello"',
            'versions:',
            ...fm,
            '---',
            `{% ifversion ${condition} %}x{% endif %}`,
          ].join('\n')

        const result = await runRule(liquidIfversionVersions, {
          strings: { markdown: toMarkdown(cond) },
        })
        const errors = result.markdown
        expect(errors.length).toBe(1)
        expect(errors[0].fixInfo?.insertText).toBe(`ifversion ${expected}`)

        // The suggested condition passes the rule on the next run.
        const fixed = await runRule(liquidIfversionVersions, {
          strings: { markdown: toMarkdown(expected) },
        })
        expect(fixed.markdown.length).toBe(0)
      })
    }
  })

  describe('deletes conditions naming only products missing from frontmatter', () => {
    const toMarkdown = (fm: string[], body: string) =>
      [
        '---',
        'title: "Hello"',
        'versions:',
        ...fm.map((product) => `  ${product}: "*"`),
        '---',
        body,
      ].join('\n')

    test.each([
      { fm: ['ghec', 'ghes'], cond: 'fpt' },
      { fm: ['fpt', 'ghec'], cond: 'ghes' },
      { fm: ['fpt', 'ghec'], cond: `ghes > ${supported.at(-1)}` },
      { fm: ['ghes'], cond: 'fpt or ghec' },
    ])('ifversion $cond with frontmatter $fm', async ({ fm, cond }) => {
      const result = await runRule(liquidIfversionVersions, {
        strings: { markdown: toMarkdown(fm, `{% ifversion ${cond} %}x{% endif %}`) },
      })
      const errors = result.markdown
      expect(errors.length).toBe(2)
      for (const error of errors) {
        expect(error.errorDetail).toContain('applies to no versions')
        expect(error.fixInfo?.insertText).toBe('')
      }
    })

    test('elsif naming only a missing product', async () => {
      const result = await runRule(liquidIfversionVersions, {
        strings: {
          markdown: toMarkdown(['ghes'], '{% ifversion ghes < 3.0 %}a{% elsif fpt %}b{% endif %}'),
        },
      })
      const errors = result.markdown
      expect(errors.length).toBe(3)
      for (const error of errors) {
        expect(error.errorDetail).toContain('applies to no versions')
      }
    })

    test('keeps conditions on products listed by full plan name', async () => {
      const result = await runRule(liquidIfversionVersions, {
        strings: {
          markdown: toMarkdown(
            ['free-pro-team', 'enterprise-cloud'],
            '{% ifversion fpt %}x{% endif %}',
          ),
        },
      })
      expect(result.markdown.length).toBe(0)
    })
  })

  test('simplified GHES range has no extra space', async () => {
    const markdown = [
      ...placeholderAllVersionsFm,
      `{% ifversion ghes > 3.10 and ghes < ${supported[0]} or fpt %}x{% endif %}`,
    ].join('\n')

    const result = await runRule(liquidIfversionVersions, {
      strings: { markdown },
    })
    const errors = result.markdown
    expect(errors.length).toBe(1)
    expect(errors[0].fixInfo?.insertText).toBe(`ifversion ghes < ${supported[0]} or fpt`)
  })
})
