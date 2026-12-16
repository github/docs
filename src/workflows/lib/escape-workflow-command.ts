// Match the escaping in @actions/core, which does not export these helpers:
// https://github.com/actions/toolkit/blob/main/packages/core/src/command.ts
// The runner splits properties on ',' and ends the property list at '::',
// so an unescaped comma cuts a title short and a newline starts a new command.

export function escapeData(value: string): string {
  return value.replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A')
}

export function escapeProperty(value: string): string {
  return escapeData(value).replace(/:/g, '%3A').replace(/,/g, '%2C')
}
