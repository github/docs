import fs from 'fs'
import path from 'path'
import { addError } from 'markdownlint-rule-helpers'

import { getFrontmatter } from '../helpers/utils'
import type { RuleParams, RuleErrorCallback } from '@/content-linter/types'

interface Frontmatter {
  carousels?: Record<string, unknown[]>
  layout?: string
  [key: string]: unknown
}

function isInsideDir(dir: string, file: string): boolean {
  const rel = path.relative(dir, file)
  return !rel.startsWith('..') && !path.isAbsolute(rel)
}

// Try content-root paths before paths relative to the current file.
// The site can't serve a file outside content/, so a path like /../README must fail here.
function isValidArticlePath(articlePath: string, currentFilePath: string): boolean {
  const ROOT = process.env.ROOT || '.'

  const contentDir = path.join(ROOT, 'content')
  const normalizedPath = articlePath.startsWith('/') ? articlePath.substring(1) : articlePath

  const absolutePath: string = path.join(contentDir, `${normalizedPath}.md`)
  if (
    isInsideDir(contentDir, absolutePath) &&
    fs.existsSync(absolutePath) &&
    fs.statSync(absolutePath).isFile()
  ) {
    return true
  }

  // A directory with an index.md in it is a landing page.
  const indexPath: string = path.join(contentDir, normalizedPath, 'index.md')
  if (
    isInsideDir(contentDir, indexPath) &&
    fs.existsSync(indexPath) &&
    fs.statSync(indexPath).isFile()
  ) {
    return true
  }

  const currentDir: string = path.dirname(currentFilePath)

  const relativePath: string = path.join(currentDir, `${normalizedPath}.md`)
  try {
    if (
      isInsideDir(contentDir, relativePath) &&
      fs.existsSync(relativePath) &&
      fs.statSync(relativePath).isFile()
    ) {
      return true
    }
  } catch {
    // Fall through to the relative index lookup when the file check throws.
  }

  const relativeIndexPath: string = path.join(currentDir, normalizedPath, 'index.md')
  try {
    return (
      isInsideDir(contentDir, relativeIndexPath) &&
      fs.existsSync(relativeIndexPath) &&
      fs.statSync(relativeIndexPath).isFile()
    )
  } catch {
    return false
  }
}

export const frontmatterLandingCarousels = {
  names: ['GHD056', 'frontmatter-landing-carousels'],
  description:
    'Only landing pages can have carousels, there should be no duplicate articles, and all articles must exist',
  tags: ['frontmatter', 'landing', 'carousels'],
  function: (params: RuleParams, onError: RuleErrorCallback) => {
    const fm = getFrontmatter(params.lines) as Frontmatter | null
    if (!fm) return

    const hasCarousels = fm.carousels && typeof fm.carousels === 'object'

    if (!hasCarousels) return

    const carouselsLine: string | undefined = params.lines.find((line) =>
      line.startsWith('carousels:'),
    )

    if (!carouselsLine) return

    const lineNumber: number = params.lines.indexOf(carouselsLine) + 1

    if (!fm.layout || !fm.layout.includes('landing')) {
      addError(
        onError,
        lineNumber,
        'carousels frontmatter key is only valid for landing pages',
        carouselsLine,
        [1, carouselsLine.length],
        null,
      )
    }

    for (const [carouselKey, articles] of Object.entries(fm.carousels!)) {
      if (!Array.isArray(articles)) continue

      const seen = new Set<string>()
      const duplicates: string[] = []
      const invalidPaths: string[] = []

      for (const item of articles) {
        // GHD012 (frontmatter-schema) reports non-string entries.
        if (typeof item !== 'string') continue

        if (seen.has(item)) {
          duplicates.push(item)
        } else {
          seen.add(item)
        }

        if (!isValidArticlePath(item, params.name)) {
          invalidPaths.push(item)
        }
      }

      if (duplicates.length > 0) {
        addError(
          onError,
          lineNumber,
          `Found duplicate articles in carousel '${carouselKey}': ${duplicates.join(', ')}`,
          carouselsLine,
          [1, carouselsLine.length],
          null,
        )
      }

      if (invalidPaths.length > 0) {
        addError(
          onError,
          lineNumber,
          `Found invalid article paths in carousel '${carouselKey}': ${invalidPaths.join(', ')}`,
          carouselsLine,
          [1, carouselsLine.length],
          null,
        )
      }
    }
  },
}
