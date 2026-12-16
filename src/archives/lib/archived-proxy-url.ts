const ARCHIVE_ORIGIN = 'https://github.github.com'

// Builds a URL in the docs-ghes-<version> GitHub Pages repository, or returns null.
// req.path keeps percent-encoding, and fetch resolves encoded dot segments such as
// %2e%2e, so the parsed URL must stay inside the docs-ghes repository for the version.
export function getArchivedProxyUrl(pathInRepo: string, version: string): string | null {
  if (/%2f|%5c|\\/i.test(pathInRepo)) return null

  let decodedPath: string
  try {
    decodedPath = decodeURIComponent(pathInRepo)
  } catch {
    return null
  }
  if (decodedPath.split('/').some((segment) => segment === '.' || segment === '..')) {
    return null
  }

  const repoPrefix = `/docs-ghes-${version}/`
  let url: URL
  try {
    url = new URL(`${ARCHIVE_ORIGIN}/docs-ghes-${version}${pathInRepo}`)
  } catch {
    return null
  }
  if (url.origin !== ARCHIVE_ORIGIN || !url.pathname.startsWith(repoPrefix)) {
    return null
  }
  return url.href
}
