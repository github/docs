#!/usr/bin/env node

// Renders each mermaid code block in the SDK docs to a PNG with
// @mermaid-js/mermaid-cli (mmdc), saves it under the assets directory, and
// replaces the source block with an image reference. Failed renders stay as source,
// with Liquid escaped because escape-liquid.ts skips mermaid blocks.
//
// Filenames come from the source file path and the block index, so re-running
// produces stable results.
//
// Usage:
//   npx tsx src/workflows/sync-sdk-docs/convert-mermaid.ts --sdk-docs-dir <path> \
//     --assets-dir <path> [--repo-root <path>] [--puppeteer-config <path>]

import fs from 'node:fs'
import path from 'node:path'
import { parseArgs } from 'node:util'
import { execFileSync, execSync } from 'node:child_process'

import { MERMAID_BLOCK } from '@/workflows/sync-sdk-docs/mermaid-blocks'
import { escapeSpans } from '@/workflows/sync-sdk-docs/escape-liquid'

const { values: args } = parseArgs({
  options: {
    'sdk-docs-dir': { type: 'string' },
    'assets-dir': { type: 'string' },
    'repo-root': { type: 'string' },
    'puppeteer-config': { type: 'string' },
  },
})

const SDK_DOCS_DIR = path.resolve(args['sdk-docs-dir'] as string)
const ASSETS_DIR = path.resolve(args['assets-dir'] as string)
const REPO_ROOT = path.resolve(args['repo-root'] || '.')
const PUPPETEER_CONFIG = args['puppeteer-config'] ? path.resolve(args['puppeteer-config']) : null

if (!fs.existsSync(SDK_DOCS_DIR)) {
  console.error(`SDK docs directory not found: ${SDK_DOCS_DIR}`)
  process.exit(1)
}

// Prefer mmdc from PATH, then fall back to the repo dependency.
let MMDC_BIN: string
try {
  MMDC_BIN = execSync('which mmdc', { encoding: 'utf8' }).trim()
} catch {
  const localPath = path.resolve(import.meta.dirname, '../../../node_modules/.bin/mmdc')
  if (fs.existsSync(localPath)) {
    MMDC_BIN = localPath
  } else {
    console.error('mmdc not found. Install @mermaid-js/mermaid-cli first.')
    process.exit(1)
  }
}

function getAllMarkdownFiles(dir: string): string[] {
  const results: string[] = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      results.push(...getAllMarkdownFiles(fullPath))
    } else if (entry.isFile() && entry.name.endsWith('.md')) {
      results.push(fullPath)
    }
  }
  return results
}

