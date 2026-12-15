// Sync scripts build file paths from names in upstream API data, so a name
// with a slash or dots could write outside the data or content directory.
export function assertSafePathSegment(name: string, label: string): void {
  if (typeof name !== 'string' || !/^[A-Za-z0-9_-]+$/.test(name)) {
    throw new Error(
      `Invalid ${label}: '${name}'. Names used in file paths may only contain letters, numbers, underscores, and hyphens.`,
    )
  }
}
