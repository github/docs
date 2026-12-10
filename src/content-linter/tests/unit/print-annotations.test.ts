import { afterEach, describe, expect, test, vi } from 'vitest'

import { printAnnotationResults } from '@/content-linter/lib/helpers/print-annotations'

function captureAnnotations(...args: Parameters<typeof printAnnotationResults>) {
  const spy = vi.spyOn(console, 'log').mockImplementation(() => {})
  printAnnotationResults(...args)
  return spy.mock.calls.map((call) => call[0])
}

describe('printAnnotationResults', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  test('adds a trailing period to errorDetail', () => {
    const lines = captureAnnotations({
      'content/foo.md': [
        {
          ruleNames: ['GHD001', 'link-punctuation'],
          severity: 'error',
          lineNumber: 3,
          ruleDescription: 'Desc',
          errorDetail: 'Detail',
        },
      ],
    })
    expect(lines).toEqual(['::error file=content/foo.md,line=3,title=Desc::Detail.'])
  })

  test('uses context as the message when errorDetail is missing', () => {
    const lines = captureAnnotations({
      'content/foo.md': [
        {
          ruleNames: ['MD040', 'fenced-code-language'],
          severity: 'error',
          lineNumber: 12,
          ruleDescription: 'Desc',
          context: 'Context',
        },
      ],
    })
    expect(lines).toEqual(['::error file=content/foo.md,line=12,title=Desc::Context'])
  })

  test('appends context after errorDetail', () => {
    const lines = captureAnnotations({
      'content/foo.md': [
        {
          ruleNames: ['GHD002', 'some-rule'],
          severity: 'warning',
          lineNumber: 5,
          ruleDescription: 'Desc',
          errorDetail: 'Detail.',
          context: 'Context',
        },
      ],
    })
    expect(lines).toEqual(['::warning file=content/foo.md,line=5,title=Desc::Detail. Context'])
  })

  test('uses ruleDescription as the message when errorDetail and context are missing', () => {
    const lines = captureAnnotations({
      'content/foo.md': [
        {
          ruleNames: ['MD018', 'no-missing-space-atx'],
          severity: 'error',
          lineNumber: 7,
          ruleDescription: 'Desc',
        },
      ],
    })
    expect(lines).toEqual(['::error file=content/foo.md,line=7,title=Desc::Desc'])
  })

  test('skips flaws with a skippable property', () => {
    const lines = captureAnnotations(
      {
        'data/foo.yml': [
          {
            ruleNames: ['GHD001', 'link-punctuation'],
            severity: 'error',
            lineNumber: 1,
            ruleDescription: 'Desc',
            errorDetail: 'Detail',
            isYamlFile: true,
          },
        ],
      },
      { skippableFlawProperties: ['isYamlFile'] },
    )
    expect(lines).toEqual([])
  })

  test('escapes commas in the title so the runner keeps the whole title', () => {
    const lines = captureAnnotations({
      'content/foo.md': [
        {
          ruleNames: ['GHD022', 'liquid-ifversion-versions'],
          severity: 'error',
          lineNumber: 4,
          ruleDescription: 'Liquid `ifversion`, `elsif`, and `else` tags should be valid.',
          errorDetail: 'Detail',
        },
      ],
    })
    expect(lines).toEqual([
      '::error file=content/foo.md,line=4,title=Liquid `ifversion`%2C `elsif`%2C and `else` tags should be valid.::Detail.',
    ])
  })

  test('escapes commas and colons in the file name', () => {
    const lines = captureAnnotations({
      'content/a,title=Forged:x.md': [
        {
          ruleNames: ['GHD001', 'link-punctuation'],
          severity: 'error',
          lineNumber: 1,
          ruleDescription: 'Desc',
          errorDetail: 'Detail',
        },
      ],
    })
    expect(lines).toEqual([
      '::error file=content/a%2Ctitle=Forged%3Ax.md,line=1,title=Desc::Detail.',
    ])
  })

  test('escapes newlines and percent signs in the message so it stays one command', () => {
    const lines = captureAnnotations({
      'content/foo.md': [
        {
          ruleNames: ['GHD061', 'frontmatter-hero-image'],
          severity: 'error',
          lineNumber: 2,
          ruleDescription: 'Desc',
          errorDetail: 'Hero image 100%\n::add-mask::secret\r\n::error file=README.md::forged',
        },
      ],
    })
    expect(lines).toEqual([
      '::error file=content/foo.md,line=2,title=Desc::Hero image 100%25%0A::add-mask::secret%0D%0A::error file=README.md::forged.',
    ])
  })
})