// Deterministic filenames come from the source path and mermaid block index.
function generateImageName(filePath: string, blockIndex: number): string {
  const rel = path.relative(SDK_DOCS_DIR, filePath).replace(/\.md$/, '').replace(/\//g, '-')
  return `${rel}-diagram-${blockIndex}.png`
}

// Generic alt text avoids inventing semantics from diagram source.
function generateAltText(mermaidSource: string): string {
  const lines = mermaidSource.trim().split('\n')
  const firstLine = lines[0].trim()

  const typeMatch = firstLine.match(
    /^(flowchart|sequenceDiagram|classDiagram|stateDiagram|erDiagram|gantt|pie|graph|gitGraph|journey|mindmap|timeline|quadrantChart|sankey|xychart)/i,
  )

  if (typeMatch) {
    const type = typeMatch[1].toLowerCase()
    const typeNames: Record<string, string> = {
      flowchart: 'Flowchart',
      sequencediagram: 'Sequence diagram',
      classdiagram: 'Class diagram',
      statediagram: 'State diagram',
      erdiagram: 'Entity relationship diagram',
      gantt: 'Gantt chart',
      pie: 'Pie chart',
      graph: 'Graph diagram',
      gitgraph: 'Git graph',
      journey: 'User journey diagram',
      mindmap: 'Mind map',
      timeline: 'Timeline',
      quadrantchart: 'Quadrant chart',
      sankey: 'Sankey diagram',
      xychart: 'XY chart',
    }
    return `Diagram: ${typeNames[type] || type} showing the described process.`
  }

  return 'Diagram illustrating the described process.'
}

function processFile(
  filePath: string,
  assetsUrlPath: string,
): { found: number; converted: number } {
  const raw = fs.readFileSync(filePath, 'utf8')

  const matches = [...raw.matchAll(MERMAID_BLOCK)]

  if (matches.length === 0) return { found: 0, converted: 0 }

  let converted = 0
  let result = raw
  const keepAsSource = (match: RegExpExecArray) => {
    result =
      result.slice(0, match.index) +
      escapeSpans(match[0]) +
      result.slice(match.index + match[0].length)
  }

  // Process matches in reverse order to preserve string indices.
  for (let i = matches.length - 1; i >= 0; i--) {
    const match = matches[i]
    const mermaidSource = match[1]
    const imageName = generateImageName(filePath, i)
    const altText = generateAltText(mermaidSource)
    const imagePath = path.join(ASSETS_DIR, imageName)

    const tmpFile = path.join(ASSETS_DIR, `_tmp_${imageName}.mmd`)
    fs.writeFileSync(tmpFile, mermaidSource, 'utf8')

    try {
      // The default light theme draws dark lines, so a white canvas keeps them readable in dark mode.
      const mmdcArgs = ['-i', tmpFile, '-o', imagePath, '-b', 'white', '--scale', '2']
      if (PUPPETEER_CONFIG) {
        mmdcArgs.push('-p', PUPPETEER_CONFIG)
      }
      execFileSync(MMDC_BIN, mmdcArgs, {
        timeout: 30_000,
        stdio: 'pipe',
      })

      if (fs.existsSync(imagePath)) {
        const imageUrl = `${assetsUrlPath}/${imageName}`
        const replacement = `![${altText}](${imageUrl})`
        result =
          result.slice(0, match.index) + replacement + result.slice(match.index + match[0].length)
        converted++
        console.log(`  MERMAID: ${path.relative(SDK_DOCS_DIR, filePath)} → ${imageName}`)
      } else {
        console.log(`  WARN (no output): ${path.relative(SDK_DOCS_DIR, filePath)} block ${i}`)
        keepAsSource(match)
      }
    } catch (err: unknown) {
      console.log(
        `  WARN (render failed): ${path.relative(SDK_DOCS_DIR, filePath)} block ${i}: ${(err as Error).message}`,
      )
      keepAsSource(match)
    } finally {
      if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile)
    }
  }

  if (result !== raw) {
    fs.writeFileSync(filePath, result, 'utf8')
  }

  return { found: matches.length, converted }
}

console.log('--- Converting Mermaid diagrams to PNG ---\n')

fs.mkdirSync(ASSETS_DIR, { recursive: true })

// Image references need the assets directory relative to the docs-internal root.
// Example: assets/images/help/copilot/sdk-docs becomes /assets/images/help/copilot/sdk-docs.
const assetsUrlPath = `/${path.relative(REPO_ROOT, ASSETS_DIR)}`

const files = getAllMarkdownFiles(SDK_DOCS_DIR)
let totalFound = 0
let totalConverted = 0

for (const file of files) {
  const { found, converted } = processFile(file, assetsUrlPath)
  totalFound += found
  totalConverted += converted
}

if (totalFound === 0) {
  console.log('No Mermaid diagrams found.')
} else if (totalConverted === 0) {
  // Later workflow steps delete every PNG the docs no longer reference,
  // so a zero exit here would remove all diagrams.
  console.error(`Found ${totalFound} Mermaid diagram(s) but none rendered.`)
  process.exit(1)
} else {
  console.log(`\n✅ Converted ${totalConverted} Mermaid diagram(s) to PNG.`)
}
