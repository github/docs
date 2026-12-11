import chalk from 'chalk'
import stripAnsi from 'strip-ansi'

interface LintResult {
  ruleDescription: string
  ruleNames: string[]
  lineNumber: number
  columnNumber?: number
  severity: string
  errorDetail?: string
  errorContext?: string
  context?: string
  fixable?: boolean
}

type LintResults = Record<string, LintResult[]>

function isNumber(value: unknown): value is number {
  return typeof value === 'number' && !isNaN(value)
}

// Content excerpts can carry terminal escape sequences.
function toPrintable(text: string): string {
  return escapeWorkflowCommands(
    stripAnsi(text)
      .replace(/[\n\r\t]/g, ' ')
      .replace(/\p{Cc}/gu, ''),
  )
}

// File labels show control characters as escapes, so a name like clear\x1b[2J.md stays identifiable.
export function toPrintableLabel(text: string): string {
  return escapeWorkflowCommands(
    text.replace(/\p{Cc}/gu, (char) => `\\x${char.charCodeAt(0).toString(16).padStart(2, '0')}`),
  )
}

// The Actions runner runs a line as a workflow command when it starts with '::' after leading
// whitespace, or when it contains '##[' anywhere. Wrapping can start a line after any space.
function escapeWorkflowCommands(text: string): string {
  return text.replace(/(^|\s)::/g, '$1\\::').replace(/##\[/g, '##\\[')
}

function shorten(text: string, length = 70): string {
  if (text.length <= length) return text
  return `${text.slice(0, length - 3)}…`
}

export function prettyPrintResults(
  results: LintResults,
  { fixed = false }: { fixed?: boolean } = {},
): void {
  const PREFIX_PADDING = ' '.repeat(4)
  const columnPadding = 'Description'.length // The longest column header word

  function label(text: string, padding = columnPadding): string {
    if (padding < text.length) throw new Error('Padding must be greater than text length')
    return `${PREFIX_PADDING}${chalk.dim(text.padEnd(padding))}`
  }

  for (const [file, flaws] of Object.entries(results)) {
    console.log(chalk.bold(toPrintableLabel(file)))
    console.log('')

    // Keep repeated rule failures together without losing line-number order within each group.
    const sorted = [...flaws]
      .sort((a, b) => a.lineNumber - b.lineNumber)
      .sort((a, b) => a.ruleDescription.localeCompare(b.ruleDescription))
      .sort((a, b) => {
        if (a.severity === b.severity) return 0
        if (a.severity === 'error') return -1
        if (b.severity === 'error') return 1
        return 0
      })
    let ruleDescription = ''

    const errorDetailsByDescription = new Map()
    for (const { errorDetail, ruleDescription: ruleDesc } of sorted) {
      const details = errorDetailsByDescription.get(ruleDesc) || new Set()
      details.add(errorDetail)
      errorDetailsByDescription.set(ruleDesc, details)
    }

    for (const result of sorted) {
      const distinctDetails = errorDetailsByDescription.get(result.ruleDescription).size > 1

      if (ruleDescription !== result.ruleDescription) {
        if (ruleDescription) {
          console.log('')
        }
        if (result.fixable && fixed) {
          console.log(
            `${PREFIX_PADDING}${chalkFunColors('✨ FIXED!')} (was ${
              result.severity === 'error' ? 'an error' : 'a warning'
            })`,
          )
        } else {
          console.log(
            `${PREFIX_PADDING}${
              result.severity === 'error'
                ? chalk.bold(chalk.red('ERROR'))
                : result.severity === 'warning'
                  ? chalk.yellow('WARNING')
                  : chalk.blue(result.severity)
            }`,
          )
        }
        if (result.fixable && !fixed) {
          console.log(`${PREFIX_PADDING}${chalk.green('Fixable!')}`)
        }
        const ruleNames = result.ruleNames.map((name) => chalk.bold(name)).join(', ')
        console.log(
          label('Rule'),
          ruleNames,
          chalk.dim(indentWrappedString(toPrintable(result.ruleDescription), ruleNames.length)),
        )
        if (!distinctDetails && result.errorDetail) {
          console.log(
            label('Detail'),
            `${indentWrappedString(toPrintable(result.errorDetail).trim(), PREFIX_PADDING.length * 8)}`,
          )
        }

        if (result.context) {
          console.log(
            label('Context'),
            `${indentWrappedString(toPrintable(result.context).trim(), PREFIX_PADDING.length * 8)}`,
          )
        }
      }
      let position = chalk.yellow(result.lineNumber)
      if (isNumber(result.columnNumber) && result.columnNumber !== 1) {
        position += ` (col ${chalk.yellow(result.columnNumber)})`
      }
      if (distinctDetails && result.errorDetail) {
        console.log(
          label('Detail'),
          indentWrappedString(toPrintable(result.errorDetail).trim(), PREFIX_PADDING.length * 8),
        )
      }
      console.log(
        label('Line'),
        position.padEnd(6),
        result.errorContext ? chalk.dim(shorten(toPrintable(result.errorContext).trim(), 80)) : '',
      )

      ruleDescription = result.ruleDescription
    }
    console.log('\n')
  }
}

function chalkFunColors(text: string): string {
  // Valid chalk color method names for terminal output
  const colors = [
    'red',
    'yellow',
    'green',
    'magenta',
    'cyan',
    'redBright',
    'yellowBright',
    'greenBright',
    'magentaBright',
    'cyanBright',
  ] as const
  const shuffledColors = [...colors].sort(() => Math.random() - 0.5)
  let colorIndex = 0
  return text
    .split('')
    .map((char) => {
      const color = shuffledColors[colorIndex]
      colorIndex = (colorIndex + 1) % shuffledColors.length
      const colorFn = chalk[color] as (text: string) => string
      return colorFn(char)
    })
    .join('')
}

function indentWrappedString(str: string, startingIndent: number): string {
  const NEW_LINE_PADDING = ' '.repeat(16)
  const width = process.stdout.columns || 80 // Default to 80 columns when stdout is not a TTY.
  let indentedString = ''
  let currentLine = ''
  let isFirstLine = true

  for (const word of str.split(' ')) {
    const effectiveWidth = isFirstLine ? width - startingIndent : width - NEW_LINE_PADDING.length

    if ((currentLine + word).length > effectiveWidth) {
      if (isFirstLine) {
        indentedString += `${currentLine.trim()}\n`
        isFirstLine = false
      } else {
        indentedString += `${NEW_LINE_PADDING + currentLine.trim()}\n`
      }
      currentLine = `${word} `
    } else {
      currentLine += `${word} `
    }
  }
  if (isFirstLine) {
    indentedString += currentLine.trim()
  } else {
    indentedString += NEW_LINE_PADDING + currentLine.trim()
  }

  return indentedString
}
