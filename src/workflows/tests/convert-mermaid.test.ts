import { execFileSync } from 'child_process'
import fs from 'fs'
import os from 'os'
import path from 'path'

import { afterEach, describe, expect, test, vi } from 'vitest'

const FENCE = '```'

// Stands in for mermaid-cli: fails on diagrams with a hexagon node and writes an empty PNG otherwise.
const FAKE_MMDC = `#!/bin/sh
while [ "$#" -gt 0 ]; do
  case "$1" in -i) input="$2"; shift ;; -o) output="$2"; shift ;; esac
  shift
done
grep -q Hexagon "$input" && exit 1
touch "$output"
`

describe('convert-mermaid', () => {
  vi.setConfig({ testTimeout: 60 * 1000 })
  let tmpDir = ''

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true })
  })

  test('escapes Liquid in a diagram that fails to render', () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'convert-mermaid-'))
    const binDir = path.join(tmpDir, 'bin')
    const docsDir = path.join(tmpDir, 'docs')
    fs.mkdirSync(binDir)
    fs.mkdirSync(docsDir)
    fs.writeFileSync(path.join(binDir, 'mmdc'), FAKE_MMDC, { mode: 0o755 })
    const docFile = path.join(docsDir, 'guide.md')
    fs.writeFileSync(
      docFile,
      [
        `${FENCE}mermaid`,
        'flowchart LR',
        '  A --> B',
        FENCE,
        '',
        `${FENCE}mermaid`,
        'flowchart LR',
        '  A{{Hexagon}} --> B{%',
        FENCE,
        '',
      ].join('\n'),
    )

    execFileSync(
      'npx',
      [
        'tsx',
        'src/workflows/sync-sdk-docs/convert-mermaid.ts',
        '--sdk-docs-dir',
        docsDir,
        '--assets-dir',
        path.join(tmpDir, 'assets'),
        '--repo-root',
        tmpDir,
      ],
      { env: { ...process.env, PATH: `${binDir}:${process.env.PATH}` }, stdio: 'pipe' },
    )

    expect(fs.readFileSync(docFile, 'utf8')).toBe(
      [
        '![Diagram: Flowchart showing the described process.](/assets/guide-diagram-0.png)',
        '',
        `${FENCE}mermaid`,
        'flowchart LR',
        '  A{% raw %}{{Hexagon}}{% endraw %} --> B{% raw %}{%{% endraw %}',
        FENCE,
        '',
      ].join('\n'),
    )
  })
})
