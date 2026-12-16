import { existsSync, readFileSync } from 'fs'
import matter from '@/frame/lib/gray-matter'
import { isEqual } from 'lodash-es'

export function checkContentType(filePaths: string[], contentType: string) {
  const unallowedChangedFiles = []
  for (const filePath of filePaths) {
    if (!existsSync(filePath)) continue

    const { data } = matter(readFileSync(filePath, 'utf8'))
    if (data.contentType === contentType) {
      unallowedChangedFiles.push(filePath)
    }
  }
  return unallowedChangedFiles
}

// Compare parsed values so quoting and whitespace changes pass,
// but a broken delimiter or invalid YAML counts as a change.
export function hasFrontmatterChange(baseContent: string, headContent: string): boolean {
  const baseData = parseFrontmatter(baseContent)
  const headData = parseFrontmatter(headContent)
  return headData === null || !isEqual(baseData, headData)
}

function parseFrontmatter(content: string): Record<string, unknown> | null {
  try {
    return matter(content).data
  } catch {
    return null
  }
}
