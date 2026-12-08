import matter from '@gr2m/gray-matter'

// gray-matter evals ---js and ---javascript frontmatter by default. Content, data, and
// translations must never run code, so replace the engine once for every caller.
// Replacing it here keeps gray-matter's cache, which per-call engine options would skip.
const internals = matter as unknown as {
  engines: Record<string, unknown>
  clearCache: () => void
}
const rejectJavaScript = () => {
  // gray-matter caches the input before parsing and keeps the entry when parsing throws,
  // so a repeat read would return the raw input. Clear it so every read throws.
  internals.clearCache()
  throw new Error('JavaScript frontmatter is not allowed')
}
internals.engines.javascript = {
  parse: rejectJavaScript,
  stringify: rejectJavaScript,
}

export default matter
