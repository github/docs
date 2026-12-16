import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest'
import chalk from 'chalk'

import { prettyPrintResults } from '@/content-linter/scripts/pretty-print-results'

type LintResult = Parameters<typeof prettyPrintResults>[0][string][number]

const ESC = '\u001b'
const hyperlink = `${ESC}]8;;https://example.com${ESC}\\click${ESC}]8;;${ESC}\\`
const clearScreen = `${ESC}[2J`

function captureOutput(...args: Parameters<typeof prettyPrintResults>): string {
  const spy = vi.spyOn(console, 'log').mockImplementation(() => {})
  prettyPrintResults(...args)
  const output = spy.mock.calls.map((call) => call.join(' ')).join('\n')
  spy.mockRestore()
  return output
}

describe('prettyPrintResults', () => {
  beforeAll(() => {
    chalk.level = 0
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  test('strips terminal escape sequences and control characters from content', () => {
    const output = captureOutput({
      [`data/variables/product.yml /name${ESC}[31mred${clearScreen}`]: [
        {
          ruleNames: ['GHD061', 'frontmatter-hero-image'],
          ruleDescription: 'Hero image paths must be absolute',
          severity: 'error',
          lineNumber: 4,
          errorDetail: `Invalid heroImage ${hyperlink} ${clearScreen}\u0007`,
          context: `Context ${clearScreen}\u009b`,
          errorContext: `heroImage: ${hyperlink}\r\n${clearScreen}`,
        },
      ],
    })

    expect(output.replace(/\n/g, '')).not.toMatch(/\p{Cc}/u)
    expect(output).toContain('data/variables/product.yml /name\\x1b[31mred\\x1b[2J')
    expect(output).toContain('Detail      Invalid heroImage')
    expect(output).toContain('Context     Context')
    expect(output).toContain('heroImage:')
  })

  test('replaces newlines in errorDetail with spaces', () => {
    const output = captureOutput({
      'content/get-started/index.md': [
        {
          ruleNames: ['GHD001', 'link-punctuation'],
          ruleDescription: 'Links must not end with punctuation',
          severity: 'warning',
          lineNumber: 2,
          errorDetail: 'First line\nsecond line',
        },
      ],
    })

    expect(output).toContain('First line second line')
  })

  describe('workflow commands', () => {
    const originalColumns = process.stdout.columns

    beforeEach(() => {
      process.stdout.columns = 80
    })

    afterAll(() => {
      process.stdout.columns = originalColumns
    })

    // The runner reads a line as a command when it starts with '::' after leading whitespace,
    // or when it contains '##[' anywhere.
    function expectNoWorkflowCommands(output: string) {
      for (const line of output.split(/\r\n|\r|\n/)) {
        expect(line.replace(/^\s+/, '')).not.toMatch(/^::/)
        expect(line).not.toContain('##[')
      }
    }

    function printDetail(errorDetail: string, extra: Partial<LintResult> = {}): string {
      return captureOutput({
        'content/get-started/index.md': [
          {
            ruleNames: ['GHD061', 'frontmatter-hero-image'],
            ruleDescription: 'Hero image paths must be absolute',
            severity: 'error',
            lineNumber: 4,
            errorDetail,
            ...extra,
          },
        ],
      })
    }

    test('escapes a command that wrapping would put at the start of a line', () => {
      const output = printDetail(`${'img '.repeat(11)}::error file=README.md::forged`)

      expectNoWorkflowCommands(output)
      expect(output).toMatch(/^ {16}\\::error file=README\.md::forged$/m)
    })

    test('escapes a legacy ##[ command wherever it appears', () => {
      const output = printDetail(`${'img '.repeat(11)}##[error]forged`, {
        context: 'Context ##[warning]forged',
        errorContext: 'heroImage: ##[error]forged',
      })

      expectNoWorkflowCommands(output)
      expect(output).toContain('##\\[error]forged')
      expect(output).toContain('##\\[warning]forged')
    })

    test('escapes commands after embedded newlines', () => {
      const output = printDetail('Bad value\n::error file=README.md::forged\r\n##[error]forged', {
        context: 'Context\n  ::warning::forged',
        errorContext: 'heroImage:\n::error::forged',
      })

      expectNoWorkflowCommands(output)
      expect(output).toContain('Bad value \\::error file=README.md::forged')
      expect(output).toContain('##\\[error]forged')
      expect(output).toContain('\\::warning::forged')
      expect(output).toContain('heroImage: \\::error::forged')
    })

    test('keeps :: inside words and stays harmless at any terminal width', () => {
      const detail =
        'Use std::vector here, not \u00a0::warning::forged, ::error file=README.md::forged, or ##[error]forged'
      for (let columns = 40; columns <= 120; columns++) {
        process.stdout.columns = columns
        const output = printDetail(detail)

        expectNoWorkflowCommands(output)
        expect(output).toContain('std::vector')
        expect(output).toContain('\\::warning::forged')
        expect(output).toContain('\\::error')
      }
    })

    test('escapes commands in file labels and rule descriptions', () => {
      const output = captureOutput({
        '::error file=README.md::forged.md': [
          {
            ruleNames: ['GHD001'],
            ruleDescription: `${'rule '.repeat(14)}::error::forged ##[error]forged`,
            severity: 'error',
            lineNumber: 1,
          },
        ],
        'content/##[error]forged.md': [
          { ruleNames: ['GHD001'], ruleDescription: 'Rule', severity: 'error', lineNumber: 1 },
        ],
      })

      expectNoWorkflowCommands(output)
      expect(output).toContain('\\::error file=README.md::forged.md')
      expect(output).toContain('content/##\\[error]forged.md')
    })
  })
})
