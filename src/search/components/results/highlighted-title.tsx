import React from 'react'

// Indexed titles are unescaped plain text, and Elasticsearch highlights only add <mark> tags.
// Render everything else as text so title markup cannot become HTML. Without a highlight,
// the raw title has no tags from Elasticsearch, so render all of it as text. A title with
// its own mark tags can't be told apart from the highlight's, so render it as text too.
export function renderHitTitle(title: string, highlight?: string): React.ReactNode {
  if (!highlight || title.includes('<mark>') || title.includes('</mark>')) return title
  return highlight
    .split(/(<mark>[\s\S]*?<\/mark>)/)
    .filter(Boolean)
    .map((part, index) =>
      part.startsWith('<mark>') && part.endsWith('</mark>') ? (
        <mark key={index}>{part.slice('<mark>'.length, -'</mark>'.length)}</mark>
      ) : (
        part
      ),
    )
}
