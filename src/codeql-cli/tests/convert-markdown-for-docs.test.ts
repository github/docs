import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest'
import { convertContentToDocs } from '../scripts/convert-markdown-for-docs'
import config from '@/codeql-cli/lib/config.json'

const RELATIVE_LINK_PATH = config.targetDirectory.replace('content', '')

describe('convertContentToDocs circular link handling', () => {
  const fetchMock = vi.spyOn(globalThis, 'fetch')

  beforeAll(() => {
    fetchMock.mockResolvedValue(
      new Response(null, {
        status: 302,
        headers: {
          location:
            'https://docs.github.com/enterprise-server@latest/code-security/reference/code-scanning/sarif-files/sarif-support',
        },
      }),
    )
  })

  afterAll(() => {
    vi.restoreAllMocks()
  })

  const testContent = `
# bqrs interpret

[Plumbing] Interpret data in a single BQRS.

## Description

A command that interprets a single BQRS file according to the provided
metadata and generates output in the specified format.

## Options

### Primary Options

This option has no effect when passed to \`codeql bqrs interpret<bqrs-interpret>\`{.interpreted-text role="doc"}.

For more information, see \`codeql database analyze<database-analyze>\`{.interpreted-text role="doc"} and
<https://aka.ms/code-scanning-docs/sarif-support> for details about uploading SARIF files.
`

  test('converts circular links to plain text', async () => {
    const result = await convertContentToDocs(testContent, {}, 'bqrs-interpret.md')

    expect(result.content).not.toContain(
      `[codeql bqrs interpret](${RELATIVE_LINK_PATH}/bqrs-interpret)`,
    )

    expect(result.content).toContain('codeql bqrs interpret')
  })

  test('preserves non-circular links', async () => {
    const result = await convertContentToDocs(testContent, {}, 'bqrs-interpret.md')

    expect(result.content).toContain(
      `[codeql database analyze](${RELATIVE_LINK_PATH}/database-analyze)`,
    )
  })

  test('converts aka.ms links', async () => {
    const result = await convertContentToDocs(testContent, {}, 'bqrs-interpret.md')

    expect(result.content).toContain(
      '[AUTOTITLE](/enterprise-server@latest/code-security/reference/code-scanning/sarif-files/sarif-support)',
    )

    expect(result.content).not.toContain('https://aka.ms/')
  })

  test('strips language prefix from aka.ms redirect links', async () => {
    fetchMock.mockResolvedValue(
      new Response(null, {
        status: 302,
        headers: {
          location:
            'https://docs.github.com/en/enterprise-server@latest/code-security/reference/code-scanning/sarif-files/sarif-support',
        },
      }),
    )

    const result = await convertContentToDocs(testContent, {}, 'bqrs-interpret.md')

    expect(result.content).toContain(
      '[AUTOTITLE](/enterprise-server@latest/code-security/reference/code-scanning/sarif-files/sarif-support)',
    )
  })

  test('keeps aka.ms links that redirect outside docs.github.com', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    fetchMock.mockResolvedValueOnce(
      new Response(null, {
        status: 302,
        headers: { location: 'https://learn.microsoft.com/azure/sarif' },
      }),
    )
    const content = '# bqrs interpret\n\nSee [SARIF support](https://aka.ms/sarif-support).\n'

    const result = await convertContentToDocs(content, {}, 'bqrs-interpret.md')

    expect(result.content).toContain('[SARIF support](https://aka.ms/sarif-support)')
    expect(result.content).not.toContain('/azure/sarif')
  })

  test.each(['https://example.com/?r=aka.ms', 'http://aka.ms/x', 'https://aka.ms:8443/x'])(
    'ignores links outside https://aka.ms: %s',
    async (url) => {
      fetchMock.mockClear()
      const content = `# bqrs interpret\n\nSee [the guide](${url}).\n`

      const result = await convertContentToDocs(content, {}, 'bqrs-interpret.md')

      expect(fetchMock).not.toHaveBeenCalled()
      expect(result.content).toContain(`[the guide](${url})`)
    },
  )

  test('handles edge case: no filename provided', async () => {
    const result = await convertContentToDocs(testContent, {}, '')

    expect(result.content).toContain(
      `[codeql bqrs interpret](${RELATIVE_LINK_PATH}/bqrs-interpret)`,
    )
  })

  test('handles edge case: different filename', async () => {
    const result = await convertContentToDocs(testContent, {}, 'different-file.md')

    expect(result.content).toContain(
      `[codeql bqrs interpret](${RELATIVE_LINK_PATH}/bqrs-interpret)`,
    )
  })

  test('processes both circular and non-circular links correctly in same content', async () => {
    const result = await convertContentToDocs(testContent, {}, 'bqrs-interpret.md')

    expect(result.content).not.toContain(
      `[codeql bqrs interpret](${RELATIVE_LINK_PATH}/bqrs-interpret)`,
    )

    expect(result.content).toContain(
      `[codeql database analyze](${RELATIVE_LINK_PATH}/database-analyze)`,
    )

    expect(result.content).toContain('codeql bqrs interpret')
    expect(result.content).toContain('codeql database analyze')
  })

  test('sets intro frontmatter from the Description section', async () => {
    const result = await convertContentToDocs(testContent, {}, 'bqrs-interpret.md')

    expect(result.data).toHaveProperty('intro')
    expect(result.data.intro).toBe(
      'A command that interprets a single BQRS file according to the provided\nmetadata and generates output in the specified format.',
    )
  })

  test('keeps the whole Description paragraph in intro when it has inline markup', async () => {
    const content = `
# generate overlay-changes

## Description

\\[Plumbing\\] Generate a file that can be used for the
\`--overlay-changes\` option to
\`codeql database create<database-create>\`{.interpreted-text role="doc"} when
extracting an overlay database.

## Options
`
    const result = await convertContentToDocs(content, {}, 'generate-overlay-changes.md')

    expect(result.data.intro).toContain('--overlay-changes')
    expect(result.data.intro).toContain('codeql database create')
    expect(result.data.intro).toContain('when extracting an overlay database.')
    expect(result.data.intro).not.toContain('{.interpreted-text')
    expect(result.data.intro).not.toContain('<database-create>')
  })

  test('returns proper data structure', async () => {
    const result = await convertContentToDocs(testContent, {}, 'bqrs-interpret.md')

    expect(result).toHaveProperty('content')
    expect(result).toHaveProperty('data')
    expect(typeof result.content).toBe('string')
    expect(typeof result.data).toBe('object')
  })
})

describe('convertContentToDocs option headings', () => {
  const optionContent = `
# database analyze

## Options

### Options to control the model packs to be used

::: {.option}
--model-packs=\\<<name@range>\\>...

A list of CodeQL pack names.
:::

### Options to control the threat models to be used

::: {.option}
--threat-model=\\<name\\>...

A list of threat models to enable or disable.
:::
`

  test('keeps an option with an email-like placeholder in one code span', async () => {
    const result = await convertContentToDocs(optionContent, {}, 'database-analyze.md')

    expect(result.content).toContain('#### `--model-packs=<name@range>...`')
    expect(result.content).not.toContain('mailto')
    expect(result.content).not.toContain('`--model-packs=<`')
  })

  test('renders a plain option heading as one code span', async () => {
    const result = await convertContentToDocs(optionContent, {}, 'database-analyze.md')

    expect(result.content).toContain('#### `--threat-model=<name>...`')
  })
})
