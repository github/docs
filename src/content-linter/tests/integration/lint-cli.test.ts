// End-to-end lint-content tests run through npm, so they cover argument parsing,
// file discovery, rule filtering, and exit codes.
// Test files live under content/test-integration/ so these cases exercise content-root inputs.

import { execSync } from 'child_process'
import { beforeEach, afterEach, describe, test, expect } from 'vitest'
import fs from 'fs/promises'
import path from 'path'

const rootDir = path.join(__dirname, '../../../..')
const testContentDir = path.join(rootDir, 'content/test-integration')

describe('Content Linter CLI Integration Tests', { timeout: 30000 }, () => {
  beforeEach(async () => {
    await fs.mkdir(testContentDir, { recursive: true })
  })

  afterEach(async () => {
    await fs.rm(testContentDir, { recursive: true, force: true })
  })

  async function runLinter(args: string): Promise<{ output: string; exitCode: number }> {
    let output = ''
    let exitCode = 0

    try {
      output = execSync(`npm run lint-content -- ${args}`, {
        encoding: 'utf8',
        cwd: rootDir,
        stdio: 'pipe',
        timeout: 10000,
      })
    } catch (error: unknown) {
      const execError = error as { stdout?: string; stderr?: string; status?: number }
      output = (execError.stdout || '') + (execError.stderr || '')
      exitCode = execError.status || 1
    }

    return { output, exitCode }
  }

  describe('Linter functionality verification', () => {
    test('should detect errors when explicitly running search-replace rule', async () => {
      // Baseline: if this fails, the linter is not detecting anything at all.
      const testFile = path.join(testContentDir, 'baseline-test.md')
      const testContent = `---
title: Baseline Test
shortTitle: TODOCS This should definitely be caught
intro: Testing basic linter functionality
versions:
  feature: test
---

TODOCS This placeholder should definitely be detected.
`

      await fs.writeFile(testFile, testContent)

      const { output, exitCode } = await runLinter(`--paths "${testFile}" --rules search-replace`)

      // This failure means lint-content did not detect the fixture error.
      expect(exitCode).toBe(1)
      expect(output).toContain('todocs-placeholder')
      expect(output).toContain('ERROR')
    })
  })

  describe('Default linter behavior', () => {
    test('should verify default rule execution behavior', async () => {
      // Guards against the TODOCS regression where default runs skipped all rules.
      const testFile = path.join(testContentDir, 'default-behavior-test.md')
      const testContent = `---
title: Test Article
shortTitle: TODOCS Test title
intro: This is a test article
versions:
  feature: test
---

TODOCS This is placeholder content that should now be detected by default.

### This heading skips H2 which should be a heading-increment error

`

      await fs.writeFile(testFile, testContent)

      const { output, exitCode } = await runLinter(`--paths "${testFile}"`)

      expect(exitCode).toBe(1)
      expect(output).toContain('todocs-placeholder')
      expect(output).toContain('ERROR')
    })

    test('should respect rule filtering when specific rules are provided', async () => {
      const testFile = path.join(testContentDir, 'multi-error-file.md')
      const testContent = `---
title: Test Article
shortTitle: TODOCS Test title
intro: This is a test article
versions:
  feature: test
---

TODOCS This file has multiple error types.

### This heading skips H2 (heading-increment error)
`

      await fs.writeFile(testFile, testContent)

      const { output, exitCode } = await runLinter(
        `--paths "${testFile}" --rules heading-increment`,
      )

      expect(exitCode).toBe(0)
      expect(output).not.toContain('ERROR')
      expect(output).not.toContain('todocs-placeholder')
    })
  })

  describe('Option validation', () => {
    test('should exit 1 when --rules has an unknown rule name', async () => {
      const testFile = path.join(testContentDir, 'invalid-rule-test.md')
      const testContent = `---
title: Invalid Rule Test
intro: Testing an unknown rule name
versions:
  feature: test
---

Content.
`

      await fs.writeFile(testFile, testContent)

      const { output, exitCode } = await runLinter(`--paths "${testFile}" --rules not-a-real-rule`)

      expect(exitCode).toBe(1)
      expect(output).toContain('invalid --rules')
    })

    test('should exit 0 when none of the --paths exist', async () => {
      const missingFile = path.join(testContentDir, 'does-not-exist.md')

      const { exitCode } = await runLinter(`--paths "${missingFile}"`)

      expect(exitCode).toBe(0)
    })

    test('should escape workflow commands in missing --paths warnings', async () => {
      const missingFile = path.join(testContentDir, '##[error]forged.md')

      // console.warn goes to stderr, which runLinter drops when the command exits 0.
      const { output } = await runLinter(`--paths "${missingFile}" 2>&1`)
      const warning = output.split('\n').find((line) => line.startsWith('warning: the value'))

      expect(warning).toContain('##\\[error]forged.md')
      expect(warning).not.toContain('##[')
    })
  })

  describe('Precommit fix suggestion', () => {
    const fixableContent = '##  Heading with extra space\n'

    test('should shell-quote file names in the suggested --fix command', async () => {
      const testFile = path.join(testContentDir, "it's $(fixable).md")
      await fs.writeFile(testFile, fixableContent)

      const { output } = await runLinter(
        `--precommit --rules no-multiple-space-atx --paths ${shellQuote(testFile)}`,
      )

      expect(output).toContain(`--fix --paths 'content/test-integration/it'\\''s $(fixable).md'`)
    })

    test('should leave file names with control characters out of the --fix command', async () => {
      const plainFile = path.join(testContentDir, 'plain.md')
      const controlFile = path.join(testContentDir, 'clear\u001b[2J.md')
      await fs.writeFile(plainFile, fixableContent)
      await fs.writeFile(controlFile, fixableContent)

      const { output } = await runLinter(
        `--precommit --rules no-multiple-space-atx --paths ${shellQuote(plainFile)} ${shellQuote(controlFile)}`,
      )

      expect(output).not.toContain('\u001b[2J')
      expect(output).toContain('content/test-integration/clear\\x1b[2J.md')
      expect(output).toContain(`--fix --paths content/test-integration/plain.md\n`)
      expect(output).toContain('The command leaves out 1 file with control characters')
    })
  })
})

function shellQuote(value: string): string {
  return `'${value.replace(/'/g, "'\\''")}'`
}
