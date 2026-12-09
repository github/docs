// A fence longer than any backtick run keeps the value inside one code span.
// Markdown strips one space from each end when both ends have one, so padding keeps
// edge backticks and spaces. ready`state becomes ``ready`state``, and `ready becomes `` `ready ``.
export function toCodeSpan(value: string): string {
  const longestBacktickRun = Math.max(0, ...(value.match(/`+/g) || []).map((run) => run.length))
  const fence = '`'.repeat(longestBacktickRun + 1)
  const padding = value.trim() && /^[ `]|[ `]$/.test(value) ? ' ' : ''
  return `${fence}${padding}${value}${padding}${fence}`
}
