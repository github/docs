// The homepage maps to the root path.
// GitHub file paths use forward slashes on every OS, so match a literal slash, not path.sep.
export function contentUrlPath(fileName: string): string {
  if (fileName === 'index.md') return ''
  return fileName.replace(/\/index\.md$/, '').replace(/\.md$/, '')
}

// The Docs router looks pages up by the literal path, so backslash-escape characters that
// Markdown reads in a link destination instead of percent-encoding them.
// Whitespace, control characters, pipes, and angle brackets have no safe literal form
// in a link inside a table cell, so percent-encode those.
export function escapeDocsUrlPath(urlPath: string): string {
  return urlPath
    .replace(/[\\()[\]`]/g, '\\$&')
    .replace(/[\s\p{Cc}|<>]/gu, (char) => encodeURIComponent(char))
}

// An unbalanced parenthesis or whitespace ends a Markdown link destination early,
// and a pipe splits a table cell. encodeURIComponent leaves parentheses alone.
export function escapeMarkdownUrl(url: string): string {
  return url.replace(/[()<>|\s]/g, (char) =>
    char === '(' ? '%28' : char === ')' ? '%29' : encodeURIComponent(char),
  )
}
